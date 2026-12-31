<p align="center">
  <img src="docs/assets/relay-icon.jpg" width="88" alt="Relay" />
</p>

<h1 align="center">Relay — Minimalist Event &amp; Email Relay</h1>

<p align="center">
  <a href="https://github.com/fal3n-4ngel/Relay/issues"><img src="https://img.shields.io/github/issues/fal3n-4ngel/Relay?color=fab387&labelColor=303446&style=for-the-badge" alt="Issues"></a>
  <a href="https://github.com/fal3n-4ngel/Relay/stargazers"><img src="https://img.shields.io/github/stars/fal3n-4ngel/Relay?color=ca9ee6&labelColor=303446&style=for-the-badge" alt="Stars"></a>
  <a href="https://github.com/fal3n-4ngel/Relay"><img src="https://img.shields.io/github/repo-size/fal3n-4ngel/Relay?color=ea999c&labelColor=303446&style=for-the-badge" alt="Repo Size"></a>
  <a href="https://github.com/fal3n-4ngel/Relay"><img src="https://img.shields.io/static/v1.svg?style=for-the-badge&label=Node&message=20%2B&logoColor=ca9ee6&colorA=313244&colorB=cba6f7" alt="Node 20+"></a>
</p>

<p align="center">
  <a href="#overview"><strong>Overview</strong></a> ·
  <a href="#core-capabilities"><strong>Capabilities</strong></a> ·
  <a href="#quick-start"><strong>Quick Start</strong></a> ·
  <a href="#http-endpoints"><strong>HTTP API</strong></a> ·
  <a href="#google-sheets--apps-script-bridge"><strong>Apps Script</strong></a>
</p>

---

## Overview

**relay** is a lightweight, self-hostable notification and email relay powered by **Hono**, **Resend**, and **GitHub Actions**.

It accepts structured events over HTTP (`POST /events`, `POST /events/batch`, `POST /email`) or scheduled cron workflows, routes them to dedicated handlers (`alert`, `daily_digest`, `job_digest`, `webhook`), and renders every email through a unified dark monochrome template with a configurable environment-driven signature.

---

## Core Capabilities

- **Unified Dark Monochrome Templates** — All alerts, digests, webhooks, and custom emails share one consistent dark editorial layout (`#000000` / `#0a0a0a`) with severity-aware accents, metadata tables, code blocks, and CTA buttons.
- **Env-Driven Signature** — Configure `RELAY_SIG_*` environment variables to attach your name, role, contact email, and links to every outgoing email with zero hardcoded personal details in code.
- **Multi-Event Routing** — Built-in handlers for `alert` (`error`, `uptime_down`), `daily_digest` (`digest`, `weekly_digest`, `job_digest` with URL deduplication), and generic `webhook` payloads.
- **Batching & Dry-Run Previews** — Process up to 25 events in a single `/events/batch` call, or preview rendered `{ subject, html, text, tags }` via `/preview` and `dryRun: true`.
- **Google Sheets Bridge & Crons** — Includes [`apps-script/relay-bridge.gs`](apps-script/relay-bridge.gs) for sheet-queued automations and GitHub Actions workflows for scheduled digests.

---

## Engineering & Security Highlights

- **Constant-Time Auth** — All mutating and preview endpoints validate `x-relay-secret` or `Authorization: Bearer` using `crypto.timingSafeEqual`.
- **Input & Injection Hardening** — Strict HTML escaping (`escapeHtml`), ASCII control-character and Unicode bidi-override stripping (`stripControlChars`), CRLF header-injection rejection, and `http:` / `https:` / `mailto:` URL protocol sanitization (`sanitizeUrl`).
- **Recipient Allowlisting & Rate Limiting** — Optional `RELAY_ALLOWED_RECIPIENTS` enforcement and per-hour rate limiting on `/email`, plus automatic Resend retries on `429` / `5xx` with `Idempotency-Key`.

---

## Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/fal3n-4ngel/Relay.git
cd Relay
npm ci
```

### 2. Configure Environment

Set these environment variables in Vercel (framework preset: **Other** / zero-config) or your local environment:

| Variable | Required | Description |
| --- | --- | --- |
| `RESEND_API_KEY` | Yes | Resend API key (`re_...`) |
| `RESEND_TO` | Yes | Default recipient email (comma-separated for multiple) |
| `RESEND_FROM` | Recommended | Verified sender, e.g. `relay <relay@example.com>` |
| `RELAY_SECRET` | Yes | Shared secret checked via `x-relay-secret` or `Authorization: Bearer` |
| `RESEND_REPLY_TO` | Optional | Default Reply-To address |
| `RELAY_ALLOWED_RECIPIENTS` | Optional | Comma-separated allowlist for `/email` recipients |
| `RELAY_SITES` | Optional | Comma-separated URLs for `site-check` and `daily-digest` |
| `RELAY_WEATHER_LAT` / `LON` | Optional | Open-Meteo coordinates for `daily-digest` (`RELAY_WEATHER_TZ`, `RELAY_WEATHER_LABEL`) |
| `RELAY_SIG_NAME` | Optional | Signature display name (defaults to `relay`) |
| `RELAY_SIG_ROLE` | Optional | Signature subtitle/role |
| `RELAY_SIG_EMAIL` | Optional | Signature contact email |
| `RELAY_SIG_ICON_URL` | Optional | Optional header favicon/icon URL (`https://...`) |
| `RELAY_SIG_WEBSITE_URL` | Optional | Signature website URL (`RELAY_SIG_WEBSITE_LABEL` for label) |
| `RELAY_SIG_GITHUB_URL` | Optional | Signature GitHub URL |
| `RELAY_SIG_LINKEDIN_URL` | Optional | Signature LinkedIn URL |
| `RELAY_SIG_FOOTER` | Optional | Footer text |

### 3. Run & Verify

```bash
npm test
DRY_RUN=true RESEND_TO=you@example.com EVENT_TYPE=alert EVENT_PAYLOAD='{"title":"Test","message":"Hello"}' npm run process
```

---

## HTTP Endpoints

- `GET /health` — Health check and non-sensitive configuration readiness flags
- `POST /events` — Process a single event (`alert`, `daily_digest`, `job_digest`, or custom webhook)
- `POST /events/batch` — Process up to 25 events in one request (`{ "events": [...] }`)
- `POST /preview` — Render an event to `{ subject, html, text, tags }` without sending email
- `POST /email` — Send a structured custom email (`paragraphs`, `bullets`, `meta`, `codeBlock`, `ctaLabel`/`ctaUrl`, `dryRun`)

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

---

## Google Sheets + Apps Script Bridge

1. Create a Google Sheet with Row 1 headers:
   `timestamp | event_type | title | message | url | severity | source | status`
2. Open **Extensions → Apps Script** and paste [`apps-script/relay-bridge.gs`](apps-script/relay-bridge.gs).
3. In **Project Settings → Script Properties**, add:
   - `RELAY_URL` = `https://your-relay.vercel.app/events`
   - `RELAY_SECRET` = your `RELAY_SECRET`
4. Add a time-driven trigger for `processPendingRows` or run it manually from **Relay → Send Pending Rows**.

---

## Contributors

<table>
<tr>
    <td align="center">
        <a href="https://github.com/fal3n-4ngel">
            <img src="https://avatars.githubusercontent.com/u/79042374?v=4" width="100" alt="fal3n-4ngel"/>
            <br />
            <sub><b>Adithya Krishnan</b></sub>
        </a>
    </td>
</tr>
</table>

## Star History

<a href="https://www.star-history.com/?repos=fal3n-4ngel%2FRelay&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=fal3n-4ngel/Relay&type=date&theme=dark&legend=top-left" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=fal3n-4ngel/Relay&type=date&legend=top-left" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=fal3n-4ngel/Relay&type=date&legend=top-left" />
 </picture>
</a>
