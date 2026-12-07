const RESEND_API_URL = 'https://api.resend.com/emails';

/**
 * Send an email using the Resend REST API.
 * When DRY_RUN=true (or in tests without an API key), logs the payload instead of sending.
 */
export async function sendEmail({
  apiKey,
  from,
  to,
  subject,
  html,
  text,
  replyTo,
  tags,
  dryRun = false,
}) {
  if (!from) throw new Error('Missing RESEND_FROM (sender address)');
  if (!to || (Array.isArray(to) && to.length === 0)) {
    throw new Error('Missing RESEND_TO (recipient address)');
  }
  if (!subject) throw new Error('Missing email subject');

  const body = {
    from,
    to: Array.isArray(to) ? to : to.split(',').map((s) => s.trim()).filter(Boolean),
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

  const res = await fetch(RESEND_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(`Resend API error (${res.status}): ${JSON.stringify(data)}`);
  }

  return data;
}
