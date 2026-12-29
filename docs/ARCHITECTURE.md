# Architecture

- `scanners/` collect facts (availability, SEO, PageSpeed) and `issues.py` turns them into findings and scores.
- `services/` run the audit, call OpenAI, build the PDF and notify n8n.
- `security/` holds the SSRF-safe fetcher, rate limiter and Supabase token check.
- `database/repository.py` stores to Supabase, or in memory when Supabase is not configured.

## Decisions
- **SSRF:** http/https on ports 80/443 only; every DNS answer must be public; the connection is pinned to the
  checked IP; each redirect is re-validated; size and time are capped; environment proxies are ignored.
- **No invented data:** a metric that could not be collected is `null` and shown as "Unavailable".
- **Guest audits:** readable by anyone who has the random ID. Signed-in audits are private to their owner.
- **Scores:** performance is Google's. SEO and mobile are simple deductions defined in `issues.py`.

## Known limits
- Background audits run inside the API process; a restart interrupts them (they are then marked failed).
- Rate limits are per process and kept in memory.
- One page is audited, not a whole site. No browser-based visual inspection.
