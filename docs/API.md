# API

Base URL: `http://localhost:8000`. Interactive docs: `/docs`.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/health` | Status and which integrations are configured |
| POST | `/api/audits` | Body `{"url": "example.com"}`. Returns 202 with `id`, `status: queued`. 5 per 10 minutes per IP |
| POST | `/api/audits/{id}/run` | Runs a queued audit within the request and returns it. Required on Vercel; elsewhere audits start by themselves. No effect once started |
| GET | `/api/audits/{id}` | Poll until `status` is `completed` or `failed` |
| GET | `/api/audits` | Signed-in user's latest 50 audits (Bearer token required) |
| GET | `/api/audits/{id}/report.pdf` | PDF of a completed audit |

Errors are `{"detail": "..."}`: 401 bad session, 404 unknown or not yours, 409 not finished, 413 body too large,
422 invalid or blocked URL, 429 rate limited.

A completed audit contains `availability`, `seo`, `site`, `performance`, `issues`, `scores`, `recommendations`
(`summary`, `phases`, `strengths`), `checks` (counts) and `insights` (`null` unless an AI provider is configured).
See [SCORING.md](SCORING.md) for `scores`.
