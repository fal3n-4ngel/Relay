import {
  escapeHtml,
  renderButton,
  renderCard,
  renderLayout,
  renderMetaTable,
  THEMES,
} from '../templates.mjs';

const SEVERITY_THEMES = {
  CRITICAL: THEMES.red,
  ERROR: THEMES.red,
  WARNING: THEMES.amber,
  WARN: THEMES.amber,
  INFO: THEMES.green,
};

/**
 * Handler for `alert` (or `error`, `uptime_down`) events.
 * Expected payload: { title, message, severity?, source?, url?, meta? }
 */
export function handleAlert(eventType, payload = {}) {
  const severity = String(payload.severity || (eventType === 'error' ? 'critical' : 'info')).toUpperCase();
  const source = payload.source || 'relay';
  const title = payload.title || `Alert from ${source}`;
  const message = payload.message || 'No details provided.';
  const theme = SEVERITY_THEMES[severity] || THEMES.green;

  const buttonHtml = payload.url ? renderButton('View details', payload.url, theme) : '';

  const cardHtml = renderCard({
    pill: `${severity} · ${source}`,
    bodyHtml: `<p style="margin:0;white-space:pre-wrap;color:#1f2328;">${escapeHtml(message)}</p>${renderMetaTable(payload.meta)}${buttonHtml}`,
    theme,
  });

  const html = renderLayout({
    badge: `${severity} · ${source}`,
    title,
    cardsHtml: cardHtml,
    footer: `relay · ${eventType} · ${new Date().toISOString()}`,
    theme,
  });

  const text = `[${severity}] ${title}\n\n${message}${payload.url ? `\n\nLink: ${payload.url}` : ''}`;

  return {
    to: payload.to,
    subject: `[${severity}] ${title}`,
    html,
    text,
    tags: [
      { name: 'event_type', value: eventType },
      { name: 'severity', value: severity.toLowerCase() },
    ],
  };
}
