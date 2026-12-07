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
 * Wrap email body HTML in a minimal, cool, calm Japanese-inspired layout.
 */
export function renderLayout({
  badge,
  title,
  bodyHtml,
  footer = 'relay',
  accent = '#3b5263',
}) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:40px 16px;background:#f2f4f3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Hiragino Sans','Noto Sans JP',sans-serif;color:#1e2421;-webkit-font-smoothing:antialiased;">
    <div style="max-width:560px;margin:0 auto;background:#fbfbfa;border:1px solid #e2e6e3;border-radius:4px;overflow:hidden;">
      <div style="height:2px;background:${escapeHtml(accent)};"></div>
      <div style="padding:32px 32px 24px;border-bottom:1px solid #eceeed;">
        ${badge ? `<div style="margin-bottom:12px;font-size:11px;font-weight:500;letter-spacing:0.1em;text-transform:uppercase;color:#68706c;">${escapeHtml(badge)}</div>` : ''}
        <h1 style="margin:0;font-size:20px;font-weight:500;line-height:1.45;letter-spacing:-0.01em;color:#1e2421;">${escapeHtml(title)}</h1>
      </div>
      <div style="padding:28px 32px;font-size:14px;line-height:1.75;color:#2f3632;">
        ${bodyHtml}
      </div>
      <div style="padding:16px 32px;background:#f7f8f7;border-top:1px solid #eceeed;font-size:11px;letter-spacing:0.04em;color:#7d8580;">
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
        <td style="padding:10px 16px 10px 0;font-size:12px;font-weight:500;letter-spacing:0.04em;color:#68706c;vertical-align:top;white-space:nowrap;border-bottom:1px solid #eef0ee;">${escapeHtml(key)}</td>
        <td style="padding:10px 0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;color:#1e2421;word-break:break-word;border-bottom:1px solid #eef0ee;">${escapeHtml(formatted)}</td>
      </tr>`;
    })
    .join('');

  return `<table style="width:100%;border-collapse:collapse;margin-top:24px;border-top:1px solid #eef0ee;">${rows}</table>`;
}
