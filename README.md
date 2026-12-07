# relay

Personal event processor powered by **GitHub Actions** and **Resend**.

Accepts events from external apps (`repository_dispatch`) or internal scheduled/manual workflows (`workflow_call` / `workflow_dispatch`), formats them, and sends emails via Resend.

## Setup

Add these secrets in **Settings → Secrets and variables → Actions**:

| Secret | Required | Description |
| --- | --- | --- |
| `RESEND_API_KEY` | Yes | Your Resend API key (`re_...`) |
| `RESEND_TO` | Yes | Default recipient email (comma-separated for multiple) |
| `RESEND_FROM` | Recommended | Verified sender, e.g. `relay <alerts@yourdomain.com>` (defaults to `relay <onboarding@resend.dev>`) |
| `RESEND_REPLY_TO` | Optional | Default Reply-To address |

## Triggering from External Apps

Send a `POST` request to GitHub's `repository_dispatch` endpoint with a fine-grained PAT that has **Contents: Read and write** (or `repo` scope) on `fal3n-4ngel/relay`:

```bash
curl -X POST \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer YOUR_GITHUB_PAT" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  https://api.github.com/repos/fal3n-4ngel/relay/dispatches \
  -d '{
    "event_type": "alert",
    "client_payload": {
      "severity": "critical",
      "source": "my-app",
      "title": "Payment webhook failed",
      "message": "Stripe webhook returned 500 on /api/webhooks",
      "url": "https://example.com/logs"
    }
  }'
```

Any `event_type` is accepted. Built-in handlers:
- `alert` / `error` / `uptime_down` — formatted alert email with severity badge and metadata table
- `digest` / `daily_digest` — formatted summary + bulleted items list
- Any other `event_type` (e.g. `user.signup`, `deploy`) — handled by the generic webhook formatter

## Triggering from Internal Actions

Any workflow in `.github/workflows/` can emit an event into the processor via `workflow_call`:

```yaml
notify:
  uses: ./.github/workflows/process-event.yml
  with:
    event_type: alert
    payload: '{"title":"Backup complete","message":"Snapshot uploaded."}'
  secrets: inherit
```

## Local Testing

```bash
npm test
DRY_RUN=true RESEND_TO=you@example.com EVENT_TYPE=alert EVENT_PAYLOAD='{"title":"Test","message":"Hello"}' npm run process
```
