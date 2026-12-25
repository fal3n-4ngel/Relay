import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { processEvent, parsePayload } from '../src/process.mjs';
import { routeEvent } from '../src/handlers/index.mjs';
import { createApp } from '../src/app.mjs';
import { sanitizeUrl } from '../src/templates.mjs';
import { sendEmail } from '../src/resend.mjs';
import { getConfiguredSites } from '../src/collectors/sites.mjs';
import { formatSiteCheckPayload } from '../src/collectors/site-check.mjs';
import vercelHandler from '../api/index.mjs';

test('parsePayload handles empty and valid JSON', () => {
  assert.deepEqual(parsePayload(''), {});
  assert.deepEqual(parsePayload(undefined), {});
  assert.deepEqual(parsePayload('{"a":1}'), { a: 1 });
});

test('routeEvent maps alert, daily_digest, and unknown webhook events', () => {
  const alertEmail = routeEvent('alert', {
    title: 'Disk full',
    message: 'Root volume at 95%',
    severity: 'critical',
    source: 'vps-1',
  });
  assert.equal(alertEmail.subject, '[CRITICAL] Disk full');
  assert.match(alertEmail.html, /Root volume at 95%/);

  const digestEmail = routeEvent('daily_digest', {
    date: '2026-12-07',
    items: [{ title: 'Backup succeeded', url: 'https://example.com' }],
  });
  assert.equal(digestEmail.subject, 'Daily Digest — 2026-12-07');
  assert.match(digestEmail.html, /Backup succeeded/);

  const sectionedDigest = routeEvent('daily_digest', {
    date: '2026-12-07',
    title: 'Morning Briefing — 2026-12-07',
    summary: 'All 3 sites operational',
    sections: [
      {
        title: 'Sites & Uptime',
        jpLabel: '稼働状況',
        items: [{ title: 'adithyakrishnan.com', badge: '200 · 80ms', ok: true }],
      },
    ],
  });
  assert.match(sectionedDigest.html, /Sites &amp; Uptime/);
  assert.match(sectionedDigest.html, /adithyakrishnan\.com/);

  const sheetDigest = routeEvent('daily_digest', {
    title: 'SDE 2 Job Digest',
    summary: '10 new openings found',
    items: JSON.stringify([{ title: 'SDE II at Google', body: 'Bengaluru', url: 'https://careers.google.com' }]),
  });
  assert.match(sheetDigest.html, /SDE II at Google/);

  const messageDigest = routeEvent('daily_digest', {
    title: 'Plain Digest',
    message: 'Line 1\nLine 2',
  });
  assert.match(messageDigest.html, /Line 1\nLine 2/);

  const customEmail = routeEvent('user.signup', {
    source: 'my-app',
    email: 'ada@example.com',
    plan: 'pro',
  });
  assert.equal(customEmail.subject, '[relay] Event: user.signup');
  assert.match(customEmail.html, /ada@example\.com/);
});

test('routeEvent escapes HTML in untrusted payloads', () => {
  const email = routeEvent('alert', {
    title: '<script>alert(1)</script>',
    message: '<b>bad</b>',
  });
  assert.doesNotMatch(email.html, /<script>/);
  assert.match(email.html, /&lt;script&gt;/);
});

test('processEvent sends in dryRun mode and sanitizes Resend tags', async () => {
  const res = await processEvent({
    eventType: 'app.deploy.failed',
    payload: { title: 'Deploy failed', message: 'Exit code 1' },
    env: {
      DRY_RUN: 'true',
      RESEND_FROM: 'relay@example.com',
      RESEND_TO: 'me@example.com',
    },
  });

  assert.equal(res.dryRun, true);
  assert.equal(res.body.from, 'relay@example.com');
  assert.deepEqual(res.body.to, ['me@example.com']);
  assert.deepEqual(res.body.tags, [{ name: 'event_type', value: 'app_deploy_failed' }]);
});

test('Hono app serves /health and enforces x-relay-secret on POST /events', async () => {
  const app = createApp(() => ({
    RELAY_SECRET: 'super-secret',
    DRY_RUN: 'true',
    RESEND_FROM: 'relay@example.com',
    RESEND_TO: 'me@example.com',
  }));

  const healthRes = await app.request('/health');
  assert.equal(healthRes.status, 200);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.ok, true);

  const unauthRes = await app.request('/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ event_type: 'alert', payload: { title: 'Hi' } }),
  });
  assert.equal(unauthRes.status, 401);

  const okRes = await app.request('/events', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-relay-secret': 'super-secret',
    },
    body: JSON.stringify({
      event_type: 'alert',
      payload: { title: 'Sheet Ping', message: 'From Apps Script' },
    }),
  });
  assert.equal(okRes.status, 200);
  const okJson = await okRes.json();
  assert.equal(okJson.ok, true);
  assert.equal(okJson.id, 'dry-run');
});

test('Vercel Node handler adapts (req, res) to Hono app.fetch', async () => {
  const req = Readable.from([]);
  req.method = 'GET';
  req.url = '/health';
  req.headers = { host: 'relay.vercel.app', 'x-forwarded-proto': 'https' };

  const headers = {};
  let body = '';
  const res = {
    statusCode: 0,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    end(chunk) {
      body = chunk ? chunk.toString('utf8') : '';
    },
  };

  await vercelHandler(req, res);
  assert.equal(res.statusCode, 200);
  const parsed = JSON.parse(body);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.service, 'relay');
});

test('sanitizeUrl blocks unsafe protocols and allows http/https/mailto', () => {
  assert.equal(sanitizeUrl('https://example.com/path'), 'https://example.com/path');
  assert.equal(sanitizeUrl('http://localhost:3000'), 'http://localhost:3000/');
  assert.equal(sanitizeUrl('mailto:hi@example.com'), 'mailto:hi@example.com');
  assert.equal(sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeUrl('not-a-url'), '');

  const alertWithBadUrl = routeEvent('alert', {
    title: 'Bad link',
    message: 'Check link',
    url: 'javascript:alert(1)',
  });
  assert.doesNotMatch(alertWithBadUrl.html, /javascript:/);

  const digestWithBadUrl = routeEvent('daily_digest', {
    items: [
      'Plain string item',
      { title: 'Safe', url: 'https://example.com' },
      { title: 'Unsafe', url: 'javascript:void(0)' },
    ],
  });
  assert.match(digestWithBadUrl.html, /Plain string item/);
  assert.match(digestWithBadUrl.html, /https:\/\/example\.com/);
  assert.doesNotMatch(digestWithBadUrl.html, /javascript:/);
});

test('handleAlert includes source and meta in plain-text output', () => {
  const email = routeEvent('alert', {
    title: 'High CPU',
    message: 'Load average 8.5',
    severity: 'warning',
    source: 'vps-2',
    meta: { region: 'ap-south-1', cpu: '95%' },
  });
  assert.match(email.text, /\[WARNING\] High CPU \(vps-2\)/);
  assert.match(email.text, /- region: ap-south-1/);
  assert.match(email.text, /- cpu: 95%/);
});

test('site-check collector surfaces SSL warnings and respects RELAY_SITES', () => {
  assert.deepEqual(
    getConfiguredSites({ RELAY_SITES: ' https://a.com , https://b.com ' }),
    ['https://a.com', 'https://b.com']
  );
  assert.ok(getConfiguredSites({}).length >= 1);

  const warningPayload = formatSiteCheckPayload([
    { title: 'a.com', ok: true, sslWarning: true, badge: '200 · 50ms', body: 'Operational · SSL expires in 7d' },
  ]);
  assert.equal(warningPayload.severity, 'warning');
  assert.match(warningPayload.title, /SSL expiring soon/);

  const criticalPayload = formatSiteCheckPayload([
    { title: 'a.com', ok: false, sslWarning: false, badge: 'DOWN', body: 'Timeout' },
  ]);
  assert.equal(criticalPayload.severity, 'critical');
});

test('sendEmail retries transient 5xx responses and sends Idempotency-Key', async () => {
  let calls = 0;
  let capturedHeaders;
  const mockFetch = async (_url, init) => {
    calls++;
    capturedHeaders = init.headers;
    if (calls === 1) {
      return new Response(JSON.stringify({ message: 'try again' }), { status: 503 });
    }
    return new Response(JSON.stringify({ id: 'email_123' }), { status: 200 });
  };

  const res = await sendEmail({
    apiKey: 're_test',
    from: 'relay@example.com',
    to: 'me@example.com',
    subject: 'Test',
    text: 'Hello',
    idempotencyKey: 'sheet-0-r2-Morning Digest — 2026-12-25',
    maxRetries: 1,
    fetchFn: mockFetch,
  });

  assert.equal(calls, 2);
  assert.equal(res.id, 'email_123');
  assert.equal(capturedHeaders['Idempotency-Key'], 'sheet-0-r2-Morning Digest - 2026-12-25');
});

test('Hono app supports /preview, /events/batch, and config flags in /health', async () => {
  const app = createApp(() => ({
    RELAY_SECRET: 'super-secret',
    DRY_RUN: 'true',
    RESEND_API_KEY: 're_123',
    RESEND_FROM: 'relay@example.com',
    RESEND_TO: 'me@example.com',
  }));

  const health = await (await app.request('/health')).json();
  assert.deepEqual(health.configured, { secret: true, resend: true, to: true });

  const previewRes = await app.request('/preview', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer super-secret',
    },
    body: JSON.stringify({
      event_type: 'alert',
      payload: { title: 'Preview Test', message: 'No email sent' },
    }),
  });
  assert.equal(previewRes.status, 200);
  const previewJson = await previewRes.json();
  assert.equal(previewJson.subject, '[INFO] Preview Test');
  assert.match(previewJson.html, /No email sent/);

  const batchRes = await app.request('/events/batch', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-relay-secret': 'super-secret',
    },
    body: JSON.stringify({
      events: [
        { event_type: 'alert', payload: { title: 'One', message: 'First' } },
        { event_type: 'daily_digest', payload: { items: ['Two'] } },
      ],
    }),
  });
  assert.equal(batchRes.status, 200);
  const batchJson = await batchRes.json();
  assert.equal(batchJson.ok, true);
  assert.equal(batchJson.results.length, 2);
  assert.equal(batchJson.results[0].id, 'dry-run');
});

test('job_digest handles fenced JSON, deduplicates utm URLs, and renders job pills', () => {
  const email = routeEvent('job_digest', {
    date: '2026-12-25',
    title: 'Weekly Job Digest — 25-12-2026',
    summary: '10 new SDE 2 openings (6 India · 4 Abroad)',
    sections: '```json\n' + JSON.stringify([
      {
        title: 'India Openings',
        jpLabel: '国内',
        items: [
          {
            title: 'SDE II — Google',
            badge: 'Bengaluru · Hybrid',
            level: 'SDE 2',
            match: '95% match',
            posted: '2d ago',
            body: 'Java, Spring Boot, Kubernetes',
            url: 'https://careers.google.com/jobs/123/?utm_source=gemini',
          },
          {
            title: 'SDE II — Google (Duplicate)',
            badge: 'Bengaluru · Hybrid',
            url: 'https://careers.google.com/jobs/123',
          },
        ],
      },
    ]) + '\n```',
  });

  assert.match(email.html, /求人便り · JOB DIGEST · 2026-12-25/);
  assert.match(email.html, /SDE II — Google/);
  assert.match(email.html, /95% match/);
  assert.match(email.html, /2d ago/);
  assert.doesNotMatch(email.html, /Duplicate/);
});
