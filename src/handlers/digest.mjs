import { escapeHtml, renderLayout } from '../templates.mjs';

/**
 * Handler for `daily_digest` (or `digest`) events.
 * Expected payload: { title?, date?, summary?, items?: Array<{ title, body?, url? }> }
 */
export function handleDigest(eventType, payload = {}) {
  const date = payload.date || new Date().toISOString().slice(0, 10);
  const title = payload.title || `Daily Digest — ${date}`;
  const items = Array.isArray(payload.items) ? payload.items : [];

  const itemsHtml = items.length
    ? `<ul style="margin:12px 0 0;padding-left:20px;">${items
        .map((item) => {
          const itemTitle = escapeHtml(item.title || 'Update');
          const linked = item.url
            ? `<a href="${escapeHtml(item.url)}" style="color:#0969da;text-decoration:none;font-weight:600;">${itemTitle}</a>`
            : `<strong>${itemTitle}</strong>`;
          const body = item.body ? `<div style="color:#57606a;margin-top:2px;">${escapeHtml(item.body)}</div>` : '';
          return `<li style="margin-bottom:10px;">${linked}${body}</li>`;
        })
        .join('')}</ul>`
    : '<p style="margin:12px 0 0;color:#57606a;">No items in this digest.</p>';

  const summaryHtml = payload.summary
    ? `<p style="margin:0 0 12px;white-space:pre-wrap;">${escapeHtml(payload.summary)}</p>`
    : '';

  const html = renderLayout({
    badge: `DIGEST · ${date}`,
    title,
    bodyHtml: `${summaryHtml}${itemsHtml}`,
    footer: `Event: ${eventType} · ${new Date().toISOString()}`,
  });

  const itemsText = items
    .map((item) => `- ${item.title || 'Update'}${item.body ? `: ${item.body}` : ''}${item.url ? ` (${item.url})` : ''}`)
    .join('\n');

  const text = `${title}\n\n${payload.summary ? `${payload.summary}\n\n` : ''}${itemsText || 'No items.'}`;

  return {
    to: payload.to,
    subject: title,
    html,
    text,
    tags: [{ name: 'event_type', value: eventType }],
  };
}
