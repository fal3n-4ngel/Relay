import { escapeHtml, renderLayout, renderMetaTable } from '../templates.mjs';

/**
 * Handler for `alert` (or `error`, `uptime_down`) events.
 * Expected payload: { title, message, severity?, source?, url?, meta? }
 */
export function handleAlert(eventType, payload = {}) {
  const severity = String(payload.severity || (eventType === 'error' ? 'critical' : 'info')).toUpperCase();
  const source = payload.source || 'relay';
  const title = payload.title || `Alert from ${source}`;
  const message = payload.message || 'No details provided.';

  const linkHtml = payload.url
    ? `<p style="margin:16px 0 0;"><a href="${escapeHtml(payload.url)}" style="color:#0969da;text-decoration:none;font-weight:600;">View details &rarr;</a></p>`
    : '';

  const html = renderLayout({
    badge: `${severity} · ${source}`,
    title,
    bodyHtml: `<p style="margin:0 0 12px;white-space:pre-wrap;">${escapeHtml(message)}</p>${linkHtml}${renderMetaTable(payload.meta)}`,
    footer: `Event: ${eventType} · ${new Date().toISOString()}`,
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
