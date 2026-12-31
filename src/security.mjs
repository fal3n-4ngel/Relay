import { createHash, timingSafeEqual } from 'node:crypto';

const EMAIL_REGEX = /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']+$/;

export function isSafeSingleEmail(value) {
  if (typeof value !== 'string') return false;
  if (/[\r\n]/.test(value)) return false;
  const trimmed = value.trim();
  return trimmed.length <= 254 && EMAIL_REGEX.test(trimmed);
}

/**
 * Normalize and validate a single email, comma-separated string, or array of emails.
 * Throws an Error with `statusCode = 400` if any entry is malformed or contains CRLF.
 */
export function parseValidatedRecipients(raw, fieldName = 'to') {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const items = Array.isArray(raw)
    ? raw.map((s) => String(s ?? '').trim()).filter(Boolean)
    : String(raw).split(',').map((s) => s.trim()).filter(Boolean);

  if (items.length === 0) return undefined;

  for (const addr of items) {
    if (!isSafeSingleEmail(addr)) {
      const err = new Error(`Invalid ${fieldName} email address`);
      err.statusCode = 400;
      throw err;
    }
  }
  return items;
}

/**
 * Enforce RELAY_ALLOWED_RECIPIENTS (comma-separated) when configured.
 * Throws an Error with `statusCode = 403` if any address is not allowlisted.
 */
export function enforceAllowedRecipients(recipients, env = process.env) {
  if (!recipients || !env?.RELAY_ALLOWED_RECIPIENTS) return;
  const allowed = new Set(
    String(env.RELAY_ALLOWED_RECIPIENTS)
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  if (allowed.size === 0) return;

  for (const addr of recipients) {
    if (!allowed.has(addr.toLowerCase())) {
      const err = new Error('Recipient not in RELAY_ALLOWED_RECIPIENTS');
      err.statusCode = 403;
      throw err;
    }
  }
}

/**
 * Constant-time secret comparison using SHA-256 digests so secret length is never leaked.
 */
export function secretsMatch(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string' || !provided || !expected) {
    return false;
  }
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

/**
 * Simple in-memory sliding-window rate limiter factory (per app instance).
 */
export function createRateLimiter(maxRequests, windowMs) {
  const timestamps = [];
  return function allow(cost = 1) {
    const now = Date.now();
    while (timestamps.length > 0 && now - timestamps[0] > windowMs) {
      timestamps.shift();
    }
    if (timestamps.length + cost > maxRequests) {
      return false;
    }
    for (let i = 0; i < cost; i++) {
      timestamps.push(now);
    }
    return true;
  };
}
