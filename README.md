# relay

Personal event processor powered by **Hono (Vercel)**, **GitHub Actions**, and **Resend**.

Accepts events over HTTP (`POST /events` on Vercel — ideal for Google Sheets Apps Script & external apps) as well as internal scheduled GitHub Actions (`site-check.yml`, `daily-digest.yml`).

## 1. Deploy API on Vercel

Import `fal3n-4ngel/relay` into Vercel (framework preset: **Other** / zero-config) and set these **Environment Variables**:

| Variable | Required | Description |
| --- | --- | --- |
| `RESEND_API_KEY` | Yes | Your Resend API key (`re_...`) |
| `RESEND_TO` | Yes | Default recipient email (comma-separated for multiple) |
| `RESEND_FROM` | Recommended | Verified sender, e.g. `relay <relay@adithyakrishnan.com>` |
| `RELAY_SECRET` | Yes | Shared secret checked via `x-relay-secret` or `Authorization: Bearer` |
| `RESEND_REPLY_TO` | Optional | Default Reply-To address |
| `RELAY_SITES` | Optional | Comma-separated URLs for `site-check` and `daily-digest` |

### HTTP Endpoints

- `GET /admin` (or `GET /api/admin`) — Admin Console UI for composing signed emails, previewing templates, and dispatching events
- `GET /health` — health check and non-sensitive config readiness flags
- `POST /email` — send a custom portfolio-themed email with signature (`dark` or `light` appearance, `dryRun` preview supported)
- `POST /events` — process a single event and send email via Resend
- `POST /events/batch` — process up to 25 events in one request (`{ "events": [...] }`)
- `POST /preview` — render an event to `{ subject, html, text, tags }` without sending email

### Accessing the Admin UI

1. Open `https://your-relay.vercel.app/admin` (or `http://localhost:3000/admin` when running locally with `npx vercel dev`).
2. Enter your `RELAY_SECRET` in the top bar (stored only in your browser's `sessionStorage`, never in server HTML) and click **Verify Secret**.
3. Use the tabs to:
   - **Signed Email**: compose, live-preview (in a `sandbox=""` iframe), and send emails via `/api/email`
   - **Dispatch Event**: preview or send `alert`, `daily_digest`, and `webhook` events via `/api/preview` and `/api/events`
   - **Batch Events**: send multiple events via `/api/events/batch`

### Test the HTTP Endpoint

```bash
curl -X POST https://your-relay.vercel.app/events \
  -H "Content-Type: application/json" \
  -H "x-relay-secret: YOUR_RELAY_SECRET" \
  -d '{
    "event_type": "alert",
    "payload": {
      "severity": "info",
      "source": "curl",
      "title": "Hello from Vercel",
      "message": "Relay HTTP endpoint is live."
    }
  }'
```

## 2. Google Sheets + Apps Script Bridge

Use a Google Sheet as a queue for Gemini scheduled runs (or any automation):

1. Create a Google Sheet with Row 1 headers:
   `timestamp | event_type | title | message | url | severity | source | status`
2. Open **Extensions → Apps Script**, paste [`apps-script/relay-bridge.gs`](apps-script/relay-bridge.gs), and save.
3. In **Project Settings → Script Properties**, add:
   - `RELAY_URL` = `https://your-relay.vercel.app/events`
   - `RELAY_SECRET` = your `RELAY_SECRET`
4. Add a **Time-driven trigger** for `processPendingRows` (e.g. every 5 or 15 minutes), or run it manually from the **Relay → Send Pending Rows** menu.

Any row with `status` blank or `PENDING` is sent to `relay` and marked `SENT`.

## 3. GitHub Actions Crons

- **Daily Digest** (`.github/workflows/daily-digest.yml`): runs daily at 08:00 IST (`30 2 * * *`)

These use the `PRD` environment secrets in GitHub Actions (`RESEND_API_KEY`, `RESEND_FROM`, `RESEND_TO`).

## Local Testing

```bash
npm test
DRY_RUN=true RESEND_TO=you@example.com EVENT_TYPE=alert EVENT_PAYLOAD='{"title":"Test","message":"Hello"}' npm run process
```
