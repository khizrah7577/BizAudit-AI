"""Deterministic findings and scores, computed only from collected data."""

PRIORITY_ORDER = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3}
PENALTY = {"Critical": 30, "High": 15, "Medium": 8, "Low": 3}


def _issue(category, key, title, description, why, priority, solution):
    return {"category": category, "key": key, "title": title, "description": description,
            "why_it_matters": why, "priority": priority, "solution": solution}


def availability_issues(a: dict) -> list:
    out = []
    if not a["available"]:
        out.append(_issue("availability", "unavailable", "Website is not available",
                          a["error"] or f"The server answered with HTTP {a['status_code']}.",
                          "Visitors and search engines cannot use a page that does not load.", "Critical",
                          "Check DNS, hosting, TLS certificate and server logs."))
        return out
    if not a["https"]:
        out.append(_issue("availability", "no-https", "Page is not served over HTTPS",
                          "The final address uses plain HTTP.", "Browsers mark HTTP pages as not secure.", "High",
                          "Install a TLS certificate and redirect all HTTP traffic to HTTPS."))
    if a["response_time_ms"] > 1500:
        out.append(_issue("performance", "slow-response", "Slow server response",
                          f"The first response took {a['response_time_ms']} ms from our server.",
                          "A slow first byte delays everything else.", "Medium",
                          "Add caching or a CDN and review server-side processing."))
    if len(a["redirects"]) > 1:
        out.append(_issue("availability", "redirect-chain", "Redirect chain",
                          f"{len(a['redirects'])} redirects happen before the page loads.",
                          "Each redirect adds delay.", "Low", "Redirect directly to the final address."))
    return out


def seo_issues(s: dict) -> list:
    out = []
    add = lambda *args: out.append(_issue("seo", *args))
    title, desc = s["title"], s["meta_description"]
    if not title:
        add("no-title", "Missing page title", "No <title> was found.",
            "The title is the headline shown in search results.", "High", "Add a unique, descriptive title.")
    elif not 10 <= len(title) <= 65:
        add("title-length", "Title length could be better", f"The title is {len(title)} characters.",
            "Very short titles say little and long ones are cut off.", "Low", "Aim for roughly 10 to 65 characters.")
    if not desc:
        add("no-description", "Missing meta description", "No meta description was found.",
            "Search engines often show it as the result snippet.", "Medium",
            "Write a one or two sentence summary of the page.")
    elif not 50 <= len(desc) <= 165:
        add("description-length", "Meta description length", f"The description is {len(desc)} characters.",
            "It may be cut off or too thin.", "Low", "Aim for roughly 50 to 165 characters.")
    if not s["h1"]:
        add("no-h1", "Missing H1 heading", "No H1 was found in the HTML.",
            "The H1 tells visitors and search engines what the page is about.", "High", "Add one clear H1.")
    elif len(s["h1"]) > 1:
        add("multiple-h1", "Several H1 headings", f"{len(s['h1'])} H1 headings were found.",
            "One main heading gives a clearer structure.", "Low", "Keep one H1 and use H2 for sections.")
    if not s["h2"]:
        add("no-h2", "No H2 headings", "The page has no H2 section headings.",
            "Subheadings make content easier to scan.", "Low", "Split content into sections with H2 headings.")
    if s["images_missing_alt"]:
        add("missing-alt", "Images without alt text",
            f"{s['images_missing_alt']} of {s['images_total']} images have no alt attribute.",
            "Screen readers and image search rely on alt text.", "Medium",
            "Describe meaningful images; use alt=\"\" for decorative ones.")
    if not s["canonical"]:
        add("no-canonical", "Missing canonical URL", "No canonical link was found.",
            "Duplicate addresses can split ranking signals.", "Low", "Add a rel=canonical link.")
    missing = [k for k in ("og:title", "og:description", "og:image") if not s["open_graph"].get(k)]
    if missing:
        add("open-graph", "Incomplete Open Graph tags", "Missing: " + ", ".join(missing) + ".",
            "Shared links will look plain on social networks.", "Low", "Add the missing Open Graph meta tags.")
    robots = f"{s['robots_meta'] or ''} {s['x_robots_tag'] or ''}".lower()
    if "noindex" in robots:
        add("noindex", "Page is blocked from search engines", "A noindex directive was found.",
            "The page will not appear in search results.", "Critical", "Remove noindex if this page should be found.")
    if not s["internal_links"]:
        add("no-internal-links", "No internal links", "No links to other pages of this site were found in the HTML.",
            "Search engines discover pages through links.", "Medium", "Link to your main pages with normal anchors.")
    if not s["viewport"] or "width=device-width" not in s["viewport"].replace(" ", "").lower():
        out.append(_issue("mobile", "viewport", "Viewport is not mobile ready",
                          f"Viewport meta: {s['viewport'] or 'missing'}.",
                          "Phones may render a shrunken desktop layout.", "High",
                          '<meta name="viewport" content="width=device-width, initial-scale=1">'))
    return out


def performance_issues(perf: dict) -> list:
    out = []
    for strategy, m in perf.items():
        if not m["available"]:
            continue
        category = "mobile" if strategy == "mobile" else "performance"
        label = strategy.capitalize()
        if m["score"] < 90:
            pri = "Critical" if m["score"] < 25 else "High" if m["score"] < 50 else "Medium"
            out.append(_issue(category, f"{strategy}-score", f"{label} performance score is {m['score']}",
                              "Google Lighthouse rates this page below the 90+ good range.",
                              "Slow pages lose visitors.", pri,
                              "Optimise images, reduce JavaScript and use caching."))
        for key, limit, name, unit, fix in (
            ("lcp_ms", 2500, "Largest Contentful Paint", "ms", "Compress and preload the main image or text block."),
            ("cls", 0.1, "Cumulative Layout Shift", "", "Reserve space for images, ads and fonts."),
            ("inp_ms", 200, "Interaction to Next Paint", "ms", "Break up long JavaScript tasks."),
            ("fcp_ms", 1800, "First Contentful Paint", "ms", "Remove render-blocking CSS and scripts."),
            ("tbt_ms", 200, "Total Blocking Time", "ms", "Split bundles and defer non-essential scripts."),
        ):
            if m[key] is not None and m[key] > limit:
                out.append(_issue(category, f"{strategy}-{key}", f"{label}: {name} needs work",
                                  f"Measured {m[key]}{unit}; the good threshold is {limit}{unit}.",
                                  "This affects how fast and stable the page feels.",
                                  "High" if m[key] > limit * 2 else "Medium", fix))
    if perf["mobile"].get("tap_target_passed") is False:
        out.append(_issue("mobile", "tap-targets", "Tap targets are too small or close",
                          "Lighthouse reported touch target size problems.",
                          "Small buttons are hard to press on phones.", "Medium",
                          "Make targets at least 24×24 CSS px with space between them."))
    return out


def _deduct(issues: list) -> int:
    return max(0, 100 - sum(PENALTY[i["priority"]] for i in issues))


def scores(availability: dict, seo: dict | None, perf: dict, issues: list) -> dict:
    """Performance comes from Google. SEO and mobile are BizAudit heuristics. None means unavailable."""
    seo_score = None if seo is None else _deduct([i for i in issues if i["category"] == "seo"])
    mobile_score = None
    if perf["mobile"]["available"]:
        score = perf["mobile"]["score"]
        if any(i["key"] == "viewport" for i in issues):
            score -= 25
        if perf["mobile"]["tap_target_passed"] is False:
            score -= 10
        mobile_score = max(0, score)
    return {"performance": perf["mobile"]["score"], "desktop_performance": perf["desktop"]["score"],
            "seo": seo_score, "mobile": mobile_score}


def build(availability: dict, seo: dict | None, perf: dict) -> tuple[list, dict]:
    issues = availability_issues(availability)
    if seo is not None:
        issues += seo_issues(seo)
    issues += performance_issues(perf)
    issues.sort(key=lambda i: PRIORITY_ORDER[i["priority"]])
    return issues, scores(availability, seo, perf, issues)
