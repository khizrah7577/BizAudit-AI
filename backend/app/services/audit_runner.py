import asyncio
import logging

from ..config import settings
from ..insights.provider import add_insights
from ..rules import Facts, evaluate
from ..scanners import availability, pagespeed, seo, site
from ..security.ssrf import FetchError, UnsafeURLError, safe_fetch
from . import notify

log = logging.getLogger("bizaudit.audit")
_slots = asyncio.Semaphore(3)


async def collect(url: str) -> dict:
    """Run every check. Missing data stays missing; nothing is estimated."""
    seo_data, seo_error, page = None, None, None
    try:
        page = await safe_fetch(url)
        avail = availability.availability_report(page)
        content_type = page.headers.get("content-type", "")
        if not avail["available"]:
            seo_error = "SEO checks skipped because the page did not load successfully."
        elif "html" not in content_type.lower():
            seo_error = "The address did not return an HTML page."
        else:
            seo_data = seo.analyze_html(page.body, page.final_url, page.headers)
            seo_data["truncated"] = page.truncated
    except (FetchError, UnsafeURLError) as exc:
        avail = availability.unavailable_report(url, str(exc))
        seo_error = "SEO checks skipped because the website could not be fetched."

    if avail["available"]:
        perf, site_data = await asyncio.gather(pagespeed.run_both(avail["final_url"], settings.pagespeed_api_key),
                                               site.collect(page))
    else:
        skipped = pagespeed.unavailable("Skipped because the website was not available.")
        perf = {"mobile": skipped, "desktop": dict(skipped)}
        site_data = site.empty()

    report = evaluate(Facts(avail, seo_data, perf, site_data))
    for metrics in perf.values():
        metrics.pop("lighthouse_audits")
    return {"availability": avail, "seo": seo_data, "seo_error": seo_error, "performance": perf, "site": site_data, **report}


async def run_audit(audit_id: str, repo) -> None:
    async with _slots:
        try:
            audit = await repo.claim(audit_id)
            if not audit:
                return  # Another request is already running it.
            results = await collect(audit["url"])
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
