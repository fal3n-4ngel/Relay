import { timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { processEvent, parsePayload } from './process.mjs';
import { routeEvent } from './handlers/index.mjs';

const MAX_BATCH_SIZE = 25;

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

  app.post('/events', eventHandler);
  app.post('/api/events', eventHandler);
  app.post('/events/batch', batchHandler);
  app.post('/api/events/batch', batchHandler);
  app.post('/preview', previewHandler);
  app.post('/api/preview', previewHandler);

  return app;
}

export default createApp();
