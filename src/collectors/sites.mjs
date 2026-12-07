import tls from 'node:tls';

export const SITES = [
  'https://adithyakrishnan.com',
  'https://continuum-home.vercel.app',
  'https://monolith.adithyakrishnan.com',
];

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

export async function checkSite(url) {
  const { hostname } = new URL(url);
  const start = Date.now();
  try {
    const [res, sslDays] = await Promise.all([
      fetch(url, { signal: AbortSignal.timeout(10_000), redirect: 'follow' }),
      getSslDaysRemaining(hostname),
    ]);
    const ms = Date.now() - start;
    const ok = res.ok;
    const sslText = sslDays !== null ? ` · SSL ${sslDays}d` : '';
    return {
      title: hostname,
      url,
      ok,
      badge: `${res.status} · ${ms}ms`,
      body: `${ok ? 'Operational' : 'Unhealthy'}${sslText}`,
    };
  } catch (err) {
    return {
      title: hostname,
      url,
      ok: false,
      badge: 'DOWN',
      body: err?.name === 'TimeoutError' ? 'Request timed out (10s)' : err?.message || 'Connection failed',
    };
  }
}

export async function checkAllSites() {
  return Promise.all(SITES.map(checkSite));
}
