# BizAudit AI

AI-powered website audit and business analysis platform: availability, SEO, Google PageSpeed (mobile and desktop),
AI recommendations and PDF reports.

**Stack:** React, Vite, TypeScript, Tailwind, Framer Motion, React Three Fiber, Recharts, FastAPI, HTTPX,
BeautifulSoup, ReportLab, Supabase, n8n.

```mermaid
flowchart LR
  U[Browser] --> F[React frontend on Vercel]
  F -->|REST| A[FastAPI on Render]
  F -.sign in.-> S[(Supabase Auth and Postgres)]
  A -->|SSRF-safe fetch| W[Audited website]
  A --> P[PageSpeed Insights]
  A --> O[OpenAI]
  A -->|service key| S
  A -.optional.-> N[n8n webhook]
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
| `PAGESPEED_API_KEY` | Google Cloud key with PageSpeed Insights API enabled | Speed data shows as unavailable |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | AI recommendations | AI tab shows as unavailable |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Storage and sign-in | Audits are kept in memory, guest only |
| `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET` | Notifications | Skipped |
| `FRONTEND_ORIGIN` | Allowed CORS origin(s), comma separated | `http://localhost:5173` |

`frontend/.env`: `VITE_API_BASE_URL`, plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for sign-in.

## Supabase
Create a project, run `supabase/schema.sql` in the SQL editor, then copy the URL and keys into the env files.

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

## Before publishing
Replace the GitHub link and contact email at the top of `frontend/src/components/Footer.tsx`, and review the
privacy and terms text.

See [docs/API.md](docs/API.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
