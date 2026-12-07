import test from 'node:test';
import assert from 'node:assert/strict';
import { processEvent, parsePayload } from '../src/process.mjs';
import { routeEvent } from '../src/handlers/index.mjs';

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
