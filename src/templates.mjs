/**
 * Escape HTML special characters for safe rendering in email templates.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/**
 * Validate and sanitize a URL for use in email href attributes.
 * Returns an empty string for unsafe protocols (e.g. javascript:, data:) or invalid URLs.
 */
export function sanitizeUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol) ? parsed.href : '';
  } catch {
    return '';
  }
}

export const THEMES = {
  green: {
    primary: '#1f4d3a',     // calm Swiss alpine green
    heroBg: '#eef3f0',      // soft sage mist
    heroBorder: '#d5e0d8',
    pillBg: '#eef3f0',
    pillBorder: '#bfd0c4',
    pillText: '#1f4d3a',
  },
  amber: {
    primary: '#7a5c24',     // muted Swiss ochre
    heroBg: '#f7f3ea',
    heroBorder: '#e5dcc7',
    pillBg: '#f7f3ea',
    pillBorder: '#d4c39e',
    pillText: '#61481a',
  },
  red: {
    primary: '#8c2f2f',     // muted Swiss crimson
    heroBg: '#f9efef',
    heroBorder: '#e7cccc',
    pillBg: '#f9efef',
    pillBorder: '#d6a9a9',
    pillText: '#702222',
  },
};

/**
 * Render a minimal Swiss tag pill.
 */
export function renderPill(label, theme = THEMES.green) {
  return `<div style="display:inline-block;padding:4px 10px;background:${theme.pillBg};border:1px solid ${theme.pillBorder};border-radius:2px;font-size:10.5px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:${theme.pillText};">${escapeHtml(label)}</div>`;
}

/**
 * Render a full-width minimal Swiss CTA button.
 * Returns an empty string if the URL is invalid or uses an unsafe protocol.
 */
export function renderButton(label, url, theme = THEMES.green) {
  const safeUrl = sanitizeUrl(url);
  if (!safeUrl) return '';
  return `<div style="margin-top:20px;"><a href="${escapeHtml(safeUrl)}" style="display:block;text-align:center;padding:12px 18px;background:${theme.primary};color:#ffffff;text-decoration:none;font-size:13px;font-weight:500;letter-spacing:0.06em;text-transform:uppercase;border-radius:2px;">${escapeHtml(label)}</a></div>`;
}

/**
 * Render a crisp Swiss grid content card.
 */
export function renderCard({ pill, title, bodyHtml, theme = THEMES.green }) {
  return `<div style="margin-top:16px;background:#ffffff;border:1px solid #dfe5df;border-radius:2px;padding:26px 28px;">
    ${pill ? `<div style="margin-bottom:14px;">${renderPill(pill, theme)}</div>` : ''}
    ${title ? `<h2 style="margin:0 0 12px;font-size:18px;font-weight:600;letter-spacing:-0.015em;line-height:1.35;color:#141c18;">${escapeHtml(title)}</h2>` : ''}
    <div style="font-size:14px;line-height:1.65;color:#4a5750;">
      ${bodyHtml}
    </div>
  </div>`;
}

/**
 * Wrap email in a calm minimal Swiss green layout:
 * - Clean neo-grotesque typography, tabular spacing, and hairline borders
 * - Crisp white cards on an alabaster-sage canvas
 */
export function renderLayout({
  badge,
  title,
  subtitle = '',
  cardsHtml,
  footer = 'relay',
  theme = THEMES.green,
}) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:36px 16px;background:#f4f6f4;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#141c18;-webkit-font-smoothing:antialiased;">
    <div style="max-width:600px;margin:0 auto;">
      <!-- Swiss Header -->
      <div style="background:#ffffff;border:1px solid #dfe5df;border-top:3px solid ${theme.primary};border-radius:2px;padding:28px;">
        ${badge ? `<div style="margin-bottom:12px;font-size:10.5px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:${theme.primary};">${escapeHtml(badge)}</div>` : ''}
        <h1 style="margin:0;font-size:22px;font-weight:600;letter-spacing:-0.02em;line-height:1.3;color:#141c18;">${escapeHtml(title)}</h1>
        ${subtitle ? `<p style="margin:10px 0 0;font-size:13.5px;line-height:1.55;color:#5b6961;">${escapeHtml(subtitle)}</p>` : ''}
      </div>

      <!-- Content cards -->
      ${cardsHtml}

      <!-- Footer -->
      <div style="padding:20px 4px 4px;text-align:left;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#7a8780;">
        ${escapeHtml(footer)}
      </div>
    </div>
  </body>
</html>`;
}

/**
 * Render a clean key-value metadata table if metadata object is non-empty.
 */
export function renderMetaTable(meta) {
  if (!meta || typeof meta !== 'object') return '';
  const entries = Object.entries(meta).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return '';

  const rows = entries
    .map(([key, val]) => {
      const formatted = typeof val === 'object' ? JSON.stringify(val) : String(val);
      return `<tr>
        <td style="padding:9px 14px 9px 0;font-size:11.5px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#68756e;vertical-align:top;white-space:nowrap;border-bottom:1px solid #e9ede9;">${escapeHtml(key)}</td>
        <td style="padding:9px 0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;color:#141c18;word-break:break-word;border-bottom:1px solid #e9ede9;">${escapeHtml(formatted)}</td>
      </tr>`;
    })
    .join('');

  return `<table style="width:100%;border-collapse:collapse;margin-top:18px;border-top:1px solid #e9ede9;">${rows}</table>`;
}

/**
 * Calming minimal Swiss green layout specifically for digests.
 */
export function renderDigestLayout({
  eyebrow,
  title,
  subtitle = '',
  cardsHtml,
  footer = 'relay',
}) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:40px 16px;background:#f4f6f4;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#141c18;-webkit-font-smoothing:antialiased;">
    <div style="max-width:600px;margin:0 auto;">
      <!-- Swiss Minimal Hero -->
      <div style="background:#ffffff;border:1px solid #dfe5df;border-top:3px solid #1f4d3a;border-radius:2px;padding:30px 28px;">
        ${eyebrow ? `<div style="margin-bottom:10px;font-size:10.5px;font-weight:600;letter-spacing:0.16em;text-transform:uppercase;color:#2e634c;">${escapeHtml(eyebrow)}</div>` : ''}
        <h1 style="margin:0;font-size:24px;font-weight:600;letter-spacing:-0.025em;line-height:1.28;color:#141c18;">${escapeHtml(title)}</h1>
        ${subtitle ? `<p style="margin:10px 0 0;font-size:13.5px;line-height:1.55;color:#5b6961;">${escapeHtml(subtitle)}</p>` : ''}
      </div>

      <!-- Swiss Grid Section Cards -->
      ${cardsHtml}

      <!-- Quiet Footer -->
      <div style="padding:22px 4px 4px;text-align:left;font-size:10.5px;letter-spacing:0.1em;text-transform:uppercase;color:#7a8780;">
        ${escapeHtml(footer)}
      </div>
    </div>
  </body>
</html>`;
}

/**
 * Render a clean Swiss green card for digest sections.
 */
export function renderDigestCard({ label, bodyHtml }) {
  return `<div style="margin-top:16px;background:#ffffff;border:1px solid #dfe5df;border-radius:2px;padding:24px 28px;">
    ${label ? `<div style="margin-bottom:14px;padding-bottom:10px;border-bottom:1px solid #e9ede9;font-size:11px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#1f4d3a;"><span style="display:inline-block;width:6px;height:6px;background:#2e634c;margin-right:8px;vertical-align:middle;border-radius:1px;"></span>${escapeHtml(label)}</div>` : ''}
    <div style="font-size:14px;line-height:1.65;color:#4a5750;">
      ${bodyHtml}
    </div>
  </div>`;
}
