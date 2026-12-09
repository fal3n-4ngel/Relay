import { escapeHtml, renderLayout } from '../templates.mjs';

function renderItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return '<p style="margin:0;color:#7a6c5d;">No items.</p>';
  }

  return items
    .map((item, idx) => {
      const itemTitle = escapeHtml(item.title || 'Update');
      const linked = item.url
        ? `<a href="${escapeHtml(item.url)}" style="color:#121212;text-decoration:none;font-weight:600;border-bottom:1px solid #d9cbb8;">${itemTitle}</a>`
        : `<span style="font-weight:600;color:#121212;">${itemTitle}</span>`;
      const badge = item.badge
        ? `<span style="display:inline-block;margin-left:8px;padding:1px 8px;font-size:11px;font-weight:600;letter-spacing:0.04em;border-radius:999px;background:#fff0de;color:${item.ok === false ? '#9e3237' : '#5e4b3c'};">${escapeHtml(item.badge)}</span>`
        : '';
      const body = item.body
        ? `<div style="color:#5c5349;font-size:13px;margin-top:4px;">${escapeHtml(item.body)}</div>`
        : '';
      const border = idx < items.length - 1 ? 'border-bottom:1px solid #f0ebe3;' : '';
      return `<div style="padding:11px 0;${border}">${linked}${badge}${body}</div>`;
    })
    .join('');
}

function parseMaybeJson(value) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (!trimmed.startsWith('[') && !trimmed.startsWith('{')) return value;
  try {
    return JSON.parse(trimmed);
  } catch {
    return value;
  }
}

/**
 * Handler for `daily_digest` (or `digest`) events.
 * Supports `sections: [...]`, `items: [...]` (or JSON strings of either), or plain `message`.
 */
export function handleDigest(eventType, payload = {}) {
  const date = payload.date || new Date().toISOString().slice(0, 10);
  const title = payload.title || `Daily Digest — ${date}`;
  const rawSections = parseMaybeJson(payload.sections);
  const rawItems = parseMaybeJson(payload.items);
  const sections = Array.isArray(rawSections) ? rawSections : null;
  const items = Array.isArray(rawItems) ? rawItems : [];
  const message = typeof payload.message === 'string' ? payload.message.trim() : '';

  let bodyHtml = '';
  if (sections && sections.length > 0) {
    bodyHtml = sections
      .map((section, idx) => {
        const marginTop = idx === 0 ? '0' : '28px';
        const jp = section.jpLabel
          ? `<span style="margin-left:8px;font-family:-apple-system,sans-serif;font-size:11px;font-weight:500;letter-spacing:0.1em;color:#b1454a;">${escapeHtml(section.jpLabel)}</span>`
          : '';
        return `<div style="margin-top:${marginTop};">
          <h2 style="margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-size:17px;font-weight:500;color:#121212;">${escapeHtml(section.title)}${jp}</h2>
          ${renderItems(section.items)}
        </div>`;
      })
      .join('');
  } else if (items.length > 0) {
    bodyHtml = renderItems(items);
  } else if (message) {
    bodyHtml = `<p style="margin:0;white-space:pre-wrap;">${escapeHtml(message)}</p>`;
  } else {
    bodyHtml = renderItems([]);
  }

  const highlightHtml = payload.summary ? escapeHtml(payload.summary) : '';

  const html = renderLayout({
    badge: `DAILY DIGEST · ${date}`,
    jpLabel: '日次',
    title,
    highlightHtml,
    bodyHtml,
    footer: `relay · ${eventType} · ${new Date().toISOString()}`,
  });

  const sectionsText = sections
    ? sections
        .map(
          (s) =>
            `## ${s.title}\n` +
            (s.items || [])
              .map((i) => `- ${i.title}${i.badge ? ` [${i.badge}]` : ''}${i.body ? `: ${i.body}` : ''}${i.url ? ` (${i.url})` : ''}`)
              .join('\n')
        )
        .join('\n\n')
    : items.length > 0
        ? items
            .map((i) => `- ${i.title || 'Update'}${i.body ? `: ${i.body}` : ''}${i.url ? ` (${i.url})` : ''}`)
            .join('\n')
        : message;

  const text = `${title}\n\n${payload.summary ? `${payload.summary}\n\n` : ''}${sectionsText || 'No items.'}`;

  return {
    to: payload.to,
    subject: title,
    html,
    text,
    tags: [{ name: 'event_type', value: eventType }],
  };
}
