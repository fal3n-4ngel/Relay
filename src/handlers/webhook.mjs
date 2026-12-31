import {
  escapeHtml,
  getSignatureFromEnv,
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
export function handleWebhook(eventType, payload = {}, env = process.env) {
  const source = payload.source || 'external';
  const title = payload.subject || payload.title || `Event: ${eventType}`;
  const message = payload.message || '';

  const { subject: _s, title: _t, message: _m, to: _to, source: _src, url: _url, ...rest } = payload;

  const messageHtml = message
    ? `<p style="margin:0;white-space:pre-wrap;color:#e4e4e7;">${escapeHtml(message)}</p>`
    : '';
  const buttonHtml = payload.url ? renderButton('View details', payload.url, THEMES.green) : '';

  const cardHtml = renderCard({
    pill: `${eventType} · ${source}`,
    bodyHtml: `${messageHtml}${renderMetaTable(rest)}${buttonHtml}`,
    theme: THEMES.green,
  });

  const signature = getSignatureFromEnv(env);
  const html = renderLayout({
    badge: `${eventType} · ${source}`,
    title,
    cardsHtml: cardHtml,
    footer: signature.footer || `relay · ${eventType} · ${new Date().toISOString()}`,
    theme: THEMES.green,
    signature,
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
