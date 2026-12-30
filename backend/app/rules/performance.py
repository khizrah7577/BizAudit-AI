"""Speed rules. They explain what Lighthouse measured; the performance score itself is Lighthouse's."""
from .base import NO_DATA, NOT_APPLICABLE, PASSED, Facts, failed, no_data, rule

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


FIELD_ONLY = "Field data unavailable. Only real visitors can produce this number, so a test run cannot measure it."


def _metric(strategy, key, good, poor, unit):
    def check(f: Facts):
        value = f.performance[strategy][key]
        if value is None:
            return no_data(FIELD_ONLY if key == "inp_ms" else (f.performance[strategy].get("missing") or {}).get(key, ""))
        if value <= good:
            return PASSED
        shown = round(value, 3) if key == "cls" else round(value)
        return failed(f"{'Real visitors got' if key == 'inp_ms' else 'Measured'} {shown}{unit} on {strategy}. Good is {good}{unit} or less.", "High" if value > poor else "Medium")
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
)


def _opportunity(ids):
    def check(f: Facts):
        # Phone results come first; the computer run stands in when the phone run failed.
        audits = f.mobile["lighthouse_audits"] or f.performance["desktop"]["lighthouse_audits"] or {}
        found = [audits[i] for i in ids if i in audits]
        known = [a for a in found if a["score"] is not None or a.get("mode") == "informative"]
        if not known:
            # A check that broke off has no score either. That is missing data, never a pass.
            return NOT_APPLICABLE if found and all(a.get("mode") == "notApplicable" for a in found) else NO_DATA
        bad = [a for a in known if a["score"] is not None and a["score"] < 0.9]
        if not bad:
            return PASSED
        return failed("Lighthouse: " + "; ".join(a["display"] or a["title"] for a in bad) + ".")
    return check


for _key, _ids, _title, _ok, _priority, _why, _fix, _effort in OPPORTUNITIES:
    rule(_key, "performance", _title, ok=_ok, priority=_priority, why=_why, fix=_fix, effort=_effort)(_opportunity(_ids))


def _speed_index(strategy, good, poor):
    def check(f: Facts):
        value = f.performance[strategy].get("speed_index_ms")
        if value is None:
            return NO_DATA
        return PASSED if value <= good else failed(
            f"Measured {round(value)} ms on {strategy}. Good is {good} ms or less.", "High" if value > poor else "Medium")
    rule(f"{strategy}-speed_index_ms", "performance", f"Page fills in slowly on {strategy}", ok=f"Page fills in quickly on {strategy}", priority="Medium",
         why="Speed Index shows how long visitors watch the page being drawn.",
         fix="Show the main content first: cut render-blocking files, load fonts early and delay carousels and animations.", effort="Moderate")(check)


_speed_index("mobile", 3400, 5800)
_speed_index("desktop", 1300, 2300)


def _resources(f: Facts):
    return (f.lab or {}).get("resources")


@rule("text-compression", "performance", "Text files are not compressed", ok="Text files are compressed", priority="Medium",
      why="Uncompressed HTML, CSS and JavaScript take several times longer to download.", fix="Turn on Brotli or gzip on your server or CDN.")
def text_compression(f: Facts):
    text = (_resources(f) or {}).get("text")
    if text:
        if not text["checked"]:
            return NOT_APPLICABLE
        if not text["uncompressed"]:
            return PASSED
        return failed(f"{text['uncompressed']} of {text['checked']} text files are sent uncompressed ({text['bytes'] / 1000:.0f} kB). "
                      f"The largest is {text['examples'][0]}", "Low" if text["bytes"] < 20_000 else None)
    return _opportunity(("uses-text-compression",))(f)  # reported by PageSpeed only


@rule("page-weight", "performance", "Page is heavy", ok="Page weight is reasonable", priority="Medium",
      why="Everything has to be downloaded, often over a phone connection that people pay for.",
      fix="Start with the largest files listed under Performance. Usually these are images, video or scripts.", effort="Moderate")
def page_weight(f: Facts):
    r = _resources(f)
    if not r:
        return NO_DATA
    mb = r["bytes"] / 1_000_000
    return PASSED if mb <= 2.5 else failed(f"The phone version downloads {mb:.1f} MB. Try to stay under 2.5 MB.", "High" if mb > 6 else None)


@rule("too-many-requests", "performance", "Many separate files", ok="Number of files is reasonable", priority="Low",
      why="Each file adds work for the browser and another chance for a delay.",
      fix="Remove plugins and tags you no longer use, and lazy-load images further down the page.", effort="Moderate")
def request_count(f: Facts):
    r = _resources(f)
    if not r:
        return NO_DATA
    return PASSED if r["count"] <= 100 else failed(f"{r['count']} files are loaded, {r['third_party_count']} of them from other sites.")


@rule("large-images", "performance", "Large image files", ok="Image files are a sensible size", priority="Medium",
      why="One oversized photo can weigh more than the rest of the page.", fix="Resize images to the size they are shown at, and save them as WebP or AVIF.")
def large_images(f: Facts):
    if f.links is None:
        return NO_DATA
    sized = [i for i in f.links["images"] if i.get("bytes")]
    if not f.links["images_total"]:
        return NOT_APPLICABLE
    if not sized:
        return NO_DATA
    big = [i for i in sized if i["bytes"] > 300_000]
    if not big:
        return PASSED
    return failed(f"{len(big)} of {len(sized)} images checked are over 300 kB. The largest is {big[0]['bytes'] / 1_000_000:.1f} MB.",
                  "High" if big[0]["bytes"] > 1_500_000 else None)
