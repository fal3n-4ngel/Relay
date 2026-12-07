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
 * Wrap email body HTML in a clean, readable container.
 */
export function renderLayout({ badge, title, bodyHtml, footer = 'Sent by relay' }) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f6f8fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1f2328;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #d0d7de;border-radius:8px;overflow:hidden;">
      <div style="padding:20px 24px;border-bottom:1px solid #eaeef2;">
        ${badge ? `<div style="display:inline-block;padding:2px 8px;margin-bottom:8px;font-size:12px;font-weight:600;border-radius:12px;background:#eaeef2;color:#24292f;">${escapeHtml(badge)}</div>` : ''}
        <h2 style="margin:0;font-size:18px;line-height:1.4;">${escapeHtml(title)}</h2>
      </div>
      <div style="padding:20px 24px;font-size:14px;line-height:1.6;">
        ${bodyHtml}
      </div>
      <div style="padding:12px 24px;background:#f6f8fa;border-top:1px solid #eaeef2;font-size:12px;color:#656d76;">
        ${escapeHtml(footer)}
      </div>
    </div>
  </body>
</html>`;
}

/**
 * Render a key-value metadata table if metadata object is non-empty.
 */
export function renderMetaTable(meta) {
  if (!meta || typeof meta !== 'object') return '';
  const entries = Object.entries(meta).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return '';

  const rows = entries
    .map(([key, val]) => {
      const formatted = typeof val === 'object' ? JSON.stringify(val) : String(val);
      return `<tr>
        <td style="padding:6px 12px 6px 0;font-weight:600;color:#656d76;vertical-align:top;white-space:nowrap;">${escapeHtml(key)}</td>
        <td style="padding:6px 0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;word-break:break-word;">${escapeHtml(formatted)}</td>
      </tr>`;
    })
    .join('');

  return `<table style="width:100%;border-collapse:collapse;margin-top:16px;border-top:1px solid #eaeef2;">${rows}</table>`;
}
