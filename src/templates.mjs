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
    primary: '#ffffff',
    accent: '#a1a1aa',
    sageStrip: '#18181b',
    sageText: '#d4d4d8',
    pillBg: '#18181b',
    pillBorder: '#27272a',
    pillText: '#e4e4e7',
  },
  amber: {
    primary: '#fbbf24',
    accent: '#fbbf24',
    sageStrip: '#272012',
    sageText: '#fde68a',
    pillBg: '#272012',
    pillBorder: '#523b14',
    pillText: '#fcd34d',
  },
  red: {
    primary: '#f87171',
    accent: '#f87171',
    sageStrip: '#2a1414',
    sageText: '#fecaca',
    pillBg: '#2a1414',
    pillBorder: '#5c2323',
    pillText: '#fca5a5',
  },
};

const PORTFOLIO_HEAD = `<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
</head>`;

/**
 * Render a pill-shaped badge.
 */
export function renderPill(label, theme = THEMES.green) {
  return `<div style="display:inline-block;padding:3px 10px;background:${theme.pillBg};border:1px solid ${theme.pillBorder};border-radius:999px;font-size:10.5px;font-weight:500;letter-spacing:0.08em;text-transform:uppercase;color:${theme.pillText};">${escapeHtml(label)}</div>`;
}

/**
 * Render a clean portfolio CTA button.
 * Returns an empty string if the URL is invalid or uses an unsafe protocol.
 */
export function renderButton(label, url, theme = THEMES.green) {
  const safeUrl = sanitizeUrl(url);
  if (!safeUrl) return '';
  const isWhite = theme.primary === '#ffffff';
  const textColor = isWhite ? '#000000' : '#0a0a0a';
  return `<div style="margin-top:20px;"><a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:11px 22px;background:${theme.primary};color:${textColor};text-decoration:none;font-size:12.5px;font-weight:600;letter-spacing:0.04em;border-radius:6px;">${escapeHtml(label)}</a></div>`;
}

/**
 * Render a monochrome portfolio card for alerts/webhooks.
 */
export function renderCard({ pill, title, bodyHtml, theme = THEMES.green }) {
  return `<div style="background:#111113;border:1px solid #27272a;border-radius:8px;padding:18px 20px;margin-top:16px;">
    ${pill ? `<div style="margin-bottom:12px;">${renderPill(pill, theme)}</div>` : ''}
    ${title ? `<h3 style="margin:0 0 10px;font-size:16px;font-weight:500;letter-spacing:-0.015em;line-height:1.35;color:#ffffff;">${escapeHtml(title)}</h3>` : ''}
    <div style="font-size:14px;line-height:1.65;color:#d4d4d8;">
      ${bodyHtml}
    </div>
  </div>`;
}

/**
 * Wrap alerts and webhooks in the unified portfolio-themed layout with signature.
 */
export function renderLayout({
  badge,
  title,
  subtitle = '',
  cardsHtml,
  footer = '',
  theme = THEMES.green,
  signature = {},
  includeSignature = true,
}) {
  const safeBadge = stripControlChars(badge);
  const safeTitle = stripControlChars(title);
  const safeSubtitle = stripControlChars(subtitle);
  const resolvedFooter = footer || signature?.footer || DEFAULT_SIGNATURE.footer;
  const safeFooter = stripControlChars(resolvedFooter);
  const sigName = normalizeSignature(signature).name;

  return `<!doctype html>
<html lang="en">
${PORTFOLIO_HEAD}
<body style="margin:0;padding:24px 16px;background:#000000;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#d4d4d8;-webkit-font-smoothing:antialiased;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background:#0a0a0a;border:1px solid #27272a;border-radius:10px;overflow:hidden;color:#d4d4d8;">
    <tr>
      <td style="padding:20px 32px;border-bottom:1px solid #18181b;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td style="font-size:15px;font-weight:500;letter-spacing:-0.02em;color:#ffffff;">${escapeHtml(sigName)}</td>
            <td align="right">${
              safeBadge
                ? `<span style="display:inline-block;padding:3px 10px;background:${theme.pillBg};border:1px solid ${theme.pillBorder};border-radius:999px;font-size:10.5px;font-weight:500;letter-spacing:0.08em;text-transform:uppercase;color:${theme.pillText};">${escapeHtml(safeBadge)}</span>`
                : ''
            }</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px 24px 32px;">
        <h2 style="margin:0 0 8px 0;font-size:22px;line-height:1.25;font-weight:500;color:#ffffff;letter-spacing:-0.025em;">${escapeHtml(safeTitle)}</h2>
        ${safeSubtitle ? `<p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#a1a1aa;">${escapeHtml(safeSubtitle)}</p>` : ''}
        ${cardsHtml}
        ${includeSignature ? renderSignature(signature, { appearance: 'dark' }) : ''}
      </td>
    </tr>
    <tr>
      <td style="padding:12px 32px;background:#050505;border-top:1px solid #18181b;font-size:11.5px;color:#71717a;">
        ${escapeHtml(safeFooter)}
      </td>
    </tr>
  </table>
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
        <td style="padding:8px 14px 8px 0;font-size:11.5px;font-weight:500;letter-spacing:0.05em;text-transform:uppercase;color:#a1a1aa;vertical-align:top;white-space:nowrap;border-bottom:1px solid #27272a;">${escapeHtml(key)}</td>
        <td style="padding:8px 0;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;color:#e4e4e7;word-break:break-word;border-bottom:1px solid #27272a;">${escapeHtml(formatted)}</td>
      </tr>`;
    })
    .join('');

  return `<table style="width:100%;border-collapse:collapse;margin-top:14px;border-top:1px solid #27272a;">${rows}</table>`;
}

/**
 * Unified portfolio-themed layout for digests with signature.
 */
export function renderDigestLayout({
  eyebrow,
  title,
  subtitle = '',
  cardsHtml,
  footer = '',
  signature = {},
  includeSignature = true,
}) {
  return renderLayout({
    badge: eyebrow || 'digest',
    title,
    subtitle,
    cardsHtml,
    footer,
    theme: THEMES.green,
    signature,
    includeSignature,
  });
}

/**
 * Render a section container with crisp portfolio spacing.
 */
export function renderDigestCard({ label, bodyHtml }) {
  return `<div style="margin-top:20px;">
    ${label ? `<div style="margin-bottom:10px;padding:0 2px;font-size:11px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#a1a1aa;">${escapeHtml(label)}</div>` : ''}
    <div>
      ${bodyHtml}
    </div>
  </div>`;
}

export const DEFAULT_SIGNATURE = Object.freeze({
  name: 'relay',
  role: 'Automated Notifications',
  email: '',
  websiteLabel: '',
  websiteUrl: '',
  githubUrl: '',
  linkedinUrl: '',
  footer: 'relay',
});

/**
 * Resolve optional signature settings from environment variables so no personal
 * details are hardcoded in the public repository.
 */
export function getSignatureFromEnv(env = process.env) {
  const source = env && typeof env === 'object' ? env : {};
  return {
    ...(source.RELAY_SIG_NAME ? { name: source.RELAY_SIG_NAME } : {}),
    ...(source.RELAY_SIG_ROLE !== undefined ? { role: source.RELAY_SIG_ROLE } : {}),
    ...(source.RELAY_SIG_EMAIL ? { email: source.RELAY_SIG_EMAIL } : {}),
    ...(source.RELAY_SIG_WEBSITE_LABEL ? { websiteLabel: source.RELAY_SIG_WEBSITE_LABEL } : {}),
    ...(source.RELAY_SIG_WEBSITE_URL ? { websiteUrl: source.RELAY_SIG_WEBSITE_URL } : {}),
    ...(source.RELAY_SIG_GITHUB_URL ? { githubUrl: source.RELAY_SIG_GITHUB_URL } : {}),
    ...(source.RELAY_SIG_LINKEDIN_URL ? { linkedinUrl: source.RELAY_SIG_LINKEDIN_URL } : {}),
    ...(source.RELAY_SIG_FOOTER ? { footer: source.RELAY_SIG_FOOTER } : {}),
  };
}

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

  const contactLine =
    mailHref || links.length > 0
      ? `<div style="font-size:11.5px;color:${linkColor};margin-top:7px;line-height:1.5;">
                ${mailHref ? `<a href="${escapeHtml(mailHref)}" style="color:${emailColor};text-decoration:none;">${escapeHtml(sig.email)}</a>${links.length > 0 ? '<br />' : ''}` : ''}
                ${links.join(`<span style="color:${dotColor};"> &middot; </span>`)}
              </div>`
      : '';

  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-top:24px;border-top:1px solid ${borderTop};">
    <tr>
      <td style="padding-top:16px;">
        <table role="presentation" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width:2px;background:${accentBar};border-radius:2px;"></td>
            <td style="padding-left:12px;">
              <div style="font-size:13.5px;font-weight:600;color:${nameColor};letter-spacing:-0.01em;line-height:1.3;">${escapeHtml(sig.name)}</div>
              ${sig.role ? `<div style="font-size:11.5px;color:${roleColor};font-weight:400;margin-top:2px;line-height:1.35;">${escapeHtml(sig.role)}</div>` : ''}
              ${contactLine}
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
 * Render a clean, safe common email template with configurable signature.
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
  footer = '',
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
  const safeFooter = stripControlChars(footer || signature?.footer || DEFAULT_SIGNATURE.footer);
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
