import pytest

from app.rules import Facts, evaluate, scoring
from app.rules.base import CATEGORIES, NO_DATA, NOT_APPLICABLE, PASSED, REGISTRY, Rule, failed
from app.scanners import pagespeed, seo, site
from app.services.pdf_report import build_pdf

HTML = """<html><head><title>Sample Bakery in Town</title><meta name="Description" content="Fresh bread.">
<meta property="og:title" content="x"><script src="http://cdn.example.org/a.js"></script></head>
<body><h1>Bread</h1><img src=a><img src=b alt=""><a href="/menu">m</a><a href="https://other.example.org"><img src=c alt="Shop"></a>
<a href="/icon"><svg></svg></a><form><input name=q><label>Mail <input name=m></label><input type=hidden></form></body></html>"""
AVAILABLE = {"available": True, "status_code": 200, "response_time_ms": 100, "final_url": "https://example.com/", "redirects": [],
             "https": True, "error": None}
GOOD_HEADERS = {k: "set" for k in site.HEADERS}


def lighthouse(score=0.42, a11y=None, **audits):
    refs = [{"id": k} for k in audits]
    categories = {"performance": {"score": score, "auditRefs": refs}}
    if a11y is not None:
        categories["accessibility"] = {"score": a11y, "auditRefs": []}
    return pagespeed.parse({"lighthouseResult": {"categories": categories, "audits": {
        "largest-contentful-paint": {"numericValue": 6000}, **audits}}})


def facts(html=HTML, mobile=None, desktop=None, availability=AVAILABLE, site_data=None):
    off = pagespeed.unavailable("no key")
    return Facts(availability, seo.analyze_html(html, "https://example.com/") if html else None,
                 {"mobile": mobile or off, "desktop": desktop or off},
                 site_data or {"headers": GOOD_HEADERS, "robots_txt": True, "sitemap_xml": True, "sitemap_url": None})


def keys(report):
    return {i["key"] for i in report["issues"]}


def test_every_rule_is_complete():
    assert len(REGISTRY) > 40
    for r in REGISTRY.values():
        assert r.category in CATEGORIES and r.effort in ("Quick", "Moderate", "Involved")
        assert all((r.title, r.passed_title, r.why, r.fix))


def test_html_facts():
    d = seo.analyze_html(HTML, "https://example.com/")
    assert (d["title"], d["images_total"], d["images_missing_alt"], d["internal_links"]) == ("Sample Bakery in Town", 3, 1, 2)
    assert (d["form_fields"], d["form_fields_unlabelled"]) == (2, 1)
    assert (d["links_total"], d["links_unnamed"], d["insecure_resources"], d["lang"]) == (3, 1, 1, None)


def test_findings_come_from_the_page():
    report = evaluate(facts(mobile=lighthouse()))
    assert {"viewport", "mobile-score", "missing-alt", "no-lang", "mixed-content", "mobile-lcp_ms", "thin-content"} <= keys(report)
    assert not {"no-title", "no-h1", "no-https", "desktop-lcp_ms", "no-hsts"} & keys(report)
    lcp = next(i for i in report["issues"] if i["key"] == "mobile-lcp_ms")
    assert "6000 ms" in lcp["description"] and lcp["priority"] == "High"
    order = ["Critical", "High", "Medium", "Low"]
    ranks = [order.index(i["priority"]) for i in report["issues"]]
    assert ranks == sorted(ranks)


def test_missing_speed_data_is_never_estimated():
    report = evaluate(facts())
    s = report["scores"]
    assert s["performance"] is None and s["mobile"] is None
    assert s["coverage"] == 50 and s["overall"] is not None
    assert not any(i["category"] == "performance" for i in report["issues"])
    assert not any(i["category"] == "performance" for i in report["recommendations"]["strengths"])
    assert "left out" in report["recommendations"]["summary"]


def test_unavailable_site_has_no_scores():
    down = {**AVAILABLE, "available": False, "status_code": None, "response_time_ms": None, "error": "down"}
    report = evaluate(facts(html=None, availability=down, site_data=site.empty()))
    assert keys(report) == {"unavailable"} and report["issues"][0]["priority"] == "Critical"
    assert all(report["scores"][k] is None for k in ("overall", "grade", "performance", "seo", "mobile", "accessibility", "security"))


def test_noindex_caps_seo():
    report = evaluate(facts(HTML.replace("<head>", '<head><meta name="robots" content="noindex">')))
    assert report["issues"][0]["key"] == "noindex" and report["scores"]["seo"] <= scoring.CRITICAL_CAP


def _rule(key, priority):
    return Rule(key, "seo", key, key, priority, "w", "f", "Quick", lambda f: PASSED)


def test_category_score_arithmetic():
    high, medium, low = _rule("a", "High"), _rule("b", "Medium"), _rule("c", "Low")
    assert scoring.category_score([(high, PASSED), (medium, failed("x")), (low, PASSED)]) == 70
    assert scoring.category_score([(high, failed("x", credit=0.5)), (medium, PASSED), (low, PASSED)]) == 70
    assert scoring.category_score([(high, PASSED), (medium, NOT_APPLICABLE), (low, NOT_APPLICABLE)]) == 100
    assert scoring.category_score([(high, NO_DATA), (medium, PASSED), (low, PASSED)]) is None


def test_overall_uses_documented_weights():
    assert sum(scoring.OVERALL_WEIGHTS.values()) == 100
    s = evaluate(facts(mobile=lighthouse(score=0.8, a11y=0.9, **{"target-size": {"score": 1}}), desktop=lighthouse(score=0.95)))["scores"]
    assert (s["performance"], s["accessibility"], s["coverage"]) == (80, 90, 90)
    assert s["sources"]["accessibility"] == "Google Lighthouse"
    assert s["overall"] == round(sum(s[k] * w for k, w in scoring.OVERALL_WEIGHTS.items() if s[k] is not None) / 90)
    assert [scoring.grade(x) for x in (90, 75, 50, 49, None)] == ["Excellent", "Good", "Needs work", "Poor", None]


def test_lighthouse_checks_use_googles_words():
    m = lighthouse(**{"unused-javascript": {"score": 0, "title": "Reduce unused JavaScript", "displayValue": "Est savings of 90 KiB",
                                            "description": "Trim it. [Learn more](https://example.com)."},
                      "redirects": {"score": 1, "title": "ok"}, "diag": {"score": None, "title": "n/a"}})
    assert [c["id"] for c in m["failed_checks"]] == ["unused-javascript"]
    assert m["failed_checks"][0]["description"] == "Trim it. Learn more."
    issue = next(i for i in evaluate(facts(mobile=m))["issues"] if i["key"] == "unused-js")
    assert "90 KiB" in issue["description"]


def test_plan_contains_every_issue_once():
    report = evaluate(facts(mobile=lighthouse()))
    planned = [i["key"] for p in report["recommendations"]["phases"] for i in p["items"]]
    assert sorted(planned) == sorted(i["key"] for i in report["issues"])


def test_robots_and_sitemap_detection():
    assert site.is_robots(b"User-agent: *\nDisallow:") and not site.is_robots(b"<html>User-agent</html>")
    assert site.is_sitemap(b'<?xml version="1.0"?><urlset>') and not site.is_sitemap(b"<html></html>")
    assert site.sitemap_from_robots(b"User-agent: *\nSitemap: https://example.com/map.xml") == "https://example.com/map.xml"
    assert site._verdict(None, site.is_robots) is None


@pytest.mark.parametrize("mobile", [None, lighthouse()])
def test_pdf_escapes_untrusted_text(mobile):
    f = facts(mobile=mobile)
    report = evaluate(f)
    report["issues"][0]["description"] = "<img src='/etc/passwd'/> <b>unclosed"
    pdf = build_pdf({"url": "https://example.com/?a=<x>&b=1", "created_at": "2026-01-01T10:00:00", "availability": f.availability,
                     "performance": f.performance, **report})
    assert pdf.startswith(b"%PDF")
