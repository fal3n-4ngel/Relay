import { pathToFileURL } from 'node:url';
import { routeEvent } from './handlers/index.mjs';
import { sendEmail } from './resend.mjs';
import { enforceAllowedRecipients, parseValidatedRecipients } from './security.mjs';

function sanitizeTagValue(value) {
  return String(value || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 256);
}

/**
 * Parse raw JSON payload safely.
 */
export function parsePayload(raw) {
  if (!raw || typeof raw !== 'string') return {};
  const trimmed = raw.trim();
  if (!trimmed) return {};
  const parsed = JSON.parse(trimmed);
  return parsed && typeof parsed === 'object' ? parsed : {};
}

/**
 * Process an event and dispatch an email via Resend if a handler returns a message.
 */
export async function processEvent({
  eventType,
  payload = {},
  env = process.env,
}) {
  const safePayload = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  const email = routeEvent(eventType, safePayload, env);
  if (!email) {
    console.log(`Event "${eventType}" handled with no email to send.`);
    return { skipped: true };
  }

  const dryRun = env.DRY_RUN === 'true' || env.DRY_RUN === '1';
  const from = email.from || env.RESEND_FROM || 'relay <onboarding@resend.dev>';
  const toList = parseValidatedRecipients(email.to || env.RESEND_TO, 'to');
  const ccList = parseValidatedRecipients(email.cc ?? safePayload.cc, 'cc');
  const bccList = parseValidatedRecipients(email.bcc ?? safePayload.bcc, 'bcc');

  enforceAllowedRecipients(toList, env);
  enforceAllowedRecipients(ccList, env);
  enforceAllowedRecipients(bccList, env);

  const tags = (email.tags || []).map((t) => ({
    name: sanitizeTagValue(t.name),
    value: sanitizeTagValue(t.value),
  }));

  const result = await sendEmail({
    apiKey: env.RESEND_API_KEY,
    from,
    to: toList,
    cc: ccList,
    bcc: bccList,
    subject: email.subject,
    html: email.html,
    text: email.text,
    replyTo: email.replyTo || env.RESEND_REPLY_TO,
    tags,
    idempotencyKey: email.idempotencyKey ?? safePayload.idempotencyKey,
    dryRun,
  });

  console.log(`Processed "${eventType}" -> email id: ${result.id}`);
  return result;
}

async function main() {
  const eventType = process.env.EVENT_TYPE || process.argv[2] || 'alert';
  const rawPayload = process.env.EVENT_PAYLOAD || process.argv[3] || '{}';
  const payload = parsePayload(rawPayload);

  await processEvent({ eventType, payload, env: process.env });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
