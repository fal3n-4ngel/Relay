import { escapeHtml, renderLayout, renderMetaTable } from '../templates.mjs';

/**
 * Fallback handler for any custom external app event (e.g. `user_signup`, `payment_received`, `deploy`).
 * Renders the event type, optional message, and all payload fields cleanly.
 */
export function handleWebhook(eventType, payload = {}) {
  const source = payload.source || 'external';
  const title = payload.subject || payload.title || `Event: ${eventType}`;
  const message = payload.message || '';

  const { subject: _s, title: _t, message: _m, to: _to, source: _src, ...rest } = payload;

  const messageHtml = message
    ? `<p style="margin:0 0 12px;white-space:pre-wrap;">${escapeHtml(message)}</p>`
    : '';

  const html = renderLayout({
    badge: `${eventType} · ${source}`,
    jpLabel: '信号',
    title,
    bodyHtml: `${messageHtml}${renderMetaTable(rest)}`,
    footer: `relay · ${eventType} · ${new Date().toISOString()}`,
  });

  const text = `${title}\n\n${message ? `${message}\n\n` : ''}${Object.keys(rest).length ? JSON.stringify(rest, null, 2) : ''}`.trim();

  return {
    to: payload.to,
    subject: `[relay] ${title}`,
    html,
    text,
    tags: [{ name: 'event_type', value: eventType }],
  };
}
