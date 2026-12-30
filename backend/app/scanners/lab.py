"""Client for the browser service in /lab, which runs Lighthouse, axe-core and layout checks without any API key."""
import logging

import httpx

from . import pagespeed

log = logging.getLogger("bizaudit.lab")


def empty() -> dict:
    return {"layout": None, "axe": None, "html": None, "resources": None, "screenshot": None, "error": None}


async def run(lab_url: str, url: str, strategy: str, timeout: float = 110) -> tuple[dict, dict]:
    """Returns (metrics in the same shape as PageSpeed, everything else the browser saw)."""
    if not lab_url:
        return _failed("The browser test service is not set up on this server.")
    try:
        # The host may route its internal network through environment settings, so unlike safe_fetch this uses them.
        # The address is our own service, never something a visitor typed.
        async with httpx.AsyncClient(timeout=httpx.Timeout(timeout, connect=10)) as client:
            r = await client.post(f"{lab_url.rstrip('/')}/audit", json={"url": url, "strategy": strategy})
    except httpx.TimeoutException:
        return _failed("The browser test took too long, so it was stopped.")
    except httpx.HTTPError as exc:
        log.warning("Browser service unreachable: %s: %s", type(exc).__name__, str(exc)[:300])
        return _failed("The browser test service could not be reached. If you run BizAudit yourself, start the lab service.")
    try:
        data = r.json()
    except ValueError:
        return _failed(f"The browser test service failed (HTTP {r.status_code}).")
    if r.status_code != 200:
        return _failed(f"The browser test did not finish: {str(data.get('error') or r.status_code)[:200]}")
    runtime = (data.get("lighthouseResult") or {}).get("runtimeError") or {}
    metrics = pagespeed.parse(data)
    if runtime.get("message") and not metrics["available"]:
        metrics = pagespeed.unavailable(f"Lighthouse could not load the page: {pagespeed._text(runtime['message'], 200)}")
    metrics["source"] = "lab"
    seen = {k: data.get(k) for k in empty() if k != "error"}
    if not str(seen["screenshot"] or "").startswith("data:image/") or len(seen["screenshot"]) > 200_000:
        seen["screenshot"] = None
    return metrics, {**seen, "error": data.get("layout_error") or data.get("axe_error")}


def _failed(message: str) -> tuple[dict, dict]:
    return pagespeed.unavailable(message), {**empty(), "error": message}
