# relay

Minimal, self-hosted notification and email relay powered by **Hono**, **Resend**, and **GitHub Actions**.

Accepts structured events over HTTP (`POST /events`, `POST /events/batch`, `POST /email`) and renders every email through a unified, HTML-escaped, protocol-validated template with an optional configurable signature.

## Features

- **Unified Monochrome Templates**: All alerts, digests, webhooks, and custom emails share one clean layout with `dark` and `light` themes, strict HTML escaping, control-character/bidi stripping, and `http`/`https`/`mailto` URL sanitization.
- **Configurable Signature**: Set `RELAY_SIG_*` environment variables to attach your name, role, email, and links to every email without hardcoding personal details in code.
- **Serverless & Zero-Build**: Pure ESM Node.js (`>=20`) Hono app ready for Vercel (`vercel.json` -> `api/index.mjs`).
- **Safe Dry-Run & Previews**: Preview rendered HTML/text via `POST /preview` or `dryRun: true` on `POST /email`.

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `RESEND_API_KEY` | Yes | Resend API key (`re_...`) |
| `RESEND_TO` | Yes | Default recipient email (comma-separated for multiple) |
| `RESEND_FROM` | Recommended | Verified sender, e.g. `relay <relay@example.com>` |
| `RELAY_SECRET` | Yes | Shared secret checked via `x-relay-secret` or `Authorization: Bearer` |
| `RESEND_REPLY_TO` | Optional | Default Reply-To address |
| `RELAY_ALLOWED_RECIPIENTS` | Optional | Comma-separated allowlist for `/email` recipients |
| `RELAY_SITES` | Optional | Comma-separated URLs for `site-check` and `daily-digest` |
| `RELAY_WEATHER_LAT` / `LON` | Optional | Coordinates for Open-Meteo weather in `daily-digest` (`RELAY_WEATHER_TZ`, `RELAY_WEATHER_LABEL`) |
| `RELAY_SIG_NAME` | Optional | Signature display name (defaults to `relay`) |
| `RELAY_SIG_ROLE` | Optional | Signature subtitle/role |
| `RELAY_SIG_EMAIL` | Optional | Signature email link |
| `RELAY_SIG_WEBSITE_URL` | Optional | Signature website URL (`RELAY_SIG_WEBSITE_LABEL` for link text) |
| `RELAY_SIG_GITHUB_URL` | Optional | Signature GitHub URL |
| `RELAY_SIG_LINKEDIN_URL` | Optional | Signature LinkedIn URL |
| `RELAY_SIG_FOOTER` | Optional | Footer text |

## HTTP Endpoints

- `GET /health` — Health check and non-sensitive configuration flags
- `POST /events` — Process a single event (`alert`, `daily_digest`, `job_digest`, or custom webhook)
- `POST /events/batch` — Process up to 25 events in one request (`{ "events": [...] }`)
- `POST /preview` — Render an event to `{ subject, html, text, tags }` without sending
- `POST /email` — Send a structured custom email (`paragraphs`, `bullets`, `meta`, `codeBlock`, `ctaLabel`/`ctaUrl`, `appearance`, `dryRun`)

### Example Request

```bash
curl -X POST https://your-relay.vercel.app/events \
  -H "Content-Type: application/json" \
  -H "x-relay-secret: YOUR_RELAY_SECRET" \
  -d '{
    "event_type": "alert",
    "payload": {
      "severity": "info",
      "source": "curl",
      "title": "Hello from relay",
      "message": "Relay HTTP endpoint is live."
    }
  }'
```

## Google Sheets + Apps Script Bridge

1. Create a Google Sheet with Row 1 headers:
   `timestamp | event_type | title | message | url | severity | source | status`
2. Open **Extensions → Apps Script** and paste [`apps-script/relay-bridge.gs`](apps-script/relay-bridge.gs).
3. In **Project Settings → Script Properties**, add `RELAY_URL` (`https://your-relay.vercel.app/events`) and `RELAY_SECRET`.
4. Add a time-driven trigger for `processPendingRows` or run it from **Relay → Send Pending Rows**.

## Local Testing

```bash
npm test
DRY_RUN=true RESEND_TO=you@example.com EVENT_TYPE=alert EVENT_PAYLOAD='{"title":"Test","message":"Hello"}' npm run process
```
