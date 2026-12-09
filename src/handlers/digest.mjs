import {
  escapeHtml,
  renderButton,
  renderCard,
  renderLayout,
  THEMES,
} from '../templates.mjs';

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

function renderItems(items, theme = THEMES.green) {
  if (!Array.isArray(items) || items.length === 0) {
    return '<p style="margin:0;color:#6c736d;">No items.</p>';
  }

  return items
    .map((item, idx) => {
      const itemTitle = escapeHtml(item.title || 'Update');
      const linked = item.url
        ? `<a href="${escapeHtml(item.url)}" style="color:#1f2421;text-decoration:none;font-weight:600;border-bottom:1px solid #c9d1c7;">${itemTitle}</a>`
        : `<strong style="color:#1f2421;">${itemTitle}</strong>`;
      const badge = item.badge
        ? ` <span style="display:inline-block;margin-left:6px;padding:1px 7px;font-size:11px;font-weight:500;border-radius:4px;background:${item.ok === false ? THEMES.red.pillBg : theme.pillBg};color:${item.ok === false ? THEMES.red.pillText : theme.pillText};border:1px solid ${item.ok === false ? THEMES.red.pillBorder : theme.pillBorder};">${escapeHtml(item.badge)}</span>`
        : '';
      const body = item.body
        ? `<div style="color:#5c635d;font-size:13.5px;margin-top:4px;">${escapeHtml(item.body)}</div>`
        : '';
      const border = idx < items.length - 1 ? 'border-bottom:1px solid #efece4;' : '';
      return `<div style="padding:12px 0;${border}">${linked}${badge}${body}</div>`;
    })
    .join('');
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

  let cardsHtml = '';
  if (sections && sections.length > 0) {
    cardsHtml = sections
      .map((section) => {
        const btn = section.url ? renderButton(section.cta || 'Open link', section.url, THEMES.green) : '';
        return renderCard({
          pill: section.title,
          jpLabel: section.jpLabel || '',
          bodyHtml: `${renderItems(section.items, THEMES.green)}${btn}`,
          theme: THEMES.green,
        });
      })
      .join('');
  } else if (items.length > 0) {
    cardsHtml = renderCard({
      pill: 'Highlights',
      bodyHtml: renderItems(items, THEMES.green),
      theme: THEMES.green,
    });
  } else if (message) {
    cardsHtml = renderCard({
      pill: 'Summary',
      bodyHtml: `<p style="margin:0;white-space:pre-wrap;color:#1f2328;">${escapeHtml(message)}</p>`,
      theme: THEMES.green,
    });
  } else {
    cardsHtml = renderCard({
      pill: 'Digest',
      bodyHtml: renderItems([], THEMES.green),
      theme: THEMES.green,
    });
  }

  const html = renderLayout({
    badge: `DIGEST · ${date}`,
    title,
    subtitle: payload.summary || '',
    cardsHtml,
    footer: `relay · ${eventType} · ${new Date().toISOString()}`,
    theme: THEMES.green,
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
