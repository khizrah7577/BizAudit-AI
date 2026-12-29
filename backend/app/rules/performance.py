"""Speed rules. They explain Google's measurements; the performance score itself is Google's."""
from .base import NO_DATA, PASSED, Facts, failed, rule

# metric, name, good limit, poor limit (Google's published thresholds), unit, why, fix, effort
METRICS = (
    ("lcp_ms", "Largest Contentful Paint", 2500, 4000, " ms", "It is the moment the main content appears, so it shapes how fast the page feels.",
     "Compress and preload the largest image or text block, and avoid lazy-loading it.", "Moderate"),
    ("cls", "Cumulative Layout Shift", 0.1, 0.25, "", "Content that jumps around makes people lose their place or press the wrong thing.",
     "Set width and height on images and embeds, and reserve space for banners and fonts.", "Moderate"),
    ("inp_ms", "Interaction to Next Paint", 200, 500, " ms", "Real visitors wait this long for the page to react to a tap or click.",
     "Break up long JavaScript tasks and do less work in event handlers.", "Involved"),
    ("fcp_ms", "First Contentful Paint", 1800, 3000, " ms", "Until this point visitors see a blank screen.",
     "Remove render-blocking CSS and scripts, and speed up the server response.", "Moderate"),
    ("tbt_ms", "Total Blocking Time", 200, 600, " ms", "While the browser is busy, taps and scrolling feel stuck.",
     "Split JavaScript bundles and defer scripts that are not needed at first.", "Involved"),
)


def _metric(strategy, key, good, poor, unit):
    def check(f: Facts):
        value = f.performance[strategy][key]
        if value is None:
            return NO_DATA
        if value <= good:
            return PASSED
        shown = round(value, 3) if key == "cls" else round(value)
        return failed(f"Measured {shown}{unit} on {strategy}. Good is {good}{unit} or less.", "High" if value > poor else "Medium")
    return check


for _strategy in ("mobile", "desktop"):
    for _key, _name, _good, _poor, _unit, _why, _fix, _effort in METRICS:
        rule(f"{_strategy}-{_key}", "performance", f"{_name} is slow on {_strategy}" if _key != "cls" else f"Layout shifts on {_strategy}",
             ok=f"{_name} is good on {_strategy}", priority="High", why=_why, fix=_fix, effort=_effort)(
            _metric(_strategy, _key, _good, _poor, _unit))


# Lighthouse opportunities. Older and newer Lighthouse versions use different ids for the same check.
OPPORTUNITIES = (
    ("render-blocking", ("render-blocking-insight", "render-blocking-resources"), "Render-blocking files", "No render-blocking files", "Medium",
     "CSS and scripts in the head hold back the first paint.", "Inline critical CSS and add defer or async to scripts.", "Moderate"),
    ("image-delivery", ("image-delivery-insight", "uses-optimized-images", "modern-image-formats", "uses-responsive-images"), "Images can be smaller",
     "Images are delivered efficiently", "Medium", "Images are often the heaviest part of a page.",
     "Serve WebP or AVIF at the size they are displayed, and compress them.", "Quick"),
    ("unused-js", ("unused-javascript",), "Unused JavaScript", "Little unused JavaScript", "Medium",
     "The browser downloads and parses code the page does not need.", "Remove unused libraries and load features only where they are used.", "Involved"),
    ("unused-css", ("unused-css-rules",), "Unused CSS", "Little unused CSS", "Low",
     "Extra styles slow down the first paint.", "Remove unused styles or split them per page.", "Moderate"),
    ("cache-policy", ("cache-insight", "uses-long-cache-ttl"), "Files are not cached for long", "Files are cached well", "Medium",
     "Returning visitors download the same files again.", "Send a long Cache-Control max-age for versioned images, CSS and scripts.", "Quick"),
    ("text-compression", ("uses-text-compression",), "Text files are not compressed", "Text files are compressed", "Medium",
     "Uncompressed HTML, CSS and JavaScript take several times longer to download.", "Turn on Brotli or gzip on your server or CDN.", "Quick"),
)


def _opportunity(ids):
    def check(f: Facts):
        audits = f.mobile["lighthouse_audits"]
        known = [audits[i] for i in ids if audits and i in audits]
        if not known:
            return NO_DATA
        bad = [a for a in known if a["score"] is not None and a["score"] < 0.9]
        if not bad:
            return PASSED
        return failed("Lighthouse: " + "; ".join(a["display"] or a["title"] for a in bad) + ".")
    return check


for _key, _ids, _title, _ok, _priority, _why, _fix, _effort in OPPORTUNITIES:
    rule(_key, "performance", _title, ok=_ok, priority=_priority, why=_why, fix=_fix, effort=_effort)(_opportunity(_ids))
