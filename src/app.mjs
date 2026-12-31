import { Hono } from 'hono';
import { processEvent, parsePayload } from './process.mjs';
import { routeEvent } from './handlers/index.mjs';
import { sendEmail } from './resend.mjs';
import { getSignatureFromEnv, renderCommonEmail } from './templates.mjs';
import {
  createRateLimiter,
  enforceAllowedRecipients,
  isSafeSingleEmail,
  parseValidatedRecipients,
  secretsMatch,
} from './security.mjs';

const MAX_BATCH_SIZE = 25;
const ONE_HOUR_MS = 60 * 60 * 1000;
const CUSTOM_EMAIL_MAX_PER_HOUR = 10;
const EVENTS_MAX_PER_HOUR = 120;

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
  const allowCustomEmail = createRateLimiter(CUSTOM_EMAIL_MAX_PER_HOUR, ONE_HOUR_MS);
  const allowEvent = createRateLimiter(EVENTS_MAX_PER_HOUR, ONE_HOUR_MS);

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

    if (!allowEvent(1)) {
      return c.json({ ok: false, error: 'Hourly event rate limit exceeded' }, 429);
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
      if (err?.statusCode === 400 || err?.statusCode === 403) {
        return c.json({ ok: false, error: err.message }, err.statusCode);
      }
      console.error('Event processing failed:', err);
      return c.json({ ok: false, error: 'Failed to process event' }, 502);
    }
  };

  const previewHandler = async (c) => {
    const auth = await authorizeAndParseJson(c, getEnv);
    if (auth.response) return auth.response;

    const parsed = normalizeEventInput(auth.body);
    if (parsed.error) {
      return c.json({ ok: false, error: parsed.error }, 400);
    }

    const email = routeEvent(parsed.eventType, parsed.payload, auth.env);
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
    if (!allowEvent(events.length)) {
      return c.json({ ok: false, error: 'Hourly event rate limit exceeded' }, 429);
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
          const safeError = err?.statusCode === 400 || err?.statusCode === 403 ? err.message : 'Failed to process event';
          if (!err?.statusCode) console.error('Batch event failed:', err);
          return { index, ok: false, event_type: parsed.eventType, error: safeError };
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
    let toList;
    try {
      toList = parseValidatedRecipients(body?.to ?? env.RESEND_TO, 'to');
      if (!toList || toList.length !== 1) {
        return c.json({ ok: false, error: 'Invalid or missing single recipient email (to)' }, 400);
      }
      enforceAllowedRecipients(toList, env);
    } catch (err) {
      return c.json({ ok: false, error: err.message }, err?.statusCode || 400);
    }
    const to = toList[0];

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
    if (!dryRun && !allowCustomEmail(1)) {
      return c.json({ ok: false, error: 'Hourly custom email rate limit exceeded' }, 429);
    }

    const signature = getSignatureFromEnv(env);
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
      signature,
    });

    try {
      const result = await sendEmail({
        apiKey: env.RESEND_API_KEY,
        from: env.RESEND_FROM || 'relay <noreply@example.com>',
        to,
        replyTo: replyTo ? replyTo.trim() : env.RESEND_REPLY_TO || undefined,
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
      console.error('Custom email send failed:', err);
      return c.json({ ok: false, error: 'Failed to send email' }, 500);
    }
  };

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
