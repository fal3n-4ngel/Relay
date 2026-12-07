import { escapeHtml, renderLayout, renderMetaTable } from '../templates.mjs';

const SEVERITY_ACCENTS = {
  CRITICAL: '#9e3237',
  ERROR: '#9e3237',
  WARNING: '#a36a35',
  WARN: '#a36a35',
  INFO: '#b1454a',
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
  const accent = SEVERITY_ACCENTS[severity] || '#b1454a';

  const linkHtml = payload.url
    ? `<p style="margin:22px 0 0;"><a href="${escapeHtml(payload.url)}" style="display:inline-block;padding:10px 20px;background:#121212;color:#ffffff;text-decoration:none;font-size:12.5px;font-weight:500;letter-spacing:0.04em;border-radius:999px;">View details &rarr;</a></p>`
    : '';

  const html = renderLayout({
    badge: `${severity} · ${source}`,
    jpLabel: '警報',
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
