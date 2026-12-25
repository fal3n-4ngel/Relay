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
    primary: '#4a6b53',     // calm matcha-pine
    heroBg: '#edf2ec',      // soft celadon mist
    heroBorder: '#d7e2d5',
    pillBg: '#e7efe6',
    pillBorder: '#a3bba8',
    pillText: '#2f4a37',
  },
  amber: {
    primary: '#8a6d3b',     // muted ochre
    heroBg: '#f6f1e3',
    heroBorder: '#e6dcc2',
    pillBg: '#f5efe0',
    pillBorder: '#cbb98e',
    pillText: '#664f27',
  },
  red: {
    primary: '#9e3f3f',     // muted sumi-crimson
    heroBg: '#f6ebeb',
    heroBorder: '#e6cccc',
    pillBg: '#f5e7e7',
    pillBorder: '#cfa3a3',
    pillText: '#752b2b',
  },
};

/**
 * Render an outlined tag pill (e.g. `✦ INDIA OPENINGS`).
 */
export function renderPill(label, theme = THEMES.green, jpLabel = '') {
  const jp = jpLabel
    ? `<span style="margin-left:8px;font-weight:400;opacity:0.75;">${escapeHtml(jpLabel)}</span>`
    : '';
  return `<div style="display:inline-block;padding:4px 11px;background:${theme.pillBg};border:1px solid ${theme.pillBorder};border-radius:4px;font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${theme.pillText};">&#10022; ${escapeHtml(label)}${jp}</div>`;
}

/**
 * Render a full-width calm primary CTA button.
 * Returns an empty string if the URL is invalid or uses an unsafe protocol.
 */
export function renderButton(label, url, theme = THEMES.green) {
  const safeUrl = sanitizeUrl(url);
  if (!safeUrl) return '';
  return `<div style="margin-top:22px;"><a href="${escapeHtml(safeUrl)}" style="display:block;text-align:center;padding:13px 20px;background:${theme.primary};color:#fcfbf8;text-decoration:none;font-size:13.5px;font-weight:500;letter-spacing:0.04em;border-radius:4px;">${escapeHtml(label)}</a></div>`;
}

/**
 * Render a bordered washi content card.
 */
export function renderCard({ pill, jpLabel = '', title, bodyHtml, theme = THEMES.green }) {
  return `<div style="margin-top:18px;background:#fcfbf8;border:1px solid #e2dfd7;border-radius:4px;padding:28px 30px;">
    ${pill ? `<div style="margin-bottom:16px;">${renderPill(pill, theme, jpLabel)}</div>` : ''}
    ${title ? `<h2 style="margin:0 0 12px;font-family:Georgia,'Hiragino Mincho ProN',serif;font-size:19px;font-weight:500;line-height:1.4;color:#1f2421;">${escapeHtml(title)}</h2>` : ''}
    <div style="font-size:14px;line-height:1.7;color:#4f5651;">
      ${bodyHtml}
    </div>
  </div>`;
}

/**
 * Wrap email in a calm Japanese card layout:
 * - Soft celadon/washi hero header with muted badge & hairline accent
 * - Stacked rice-paper content cards on a warm stone canvas
 */
export function renderLayout({
  badge,
  jpMark = '便り',
  title,
  subtitle = '',
  cardsHtml,
  footer = 'relay',
  theme = THEMES.green,
}) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:36px 16px;background:#f4f2ed;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Hiragino Sans','Noto Sans JP',sans-serif;color:#1f2421;-webkit-font-smoothing:antialiased;">
    <div style="max-width:600px;margin:0 auto;">
      <!-- Hero card -->
      <div style="background:${theme.heroBg};border:1px solid ${theme.heroBorder};border-bottom:2px solid ${theme.primary};border-radius:4px;padding:34px 30px;text-align:center;">
        ${badge ? `<div style="display:inline-block;padding:5px 13px;margin-bottom:16px;background:${theme.primary};color:#fcfbf8;border-radius:4px;font-size:11px;font-weight:500;letter-spacing:0.1em;text-transform:uppercase;">${escapeHtml(jpMark)} &middot; ${escapeHtml(badge)}</div>` : ''}
        <h1 style="margin:0;font-family:Georgia,'Hiragino Mincho ProN','Yu Mincho',serif;font-size:23px;font-weight:500;line-height:1.38;color:#1f2421;">${escapeHtml(title)}</h1>
        ${subtitle ? `<p style="margin:12px 0 0;font-size:14px;line-height:1.55;color:#555d57;">${escapeHtml(subtitle)}</p>` : ''}
      </div>

      <!-- Content cards -->
      ${cardsHtml}

      <!-- Footer -->
      <div style="padding:22px 8px 4px;text-align:center;font-size:11.5px;letter-spacing:0.06em;color:#7d827c;">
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
        <td style="padding:9px 14px 9px 0;font-size:12px;font-weight:600;letter-spacing:0.04em;color:#6c736d;vertical-align:top;white-space:nowrap;border-bottom:1px solid #efece4;">${escapeHtml(key)}</td>
        <td style="padding:9px 0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;color:#1f2421;word-break:break-word;border-bottom:1px solid #efece4;">${escapeHtml(formatted)}</td>
      </tr>`;
    })
    .join('');

  return `<table style="width:100%;border-collapse:collapse;margin-top:20px;border-top:1px solid #efece4;">${rows}</table>`;
}

/**
 * Calming, minimal, aesthetic layout specifically for daily digests.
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
  <body style="margin:0;padding:44px 16px;background:#f6f5f1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Hiragino Sans','Noto Sans JP',sans-serif;color:#222723;-webkit-font-smoothing:antialiased;">
    <div style="max-width:580px;margin:0 auto;">
      <!-- Airy minimal hero -->
      <div style="padding:12px 16px 32px;text-align:center;border-bottom:1px solid #e6e3da;">
        ${eyebrow ? `<div style="margin-bottom:14px;font-size:11px;font-weight:500;letter-spacing:0.16em;text-transform:uppercase;color:#788279;">${escapeHtml(eyebrow)}</div>` : ''}
        <h1 style="margin:0;font-family:Georgia,'Hiragino Mincho ProN','Yu Mincho',serif;font-size:26px;font-weight:400;line-height:1.35;letter-spacing:-0.01em;color:#222723;">${escapeHtml(title)}</h1>
        ${subtitle ? `<p style="margin:12px 0 0;font-size:14px;line-height:1.6;color:#69706a;">${escapeHtml(subtitle)}</p>` : ''}
      </div>

      <!-- Floating rice-paper cards -->
      ${cardsHtml}

      <!-- Quiet footer -->
      <div style="padding:28px 8px 4px;text-align:center;font-size:11px;letter-spacing:0.08em;color:#8c918b;">
        ${escapeHtml(footer)}
      </div>
    </div>
  </body>
</html>`;
}

/**
 * Render an airy, minimal card for daily digest sections.
 */
export function renderDigestCard({ label, jpLabel = '', bodyHtml }) {
  const jp = jpLabel
    ? `<span style="margin-left:8px;font-weight:400;color:#9aa39b;">${escapeHtml(jpLabel)}</span>`
    : '';
  return `<div style="margin-top:20px;background:#fdfcf9;border:1px solid #eae7df;border-radius:8px;padding:28px 30px;">
    ${label ? `<div style="margin-bottom:16px;font-size:11px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#5c6b5f;"><span style="color:#8da391;margin-right:7px;">&#9679;</span>${escapeHtml(label)}${jp}</div>` : ''}
    <div style="font-size:14px;line-height:1.75;color:#4a514c;">
      ${bodyHtml}
    </div>
  </div>`;
}
