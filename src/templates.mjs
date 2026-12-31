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
    primary: '#234a35',     // deep calm forest green
    accent: '#4a7059',      // muted sage
    sageStrip: '#dce8dd',   // soft sage band
    sageText: '#243c2c',
    pillBg: '#e8f0e9',
    pillBorder: '#c8dacb',
    pillText: '#234a35',
  },
  amber: {
    primary: '#7a5c24',
    accent: '#947438',
    sageStrip: '#f3ebd8',
    sageText: '#574118',
    pillBg: '#f7f1e3',
    pillBorder: '#dfd0ae',
    pillText: '#664b1a',
  },
  red: {
    primary: '#8a2e2e',
    accent: '#a34343',
    sageStrip: '#f4e2e2',
    sageText: '#662020',
    pillBg: '#f9ebeb',
    pillBorder: '#e2bdbd',
    pillText: '#752323',
  },
};

const LIGHT_MODE_HEAD = `<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <meta name="supported-color-schemes" content="light only" />
  <style>:root { color-scheme: light only; }</style>
</head>`;

/**
 * Render a pill-shaped badge.
 */
export function renderPill(label, theme = THEMES.green) {
  return `<div style="display:inline-block;padding:4px 12px;background:${theme.pillBg};border:1px solid ${theme.pillBorder};border-radius:999px;font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${theme.pillText};">${escapeHtml(label)}</div>`;
}

/**
 * Render a rounded pill CTA button.
 * Returns an empty string if the URL is invalid or uses an unsafe protocol.
 */
export function renderButton(label, url, theme = THEMES.green) {
  const safeUrl = sanitizeUrl(url);
  if (!safeUrl) return '';
  return `<div style="margin-top:20px;"><a href="${escapeHtml(safeUrl)}" style="display:block;text-align:center;padding:13px 22px;background:${theme.primary};color:#ffffff;text-decoration:none;font-size:12.5px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;border-radius:999px;">${escapeHtml(label)}</a></div>`;
}

/**
 * Render a soft rounded bento card for alerts/webhooks.
 */
export function renderCard({ pill, title, bodyHtml }) {
  return `<div style="background:#ffffff;border:1px solid #e6eae4;border-radius:14px;padding:22px 24px;margin-top:16px;box-shadow:0 1px 2px rgba(20,28,24,0.03);">
    ${pill ? `<div style="margin-bottom:12px;">${renderPill(pill)}</div>` : ''}
    ${title ? `<h2 style="margin:0 0 10px;font-size:17px;font-weight:600;letter-spacing:-0.01em;line-height:1.35;color:#141c18;">${escapeHtml(title)}</h2>` : ''}
    <div style="font-size:14px;line-height:1.65;color:#4a5750;">
      ${bodyHtml}
    </div>
  </div>`;
}

/**
 * Wrap alerts and webhooks in a forced light-mode bento + editorial sheet layout.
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
<html lang="en" style="color-scheme:light only;">
${LIGHT_MODE_HEAD}
  <body style="margin:0;padding:36px 16px;background:#eceee9;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#141c18;-webkit-font-smoothing:antialiased;color-scheme:light only;">
    <div style="max-width:600px;margin:0 auto;background:#fafaf7;border:1px solid #dfe3dc;border-radius:16px;overflow:hidden;box-shadow:0 2px 8px rgba(20,28,24,0.04);">
      <!-- Masthead & Header -->
      <div style="padding:28px 30px 24px;text-align:center;border-bottom:1px solid #e8ece5;">
        <div style="font-size:11px;font-weight:600;letter-spacing:0.22em;text-transform:uppercase;color:#627068;margin-bottom:14px;">RELAY</div>
        ${badge ? `<div style="margin-bottom:10px;font-size:11px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:${theme.accent};">${escapeHtml(badge)}</div>` : ''}
        <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:400;line-height:1.3;color:#1c2620;">${escapeHtml(title)}</h1>
        ${subtitle ? `<p style="margin:10px auto 0;max-width:460px;font-size:13.5px;line-height:1.55;color:#5b6961;">${escapeHtml(subtitle)}</p>` : ''}
      </div>

      <!-- Content -->
      <div style="padding:8px 24px 26px;">
        ${cardsHtml}
      </div>

      <!-- Deep Forest Footer -->
      <div style="background:${theme.primary};padding:18px 24px;text-align:center;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#cfe0d4;">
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
        <td style="padding:9px 14px 9px 0;font-size:11.5px;font-weight:600;letter-spacing:0.05em;text-transform:uppercase;color:#68756e;vertical-align:top;white-space:nowrap;border-bottom:1px solid #edf0eb;">${escapeHtml(key)}</td>
        <td style="padding:9px 0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;color:#141c18;word-break:break-word;border-bottom:1px solid #edf0eb;">${escapeHtml(formatted)}</td>
      </tr>`;
    })
    .join('');

  return `<table style="width:100%;border-collapse:collapse;margin-top:16px;border-top:1px solid #edf0eb;">${rows}</table>`;
}

/**
 * Calming, forced light-mode bento & editorial layout for digests.
 */
export function renderDigestLayout({
  eyebrow,
  title,
  subtitle = '',
  cardsHtml,
  footer = 'relay',
}) {
  return `<!doctype html>
<html lang="en" style="color-scheme:light only;">
${LIGHT_MODE_HEAD}
  <body style="margin:0;padding:36px 16px;background:#eceee9;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Helvetica Neue',Helvetica,Arial,sans-serif;color:#141c18;-webkit-font-smoothing:antialiased;color-scheme:light only;">
    <div style="max-width:600px;margin:0 auto;background:#fafaf7;border:1px solid #dfe3dc;border-radius:16px;overflow:hidden;box-shadow:0 2px 8px rgba(20,28,24,0.04);">
      <!-- Editorial Masthead -->
      <div style="padding:30px 30px 26px;text-align:center;border-bottom:1px solid #e8ece5;">
        <div style="font-size:11px;font-weight:600;letter-spacing:0.24em;text-transform:uppercase;color:#5c6b62;margin-bottom:14px;">RELAY</div>
        ${eyebrow ? `<div style="margin-bottom:10px;font-size:10.5px;font-weight:600;letter-spacing:0.15em;text-transform:uppercase;color:#4a7059;">${escapeHtml(eyebrow)}</div>` : ''}
        <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:400;letter-spacing:-0.01em;line-height:1.28;color:#1c2620;">${escapeHtml(title)}</h1>
        ${subtitle ? `<p style="margin:12px auto 0;max-width:460px;font-size:13.5px;line-height:1.55;color:#5b6961;">${escapeHtml(subtitle)}</p>` : ''}
      </div>

      <!-- Bento Sections -->
      <div style="padding:6px 24px 26px;">
        ${cardsHtml}
      </div>

      <!-- Calm Sage Note Band -->
      <div style="background:#dce8dd;padding:14px 24px;text-align:center;font-size:12.5px;line-height:1.5;color:#243c2c;">
        Curated automatically &middot; reply or review in your sheet anytime.
      </div>

      <!-- Deep Forest Footer -->
      <div style="background:#1f3327;padding:18px 24px;text-align:center;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#b9cabf;">
        ${escapeHtml(footer)}
      </div>
    </div>
  </body>
</html>`;
}

/**
 * Render a section container with crisp bento item spacing.
 */
export function renderDigestCard({ label, bodyHtml }) {
  return `<div style="margin-top:22px;">
    ${label ? `<div style="margin-bottom:10px;padding:0 4px;font-size:11px;font-weight:600;letter-spacing:0.13em;text-transform:uppercase;color:#4a7059;">${escapeHtml(label)}</div>` : ''}
    <div>
      ${bodyHtml}
    </div>
  </div>`;
}

export const DEFAULT_SIGNATURE = Object.freeze({
  name: 'Adithya Krishnan',
  role: 'Software Engineer · Open Source',
  email: 'hello@adithyakrishnan.com',
  websiteLabel: 'adithyakrishnan.com',
  websiteUrl: 'https://www.adithyakrishnan.com',
  githubUrl: 'https://github.com/fal3n-4ngel',
  linkedinUrl: 'https://www.linkedin.com/in/fal3n-4ngel/',
  footer: 'kerala, india • adithyakrishnan.com',
});

/**
 * Strip ASCII control characters (and optionally newlines/tabs) plus bidi overrides
 * so untrusted strings cannot inject headers, break layout, or spoof text direction.
 */
export function stripControlChars(value, { allowNewlines = false } = {}) {
  const str = String(value ?? '');
  const cleaned = allowNewlines
    ? str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '')
    : str.replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, ' ');
  return cleaned.trim();
}

function normalizeSignature(signature = {}) {
  const srcObj = signature && typeof signature === 'object' ? signature : {};
  return {
    name: stripControlChars(srcObj.name || DEFAULT_SIGNATURE.name),
    role: stripControlChars(srcObj.role ?? DEFAULT_SIGNATURE.role),
    email: stripControlChars(srcObj.email ?? DEFAULT_SIGNATURE.email),
    websiteLabel: stripControlChars(srcObj.websiteLabel ?? DEFAULT_SIGNATURE.websiteLabel),
    websiteUrl: sanitizeUrl(srcObj.websiteUrl ?? DEFAULT_SIGNATURE.websiteUrl),
    githubUrl: sanitizeUrl(srcObj.githubUrl ?? DEFAULT_SIGNATURE.githubUrl),
    linkedinUrl: sanitizeUrl(srcObj.linkedinUrl ?? DEFAULT_SIGNATURE.linkedinUrl),
  };
}

/**
 * Render the HTML email signature block with protocol-validated links and escaped text.
 */
export function renderSignature(signature = {}, { appearance = 'dark' } = {}) {
  const sig = normalizeSignature(signature);
  const isLight = appearance === 'light';
  const borderTop = isLight ? '#e4e4e7' : '#27272a';
  const accentBar = isLight ? '#18181b' : '#ffffff';
  const nameColor = isLight ? '#18181b' : '#ffffff';
  const roleColor = isLight ? '#52525b' : '#a1a1aa';
  const emailColor = isLight ? '#27272a' : '#e4e4e7';
  const linkColor = isLight ? '#52525b' : '#a1a1aa';
  const dotColor = isLight ? '#d4d4d8' : '#3f3f46';

  const mailHref = sig.email ? sanitizeUrl(`mailto:${sig.email}`) : '';
  const links = [];
  if (sig.websiteUrl) {
    links.push(
      `<a href="${escapeHtml(sig.websiteUrl)}" target="_blank" rel="noopener noreferrer" style="color:${linkColor};text-decoration:none;">${escapeHtml(sig.websiteLabel || sig.websiteUrl)}</a>`
    );
  }
  if (sig.githubUrl) {
    links.push(
      `<a href="${escapeHtml(sig.githubUrl)}" target="_blank" rel="noopener noreferrer" style="color:${linkColor};text-decoration:none;">github</a>`
    );
  }
  if (sig.linkedinUrl) {
    links.push(
      `<a href="${escapeHtml(sig.linkedinUrl)}" target="_blank" rel="noopener noreferrer" style="color:${linkColor};text-decoration:none;">linkedin</a>`
    );
  }

  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-top:24px;border-top:1px solid ${borderTop};">
    <tr>
      <td style="padding-top:16px;">
        <table role="presentation" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width:2px;background:${accentBar};border-radius:2px;"></td>
            <td style="padding-left:12px;">
              <div style="font-size:13.5px;font-weight:600;color:${nameColor};letter-spacing:-0.01em;line-height:1.3;">${escapeHtml(sig.name)}</div>
              ${sig.role ? `<div style="font-size:11.5px;color:${roleColor};font-weight:400;margin-top:2px;line-height:1.35;">${escapeHtml(sig.role)}</div>` : ''}
              <div style="font-size:11.5px;color:${linkColor};margin-top:7px;line-height:1.5;">
                ${mailHref ? `<a href="${escapeHtml(mailHref)}" style="color:${emailColor};text-decoration:none;">${escapeHtml(sig.email)}</a><br />` : ''}
                ${links.join(`<span style="color:${dotColor};"> &middot; </span>`)}
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>`;
}

/**
 * Render the plain-text signature block.
 */
export function renderSignatureText(signature = {}) {
  const sig = normalizeSignature(signature);
  const contactParts = [sig.email, sig.websiteUrl].filter(Boolean);
  return [
    '--',
    sig.name,
    ...(sig.role ? [sig.role] : []),
    ...(contactParts.length > 0 ? [contactParts.join(' | ')] : []),
  ];
}

/**
 * Render a clean, safe common email template with Adithya Krishnan's signature.
 * All dynamic text is control-char stripped and HTML-escaped; all URLs are protocol-validated.
 */
export function renderCommonEmail({
  badge = 'note',
  preheader = '',
  greeting = '',
  title = '',
  paragraphs = [],
  bullets = [],
  meta = [],
  codeBlock = '',
  ctaLabel = '',
  ctaUrl = '',
  includeSignature = true,
  signature = {},
  footer = DEFAULT_SIGNATURE.footer,
  appearance = 'dark',
} = {}) {
  const isLight = appearance === 'light';
  const palette = isLight
    ? {
        bodyBg: '#f5f4f0',
        cardBg: '#ffffff',
        cardBorder: '#e4e4e7',
        divider: '#f1f1ef',
        headerText: '#18181b',
        badgeBg: '#f4f4f5',
        badgeBorder: '#e4e4e7',
        badgeText: '#52525b',
        titleText: '#18181b',
        bodyText: '#3f3f46',
        mutedText: '#71717a',
        codeBg: '#fafaf9',
        codeBorder: '#e4e4e7',
        codeText: '#27272a',
        ctaBg: '#18181b',
        ctaText: '#ffffff',
        footerBg: '#fafaf9',
        footerText: '#71717a',
        colorScheme: 'light',
      }
    : {
        bodyBg: '#000000',
        cardBg: '#0a0a0a',
        cardBorder: '#27272a',
        divider: '#18181b',
        headerText: '#ffffff',
        badgeBg: '#18181b',
        badgeBorder: '#27272a',
        badgeText: '#a1a1aa',
        titleText: '#ffffff',
        bodyText: '#d4d4d8',
        mutedText: '#a1a1aa',
        codeBg: '#111113',
        codeBorder: '#27272a',
        codeText: '#e4e4e7',
        ctaBg: '#ffffff',
        ctaText: '#000000',
        footerBg: '#050505',
        footerText: '#71717a',
        colorScheme: 'dark',
      };

  const safeBadge = stripControlChars(badge);
  const safePreheader = stripControlChars(preheader);
  const safeGreeting = stripControlChars(greeting);
  const safeTitle = stripControlChars(title);
  const safeFooter = stripControlChars(footer);
  const safeCtaLabel = stripControlChars(ctaLabel);
  const safeCtaUrl = sanitizeUrl(ctaUrl);

  const safeParagraphs = Array.isArray(paragraphs)
    ? paragraphs.map((p) => stripControlChars(p, { allowNewlines: true })).filter(Boolean)
    : [];
  const safeBullets = Array.isArray(bullets)
    ? bullets.map((b) => stripControlChars(b)).filter(Boolean)
    : [];
  const safeMeta = Array.isArray(meta)
    ? meta
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          label: stripControlChars(item.label),
          value: stripControlChars(item.value),
        }))
        .filter((item) => item.label && item.value)
    : [];

  const greetingHtml = safeGreeting
    ? `<p style="margin:0 0 14px 0;color:${palette.headerText};font-weight:500;">${escapeHtml(safeGreeting)}</p>`
    : '';

  const paragraphsHtml = safeParagraphs
    .map((p) => `<p style="margin:0 0 14px 0;">${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
    .join('\n');

  const bulletsHtml =
    safeBullets.length > 0
      ? `<ul style="margin:0 0 18px 0;padding-left:18px;color:${palette.bodyText};">${safeBullets
          .map((b) => `<li style="margin-bottom:6px;">${escapeHtml(b)}</li>`)
          .join('')}</ul>`
      : '';

  const metaHtml =
    safeMeta.length > 0
      ? `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 18px 0;background:${palette.codeBg};border:1px solid ${palette.codeBorder};border-radius:6px;">${safeMeta
          .map(
            (row, idx) =>
              `<tr><td style="padding:8px 12px;font-size:12px;color:${palette.mutedText};${idx > 0 ? `border-top:1px solid ${palette.divider};` : ''}width:34%;">${escapeHtml(row.label)}</td><td style="padding:8px 12px;font-size:12.5px;color:${palette.headerText};font-weight:500;${idx > 0 ? `border-top:1px solid ${palette.divider};` : ''}">${escapeHtml(row.value)}</td></tr>`
          )
          .join('')}</table>`
      : '';

  const safeCodeBlock =
    typeof codeBlock === 'string' ? stripControlChars(codeBlock, { allowNewlines: true }) : '';
  const codeBlockHtml = safeCodeBlock
    ? `<pre style="margin:0 0 16px 0;padding:12px 14px;background:${palette.codeBg};border:1px solid ${palette.codeBorder};border-radius:6px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:12px;line-height:1.55;color:${palette.codeText};white-space:pre-wrap;overflow-x:auto;">${escapeHtml(safeCodeBlock)}</pre>`
    : '';

  const ctaHtml =
    safeCtaUrl && safeCtaLabel
      ? `<div style="margin:22px 0 6px 0;"><a href="${escapeHtml(safeCtaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:11px 22px;background:${palette.ctaBg};color:${palette.ctaText};text-decoration:none;font-size:12.5px;font-weight:600;letter-spacing:0.04em;border-radius:6px;">${escapeHtml(safeCtaLabel)}</a></div>`
      : '';

  const signatureHtml = includeSignature ? renderSignature(signature, { appearance }) : '';
  const preheaderHtml = safePreheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(safePreheader)}</div>`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta name="color-scheme" content="${palette.colorScheme}" />
</head>
<body style="margin:0;padding:24px 16px;background:${palette.bodyBg};font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${palette.bodyText};-webkit-font-smoothing:antialiased;">
  ${preheaderHtml}
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background:${palette.cardBg};border:1px solid ${palette.cardBorder};border-radius:10px;overflow:hidden;color:${palette.bodyText};">
    <tr>
      <td style="padding:20px 32px;border-bottom:1px solid ${palette.divider};">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td style="font-size:15px;font-weight:500;letter-spacing:-0.02em;color:${palette.headerText};">${escapeHtml(normalizeSignature(signature).name)}</td>
            <td align="right">${
              safeBadge
                ? `<span style="display:inline-block;padding:3px 10px;background:${palette.badgeBg};border:1px solid ${palette.badgeBorder};border-radius:999px;font-size:10.5px;font-weight:500;letter-spacing:0.08em;text-transform:uppercase;color:${palette.badgeText};">${escapeHtml(safeBadge)}</span>`
                : ''
            }</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px 24px 32px;">
        <h2 style="margin:0 0 16px 0;font-size:22px;line-height:1.25;font-weight:500;color:${palette.titleText};letter-spacing:-0.025em;">${escapeHtml(safeTitle)}</h2>
        <div style="font-size:14.5px;line-height:1.7;color:${palette.bodyText};">
          ${greetingHtml}
          ${paragraphsHtml}
          ${bulletsHtml}
          ${metaHtml}
          ${codeBlockHtml}
        </div>
        ${ctaHtml}
        ${signatureHtml}
      </td>
    </tr>
    ${
      safeFooter
        ? `<tr>
      <td style="padding:12px 32px;background:${palette.footerBg};border-top:1px solid ${palette.divider};font-size:11.5px;color:${palette.footerText};">
        ${escapeHtml(safeFooter)}
      </td>
    </tr>`
        : ''
    }
  </table>
</body>
</html>`;

  const textParts = [
    ...(safeTitle ? [safeTitle, ''] : []),
    ...(safeGreeting ? [safeGreeting, ''] : []),
    ...safeParagraphs,
    ...(safeBullets.length > 0 ? ['', ...safeBullets.map((b) => `- ${b}`)] : []),
    ...(safeMeta.length > 0 ? ['', ...safeMeta.map((m) => `${m.label}: ${m.value}`)] : []),
    ...(safeCodeBlock ? ['', safeCodeBlock] : []),
    ...(safeCtaUrl && safeCtaLabel ? ['', `${safeCtaLabel}: ${safeCtaUrl}`] : []),
    ...(includeSignature ? ['', ...renderSignatureText(signature)] : []),
  ];

  return { html, text: textParts.join('\n') };
}

/**
 * Backward-compatible alias for renderCommonEmail.
 */
export function renderPortfolioEmail(options) {
  return renderCommonEmail(options);
}
