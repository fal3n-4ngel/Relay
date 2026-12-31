import {
  escapeHtml,
  getSignatureFromEnv,
  renderButton,
  renderCard,
  renderLayout,
  renderMetaTable,
  THEMES,
} from '../templates.mjs';

const SEVERITY_THEMES = {
  CRITICAL: THEMES.red,
  ERROR: THEMES.red,
  ERR: THEMES.red,
  WARNING: THEMES.amber,
  WARN: THEMES.amber,
  INFO: THEMES.green,
  OK: THEMES.green,
  SUCCESS: THEMES.green,
  RESOLVED: THEMES.green,
};

function formatMetaText(meta) {
  if (!meta || typeof meta !== 'object') return '';
  const entries = Object.entries(meta).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return '';
  return entries
    .map(([k, v]) => `- ${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join('\n');
}

/**
 * Handler for `alert` (or `error`, `uptime_down`) events.
 * Expected payload: { title, message, severity?, source?, url?, meta? }
 */
export function handleAlert(eventType, payload = {}, env = process.env) {
  const severity = String(payload.severity || (eventType === 'error' ? 'critical' : 'info')).toUpperCase();
  const source = payload.source || 'relay';
  const title = payload.title || `Alert from ${source}`;
  const message = payload.message || 'No details provided.';
  const theme = SEVERITY_THEMES[severity] || THEMES.green;

  const buttonHtml = payload.url ? renderButton('View details', payload.url, theme) : '';

  const cardHtml = renderCard({
    pill: `${severity} · ${source}`,
    bodyHtml: `<p style="margin:0;white-space:pre-wrap;color:#e4e4e7;">${escapeHtml(message)}</p>${renderMetaTable(payload.meta)}${buttonHtml}`,
    theme,
  });

  const signature = getSignatureFromEnv(env);
  const html = renderLayout({
    badge: `${severity} · ${source}`,
    title,
    cardsHtml: cardHtml,
    footer: signature.footer || `relay · ${eventType} · ${new Date().toISOString()}`,
    theme,
    signature,
  });

  const metaText = formatMetaText(payload.meta);
  const text = [
    `[${severity}] ${title} (${source})`,
    message,
    metaText,
    payload.url ? `Link: ${payload.url}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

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
