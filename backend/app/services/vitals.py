"""Real-visitor measurements (field data), sent by the optional script at /vitals.js."""
from math import ceil
from urllib.parse import urlsplit

METRICS = {"INP": "inp_ms", "LCP": "lcp_ms", "CLS": "cls"}
LIMITS = {"INP": 60_000, "LCP": 120_000, "CLS": 100}  # anything above is a broken or invented value
MIN_VISITS = 10  # fewer visits say more about one person than about the page
DAYS = 28  # the same window Google uses


def page_key(url: str) -> str:
    """host/path without query, port or trailing slash, so personal details in links are never stored."""
    parts = urlsplit(url)
    return f"{(parts.hostname or '').removeprefix('www.')}{parts.path.rstrip('/')}"[:500]


def p75(values: list[float]) -> float:
    """Google judges a page by its 75th percentile: three in four visits were at least this good."""
    ordered = sorted(values)
    return ordered[ceil(len(ordered) * 0.75) - 1]


def attach(performance: dict, rows: list[dict]) -> None:
    """Adds `field` to each strategy and fills INP, the one metric a test run cannot produce."""
    for device, metrics in performance.items():
        found = {name: [float(r["value"]) for r in rows if r["device"] == device and r["metric"] == name] for name in METRICS}
        metrics["field"] = {"needed": MIN_VISITS, "days": DAYS, **{
            key: {"visits": len(found[name]), "value": round(p75(found[name]), 3) if len(found[name]) >= MIN_VISITS else None}
            for name, key in METRICS.items()}}
        if metrics["field"]["inp_ms"]["value"] is not None:
            metrics["inp_ms"] = metrics["field"]["inp_ms"]["value"]
