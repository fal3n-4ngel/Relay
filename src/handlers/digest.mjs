import {
  escapeHtml,
  getSignatureFromEnv,
  renderButton,
  renderDigestCard,
  renderDigestLayout,
  sanitizeUrl,
  THEMES,
} from '../templates.mjs';

function parseMaybeJson(value) {
  if (typeof value !== 'string') return value;
  let trimmed = value.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    trimmed = fenceMatch[1].trim();
  }
  if (!trimmed.startsWith('[') && !trimmed.startsWith('{')) return value;
  try {
    return JSON.parse(trimmed);
  } catch {
    return value;
  }
}

function canonicalUrlKey(raw) {
  const safe = sanitizeUrl(raw);
  if (!safe) return '';
  try {
    const u = new URL(safe);
    for (const key of [...u.searchParams.keys()]) {
      if (key.toLowerCase().startsWith('utm_') || key === 'ref' || key === 'fbclid' || key === 'gclid') {
        u.searchParams.delete(key);
      }
    }
    u.pathname = u.pathname.replace(/\/+$/, '') || '/';
    return u.toString();
  } catch {
    return safe;
  }
}

function dedupeItems(items) {
  if (!Array.isArray(items)) return [];
  const seenUrls = new Set();
  const seenTitles = new Set();
  const out = [];

  for (const rawItem of items) {
    const item = typeof rawItem === 'string' ? { title: rawItem } : rawItem || {};
    const urlKey = canonicalUrlKey(item.url);
    const titleKey = String(item.title || '').trim().toLowerCase();

    if (urlKey && seenUrls.has(urlKey)) continue;
    if (!urlKey && titleKey && seenTitles.has(titleKey)) continue;

    if (urlKey) seenUrls.add(urlKey);
    if (titleKey) seenTitles.add(titleKey);
    out.push(item);
  }

  return out;
}

function renderItems(rawItems) {
  const items = dedupeItems(rawItems);
  if (items.length === 0) {
    return '<p style="margin:0;color:#a1a1aa;">Nothing to report today.</p>';
  }

  return items
    .map((item, idx) => {
      const itemTitle = escapeHtml(item.title || 'Update');
      const safeUrl = sanitizeUrl(item.url);
      const linked = safeUrl
        ? `<a href="${escapeHtml(safeUrl)}" style="color:#f4f4f5;text-decoration:none;font-weight:500;">${itemTitle}</a>`
        : `<span style="font-weight:500;color:#f4f4f5;">${itemTitle}</span>`;

      const eyebrowParts = [];
      if (item.badge) {
        eyebrowParts.push(
          item.ok === false
            ? `<span style="color:#fca5a5;font-weight:500;">${escapeHtml(item.badge)}</span>`
            : `<span>${escapeHtml(item.badge)}</span>`
        );
      }
      if (item.match) {
        eyebrowParts.push(`<span style="color:#d4d4d8;font-weight:500;">${escapeHtml(item.match)}</span>`);
      }
      if (item.level) eyebrowParts.push(`<span>${escapeHtml(item.level)}</span>`);
      if (item.posted) eyebrowParts.push(`<span>${escapeHtml(item.posted)}</span>`);

      const eyebrowRow =
        eyebrowParts.length > 0
          ? `<div style="font-size:11.5px;color:#82828c;margin-bottom:5px;line-height:1.45;">${eyebrowParts.join(' &middot; ')}</div>`
          : '';

      const body = item.body
        ? `<p style="margin:8px 0 0;color:#a1a1aa;font-size:13px;line-height:1.68;overflow-wrap:anywhere;">${escapeHtml(item.body)}</p>`
        : '';
      const applyLink = safeUrl
        ? `<div style="margin-top:11px;"><a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:12px;font-weight:500;color:#e4e4e7;text-decoration:none;letter-spacing:0.01em;">View details &rarr;</a></div>`
        : '';

      return `<div style="padding:18px 0;${idx > 0 ? 'border-top:1px solid #19191c;' : ''}">
        ${eyebrowRow}
        <div style="font-size:15px;line-height:1.4;letter-spacing:-0.01em;overflow-wrap:anywhere;">${linked}</div>
        ${body}
        ${applyLink}
      </div>`;
    })
    .join('');
}

/**
 * Handler for `daily_digest` (or `digest`) events.
 * Uses a calming, minimal, airy Japanese-inspired editorial layout.
 */
export function handleDigest(eventType, payload = {}, env = process.env) {
  const date = payload.date || new Date().toISOString().slice(0, 10);
  const title = payload.title || `Daily Digest — ${date}`;
  const rawSections = parseMaybeJson(payload.sections);
  const rawItems = parseMaybeJson(payload.items);
  const sections = Array.isArray(rawSections) ? rawSections : null;
  const items = Array.isArray(rawItems) ? rawItems : [];
  const message = typeof payload.message === 'string' ? payload.message.trim() : '';

  const topCta = !sections && payload.url
    ? renderButton(payload.cta || 'Open link', payload.url, THEMES.green)
    : '';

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
      bodyHtml: `${renderItems(items)}${topCta}`,
    });
  } else if (message) {
    cardsHtml = renderDigestCard({
      label: 'Summary',
      jpLabel: '概要',
      bodyHtml: `<p style="margin:0;white-space:pre-wrap;color:#e4e4e7;">${escapeHtml(message)}</p>${topCta}`,
    });
  } else {
    cardsHtml = renderDigestCard({
      label: 'Digest',
      jpLabel: '便り',
      bodyHtml: renderItems([]),
    });
  }

  const eyebrow =
    payload.eyebrow ||
    (eventType === 'job_digest'
      ? `JOB DIGEST · ${date}`
      : eventType === 'weekly_digest' || payload.cadence === 'weekly'
        ? `WEEKLY DIGEST · ${date}`
        : `DAILY DIGEST · ${date}`);

  const signature = getSignatureFromEnv(env);
  const html = renderDigestLayout({
    eyebrow,
    title,
    subtitle: payload.summary || '',
    cardsHtml,
    footer: signature.footer || `relay · ${eventType} · ${new Date().toISOString()}`,
    signature,
  });

  const sectionsText = sections
    ? sections
        .map(
          (s) =>
            `## ${s.title}\n` +
            (s.items || [])
              .map((raw) => {
                const i = typeof raw === 'string' ? { title: raw } : raw || {};
                return `- ${i.title || 'Update'}${i.badge ? ` [${i.badge}]` : ''}${i.body ? `: ${i.body}` : ''}${i.url ? ` (${i.url})` : ''}`;
              })
              .join('\n') +
            (s.url ? `\n${s.cta || 'Open link'}: ${s.url}` : '')
        )
        .join('\n\n')
    : items.length > 0
        ? items
            .map((raw) => {
              const i = typeof raw === 'string' ? { title: raw } : raw || {};
              return `- ${i.title || 'Update'}${i.body ? `: ${i.body}` : ''}${i.url ? ` (${i.url})` : ''}`;
            })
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
