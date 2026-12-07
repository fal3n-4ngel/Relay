import { escapeHtml, renderLayout, renderMetaTable } from '../templates.mjs';

const SEVERITY_ACCENTS = {
  CRITICAL: '#8c4a4a',
  ERROR: '#8c4a4a',
  WARNING: '#7a6845',
  WARN: '#7a6845',
  INFO: '#3b5263',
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
  const accent = SEVERITY_ACCENTS[severity] || '#3b5263';

  const linkHtml = payload.url
    ? `<p style="margin:20px 0 0;"><a href="${escapeHtml(payload.url)}" style="color:#3b5263;text-decoration:none;font-size:13px;font-weight:500;border-bottom:1px solid #b8c4cc;padding-bottom:1px;">View details &rarr;</a></p>`
    : '';

  const html = renderLayout({
    badge: `${severity} · ${source}`,
    title,
    bodyHtml: `<p style="margin:0;white-space:pre-wrap;">${escapeHtml(message)}</p>${linkHtml}${renderMetaTable(payload.meta)}`,
    footer: `relay · ${eventType} · ${new Date().toISOString()}`,
    accent,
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
