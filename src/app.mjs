import { timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { processEvent, parsePayload } from './process.mjs';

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

export function createApp(getEnv = () => process.env) {
  const app = new Hono();

  const healthHandler = (c) =>
    c.json({ ok: true, service: 'relay', timestamp: new Date().toISOString() });

  app.get('/', healthHandler);
  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  const eventHandler = async (c) => {
    const env = typeof getEnv === 'function' ? getEnv() : getEnv;
    const expectedSecret = env.RELAY_SECRET;

    if (!expectedSecret) {
      return c.json({ ok: false, error: 'Server missing RELAY_SECRET' }, 500);
    }

    const token = extractToken(c);
    if (!secretsMatch(token, expectedSecret)) {
      return c.json({ ok: false, error: 'Unauthorized' }, 401);
    }

    let body;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ ok: false, error: 'Invalid JSON body' }, 400);
    }

    const eventType = body?.event_type || body?.eventType;
    if (!eventType || typeof eventType !== 'string') {
      return c.json({ ok: false, error: 'Missing event_type' }, 400);
    }

    let payload = body?.payload ?? {};
    if (typeof payload === 'string') {
      try {
        payload = parsePayload(payload);
      } catch {
        return c.json({ ok: false, error: 'Invalid JSON in payload string' }, 400);
      }
    }

    try {
      const result = await processEvent({ eventType, payload, env });
      return c.json({ ok: true, event_type: eventType, id: result.id ?? null, skipped: !!result.skipped });
    } catch (err) {
      console.error('Event processing failed:', err);
      return c.json({ ok: false, error: err?.message || 'Failed to process event' }, 502);
    }
  };

  app.post('/events', eventHandler);
  app.post('/api/events', eventHandler);

  return app;
}

export default createApp();
