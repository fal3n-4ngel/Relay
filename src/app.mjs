import { timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { processEvent, parsePayload } from './process.mjs';
import { routeEvent } from './handlers/index.mjs';
import { sendEmail } from './resend.mjs';
import { renderCommonEmail } from './templates.mjs';
import { renderAdminPage } from './admin-ui.mjs';

const MAX_BATCH_SIZE = 25;
const EMAIL_REGEX = /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']+$/;
const CUSTOM_EMAIL_WINDOW_MS = 60 * 60 * 1000;
const CUSTOM_EMAIL_MAX_PER_HOUR = 10;
const customEmailTimestamps = [];

function isSafeSingleEmail(value) {
  if (typeof value !== 'string') return false;
  if (/[\r\n]/.test(value)) return false;
  const trimmed = value.trim();
  return trimmed.length <= 254 && EMAIL_REGEX.test(trimmed);
}

function checkCustomEmailRateLimit() {
  const now = Date.now();
  while (customEmailTimestamps.length > 0 && now - customEmailTimestamps[0] > CUSTOM_EMAIL_WINDOW_MS) {
    customEmailTimestamps.shift();
  }
  if (customEmailTimestamps.length >= CUSTOM_EMAIL_MAX_PER_HOUR) {
    return false;
  }
  customEmailTimestamps.push(now);
  return true;
}

function secretsMatch(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function extractToken(c) {
  const headerSecret = c.req.header('x-relay-secret');
  if (headerSecret) return headerSecret.trim();

  const auth = c.req.header('authorization');
  if (auth && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

function normalizeEventInput(item) {
  const eventType = item?.event_type || item?.eventType;
  if (!eventType || typeof eventType !== 'string') {
    return { error: 'Missing event_type' };
  }

  let payload = item?.payload ?? {};
  if (typeof payload === 'string') {
    try {
      payload = parsePayload(payload);
    } catch {
      return { error: 'Invalid JSON in payload string' };
    }
  } else if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    payload = {};
  }

  return { eventType: eventType.trim(), payload };
}

async function authorizeAndParseJson(c, getEnv) {
  const env = typeof getEnv === 'function' ? getEnv() : getEnv;
  const expectedSecret = env.RELAY_SECRET;

  if (!expectedSecret) {
    return { response: c.json({ ok: false, error: 'Server missing RELAY_SECRET' }, 500) };
  }

  const token = extractToken(c);
  if (!secretsMatch(token, expectedSecret)) {
    return { response: c.json({ ok: false, error: 'Unauthorized' }, 401) };
  }

  try {
    const body = await c.req.json();
    return { env, body };
  } catch {
    return { response: c.json({ ok: false, error: 'Invalid JSON body' }, 400) };
  }
}

export function createApp(getEnv = () => process.env) {
  const app = new Hono();

  const healthHandler = (c) => {
    const env = typeof getEnv === 'function' ? getEnv() : getEnv;
    return c.json({
      ok: true,
      service: 'relay',
      timestamp: new Date().toISOString(),
      configured: {
        secret: Boolean(env.RELAY_SECRET),
        resend: Boolean(env.RESEND_API_KEY),
        to: Boolean(env.RESEND_TO),
      },
    });
  };

  app.get('/', healthHandler);
  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  const eventHandler = async (c) => {
    const auth = await authorizeAndParseJson(c, getEnv);
    if (auth.response) return auth.response;

    const parsed = normalizeEventInput(auth.body);
    if (parsed.error) {
      return c.json({ ok: false, error: parsed.error }, 400);
    }

    try {
      const result = await processEvent({
        eventType: parsed.eventType,
        payload: parsed.payload,
        env: auth.env,
      });
      return c.json({
        ok: true,
        event_type: parsed.eventType,
        id: result.id ?? null,
        skipped: !!result.skipped,
      });
    } catch (err) {
      console.error('Event processing failed:', err);
      return c.json({ ok: false, error: err?.message || 'Failed to process event' }, 502);
    }
  };

  const previewHandler = async (c) => {
    const auth = await authorizeAndParseJson(c, getEnv);
    if (auth.response) return auth.response;

    const parsed = normalizeEventInput(auth.body);
    if (parsed.error) {
      return c.json({ ok: false, error: parsed.error }, 400);
    }

    const email = routeEvent(parsed.eventType, parsed.payload);
    if (!email) {
      return c.json({ ok: true, event_type: parsed.eventType, skipped: true });
    }

    return c.json({
      ok: true,
      event_type: parsed.eventType,
      skipped: false,
      subject: email.subject,
      html: email.html,
      text: email.text,
      tags: email.tags || [],
    });
  };

  const batchHandler = async (c) => {
    const auth = await authorizeAndParseJson(c, getEnv);
    if (auth.response) return auth.response;

    const events = auth.body?.events;
    if (!Array.isArray(events) || events.length === 0) {
      return c.json({ ok: false, error: 'Missing non-empty events array' }, 400);
    }
    if (events.length > MAX_BATCH_SIZE) {
      return c.json({ ok: false, error: `Batch exceeds max size of ${MAX_BATCH_SIZE}` }, 400);
    }

    const results = await Promise.all(
      events.map(async (item, index) => {
        const parsed = normalizeEventInput(item);
        if (parsed.error) {
          return { index, ok: false, error: parsed.error };
        }
        try {
          const result = await processEvent({
            eventType: parsed.eventType,
            payload: parsed.payload,
            env: auth.env,
          });
          return {
            index,
            ok: true,
            event_type: parsed.eventType,
            id: result.id ?? null,
            skipped: !!result.skipped,
          };
        } catch (err) {
          return { index, ok: false, event_type: parsed.eventType, error: err?.message || 'Failed' };
        }
      })
    );

    const allOk = results.every((r) => r.ok);
    return c.json({ ok: allOk, results }, allOk ? 200 : 207);
  };

  const customEmailHandler = async (c) => {
    const auth = await authorizeAndParseJson(c, getEnv);
    if (auth.response) return auth.response;

    const { env, body } = auth;
    const rawTo = body?.to ?? env.RESEND_TO;
    if (!isSafeSingleEmail(rawTo)) {
      return c.json({ ok: false, error: 'Invalid or missing single recipient email (to)' }, 400);
    }
    const to = rawTo.trim();

    if (env.RELAY_ALLOWED_RECIPIENTS) {
      const allowed = new Set(
        String(env.RELAY_ALLOWED_RECIPIENTS)
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      );
      if (!allowed.has(to.toLowerCase())) {
        return c.json({ ok: false, error: 'Recipient not in RELAY_ALLOWED_RECIPIENTS' }, 403);
      }
    }

    const rawSubject = typeof body?.subject === 'string' ? body.subject.replace(/[\r\n]+/g, ' ').trim() : '';
    if (!rawSubject || rawSubject.length > 200) {
      return c.json({ ok: false, error: 'Invalid or missing subject (1-200 chars)' }, 400);
    }

    const title = typeof body?.title === 'string' ? body.title.trim() : rawSubject;
    const paragraphs = Array.isArray(body?.paragraphs)
      ? body.paragraphs.map((p) => String(p ?? '').trim()).filter(Boolean).slice(0, 12)
      : [];
    if (paragraphs.length === 0) {
      return c.json({ ok: false, error: 'Missing non-empty paragraphs array' }, 400);
    }

    const bullets = Array.isArray(body?.bullets)
      ? body.bullets.map((b) => String(b ?? '').trim()).filter(Boolean).slice(0, 10)
      : [];

    const replyTo = body?.replyTo;
    if (replyTo !== undefined && !isSafeSingleEmail(replyTo)) {
      return c.json({ ok: false, error: 'Invalid replyTo email' }, 400);
    }

    const dryRun = Boolean(body?.dryRun) || env.DRY_RUN === 'true' || env.DRY_RUN === '1';
    if (!dryRun && !checkCustomEmailRateLimit()) {
      return c.json({ ok: false, error: 'Hourly custom email rate limit exceeded' }, 429);
    }

    const { html, text } = renderCommonEmail({
      badge: typeof body?.badge === 'string' ? body.badge.trim().slice(0, 32) : 'note',
      preheader: typeof body?.preheader === 'string' ? body.preheader.trim().slice(0, 160) : '',
      greeting: typeof body?.greeting === 'string' ? body.greeting.trim().slice(0, 120) : '',
      title: title.slice(0, 200),
      paragraphs,
      bullets,
      meta: Array.isArray(body?.meta) ? body.meta.slice(0, 20) : [],
      codeBlock: typeof body?.codeBlock === 'string' ? body.codeBlock.trim().slice(0, 2000) : '',
      ctaLabel: typeof body?.ctaLabel === 'string' ? body.ctaLabel.trim().slice(0, 60) : '',
      ctaUrl: typeof body?.ctaUrl === 'string' ? body.ctaUrl.trim() : '',
      includeSignature: body?.includeSignature !== false,
      appearance: body?.appearance === 'light' ? 'light' : 'dark',
    });

    try {
      const result = await sendEmail({
        apiKey: env.RESEND_API_KEY,
        from: env.RESEND_FROM || 'Adithya Krishnan <hello@adithyakrishnan.com>',
        to,
        replyTo: replyTo ? replyTo.trim() : 'hello@adithyakrishnan.com',
        subject: rawSubject,
        html,
        text,
        tags: [{ name: 'source', value: 'relay_custom_email' }],
        dryRun,
      });

      return c.json({
        ok: true,
        dryRun,
        id: result.id ?? null,
        to,
        subject: rawSubject,
        ...(dryRun ? { html, text } : {}),
      });
    } catch (err) {
      return c.json({ ok: false, error: err?.message || 'Failed to send email' }, 500);
    }
  };

  const adminHandler = (c) => {
    c.header('Cache-Control', 'no-store');
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Frame-Options', 'DENY');
    c.header('Referrer-Policy', 'no-referrer');
    c.header(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-src 'self';"
    );
    return c.html(renderAdminPage());
  };

  app.get('/admin', adminHandler);
  app.get('/api/admin', adminHandler);
  app.post('/events', eventHandler);
  app.post('/api/events', eventHandler);
  app.post('/events/batch', batchHandler);
  app.post('/api/events/batch', batchHandler);
  app.post('/preview', previewHandler);
  app.post('/api/preview', previewHandler);
  app.post('/email', customEmailHandler);
  app.post('/api/email', customEmailHandler);

  return app;
}

export default createApp();
