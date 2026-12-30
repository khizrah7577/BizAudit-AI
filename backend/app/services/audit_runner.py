import asyncio
import logging
import time

from ..config import settings
from ..insights.provider import add_insights
from ..rules import Facts, evaluate
from ..scanners import availability, lab, links, page as page_scan, pagespeed, seo, site
from ..security.ssrf import FetchError, UnsafeURLError, safe_fetch
from . import notify, vitals

log = logging.getLogger("bizaudit.audit")
_slots = asyncio.Semaphore(3)

STEPS = (("page", "Opening the page"), ("content", "Reading search tags and content"), ("security", "Checking security"),
         ("links", "Following links and images"), ("mobile", "Testing on a phone"), ("desktop", "Testing on a computer"),
         ("report", "Writing your action plan"))
MIN_WORDS = 150  # with less text in the HTML, the page is probably drawn by JavaScript


class Progress:
    """Tells the results page which step is running. Losing an update must never hurt the audit."""

    def __init__(self, save=None):
        self.steps = [{"key": k, "label": label, "state": "waiting"} for k, label in STEPS]
        self._save, self._lock = save, asyncio.Lock()

    async def set(self, **states):
        for step in self.steps:
            step["state"] = states.get(step["key"], step["state"])
        if self._save:
            async with self._lock:
                try:
                    await self._save([dict(s) for s in self.steps])
                except Exception:
                    log.warning("Could not save audit progress")

    async def track(self, key, work, fallback):
        """One failing check must not stop the others: it becomes missing data."""
        await self.set(**{key: "running"})
        try:
            result = await work
        except Exception:
            log.exception("Step %s failed", key)
            await self.set(**{key: "failed"})
            return fallback
        lost = isinstance(result, tuple) and not result[0]["available"]
        await self.set(**{key: "failed" if lost else "done"})
        return result


def _read(html, page) -> tuple[dict, dict]:
    return seo.analyze_html(html, page.final_url, page.headers), page_scan.analyze(html, page.final_url)


async def _browser_test(url: str, strategy: str) -> tuple[dict, dict]:
    started = time.monotonic()
    metrics, seen = await lab.run(settings.lab_url, url, strategy)
    # Only after a quick failure: a second slow test would run past the 300 seconds Vercel allows.
    if metrics["score"] is None and settings.pagespeed_api_key and time.monotonic() - started < 30:
        fallback = await pagespeed.run(url, strategy, settings.pagespeed_api_key)
        metrics = fallback if fallback["score"] is not None else metrics
    return metrics, seen


async def collect(url: str, progress: Progress | None = None, field_data=None) -> dict:
    """Run every check. Missing data stays missing; nothing is estimated."""
    progress = progress or Progress()
    seo_data, seo_error, page = None, None, None
    content = {"content": None, "business": None}
    await progress.set(page="running")
    try:
        page = await safe_fetch(url)
        avail = availability.availability_report(page)
        if not avail["available"]:
            seo_error = "The page did not load successfully, so its content was not checked."
        elif "html" not in page.headers.get("content-type", "").lower():
            seo_error = "The address did not return an HTML page."
        else:
            seo_data, content = _read(page.body, page)
    except (FetchError, UnsafeURLError) as exc:
        avail = availability.unavailable_report(url, str(exc))
        seo_error = "The website could not be reached, so its content was not checked."

    links_data, seen, desktop_seen = None, lab.empty(), lab.empty()
    if avail["available"]:
        await progress.set(page="done", content="done" if seo_data else "failed")
        no_test = (pagespeed.unavailable("The browser test failed."), lab.empty())

        async def phone_then_computer():
            # One after the other: two browsers on one processor would slow each other down and skew the results.
            phone = await progress.track("mobile", _browser_test(page.final_url, "mobile"), no_test)
            return phone, await progress.track("desktop", _browser_test(page.final_url, "desktop"), no_test)

        async def no_links():
            return None
        site_data, links_data, ((mobile, seen), (desktop, desktop_seen)) = await asyncio.gather(
            progress.track("security", site.collect(page), site.empty()),
            progress.track("links", links.check(page.body, page.final_url) if seo_data else no_links(), None),
            phone_then_computer())
        perf = {"mobile": mobile, "desktop": desktop}
        if field_data:
            try:
                vitals.attach(perf, await field_data(vitals.page_key(page.final_url)))
            except Exception:  # an extra, for example when the table has not been created yet
                log.warning("Could not read real-visitor measurements", exc_info=True)
        if seo_data:
            words = seo_data["word_count"]
            if words < MIN_WORDS and seen["html"]:
                # Judge what visitors and Google see, but keep reporting how little is in the HTML itself.
                drawn, drawn_content = _read(seen["html"], page)
                if drawn["word_count"] > words:
                    seo_data, content = {**drawn, "rendered": True}, drawn_content
            seo_data.update(html_word_count=words, truncated=page.truncated)
    else:
        skipped = pagespeed.unavailable("Skipped because the website was not available.")
        perf = {"mobile": skipped, "desktop": dict(skipped)}
        site_data = site.empty()

    await progress.set(report="running")
    report = evaluate(Facts(avail, seo_data, perf, site_data, content["content"], content["business"], links_data, seen))
    for metrics in perf.values():
        metrics.pop("lighthouse_audits", None)
    browser = {"layout": seen["layout"], "axe": seen["axe"], "error": seen["error"],
               "resources": {"mobile": seen["resources"], "desktop": desktop_seen["resources"]},
               "screenshots": {"mobile": seen["screenshot"], "desktop": desktop_seen["screenshot"]}}
    return {"availability": avail, "seo": seo_data, "seo_error": seo_error, "performance": perf, "site": site_data,
            "links": links_data, "browser": browser, **content, **report}


async def run_audit(audit_id: str, repo) -> None:
    async with _slots:
        try:
            audit = await repo.claim(audit_id)
            if not audit:
                return  # Another request is already running it.
            results = await collect(audit["url"], Progress(lambda steps: repo.save_progress(audit_id, steps)), repo.field_values)
            audit.pop("progress", None)
            audit.update(results)
            audit["insights"] = await add_insights(audit, settings.insight_provider)
            audit["status"] = "completed"
            await repo.save_results(audit_id, audit)
        except Exception:
            log.exception("Audit %s failed", audit_id)
            try:
                await repo.update(audit_id, {"status": "failed", "error": "The audit could not be completed."})
            except Exception:
                log.exception("Could not mark audit %s as failed", audit_id)
            return
    await notify.audit_completed(audit, settings.n8n_webhook_url, settings.n8n_webhook_secret)
