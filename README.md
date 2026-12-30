# BizAudit AI

Audits a web page and tells you what to fix first. Eight cards cover website health, SEO, performance, mobile, security,
accessibility, business and content, with an action plan, a PDF report, history and a comparison page.

Every finding comes from a fixed rule and a measured fact. **No API key, AI service or paid subscription is needed**, not even
for speed: Lighthouse and axe-core run in our own headless browser.

**Stack:** React, Vite, TypeScript, Tailwind, Framer Motion, React Three Fiber, FastAPI, HTTPX, BeautifulSoup, Node.js,
Lighthouse, axe-core, Puppeteer, Supabase, ReportLab. Optional: OpenAI, Google PageSpeed, n8n.

```mermaid
flowchart LR
  U[Browser] --> F[React on Vercel]
  F -->|REST| A[FastAPI on Vercel]
  A --> C[Scanners]
  C -->|SSRF-safe fetch| W[Audited page]
  A -->|private| L[Browser service: Lighthouse, axe-core, layout]
  L -->|SSRF-safe proxy| W
  C -->|facts| R[Rule engine]
  R -->|findings, scores, plan| A
  A --> S[(Supabase)]
  F -.sign in.-> S
  A -.optional.-> N[OpenAI, PageSpeed, n8n]
```

## Install on Windows (keeps project files off C:)
Needs Node.js 22.19+ and Python 3.11+ installed on D:, and Chrome or Edge (any drive). In PowerShell, from the project folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\run-lab.ps1        # first window
powershell -ExecutionPolicy Bypass -File .\scripts\run-backend.ps1    # second window
powershell -ExecutionPolicy Bypass -File .\scripts\run-frontend.ps1   # third window
```
Open http://localhost:5173. Docker is optional; Docker Desktop stores images on C: unless you move its disk
image location in its settings.

## Environment
All of these are optional. Copy `backend/.env.example` to `backend/.env` (never commit it):

| Variable | Purpose | Without it |
|---|---|---|
| `LAB_URL` | Address of the browser service, `http://127.0.0.1:8100` locally | Speed, layout and axe-core results show as not measured |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Storage and sign-in | Audits are kept in memory, guest only |
| `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET` | Notifications | Skipped |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | AI notes in plain English. OpenAI charges for use | A small notice; everything else is the same |
| `INSIGHT_PROVIDER` | `none` turns AI notes off without removing the key | Follows the key |
| `PAGESPEED_API_KEY` | Backup speed test by Google, see below | Only our own test is used |
| `FRONTEND_ORIGIN` | Allowed CORS origin(s), comma separated | `http://localhost:5173` |

`frontend/.env`: `VITE_API_BASE_URL`, plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for sign-in.

## Google PageSpeed key (optional, free)
Used only when our own browser test fails within 30 seconds.

1. Open the [Google Cloud console](https://console.cloud.google.com/) and create or pick a project.
2. Go to **APIs & Services > Library**, find **PageSpeed Insights API** and choose **Enable**.
3. Go to **APIs & Services > Credentials > Create credentials > API key**.
4. Edit the key and, under **API restrictions**, allow only the PageSpeed Insights API.
5. Put it in `backend/.env` as `PAGESPEED_API_KEY=` and restart the backend. Never put it in the frontend.

Google's current limits are shown under **APIs & Services > PageSpeed Insights API > Quotas**.

## Supabase
Create a project, run `supabase/schema.sql` in the SQL editor (or `supabase/migrations/002_rule_engine.sql` if you
already ran version 1), then copy the URL and keys into the env files.

## Real-visitor speed (optional)
Interaction to Next Paint cannot be measured by a test run. To collect it, run `supabase/migrations/003_web_vitals.sql` once (new
installations already have it), then add the line shown under **Performance > Real visitors** to your own website. It appears in
audits made after 10 visits per device. Set `VITE_MONITOR_VISITS=true` to measure BizAudit's own visitors too.

## n8n (optional)
Import `n8n/bizaudit-workflow.json`, activate it, put its production webhook URL in `N8N_WEBHOOK_URL`, and add
email or CRM nodes. The payload has `event`, `audit_id`, `url`, `status`, `issue_count`. If you set a secret,
verify the `X-BizAudit-Signature` header (HMAC-SHA256 of the raw body).

## Deploy
`vercel.json` puts the website, the API and the browser service in one Vercel project, on one address. It runs on the free
Hobby plan. The browser service has no public address; only the API can call it.

1. **Supabase:** Create a project and run `supabase/schema.sql` in the SQL editor. Vercel needs it: audits held in
   memory would be lost between requests.
2. **Vercel:** Import the repository and keep the Root Directory as the repository root.
3. In the Vercel project's **Settings > Environment Variables**, add `SUPABASE_URL`, `SUPABASE_ANON_KEY` and
   `SUPABASE_SERVICE_ROLE_KEY` (mark this one as sensitive), and optionally `OPENAI_API_KEY`. Then redeploy.
   The first two are public and are also built into the website. `VITE_API_BASE_URL` stays unset.
4. Check that `/api/health` shows `"database": true` and `"lab": true`, then run an audit.

With the Vercel CLI, `vercel deploy` makes a private preview and `vercel deploy --prod` updates the live site.

Hobby includes 4 hours of processor time and 360 GB-hours of memory a month. If they run out, Vercel pauses the functions
until the period ends, so watch **Usage** if the site gets busy.

The per-IP audit limit is counted separately by each running server copy, so on Vercel it is approximate. For a
strict limit, add a Vercel Firewall rate-limit rule on `/api/audits`.

`render.yaml` still works for hosting the API on Render instead; Render may ask for a payment card. In that case set
`VITE_API_BASE_URL` on the website and `FRONTEND_ORIGIN` on Render. The browser service needs about 2 GB of memory, so host
`lab/Dockerfile` somewhere with enough room, keep it private, and set `LAB_URL`. `docker compose up` starts the API and the
browser service together.

## Test
```powershell
cd backend; .\.venv\Scripts\python.exe -m pytest -q
cd ..\lab; npm test
cd ..\frontend; npm run build
```

## Before real customers use it
Have the privacy and terms text in `frontend/src/pages/Legal.tsx` reviewed.

See [docs/API.md](docs/API.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and [docs/SCORING.md](docs/SCORING.md).
