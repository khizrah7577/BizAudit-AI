# Architecture

```
scanners/   collect facts      -> availability, HTML, content, links, headers, cookies, certificate, browser tests
rules/      judge the facts    -> findings, scores, action plan
services/   run an audit, build the PDF, notify n8n
insights/   optional AI notes  -> OpenAI, only with a key
database/   Supabase, or memory when Supabase is not configured
security/   SSRF-safe fetcher, rate limiter, sign-in check
api/        thin HTTP endpoints, no advice text

lab/        separate Node.js service: Lighthouse, axe-core and layout checks in a headless browser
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

## AI notes

Nothing needs them. `insights/openai.py` is used when `OPENAI_API_KEY` is set. To use another service, for example a local Ollama model, write a class in `backend/app/insights/` and register it:

```python
class Ollama:
    name = "ollama"
    async def generate(self, audit: dict) -> dict: ...  # {"text": "…"}

PROVIDERS["ollama"] = Ollama
```

Then set `INSIGHT_PROVIDER=ollama`. The text is shown separately and labelled as AI. It cannot change findings or scores, and an error in it never fails an audit. Treat page titles and headings in the audit as untrusted text when you build a prompt.

## Decisions

- **SSRF:** http/https on ports 80 and 443 only. Every DNS answer must be public, the connection is pinned to the checked IP, each redirect is checked again, and size and time are limited. robots.txt and sitemaps use the same fetcher.
- **No invented data:** a value that could not be collected is `null` and shown as unavailable.
- **Browser tests** run in `lab/`, one at a time, because two on one processor would distort each other's timings. The browser can only connect through `lab/proxy.js`, which applies the same address rules as the fetcher to every request a page makes.
- **Browser flags on Vercel** are our own short list. The defaults of `@sparticuz/chromium` start software WebGL in the main process, which added about 2.8 s of blocking time to every page, and they turn off web security.
- **Pages drawn by JavaScript** are judged on what the browser shows when the HTML has fewer than 150 words.
- **One failing check never stops the others.** It becomes missing data.
- **Guest audits** can be read by anyone who has the random ID. Signed-in audits are private to their owner.

## Known limits

- Audits run inside the API process. A restart interrupts them, and they are then marked as failed.
- Rate limits are kept in memory, per process.
- One page is audited, not a whole site.
- Up to 20 internal and 10 external links are followed. Sites that refuse automated visitors are reported as unverified, not broken.
- Trust signals and calls to action are recognised by wording, in English only. Reading ease is also English only.
- Speed varies between runs and machines. Interaction to Next Paint needs real visitors, so it only appears with `/vitals.js` on the page or a PageSpeed key.
- Anyone can send numbers to `/api/vitals` with a hand-written request, like any browser-side statistics. Checks on origin, range and rate limit the damage; the numbers never change the Lighthouse score.
