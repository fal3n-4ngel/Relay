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

/**
 * Wrap email body HTML in a minimal, cool, calm Japanese editorial layout
 * inspired by warm washi cream (#fff0de), sumi ink (#121212), and crimson (#b1454a).
 */
export function renderLayout({
  badge,
  jpLabel = '通知',
  title,
  highlightHtml = '',
  bodyHtml,
  footer = 'relay',
  accent = '#b1454a',
}) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:36px 16px;background:#f3efea;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Hiragino Sans','Noto Sans JP',sans-serif;color:#121212;-webkit-font-smoothing:antialiased;">
    <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e6dfd5;border-radius:2px;overflow:hidden;">
      <!-- Crimson editorial header -->
      <div style="background:${escapeHtml(accent)};padding:28px 32px;color:#fff0de;">
        <table style="width:100%;border-collapse:collapse;">
          <tr>
            <td style="vertical-align:top;">
              ${badge ? `<div style="margin-bottom:10px;font-size:11px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#fff0de;opacity:0.85;">${escapeHtml(badge)}</div>` : ''}
              <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:500;line-height:1.3;color:#ffffff;">${escapeHtml(title)}</h1>
            </td>
            <td style="vertical-align:top;text-align:right;width:48px;">
              <div style="font-size:16px;line-height:1.2;letter-spacing:0.15em;color:#fff0de;opacity:0.45;font-weight:600;">${escapeHtml(jpLabel)}</div>
            </td>
          </tr>
        </table>
      </div>

      ${highlightHtml ? `<div style="background:#fff0de;padding:16px 32px;border-bottom:1px solid #eadbc8;font-size:13.5px;line-height:1.6;color:#2b231d;">${highlightHtml}</div>` : ''}

      <!-- Main content -->
      <div style="padding:28px 32px;font-size:14px;line-height:1.7;color:#2c2c2c;">
        ${bodyHtml}
      </div>

      <!-- Footer -->
      <div style="padding:16px 32px;background:#fff0de;border-top:1px solid #eadbc8;font-size:11px;letter-spacing:0.06em;color:#6b5c4d;">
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
        <td style="padding:10px 16px 10px 0;font-size:12px;font-weight:600;letter-spacing:0.05em;color:#7a6c5d;vertical-align:top;white-space:nowrap;border-bottom:1px solid #f0ebe3;">${escapeHtml(key)}</td>
        <td style="padding:10px 0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;color:#121212;word-break:break-word;border-bottom:1px solid #f0ebe3;">${escapeHtml(formatted)}</td>
      </tr>`;
    })
    .join('');

  return `<table style="width:100%;border-collapse:collapse;margin-top:24px;border-top:1px solid #f0ebe3;">${rows}</table>`;
}
