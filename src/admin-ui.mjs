/**
 * Self-contained Admin Console HTML for relay.
 * Never embeds server secrets; authenticates requests client-side via x-relay-secret
 * and previews rendered emails inside a strict sandbox="" iframe.
 */
export function renderAdminPage() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>relay · Admin Console</title>
  <style>
    :root {
      --bg: #f6f5f0;
      --surface: #ffffff;
      --surface-muted: #faf9f6;
      --border: #e5e3dc;
      --border-strong: #d4d1c7;
      --text: #18181b;
      --muted: #71717a;
      --accent: #18181b;
      --accent-text: #ffffff;
      --ok-bg: #ecfdf5;
      --ok-text: #065f46;
      --warn-bg: #fffbeb;
      --warn-text: #92400e;
      --err-bg: #fef2f2;
      --err-text: #991b1b;
      --radius: 12px;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
      line-height: 1.5;
    }
    .wrap {
      max-width: 1180px;
      margin: 0 auto;
      padding: 24px 18px 48px;
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      margin-bottom: 18px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .brand-mark {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: var(--accent);
      color: var(--accent-text);
      display: grid;
      place-items: center;
      font-weight: 600;
      font-size: 14px;
      letter-spacing: -0.02em;
    }
    h1 {
      margin: 0;
      font-size: 18px;
      font-weight: 600;
      letter-spacing: -0.02em;
    }
    .sub {
      font-size: 12.5px;
      color: var(--muted);
    }
    .pills {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 500;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--muted);
    }
    .pill.ok { background: var(--ok-bg); color: var(--ok-text); border-color: #a7f3d0; }
    .pill.warn { background: var(--warn-bg); color: var(--warn-text); border-color: #fde68a; }
    .pill.err { background: var(--err-bg); color: var(--err-text); border-color: #fecaca; }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 18px;
    }
    .auth-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      margin-bottom: 18px;
    }
    .auth-bar input[type="password"],
    .auth-bar input[type="text"] {
      flex: 1 1 240px;
      min-width: 180px;
    }
    .grid {
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      gap: 18px;
      align-items: start;
    }
    @media (max-width: 920px) {
      .grid { grid-template-columns: 1fr; }
    }
    .tabs {
      display: flex;
      gap: 6px;
      padding: 4px;
      background: var(--surface-muted);
      border: 1px solid var(--border);
      border-radius: 10px;
      margin-bottom: 16px;
    }
    .tab {
      flex: 1;
      border: 0;
      background: transparent;
      color: var(--muted);
      padding: 8px 10px;
      border-radius: 7px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    .tab.active {
      background: var(--surface);
      color: var(--text);
      box-shadow: 0 1px 2px rgba(0,0,0,0.06);
    }
    .panel { display: none; }
    .panel.active { display: block; }
    .row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    @media (max-width: 560px) {
      .row { grid-template-columns: 1fr; }
    }
    .field { margin-bottom: 12px; }
    label {
      display: block;
      font-size: 12px;
      font-weight: 500;
      color: var(--muted);
      margin-bottom: 4px;
    }
    input[type="text"],
    input[type="password"],
    input[type="email"],
    input[type="url"],
    select,
    textarea {
      width: 100%;
      padding: 8px 10px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: var(--surface);
      color: var(--text);
      font-family: inherit;
      font-size: 13.5px;
      outline: none;
    }
    input:focus, select:focus, textarea:focus {
      border-color: var(--text);
    }
    textarea {
      min-height: 76px;
      resize: vertical;
    }
    textarea.mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12.5px;
    }
    .checks {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      margin: 6px 0 14px;
      font-size: 13px;
    }
    .checks label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      color: var(--text);
      cursor: pointer;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
    }
    button.btn {
      border: 1px solid var(--border-strong);
      background: var(--surface);
      color: var(--text);
      padding: 8px 14px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    button.btn.primary {
      background: var(--accent);
      color: var(--accent-text);
      border-color: var(--accent);
    }
    button.btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .preview-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
    }
    .preview-head h2 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
    }
    iframe#previewFrame {
      width: 100%;
      height: 460px;
      border: 1px solid var(--border);
      border-radius: 9px;
      background: #0a0a0a;
    }
    pre#resultBox {
      margin: 12px 0 0;
      padding: 12px;
      border-radius: 9px;
      border: 1px solid var(--border);
      background: var(--surface-muted);
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12px;
      max-height: 220px;
      overflow: auto;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .hint {
      font-size: 12px;
      color: var(--muted);
      margin-top: 4px;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="brand">
        <div class="brand-mark">r.</div>
        <div>
          <h1>relay admin</h1>
          <div class="sub">Adithya Krishnan · notification &amp; signed email console</div>
        </div>
      </div>
      <div class="pills" id="healthPills">
        <span class="pill">Checking /health…</span>
      </div>
    </header>

    <div class="card auth-bar">
      <input id="secretInput" type="password" placeholder="Enter RELAY_SECRET (kept only in this browser session)" autocomplete="off" />
      <label style="display:inline-flex;align-items:center;gap:6px;margin:0;font-size:12.5px;color:var(--text);cursor:pointer;">
        <input id="rememberSession" type="checkbox" checked /> Remember in session
      </label>
      <button class="btn" id="verifyBtn" type="button">Verify Secret</button>
      <button class="btn" id="refreshHealthBtn" type="button">Refresh Health</button>
    </div>

    <div class="grid">
      <div class="card">
        <div class="tabs">
          <button class="tab active" data-tab="email" type="button">Signed Email</button>
          <button class="tab" data-tab="event" type="button">Dispatch Event</button>
          <button class="tab" data-tab="batch" type="button">Batch Events</button>
        </div>

        <form id="emailForm" class="panel active" data-panel="email">
          <div class="row">
            <div class="field">
              <label for="emailTo">To (comma-separated, optional default)</label>
              <input id="emailTo" type="text" placeholder="hello@adithyakrishnan.com" />
            </div>
            <div class="field">
              <label for="emailSubject">Subject</label>
              <input id="emailSubject" type="text" value="Quick update" required />
            </div>
          </div>

          <div class="row">
            <div class="field">
              <label for="emailBadge">Badge</label>
              <input id="emailBadge" type="text" value="note" />
            </div>
            <div class="field">
              <label for="emailAppearance">Template Theme</label>
              <select id="emailAppearance">
                <option value="dark" selected>Dark (Portfolio Monochrome)</option>
                <option value="light">Light (Calm Editorial)</option>
              </select>
            </div>
          </div>

          <div class="row">
            <div class="field">
              <label for="emailGreeting">Greeting (optional)</label>
              <input id="emailGreeting" type="text" placeholder="Hi there," />
            </div>
            <div class="field">
              <label for="emailTitle">Heading</label>
              <input id="emailTitle" type="text" placeholder="Defaults to Subject" />
            </div>
          </div>

          <div class="field">
            <label for="emailParagraphs">Paragraphs (separate blocks with a blank line)</label>
            <textarea id="emailParagraphs" placeholder="Write your message here..."></textarea>
          </div>

          <div class="row">
            <div class="field">
              <label for="emailBullets">Bullets (one per line)</label>
              <textarea id="emailBullets" placeholder="First item&#10;Second item"></textarea>
            </div>
            <div class="field">
              <label for="emailMeta">Meta rows (key: value per line)</label>
              <textarea id="emailMeta" placeholder="Project: relay&#10;Status: ready"></textarea>
            </div>
          </div>

          <div class="field">
            <label for="emailCode">Code / Quote Block (optional)</label>
            <textarea id="emailCode" class="mono" placeholder="Optional monospace block"></textarea>
          </div>

          <div class="row">
            <div class="field">
              <label for="emailCtaLabel">CTA Label (optional)</label>
              <input id="emailCtaLabel" type="text" placeholder="Visit site" />
            </div>
            <div class="field">
              <label for="emailCtaUrl">CTA URL (https:// or mailto:)</label>
              <input id="emailCtaUrl" type="url" placeholder="https://www.adithyakrishnan.com" />
            </div>
          </div>

          <div class="checks">
            <label><input id="emailSig" type="checkbox" checked /> Include signature</label>
            <label><input id="emailDryRun" type="checkbox" /> Dry run on send</label>
          </div>

          <div class="actions">
            <button class="btn" id="previewEmailBtn" type="button">Preview</button>
            <button class="btn primary" id="sendEmailBtn" type="submit">Send Email</button>
          </div>
        </form>

        <form id="eventForm" class="panel" data-panel="event">
          <div class="row">
            <div class="field">
              <label for="eventType">Event Type</label>
              <select id="eventType">
                <option value="alert">alert</option>
                <option value="daily_digest">daily_digest</option>
                <option value="webhook">webhook (custom)</option>
              </select>
            </div>
            <div class="field">
              <label for="eventSource">Source</label>
              <input id="eventSource" type="text" value="relay-admin" />
            </div>
          </div>

          <div class="row">
            <div class="field">
              <label for="eventSeverity">Severity (for alert)</label>
              <select id="eventSeverity">
                <option value="info">info</option>
                <option value="warn">warn</option>
                <option value="error">error</option>
              </select>
            </div>
            <div class="field">
              <label for="eventTitle">Title</label>
              <input id="eventTitle" type="text" value="Manual admin ping" />
            </div>
          </div>

          <div class="field">
            <label for="eventBody">Message / Body (or JSON items for daily_digest)</label>
            <textarea id="eventBody" placeholder="Notification message..."></textarea>
          </div>

          <div class="field">
            <label for="eventExtra">Extra JSON fields (optional object)</label>
            <textarea id="eventExtra" class="mono" placeholder='{"url": "https://www.adithyakrishnan.com"}'></textarea>
          </div>

          <div class="checks">
            <label><input id="eventDryRun" type="checkbox" checked /> Dry run</label>
          </div>

          <div class="actions">
            <button class="btn" id="previewEventBtn" type="button">Preview Event</button>
            <button class="btn primary" id="sendEventBtn" type="submit">Dispatch Event</button>
          </div>
        </form>

        <form id="batchForm" class="panel" data-panel="batch">
          <div class="field">
            <label for="batchPayload">Events JSON Array</label>
            <textarea id="batchPayload" class="mono" style="min-height:220px;">[
  {
    "type": "alert",
    "severity": "info",
    "source": "relay-admin",
    "title": "Batch check",
    "message": "Triggered from /admin"
  }
]</textarea>
          </div>
          <div class="checks">
            <label><input id="batchDryRun" type="checkbox" checked /> Dry run</label>
          </div>
          <div class="actions">
            <button class="btn primary" id="sendBatchBtn" type="submit">Send Batch</button>
          </div>
        </form>
      </div>

      <div class="card">
        <div class="preview-head">
          <h2>Sandboxed Email Preview</h2>
          <span class="pill" id="statusPill">Idle</span>
        </div>
        <iframe id="previewFrame" sandbox="" title="Sandboxed email preview"></iframe>
        <div class="hint">Rendered inside <code>sandbox=""</code> iframe with zero script or origin privileges.</div>
        <pre id="resultBox">Ready. Enter RELAY_SECRET or run /health check.</pre>
      </div>
    </div>
  </div>

  <script>
    (function () {
      const STORAGE_KEY = 'relay_admin_secret';
      const secretInput = document.getElementById('secretInput');
      const rememberBox = document.getElementById('rememberSession');
      const healthPills = document.getElementById('healthPills');
      const statusPill = document.getElementById('statusPill');
      const previewFrame = document.getElementById('previewFrame');
      const resultBox = document.getElementById('resultBox');

      try {
        const saved = sessionStorage.getItem(STORAGE_KEY);
        if (saved) secretInput.value = saved;
      } catch (_) {}

      function syncSecretStorage() {
        try {
          if (rememberBox.checked && secretInput.value) {
            sessionStorage.setItem(STORAGE_KEY, secretInput.value);
          } else {
            sessionStorage.removeItem(STORAGE_KEY);
          }
        } catch (_) {}
      }
      secretInput.addEventListener('input', syncSecretStorage);
      rememberBox.addEventListener('change', syncSecretStorage);

      function setStatus(label, kind) {
        statusPill.textContent = label;
        statusPill.className = 'pill' + (kind ? ' ' + kind : '');
      }

      function showResult(status, data) {
        resultBox.textContent = 'HTTP ' + status + '\\n' + JSON.stringify(data, null, 2);
      }

      async function api(path, options) {
        const headers = Object.assign({ 'Content-Type': 'application/json' }, (options && options.headers) || {});
        const secret = secretInput.value.trim();
        if (secret) headers['x-relay-secret'] = secret;
        const res = await fetch(path, Object.assign({}, options, { headers }));
        let data = {};
        try { data = await res.json(); } catch (_) {}
        return { ok: res.ok, status: res.status, data };
      }

      async function loadHealth() {
        try {
          const { ok, data } = await api('/api/health', { method: 'GET' });
          if (!ok || !data.ok) {
            healthPills.innerHTML = '<span class="pill err">Health check failed</span>';
            return;
          }
          const cfg = data.configured || {};
          healthPills.innerHTML = [
            '<span class="pill ok">service: ' + (data.service || 'relay') + '</span>',
            '<span class="pill ' + (cfg.secret ? 'ok' : 'warn') + '">secret: ' + (cfg.secret ? 'set' : 'missing') + '</span>',
            '<span class="pill ' + (cfg.resend ? 'ok' : 'warn') + '">resend: ' + (cfg.resend ? 'set' : 'missing') + '</span>',
            '<span class="pill ' + (cfg.to ? 'ok' : 'warn') + '">to: ' + (cfg.to ? 'set' : 'missing') + '</span>'
          ].join('');
        } catch (err) {
          healthPills.innerHTML = '<span class="pill err">Network error</span>';
        }
      }

      document.getElementById('refreshHealthBtn').addEventListener('click', loadHealth);

      document.getElementById('verifyBtn').addEventListener('click', async () => {
        setStatus('Verifying…');
        const res = await api('/api/preview', {
          method: 'POST',
          body: JSON.stringify({ type: 'alert', severity: 'info', source: 'relay-admin', title: 'Auth check', message: 'Secret verified.' }),
        });
        if (res.ok) {
          setStatus('Authenticated', 'ok');
          if (res.data.html) previewFrame.srcdoc = res.data.html;
        } else {
          setStatus('Unauthorized (' + res.status + ')', 'err');
        }
        showResult(res.status, res.data);
      });

      document.querySelectorAll('.tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = btn.getAttribute('data-tab');
          document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === btn));
          document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.getAttribute('data-panel') === target));
        });
      });

      function buildEmailPayload(forceDryRun) {
        const toRaw = document.getElementById('emailTo').value.trim();
        const paragraphs = document.getElementById('emailParagraphs').value
          .split(/\\n\\s*\\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        const bullets = document.getElementById('emailBullets').value
          .split(/\\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        const meta = document.getElementById('emailMeta').value
          .split(/\\n/)
          .map((line) => {
            const i = line.indexOf(':');
            if (i === -1) return null;
            return { label: line.slice(0, i).trim(), value: line.slice(i + 1).trim() };
          })
          .filter((m) => m && m.label && m.value);

        const payload = {
          subject: document.getElementById('emailSubject').value.trim(),
          badge: document.getElementById('emailBadge').value.trim(),
          appearance: document.getElementById('emailAppearance').value,
          greeting: document.getElementById('emailGreeting').value.trim(),
          title: document.getElementById('emailTitle').value.trim(),
          paragraphs,
          bullets,
          meta,
          codeBlock: document.getElementById('emailCode').value,
          ctaLabel: document.getElementById('emailCtaLabel').value.trim(),
          ctaUrl: document.getElementById('emailCtaUrl').value.trim(),
          includeSignature: document.getElementById('emailSig').checked,
          dryRun: forceDryRun ? true : document.getElementById('emailDryRun').checked,
        };
        if (toRaw) payload.to = toRaw;
        return payload;
      }

      async function submitEmail(forceDryRun) {
        const payload = buildEmailPayload(forceDryRun);
        if (!forceDryRun && !payload.dryRun) {
          const recipient = payload.to || 'default RESEND_TO';
          if (!confirm('Send real email "' + payload.subject + '" to ' + recipient + '?')) return;
        }
        setStatus(forceDryRun ? 'Rendering preview…' : 'Sending…');
        const res = await api('/api/email', { method: 'POST', body: JSON.stringify(payload) });
        if (res.ok) {
          setStatus(forceDryRun || payload.dryRun ? 'Preview / Dry Run' : 'Email Sent', 'ok');
          if (res.data.html) previewFrame.srcdoc = res.data.html;
        } else {
          setStatus('Error ' + res.status, 'err');
        }
        showResult(res.status, res.data);
      }

      document.getElementById('previewEmailBtn').addEventListener('click', () => submitEmail(true));
      document.getElementById('emailForm').addEventListener('submit', (e) => {
        e.preventDefault();
        submitEmail(false);
      });

      function buildEventPayload() {
        const type = document.getElementById('eventType').value;
        const source = document.getElementById('eventSource').value.trim() || 'relay-admin';
        const severity = document.getElementById('eventSeverity').value;
        const title = document.getElementById('eventTitle').value.trim();
        const body = document.getElementById('eventBody').value.trim();
        const extraRaw = document.getElementById('eventExtra').value.trim();
        let extra = {};
        if (extraRaw) extra = JSON.parse(extraRaw);

        const payload = Object.assign({ type, source, title }, extra);
        if (type === 'alert') {
          payload.severity = severity;
          if (body) payload.message = body;
        } else if (type === 'daily_digest') {
          if (body) {
            try { payload.items = JSON.parse(body); } catch (_) { payload.items = body.split(/\\n/).filter(Boolean); }
          }
        } else if (body) {
          payload.message = body;
        }
        return payload;
      }

      document.getElementById('previewEventBtn').addEventListener('click', async () => {
        try {
          const payload = buildEventPayload();
          setStatus('Previewing event…');
          const res = await api('/api/preview', { method: 'POST', body: JSON.stringify(payload) });
          setStatus(res.ok ? 'Event Preview' : 'Error ' + res.status, res.ok ? 'ok' : 'err');
          if (res.data.html) previewFrame.srcdoc = res.data.html;
          showResult(res.status, res.data);
        } catch (err) {
          setStatus('Invalid JSON', 'err');
          showResult(400, { error: err.message });
        }
      });

      document.getElementById('eventForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const payload = buildEventPayload();
          payload.dryRun = document.getElementById('eventDryRun').checked;
          setStatus('Dispatching…');
          const res = await api('/api/events', { method: 'POST', body: JSON.stringify(payload) });
          setStatus(res.ok ? 'Dispatched' : 'Error ' + res.status, res.ok ? 'ok' : 'err');
          showResult(res.status, res.data);
        } catch (err) {
          setStatus('Invalid JSON', 'err');
          showResult(400, { error: err.message });
        }
      });

      document.getElementById('batchForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const events = JSON.parse(document.getElementById('batchPayload').value);
          const dryRun = document.getElementById('batchDryRun').checked;
          setStatus('Sending batch…');
          const res = await api('/api/events/batch', { method: 'POST', body: JSON.stringify({ events, dryRun }) });
          setStatus(res.ok ? 'Batch complete' : 'Error ' + res.status, res.ok ? 'ok' : 'err');
          showResult(res.status, res.data);
        } catch (err) {
          setStatus('Invalid JSON', 'err');
          showResult(400, { error: err.message });
        }
      });

      loadHealth();
    })();
  </script>
</body>
</html>`;
}
