import { pathToFileURL } from 'node:url';
import { checkAllSites } from './sites.mjs';

export async function buildSiteCheck() {
  const results = await checkAllSites();
  const down = results.filter((r) => !r.ok);
  const allOk = down.length === 0;

  const lines = results.map((r) => `${r.title}: ${r.badge} (${r.body})`);
  const meta = Object.fromEntries(results.map((r) => [r.title, `${r.badge} — ${r.body}`]));

  return {
    severity: allOk ? 'info' : 'critical',
    source: 'site-check',
    title: allOk
      ? `All ${results.length} sites operational`
      : `${down.length} of ${results.length} sites down`,
    message: lines.join('\n'),
    meta,
  };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const payload = await buildSiteCheck();
  console.log(JSON.stringify(payload));
}
