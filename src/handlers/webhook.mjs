import {
  escapeHtml,
  renderButton,
  renderCard,
  renderLayout,
  renderMetaTable,
  THEMES,
} from '../templates.mjs';

/**
 * Fallback handler for any custom external app event (e.g. `user_signup`, `payment_received`, `deploy`).
 * Renders the event type, optional message, and all payload fields cleanly.
 */
export function handleWebhook(eventType, payload = {}) {
  const source = payload.source || 'external';
  const title = payload.subject || payload.title || `Event: ${eventType}`;
  const message = payload.message || '';

  const { subject: _s, title: _t, message: _m, to: _to, source: _src, url: _url, ...rest } = payload;

  const messageHtml = message
    ? `<p style="margin:0;white-space:pre-wrap;color:#1f2328;">${escapeHtml(message)}</p>`
    : '';
  const buttonHtml = payload.url ? renderButton('View details', payload.url, THEMES.green) : '';

  const cardHtml = renderCard({
    pill: `${eventType} · ${source}`,
    bodyHtml: `${messageHtml}${renderMetaTable(rest)}${buttonHtml}`,
    theme: THEMES.green,
  });

  const html = renderLayout({
    badge: `${eventType} · ${source}`,
    title,
    cardsHtml: cardHtml,
    footer: `relay · ${eventType} · ${new Date().toISOString()}`,
    theme: THEMES.green,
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
