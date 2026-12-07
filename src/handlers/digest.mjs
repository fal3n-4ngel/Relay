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
    ? `<div style="margin-top:8px;">${items
        .map((item) => {
          const itemTitle = escapeHtml(item.title || 'Update');
          const linked = item.url
            ? `<a href="${escapeHtml(item.url)}" style="color:#3b5263;text-decoration:none;font-weight:500;border-bottom:1px solid #c9d2d8;">${itemTitle}</a>`
            : `<span style="font-weight:500;color:#1e2421;">${itemTitle}</span>`;
          const body = item.body ? `<div style="color:#68706c;font-size:13px;margin-top:4px;">${escapeHtml(item.body)}</div>` : '';
          return `<div style="padding:12px 0;border-bottom:1px solid #eef0ee;">${linked}${body}</div>`;
        })
        .join('')}</div>`
    : '<p style="margin:12px 0 0;color:#68706c;">No items in this digest.</p>';

  const summaryHtml = payload.summary
    ? `<p style="margin:0 0 16px;white-space:pre-wrap;">${escapeHtml(payload.summary)}</p>`
    : '';

  const html = renderLayout({
    badge: `DIGEST · ${date}`,
    title,
    bodyHtml: `${summaryHtml}${itemsHtml}`,
    footer: `relay · ${eventType} · ${new Date().toISOString()}`,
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
