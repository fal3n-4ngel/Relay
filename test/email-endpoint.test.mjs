import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.mjs';
import { renderPortfolioEmail } from '../src/templates.mjs';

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
