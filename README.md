# BizAudit AI

Audits a web page and tells you what to fix first: SEO, speed, mobile, accessibility and security, with a PDF report.

Every finding comes from a fixed rule and a measured fact. **No OpenAI key, AI service or paid subscription is needed.**

**Stack:** React, Vite, TypeScript, Tailwind, Framer Motion, React Three Fiber, FastAPI, HTTPX, BeautifulSoup,
Google PageSpeed Insights (Lighthouse), Supabase, ReportLab, n8n (optional).

```mermaid
flowchart LR
  U[Browser] --> F[React on Vercel]
  F -->|REST| A[FastAPI on Render]
  A --> C[Scanners]
  C -->|SSRF-safe fetch| W[Audited page]
  C --> P[Google PageSpeed]
  C -->|facts| R[Rule engine]
  R -->|findings, scores, plan| A
  A --> S[(Supabase)]
  F -.sign in.-> S
  A -.optional.-> N[n8n]
```

## Install on Windows (keeps project files off C:)
Needs Node.js 20+ and Python 3.11+ installed on D:. In PowerShell, from the project folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\run-backend.ps1    # first window
powershell -ExecutionPolicy Bypass -File .\scripts\run-frontend.ps1   # second window
```
Open http://localhost:5173. Docker is optional; Docker Desktop stores images on C: unless you move its disk
image location in its settings.

## Environment
`backend/.env` (never commit it):

| Variable | Purpose | Without it |
|---|---|---|
| `PAGESPEED_API_KEY` | Free Google key, see below | Speed and mobile scores show as unavailable |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Storage and sign-in | Audits are kept in memory, guest only |
| `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET` | Notifications | Skipped |
| `INSIGHT_PROVIDER` | Optional AI add-on, see [ARCHITECTURE](docs/ARCHITECTURE.md) | No AI is used |
| `FRONTEND_ORIGIN` | Allowed CORS origin(s), comma separated | `http://localhost:5173` |

`frontend/.env`: `VITE_API_BASE_URL`, plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for sign-in.

## Google PageSpeed key (free)
1. Open the [Google Cloud console](https://console.cloud.google.com/) and create or pick a project.
2. Go to **APIs & Services > Library**, find **PageSpeed Insights API** and choose **Enable**.
3. Go to **APIs & Services > Credentials > Create credentials > API key**.
4. Edit the key and, under **API restrictions**, allow only the PageSpeed Insights API.
5. Put it in `backend/.env` as `PAGESPEED_API_KEY=` and restart the backend. Never put it in the frontend.

Google's current limits are shown under **APIs & Services > PageSpeed Insights API > Quotas**.

## Supabase
Create a project, run `supabase/schema.sql` in the SQL editor (or `supabase/migrations/002_rule_engine.sql` if you
already ran version 1), then copy the URL and keys into the env files.

## n8n (optional)
Import `n8n/bizaudit-workflow.json`, activate it, put its production webhook URL in `N8N_WEBHOOK_URL`, and add
email or CRM nodes. The payload has `event`, `audit_id`, `url`, `status`, `issue_count`. If you set a secret,
verify the `X-BizAudit-Signature` header (HMAC-SHA256 of the raw body).

## Deploy (no local CLI needed)
1. Push this folder to a GitHub repository named `BizAudit-AI`.
2. **Render:** New > Blueprint, choose the repository (`render.yaml`), enter the secret values.
3. **Vercel:** Import the repository, set Root Directory to `frontend`, add `VITE_API_BASE_URL` = your Render URL.
4. Set `FRONTEND_ORIGIN` on Render to the Vercel URL and redeploy.
5. Check `https://YOUR-API/api/health`, then run an audit from the Vercel site.

## Test
```powershell
cd backend; .\.venv\Scripts\python.exe -m pytest -q
cd ..\frontend; npm run build
```

## Before real customers use it
Have the privacy and terms text in `frontend/src/pages/Legal.tsx` reviewed.

See [docs/API.md](docs/API.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and [docs/SCORING.md](docs/SCORING.md).
