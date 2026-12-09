import {
  escapeHtml,
  renderButton,
  renderDigestCard,
  renderDigestLayout,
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

function renderItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return '<p style="margin:0;color:#788279;">Nothing to report today.</p>';
  }

  return items
    .map((item, idx) => {
      const itemTitle = escapeHtml(item.title || 'Update');
      const linked = item.url
        ? `<a href="${escapeHtml(item.url)}" style="color:#222723;text-decoration:none;font-weight:500;border-bottom:1px solid #cfd6d0;">${itemTitle}</a>`
        : `<span style="font-weight:500;color:#222723;">${itemTitle}</span>`;
      const badge = item.badge
        ? ` <span style="display:inline-block;margin-left:8px;padding:2px 8px;font-size:11px;font-weight:500;border-radius:999px;background:${item.ok === false ? '#f5ebeb' : '#f1f4f0'};color:${item.ok === false ? '#8c3f3f' : '#566659'};">${escapeHtml(item.badge)}</span>`
        : '';
      const body = item.body
        ? `<div style="color:#69706a;font-size:13.5px;line-height:1.65;margin-top:5px;">${escapeHtml(item.body)}</div>`
        : '';
      const border = idx < items.length - 1 ? 'border-bottom:1px solid #f1efe8;' : '';
      return `<div style="padding:13px 0;${border}">${linked}${badge}${body}</div>`;
    })
    .join('');
}

/**
 * Handler for `daily_digest` (or `digest`) events.
 * Uses a calming, minimal, airy Japanese-inspired editorial layout.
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
        return renderDigestCard({
          label: section.title,
          jpLabel: section.jpLabel || '',
          bodyHtml: `${renderItems(section.items)}${btn}`,
        });
      })
      .join('');
  } else if (items.length > 0) {
    cardsHtml = renderDigestCard({
      label: 'Highlights',
      jpLabel: '抜粋',
      bodyHtml: renderItems(items),
    });
  } else if (message) {
    cardsHtml = renderDigestCard({
      label: 'Summary',
      jpLabel: '概要',
      bodyHtml: `<p style="margin:0;white-space:pre-wrap;color:#222723;">${escapeHtml(message)}</p>`,
    });
  } else {
    cardsHtml = renderDigestCard({
      label: 'Digest',
      jpLabel: '便り',
      bodyHtml: renderItems([]),
    });
  }

  const html = renderDigestLayout({
    eyebrow: `朝刊 · DAILY DIGEST · ${date}`,
    title,
    subtitle: payload.summary || '',
    cardsHtml,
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
