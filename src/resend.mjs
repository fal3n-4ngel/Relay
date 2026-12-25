const RESEND_API_URL = 'https://api.resend.com/emails';
const DEFAULT_TIMEOUT_MS = 10_000;
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

function normalizeRecipients(value) {
  if (!value) return undefined;
  const list = Array.isArray(value)
    ? value.map((s) => String(s).trim()).filter(Boolean)
    : String(value).split(',').map((s) => s.trim()).filter(Boolean);
  return list.length > 0 ? list : undefined;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeHeaderValue(value) {
  return String(value).replace(/[^\x20-\x7E]/g, '-').slice(0, 256);
}

/**
 * Send an email using the Resend REST API.
 * Retries transient 429/5xx failures once with a short backoff.
 * When DRY_RUN=true (or in tests without an API key), logs the payload instead of sending.
 */
export async function sendEmail({
  apiKey,
  from,
  to,
  cc,
  bcc,
  subject,
  html,
  text,
  replyTo,
  tags,
  idempotencyKey,
  dryRun = false,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxRetries = 1,
  fetchFn = fetch,
}) {
  if (!from) throw new Error('Missing RESEND_FROM (sender address)');
  const toList = normalizeRecipients(to);
  if (!toList) {
    throw new Error('Missing RESEND_TO (recipient address)');
  }
  if (!subject) throw new Error('Missing email subject');

  const ccList = normalizeRecipients(cc);
  const bccList = normalizeRecipients(bcc);

  const body = {
    from,
    to: toList,
    ...(ccList ? { cc: ccList } : {}),
    ...(bccList ? { bcc: bccList } : {}),
    subject,
    ...(html ? { html } : {}),
    ...(text ? { text } : {}),
    ...(replyTo ? { reply_to: replyTo } : {}),
    ...(tags?.length ? { tags } : {}),
  };

  if (dryRun) {
    console.log('[DRY_RUN] Would send email via Resend:', JSON.stringify({ ...body, html: html ? '<html omitted>' : undefined }, null, 2));
    return { id: 'dry-run', dryRun: true, body };
  }

  if (!apiKey) throw new Error('Missing RESEND_API_KEY');

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    ...(idempotencyKey ? { 'Idempotency-Key': sanitizeHeaderValue(idempotencyKey) } : {}),
  };

  let lastErr;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetchFn(RESEND_API_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        return data;
      }

      const err = new Error(`Resend API error (${res.status}): ${JSON.stringify(data)}`);
      if (!RETRYABLE_STATUSES.has(res.status) || attempt === maxRetries) {
        throw err;
      }
      lastErr = err;
    } catch (err) {
      lastErr = err;
      if (attempt === maxRetries || (err?.message?.startsWith('Resend API error') && !RETRYABLE_STATUSES.has(Number(err.message.match(/\((\d+)\)/)?.[1])))) {
        throw err;
      }
    }

    await sleep(300 * (attempt + 1));
  }

  throw lastErr;
}
