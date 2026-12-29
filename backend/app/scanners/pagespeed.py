"""Google PageSpeed Insights, which runs Lighthouse on Google's servers."""
import asyncio
import re

import httpx

ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed"


CATEGORIES = ("performance", "accessibility", "best-practices", "seo")
SKIPPED_MODES = {"informative", "manual", "notApplicable", "error"}


def _text(value, limit: int = 300) -> str:
    """Lighthouse text contains Markdown links; keep only the words."""
    return re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", str(value or "")).strip()[:limit]


def failed_checks(categories: dict, audits: dict) -> list:
    """Every scored Lighthouse check that did not pass, in Google's own words."""
    out, seen = [], set()
    for name in CATEGORIES:
        for ref in (categories.get(name) or {}).get("auditRefs") or []:
            audit = audits.get(ref.get("id")) or {}
            score = audit.get("score")
            if ref.get("group") == "metrics" or ref.get("id") in seen or score is None or score >= 0.9 \
                    or audit.get("scoreDisplayMode") in SKIPPED_MODES:
                continue
            seen.add(ref["id"])
            out.append({"id": ref["id"], "category": name, "title": _text(audit.get("title"), 160),
                        "description": _text(audit.get("description")), "display": _text(audit.get("displayValue"), 120),
                        "score": score})
    return out[:60]


def parse(data: dict) -> dict:
    lighthouse = data.get("lighthouseResult") or {}
    audits = lighthouse.get("audits") or {}
    categories = lighthouse.get("categories") or {}

    def num(key):
        value = (audits.get(key) or {}).get("numericValue")
        return None if value is None else round(value, 3)

    def category(name):
        value = (categories.get(name) or {}).get("score")
        return None if value is None else round(value * 100)

    score = (categories.get("performance") or {}).get("score")
    # INP is real-user (field) data only; lab runs cannot measure it.
    field = (data.get("loadingExperience") or {}).get("metrics") or {}
    inp = (field.get("INTERACTION_TO_NEXT_PAINT") or {}).get("percentile")
    target = audits.get("target-size") or {}
    return {
        "available": score is not None,
        "error": None if score is not None else "PageSpeed returned no performance score.",
        "score": None if score is None else round(score * 100),
        "lcp_ms": num("largest-contentful-paint"),
        "cls": num("cumulative-layout-shift"),
        "inp_ms": inp,
        "fcp_ms": num("first-contentful-paint"),
        "tbt_ms": num("total-blocking-time"),
        "tap_target_passed": None if target.get("score") is None else target["score"] >= 1,
        "accessibility_score": category("accessibility"),
        "best_practices_score": category("best-practices"),
        "seo_score": category("seo"),
        "lighthouse_version": lighthouse.get("lighthouseVersion"),
        "failed_checks": failed_checks(categories, audits),
        # Used by the rules only; removed before the audit is stored.
        "lighthouse_audits": {k: {"score": a.get("score"), "title": _text(a.get("title"), 160),
                                  "display": _text(a.get("displayValue"), 120)} for k, a in audits.items()},
    }


def unavailable(message: str) -> dict:
    return {"available": False, "error": message, "score": None, "lcp_ms": None, "cls": None,
            "inp_ms": None, "fcp_ms": None, "tbt_ms": None, "tap_target_passed": None,
            "accessibility_score": None, "best_practices_score": None, "seo_score": None, "lighthouse_version": None,
            "failed_checks": [], "lighthouse_audits": None}


async def run(url: str, strategy: str, api_key: str) -> dict:
    if not api_key:
        return unavailable("Speed data needs a free Google PageSpeed key, which is not configured on the server.")
    params = [("url", url), ("strategy", strategy), *(("category", c) for c in CATEGORIES)]
    try:
        async with httpx.AsyncClient(timeout=90) as client:
            # Key goes in a header so it never appears in logged URLs.
            r = await client.get(ENDPOINT, params=params, headers={"X-goog-api-key": api_key})
    except httpx.TimeoutException:
        return unavailable("Google PageSpeed timed out.")
    except httpx.HTTPError:
        return unavailable("Could not reach Google PageSpeed.")
    if r.status_code == 429:
        return unavailable("The Google PageSpeed quota is used up. Try again later.")
    if r.status_code in (400, 401, 403):
        return unavailable(f"Google PageSpeed refused the request (HTTP {r.status_code}). Check the API key and that the API is enabled.")
    if r.status_code != 200:
        return unavailable(f"Google PageSpeed returned HTTP {r.status_code}.")
    try:
        return parse(r.json())
    except (ValueError, TypeError, KeyError, AttributeError):
        return unavailable("Google PageSpeed sent an unreadable response.")


async def run_both(url: str, api_key: str) -> dict:
    mobile, desktop = await asyncio.gather(run(url, "mobile", api_key), run(url, "desktop", api_key))
    return {"mobile": mobile, "desktop": desktop}
