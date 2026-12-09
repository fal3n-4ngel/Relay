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

export const THEMES = {
  green: {
    primary: '#1a7f37',
    heroBg: '#eaf7ee',
    heroBorder: '#d1e7d7',
    pillBg: '#dafbe1',
    pillBorder: '#4ac26b',
    pillText: '#116329',
  },
  amber: {
    primary: '#9a6700',
    heroBg: '#fff8c5',
    heroBorder: '#ecd882',
    pillBg: '#fff8c5',
    pillBorder: '#d4a72c',
    pillText: '#7d4e00',
  },
  red: {
    primary: '#cf222e',
    heroBg: '#ffebe9',
    heroBorder: '#f5c2c0',
    pillBg: '#ffebe9',
    pillBorder: '#ff8182',
    pillText: '#a40e26',
  },
};

/**
 * Render an outlined tag pill (e.g. `✦ TOP RELEASE TO TRY`).
 */
export function renderPill(label, theme = THEMES.green) {
  return `<div style="display:inline-block;padding:4px 10px;background:${theme.pillBg};border:1px solid ${theme.pillBorder};border-radius:4px;font-size:11px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:${theme.pillText};">&#10022; ${escapeHtml(label)}</div>`;
}

/**
 * Render a full-width primary CTA button.
 */
export function renderButton(label, url, theme = THEMES.green) {
  return `<div style="margin-top:20px;"><a href="${escapeHtml(url)}" style="display:block;text-align:center;padding:13px 20px;background:${theme.primary};color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;border-radius:6px;">${escapeHtml(label)}</a></div>`;
}

/**
 * Render a bordered content card.
 */
export function renderCard({ pill, title, bodyHtml, theme = THEMES.green }) {
  return `<div style="margin-top:16px;background:#ffffff;border:1px solid #d0d7de;border-radius:6px;padding:28px;">
    ${pill ? `<div style="margin-bottom:14px;">${renderPill(pill, theme)}</div>` : ''}
    ${title ? `<h2 style="margin:0 0 12px;font-size:20px;font-weight:600;line-height:1.35;color:#1f2328;">${escapeHtml(title)}</h2>` : ''}
    <div style="font-size:14.5px;line-height:1.65;color:#59636e;">
      ${bodyHtml}
    </div>
  </div>`;
}

/**
 * Wrap email in the GitHub-style newsletter layout:
 * - Soft tinted hero header with solid badge + bottom accent line
 * - Stacked bordered white content cards on a crisp #f6f8fa canvas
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
  <body style="margin:0;padding:32px 16px;background:#f6f8fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1f2328;-webkit-font-smoothing:antialiased;">
    <div style="max-width:600px;margin:0 auto;">
      <!-- Hero card -->
      <div style="background:${theme.heroBg};border:1px solid ${theme.heroBorder};border-bottom:3px solid ${theme.primary};border-radius:6px 6px 2px 2px;padding:32px 28px;text-align:center;">
        ${badge ? `<div style="display:inline-block;padding:5px 12px;margin-bottom:16px;background:${theme.primary};color:#ffffff;border-radius:4px;font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;">${escapeHtml(badge)}</div>` : ''}
        <h1 style="margin:0;font-size:22px;font-weight:500;line-height:1.38;color:#1f2328;">${escapeHtml(title)}</h1>
        ${subtitle ? `<p style="margin:10px 0 0;font-size:14px;line-height:1.5;color:#59636e;">${escapeHtml(subtitle)}</p>` : ''}
      </div>

      <!-- Content cards -->
      ${cardsHtml}

      <!-- Footer -->
      <div style="padding:20px 8px 4px;text-align:center;font-size:12px;color:#6e7781;">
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
        <td style="padding:9px 14px 9px 0;font-size:12.5px;font-weight:600;color:#59636e;vertical-align:top;white-space:nowrap;border-bottom:1px solid #eaeef2;">${escapeHtml(key)}</td>
        <td style="padding:9px 0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;color:#1f2328;word-break:break-word;border-bottom:1px solid #eaeef2;">${escapeHtml(formatted)}</td>
      </tr>`;
    })
    .join('');

  return `<table style="width:100%;border-collapse:collapse;margin-top:18px;border-top:1px solid #eaeef2;">${rows}</table>`;
}
