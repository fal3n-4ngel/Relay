import { handleAlert } from './alert.mjs';
import { handleDigest } from './digest.mjs';
import { handleWebhook } from './webhook.mjs';

const HANDLERS = {
  alert: handleAlert,
  error: handleAlert,
  uptime_down: handleAlert,
  digest: handleDigest,
  daily_digest: handleDigest,
  weekly_digest: handleDigest,
  job_digest: handleDigest,
};

/**
 * Resolve an event_type to its handler, falling back to the generic webhook handler.
 * Returns null if the handler explicitly opts out of sending an email.
 */
export function routeEvent(eventType, payload, env = process.env) {
  const normalized = String(eventType || 'webhook').trim().toLowerCase();
  const handler = HANDLERS[normalized] || handleWebhook;
  return handler(normalized, payload, env);
}
