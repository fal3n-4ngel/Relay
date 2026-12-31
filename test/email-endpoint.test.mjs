import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';
import { getSignatureFromEnv, renderCommonEmail, renderPortfolioEmail } from '../src/templates.mjs';
import { secretsMatch } from '../src/security.mjs';
import vercelHandler from '../api/index.mjs';

function makeApp(extraEnv = {}) {
  return createApp(() => ({
    RELAY_SECRET: 'test-secret-123',
    RESEND_FROM: 'Relay <noreply@example.com>',
    RESEND_TO: 'recipient@example.com',
    RELAY_SIG_NAME: 'Sender Name',
    RELAY_SIG_ROLE: 'Software Engineer',
    RELAY_SIG_EMAIL: 'sender@example.com',
    RELAY_SIG_WEBSITE_LABEL: 'example.com',
    RELAY_SIG_WEBSITE_URL: 'https://example.com',
    RELAY_SIG_FOOTER: 'example.com',
    ...extraEnv,
  }));
}

test('renderPortfolioEmail escapes HTML and strips unsafe CTA URLs', () => {
  const { html, text } = renderPortfolioEmail({
    badge: '<script>x</script>',
    title: 'Hello <b>World</b>',
    paragraphs: ['Line & "quote"'],
    bullets: ['Item <img src=x>'],
    ctaLabel: 'Click',
    ctaUrl: 'javascript:alert(1)',
    signature: {
      name: 'Sender Name',
      email: 'sender@example.com',
      websiteUrl: 'https://example.com',
    },
  });

  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;b&gt;World&lt;\/b&gt;/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /sender@example\.com/);
  assert.match(text, /Hello <b>World<\/b>/);
});

test('POST /api/email rejects unauthorized, CRLF injection, and missing paragraphs', async () => {
  const app = makeApp();

  const unauth = await app.request('http://localhost/api/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subject: 'Hi', paragraphs: ['Test'] }),
  });
  assert.equal(unauth.status, 401);

  const crlf = await app.request('http://localhost/api/email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-relay-secret': 'test-secret-123',
    },
    body: JSON.stringify({
      to: 'test@example.com\r\nBcc: evil@example.com',
      subject: 'Hi',
      paragraphs: ['Test'],
    }),
  });
  assert.equal(crlf.status, 400);

  const noBody = await app.request('http://localhost/api/email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-relay-secret': 'test-secret-123',
    },
    body: JSON.stringify({ to: 'test@example.com', subject: 'Hi', paragraphs: [] }),
  });
  assert.equal(noBody.status, 400);
});

test('POST /api/email dryRun returns rendered HTML with env signature and enforces allowlist', async () => {
  const app = makeApp({ RELAY_ALLOWED_RECIPIENTS: 'recipient@example.com' });

  const blocked = await app.request('http://localhost/api/email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-relay-secret': 'test-secret-123',
    },
    body: JSON.stringify({
      to: 'other@example.com',
      subject: 'Hello',
      paragraphs: ['Body'],
      dryRun: true,
    }),
  });
  assert.equal(blocked.status, 403);

  const ok = await app.request('http://localhost/api/email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-relay-secret': 'test-secret-123',
    },
    body: JSON.stringify({
      to: 'recipient@example.com',
      subject: 'Relay test',
      title: 'Test email',
      paragraphs: ['This is a test.'],
      codeBlock: 'License: MIT',
      ctaLabel: 'visit site',
      ctaUrl: 'https://example.com',
      dryRun: true,
    }),
  });
  assert.equal(ok.status, 200);
  const data = await ok.json();
  assert.equal(data.ok, true);
  assert.equal(data.dryRun, true);
  assert.equal(data.id, 'dry-run');
  assert.match(data.html, /Sender Name/);
  assert.match(data.html, /https:\/\/example\.com/);
});

test('renderCommonEmail always renders dark theme, supports meta rows, bidi/control stripping, and env signature', () => {
  const sig = getSignatureFromEnv({
    RELAY_SIG_NAME: 'Ada Lovelace',
    RELAY_SIG_ROLE: 'Mathematician',
    RELAY_SIG_EMAIL: 'ada@example.com',
    RELAY_SIG_ICON_URL: 'https://example.com/favicon.ico',
  });
  const { html, text } = renderCommonEmail({
    badge: 'release\u202E',
    preheader: 'Release notes',
    greeting: 'Hi team,',
    title: 'v2.0\u0007 Live',
    paragraphs: ['Line one\nLine two'],
    meta: [{ label: 'Repo', value: 'relay<script>' }],
    appearance: 'light',
    signature: sig,
    includeSignature: true,
  });

  assert.match(html, /#111113/);
  assert.match(html, /https:\/\/example\.com\/favicon\.ico/);
  assert.doesNotMatch(html, /#f5f4f0/);
  assert.match(html, /Hi team,/);
  assert.match(html, /Line one<br \/>Line two/);
  assert.match(html, /relay&lt;script&gt;/);
  assert.doesNotMatch(html, /\u202E|\u0007/);
  assert.match(html, /Ada Lovelace/);
  assert.match(text, /Mathematician/);

  const noSig = renderCommonEmail({
    title: 'Plain',
    paragraphs: ['Only body'],
    includeSignature: false,
  });
  assert.doesNotMatch(noSig.text, /Automated Notifications/);
});

test('POST /api/preview renders alert, daily_digest, and webhook with unified theme and env signature', async () => {
  const app = makeApp();
  const cases = [
    { event_type: 'alert', payload: { severity: 'warn', title: 'Alert check', message: 'Disk 85%' } },
    { event_type: 'daily_digest', payload: { title: 'Daily', items: [{ title: 'Item 1', url: 'https://example.com' }] } },
    { event_type: 'custom_hook', payload: { title: 'Deploy', message: 'Done' } },
  ];

  for (const payload of cases) {
    const res = await app.request('http://localhost/api/preview', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-relay-secret': 'test-secret-123',
      },
      body: JSON.stringify(payload),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.match(data.html, /Sender Name/);
    assert.match(data.html, /sender@example\.com/);
    assert.match(data.html, /#111113/);
  }
});

test('POST /api/events enforces recipient validation and RELAY_ALLOWED_RECIPIENTS', async () => {
  const app = makeApp({
    RELAY_ALLOWED_RECIPIENTS: 'recipient@example.com',
    DRY_RUN: 'true',
  });

  const crlfRes = await app.request('http://localhost/api/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-relay-secret': 'test-secret-123' },
    body: JSON.stringify({
      event_type: 'alert',
      payload: { title: 'Test', to: 'ok@example.com\r\nBcc: evil@example.com' },
    }),
  });
  assert.equal(crlfRes.status, 400);

  const blockedTo = await app.request('http://localhost/api/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-relay-secret': 'test-secret-123' },
    body: JSON.stringify({
      event_type: 'alert',
      payload: { title: 'Test', to: 'outsider@example.com' },
    }),
  });
  assert.equal(blockedTo.status, 403);

  const blockedBcc = await app.request('http://localhost/api/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-relay-secret': 'test-secret-123' },
    body: JSON.stringify({
      event_type: 'alert',
      payload: { title: 'Test', bcc: 'outsider@example.com' },
    }),
  });
  assert.equal(blockedBcc.status, 403);

  const okRes = await app.request('http://localhost/api/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-relay-secret': 'test-secret-123' },
    body: JSON.stringify({
      event_type: 'alert',
      payload: { title: 'Allowed', to: 'recipient@example.com' },
    }),
  });
  assert.equal(okRes.status, 200);
});

test('secretsMatch handles mismatched lengths safely and Vercel adapter rejects >1MB & malformed host headers', async () => {
  assert.equal(secretsMatch('short', 'much-longer-secret'), false);
  assert.equal(secretsMatch('exact-secret', 'exact-secret'), true);

  // Oversized body (> 1 MB) returns 413
  const bigChunk = Buffer.alloc(1024 * 1024 + 64, 'a');
  const oversizedReq = {
    method: 'POST',
    url: '/api/events',
    headers: { 'x-forwarded-host': 'bad host!!', 'x-forwarded-proto': 'javascript' },
    async *[Symbol.asyncIterator]() {
      yield bigChunk;
    },
  };
  let statusCode = 0;
  let endPayload = '';
  const mockRes = {
    setHeader() {},
    set statusCode(code) { statusCode = code; },
    get statusCode() { return statusCode; },
    end(buf) { endPayload = buf.toString(); },
  };
  await vercelHandler(oversizedReq, mockRes);
  assert.equal(statusCode, 413);
  assert.match(endPayload, /Payload too large/);
});
