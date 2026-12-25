import { pathToFileURL } from 'node:url';
import { checkAllSites } from './sites.mjs';

export function formatSiteCheckPayload(results) {
  const down = results.filter((r) => !r.ok);
  const sslWarnings = results.filter((r) => r.ok && r.sslWarning);
  const allOk = down.length === 0;

  const severity = !allOk ? 'critical' : sslWarnings.length > 0 ? 'warning' : 'info';
  const title = !allOk
    ? `${down.length} of ${results.length} sites down`
    : sslWarnings.length > 0
      ? `SSL expiring soon on ${sslWarnings.length} site${sslWarnings.length > 1 ? 's' : ''}`
      : `All ${results.length} sites operational`;

  const lines = results.map((r) => `${r.title}: ${r.badge} (${r.body})`);
  const meta = Object.fromEntries(results.map((r) => [r.title, `${r.badge} — ${r.body}`]));

  return {
    severity,
    source: 'site-check',
    title,
    message: lines.join('\n'),
    meta,
  };
}

export async function buildSiteCheck() {
  const results = await checkAllSites();
  return formatSiteCheckPayload(results);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const payload = await buildSiteCheck();
  console.log(JSON.stringify(payload));
}
