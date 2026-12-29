import asyncio

import httpx

ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed"


def parse(data: dict) -> dict:
    lighthouse = data.get("lighthouseResult") or {}
    audits = lighthouse.get("audits") or {}
    categories = lighthouse.get("categories") or {}

    def num(key):
        value = (audits.get(key) or {}).get("numericValue")
        return None if value is None else round(value, 3)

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
    }


def unavailable(message: str) -> dict:
    return {"available": False, "error": message, "score": None, "lcp_ms": None, "cls": None,
            "inp_ms": None, "fcp_ms": None, "tbt_ms": None, "tap_target_passed": None}


async def run(url: str, strategy: str, api_key: str) -> dict:
    if not api_key:
        return unavailable("PAGESPEED_API_KEY is not configured on the server.")
    params = [("url", url), ("strategy", strategy), ("category", "performance"), ("category", "accessibility")]
    try:
        async with httpx.AsyncClient(timeout=90) as client:
            # Key goes in a header so it never appears in logged URLs.
            r = await client.get(ENDPOINT, params=params, headers={"X-goog-api-key": api_key})
    except httpx.TimeoutException:
        return unavailable("Google PageSpeed timed out.")
    except httpx.HTTPError:
        return unavailable("Could not reach Google PageSpeed.")
    if r.status_code != 200:
        return unavailable(f"Google PageSpeed returned HTTP {r.status_code}.")
    try:
        return parse(r.json())
    except (ValueError, TypeError, KeyError):
        return unavailable("Google PageSpeed sent an unreadable response.")


async def run_both(url: str, api_key: str) -> dict:
    mobile, desktop = await asyncio.gather(run(url, "mobile", api_key), run(url, "desktop", api_key))
    return {"mobile": mobile, "desktop": desktop}
