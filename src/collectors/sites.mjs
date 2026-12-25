import tls from 'node:tls';

export const SITES = [
  'https://adithyakrishnan.com',
  'https://continuum-home.vercel.app',
  'https://monolith.adithyakrishnan.com',
];

const SSL_WARNING_DAYS = 14;

/**
 * Resolve monitored site URLs from RELAY_SITES env var or default list.
 */
export function getConfiguredSites(env = process.env) {
  const raw = env?.RELAY_SITES;
  if (typeof raw === 'string' && raw.trim()) {
    const parsed = raw.split(',').map((s) => s.trim()).filter(Boolean);
    if (parsed.length > 0) return parsed;
  }
  return SITES;
}

function getSslDaysRemaining(hostname, timeoutMs = 6000) {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host: hostname, port: 443, servername: hostname, rejectUnauthorized: false },
      () => {
        const cert = socket.getPeerCertificate();
        socket.end();
        if (!cert?.valid_to) return resolve(null);
        const days = Math.floor((new Date(cert.valid_to).getTime() - Date.now()) / 86_400_000);
        resolve(days);
      }
    );
    socket.setTimeout(timeoutMs, () => {
      socket.destroy();
      resolve(null);
    });
    socket.on('error', () => resolve(null));
  });
}

export async function checkSite(url, fetchFn = fetch) {
  const { hostname } = new URL(url);
  const start = Date.now();
  try {
    const [res, sslDays] = await Promise.all([
      fetchFn(url, { signal: AbortSignal.timeout(10_000), redirect: 'follow' }),
      getSslDaysRemaining(hostname),
    ]);
    await res.body?.cancel?.().catch(() => {});
    const ms = Date.now() - start;
    const sslExpired = sslDays !== null && sslDays <= 0;
    const sslWarning = sslDays !== null && sslDays > 0 && sslDays <= SSL_WARNING_DAYS;
    const ok = res.ok && !sslExpired;
    const sslText = sslDays !== null
      ? sslExpired
        ? ` · SSL EXPIRED (${sslDays}d)`
        : sslWarning
          ? ` · SSL expires in ${sslDays}d`
          : ` · SSL ${sslDays}d`
      : '';
    return {
      title: hostname,
      url,
      ok,
      sslWarning,
      sslDays,
      badge: `${res.status} · ${ms}ms`,
      body: `${ok ? 'Operational' : sslExpired ? 'SSL Expired' : 'Unhealthy'}${sslText}`,
    };
  } catch (err) {
    return {
      title: hostname,
      url,
      ok: false,
      sslWarning: false,
      sslDays: null,
      badge: 'DOWN',
      body: err?.name === 'TimeoutError' ? 'Request timed out (10s)' : err?.message || 'Connection failed',
    };
  }
}

export async function checkAllSites(sites = getConfiguredSites()) {
  return Promise.all(sites.map((url) => checkSite(url)));
}
