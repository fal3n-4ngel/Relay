import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';
import { renderCommonEmail, renderPortfolioEmail } from '../src/templates.mjs';

function makeApp(extraEnv = {}) {
  return createApp(() => ({
    RELAY_SECRET: 'test-secret-123',
    RESEND_FROM: 'Adithya Krishnan <hello@adithyakrishnan.com>',
    RESEND_TO: 'hello@adithyakrishnan.com',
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
  });

  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;b&gt;World&lt;\/b&gt;/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /hello@adithyakrishnan\.com/);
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

test('POST /api/email dryRun returns rendered portfolio HTML and enforces allowlist', async () => {
  const app = makeApp({ RELAY_ALLOWED_RECIPIENTS: 'hello@adithyakrishnan.com' });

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
      to: 'hello@adithyakrishnan.com',
      subject: 'Portfolio test',
      title: 'Test email',
      paragraphs: ['This is a test.'],
      codeBlock: 'Copyright (c) 2026 fal3n-4ngel\nLicense: MIT',
      ctaLabel: 'visit site',
      ctaUrl: 'https://www.adithyakrishnan.com',
      dryRun: true,
    }),
  });
  assert.equal(ok.status, 200);
  const data = await ok.json();
  assert.equal(data.ok, true);
  assert.equal(data.dryRun, true);
  assert.equal(data.id, 'dry-run');
  assert.match(data.html, /Adithya Krishnan/);
  assert.match(data.html, /https:\/\/www\.adithyakrishnan\.com/);
});

test('renderCommonEmail supports light theme, meta rows, bidi/control stripping, and optional signature', () => {
  const { html, text } = renderCommonEmail({
    badge: 'release\u202E',
    preheader: 'Release notes',
    greeting: 'Hi team,',
    title: 'v2.0\u0007 Live',
    paragraphs: ['Line one\nLine two'],
    meta: [{ label: 'Repo', value: 'relay<script>' }],
    appearance: 'light',
    includeSignature: true,
  });

  assert.match(html, /#f5f4f0/);
  assert.match(html, /Hi team,/);
  assert.match(html, /Line one<br \/>Line two/);
  assert.match(html, /relay&lt;script&gt;/);
  assert.doesNotMatch(html, /\u202E|\u0007/);
  assert.match(html, /Adithya Krishnan/);
  assert.match(text, /Software Engineer · Open Source/);

  const noSig = renderCommonEmail({
    title: 'Plain',
    paragraphs: ['Only body'],
    includeSignature: false,
  });
  assert.doesNotMatch(noSig.text, /Software Engineer/);
});

test('GET /admin and /api/admin serve Admin UI with security headers and no leaked secrets', async () => {
  const app = makeApp({ RESEND_API_KEY: 're_super_secret_key_999' });

  for (const path of ['/admin', '/api/admin']) {
    const res = await app.request(`http://localhost${path}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    const html = await res.text();
    assert.match(html, /relay admin/);
    assert.match(html, /sandbox=""/);
    assert.doesNotMatch(html, /test-secret-123/);
    assert.doesNotMatch(html, /re_super_secret_key_999/);
  }
});

test('POST /api/preview renders alert, daily_digest, and webhook with portfolio theme and signature', async () => {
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
    assert.match(data.html, /Adithya Krishnan/);
    assert.match(data.html, /hello@adithyakrishnan\.com/);
    assert.match(data.html, /#0a0a0a/);
  }
});
