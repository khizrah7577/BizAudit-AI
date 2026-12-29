# Architecture

```
scanners/   collect facts      -> availability, HTML, site files and headers, PageSpeed
rules/      judge the facts    -> findings, scores, action plan
services/   run an audit, build the PDF, notify n8n
insights/   optional AI slot   -> empty by default
database/   Supabase, or memory when Supabase is not configured
security/   SSRF-safe fetcher, rate limiter, sign-in check
api/        thin HTTP endpoints, no advice text
```

## Add a rule

Add a function to a file in `backend/app/rules/`. It is registered, scored, planned and printed automatically.

```python
@html_rule("no-favicon", "seo", "Missing favicon", ok="Favicon is set", priority="Low",
           why="…", fix="…", effort="Quick")
def favicon(s):
    return PASSED if s["favicon"] else failed("No icon link was found.")
```

Return `PASSED`, `failed("evidence")`, `NOT_APPLICABLE` or `NO_DATA`. If the rule needs a new fact, collect it in `scanners/` first.

## Add an AI provider later

Nothing needs one. To add commentary, for example with a local Ollama model, write a class in `backend/app/insights/` and register it:

```python
class Ollama:
    name = "ollama"
    async def generate(self, audit: dict) -> str: ...

PROVIDERS["ollama"] = Ollama
```

Then set `INSIGHT_PROVIDER=ollama`. The text is shown separately and labelled as AI. It cannot change findings or scores, and an error in it never fails an audit. Treat page titles and headings in the audit as untrusted text when you build a prompt.

## Decisions

- **SSRF:** http/https on ports 80 and 443 only. Every DNS answer must be public, the connection is pinned to the checked IP, each redirect is checked again, and size and time are limited. robots.txt and sitemaps use the same fetcher.
- **No invented data:** a value that could not be collected is `null` and shown as unavailable.
- **Lighthouse** runs on Google's servers through the PageSpeed Insights API, so the backend needs no Chrome.
- **Guest audits** can be read by anyone who has the random ID. Signed-in audits are private to their owner.

## Known limits

- Audits run inside the API process. A restart interrupts them, and they are then marked as failed.
- Rate limits are kept in memory, per process.
- One page is audited, not a whole site.
- Content that only appears after JavaScript runs is not seen by the HTML rules. Lighthouse does see it.
