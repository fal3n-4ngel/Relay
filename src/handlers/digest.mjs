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
    .map((item) => {
      const itemTitle = escapeHtml(item.title || 'Update');
      const safeUrl = sanitizeUrl(item.url);
      const linked = safeUrl
        ? `<a href="${escapeHtml(safeUrl)}" style="color:#ffffff;text-decoration:none;font-weight:600;">${itemTitle}</a>`
        : `<span style="font-weight:600;color:#ffffff;">${itemTitle}</span>`;
      const badge = item.badge
        ? `<span style="display:inline-block;padding:3px 10px;font-size:11px;font-weight:600;border-radius:999px;background:${item.ok === false ? '#2a1414' : '#18181b'};border:1px solid ${item.ok === false ? '#5c2323' : '#27272a'};color:${item.ok === false ? '#fca5a5' : '#e4e4e7'};white-space:nowrap;">${escapeHtml(item.badge)}</span>`
        : '';
      const metaPills = [item.level, item.match, item.posted]
        .filter(Boolean)
        .map(
          (val) =>
            `<span style="display:inline-block;margin-right:6px;margin-top:6px;padding:2px 8px;font-size:11px;font-weight:500;border-radius:6px;background:#18181b;color:#d4d4d8;border:1px solid #27272a;">${escapeHtml(val)}</span>`
        )
        .join('');
      const body = item.body
        ? `<div style="color:#d4d4d8;font-size:13px;line-height:1.55;margin-top:6px;">${escapeHtml(item.body)}</div>`
        : '';
      const applyLink = safeUrl
        ? `<div style="margin-top:8px;"><a href="${escapeHtml(safeUrl)}" style="font-size:12px;font-weight:600;color:#ffffff;text-decoration:none;">Open link &rarr;</a></div>`
        : '';
      return `<div style="background:#111113;border:1px solid #27272a;border-radius:8px;padding:15px 18px;margin-bottom:10px;">
        <table style="width:100%;border-collapse:collapse;">
          <tr>
            <td style="vertical-align:top;font-size:14.5px;line-height:1.4;">${linked}</td>
            ${badge ? `<td style="vertical-align:top;text-align:right;padding-left:10px;">${badge}</td>` : ''}
          </tr>
        </table>
        ${metaPills ? `<div>${metaPills}</div>` : ''}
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
