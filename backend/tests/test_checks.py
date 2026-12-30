"""The checks added in version 3: browser results, links, cookies, content, business, reuse and the optional AI notes."""
import asyncio
import json
from dataclasses import replace
from datetime import datetime, timezone
from types import SimpleNamespace

import httpx
import pytest

from app.insights import openai, provider
from app.rules import Facts, evaluate
from app.scanners import lab, links, page, pagespeed, seo, site, tls
from app.security.ssrf import FetchError, FetchResult, UnsafeURLError
from app.services import audit_runner
from tests.test_api import client  # noqa: F401  (fixture)
from tests.test_rules import AVAILABLE, HTML, facts, keys

SHOP = """<html lang="en"><head><title>Handmade oak tables | Oakline</title></head><body>
<nav><a href="/about">About us</a><a href="/privacy">Privacy policy</a></nav>
<h1>Oak tables built to last a lifetime</h1><h3>Skipped a level</h3><a class="btn" href="/quote">Get a free quote</a>
<p>""" + " ".join(["We build oak tables by hand in our small workshop. Each table is made from local oak and lasts for years."] * 9) + """</p>
<p>Trusted by 200 customers. Call (555) 123-4567 or write to hello@oakline.example.</p>
<a href="https://www.instagram.com/oakline">Instagram</a><a href="https://www.facebook.com/sharer/sharer.php?u=x">Share</a>
<form><input name=name><textarea></textarea></form></body></html>"""


def read(html=SHOP):
    return page.analyze(html, "https://oakline.example/")


def test_content_and_business_facts():
    d = read()
    b, c = d["business"], d["content"]
    assert b["ctas"] == ["Get a free quote"] and b["emails"] == ["hello@oakline.example"] and b["phones_in_text"] == ["(555) 123-4567"]
    assert [s["name"] for s in b["social"]] == ["Instagram"]  # a share button is not a profile
    assert b["privacy_page"].endswith("/privacy") and b["about_page"].endswith("/about") and b["forms"] == 1
    assert "Customer names or case studies" in b["proof"]
    assert {"oak", "tables"} <= {k["term"] for k in c["keywords"]} and c["readability"]["reading_ease"] > 50


def test_readability_tells_easy_from_hard():
    easy = page.readability(["The cat sat on the mat. The dog ran to the park. We like to eat warm bread at home."] * 6)
    hard = page.readability(["Organisational interoperability necessitates comprehensive infrastructural standardisation methodologies."] * 16)
    assert easy["reading_ease"] > 85 and hard["reading_ease"] < 10
    assert page.readability(["Too short to judge."]) is None


def test_other_languages_are_not_judged_with_english_rules():
    german = "<html lang='de'><body><h1>Tische aus Eiche</h1><p>" + "Wir bauen Tische aus Eiche in unserer Werkstatt. " * 30 + "</p></body></html>"
    d = read(german)
    f = Facts(AVAILABLE, seo.analyze_html(german, "https://x.example/"), facts().performance, site.empty(), d["content"], d["business"])
    assert not {"hard-to-read", "no-cta", "no-proof", "keyword-stuffing"} & keys(evaluate(f))


def test_new_categories_are_scored_from_the_page():
    d = read()
    f = Facts(AVAILABLE, seo.analyze_html(SHOP, "https://oakline.example/"), facts().performance, site.empty(), d["content"], d["business"])
    report = evaluate(f)
    assert {"phone-not-tappable", "heading-order"} <= keys(report)
    assert not {"no-cta", "no-contact", "no-privacy-page", "no-proof"} & keys(report)
    assert report["scores"]["business"] > 80 and report["scores"]["content"] is not None
    statuses = [r["status"] for r in report["results"]]
    assert (statuses.count("passed"), statuses.count("failed")) == (report["checks"]["passed"], report["checks"]["failed"])


def seen(**extra):
    size = {"overflow": 0, "wide": [], "small_text_share": 0, "targets": 10, "tiny_targets": 0, "tiny_examples": []}
    sizes = [{**size, "label": n, "width": w} for n, w in (("Small phone", 360), ("Phone", 390), ("Tablet", 768))]
    return {**lab.empty(), "layout": {"sizes": sizes}, "axe": {"violations": []}, **extra}


def test_browser_findings():
    base = facts()
    results = seen(resources={"count": 140, "bytes": 7_000_000, "third_party_count": 60},
                   axe={"violations": [{"id": "color-contrast", "impact": "serious", "help": "Contrast", "count": 4},
                                       {"id": "image-alt", "impact": "critical", "help": "Alt", "count": 1}]})
    results["layout"]["sizes"][0].update(overflow=80, wide=["table.prices"])
    results["layout"]["sizes"][1].update(small_text_share=40, tiny_targets=5)
    report = evaluate(Facts(base.availability, base.seo, base.performance, base.site, lab=results))
    found = {i["key"]: i for i in report["issues"]}
    assert {"sideways-scroll", "small-text", "tap-targets", "axe-serious", "page-weight", "too-many-requests"} <= set(found)
    assert "axe-critical" not in found  # missing alt text already has its own finding
    assert "table.prices" in found["sideways-scroll"]["description"] and found["page-weight"]["priority"] == "High"
    assert not {"sideways-scroll", "axe-serious", "page-weight"} & keys(evaluate(base))  # no browser, no claims


def test_cookies_keep_flags_but_never_values():
    cookies = site.read_cookies(["sessionid=TOPSECRET; Path=/; Secure", "theme=dark; Secure; HttpOnly; SameSite=Lax", "csrftoken=abc; Secure; SameSite=Lax"])
    assert "TOPSECRET" not in str(cookies)
    report = evaluate(facts(site_data={**site.empty(), "cookies": cookies}))
    assert "cookie-httponly" in keys(report) and "cookie-samesite" in keys(report) and "cookie-secure" not in keys(report)
    assert "sessionid" in next(i for i in report["issues"] if i["key"] == "cookie-httponly")["description"]
    assert not {"cookie-secure", "cookie-samesite"} & keys(evaluate(facts(site_data={**site.empty(), "cookies": []})))


def test_certificate_expiry():
    cert = {"notAfter": "Jan 20 12:00:00 2027 GMT", "issuer": ((("organizationName", "Let's Encrypt"),),)}
    now = datetime(2027, 1, 18, tzinfo=timezone.utc)
    info = tls.summary(cert, "TLSv1.3", now)
    assert info["days_left"] == 2 and info["issuer"] == "Let's Encrypt"
    issue = next(i for i in evaluate(facts(site_data={**site.empty(), "tls": info}))["issues"] if i["key"] == "certificate-expiry")
    assert issue["priority"] == "Critical"


def test_links_are_followed_and_refusals_are_not_called_broken(monkeypatch):
    async def fetch(url, **kw):
        if "gone.example" in url:
            raise FetchError("The domain could not be resolved.")
        if "slow" in url:
            raise FetchError("The website took too long to respond.")
        if "10.0.0.1" in url:
            raise UnsafeURLError("private")
        status = 404 if "missing" in url else 403 if "guarded" in url else 200
        return FetchResult(url, url, status, {"content-length": "2000000", "content-type": "image/png"}, b"", 5)
    monkeypatch.setattr(links, "safe_fetch", fetch)
    html = """<a href="/ok">a</a><a href="/missing">b</a><a href="https://guarded.example/">c</a><a href="https://gone.example/">d</a>
              <a href="/slow">e</a><a href="http://10.0.0.1/">f</a><a href="#x">g</a><a href="mailto:a@b.c">h</a><img src="/big.png">"""
    d = asyncio.run(links.check(html, "https://example.com/"))
    assert {b["url"] for b in d["broken"]} == {"https://example.com/missing", "https://gone.example/"}
    assert (d["checked"], d["unverified"], d["internal_total"], d["external_total"]) == (6, 3, 3, 3)
    base = facts()
    report = evaluate(Facts(base.availability, base.seo, base.performance, base.site, links=d))
    assert {"broken-links", "large-images"} <= keys(report)


REAL_CLIENT = httpx.AsyncClient


def mock_http(monkeypatch, module, reply):
    monkeypatch.setattr(module.httpx, "AsyncClient", lambda **kw: REAL_CLIENT(transport=httpx.MockTransport(reply)))


def test_lab_results_and_failures(monkeypatch):
    lhr = {"lighthouseVersion": "13", "categories": {"performance": {"score": 0.9, "auditRefs": []}}, "audits": {"speed-index": {"numericValue": 1200}}}
    mock_http(monkeypatch, lab, lambda r: httpx.Response(200, json={"lighthouseResult": lhr, "layout": {"sizes": []}, "screenshot": "javascript:alert(1)"}))
    metrics, extra = asyncio.run(lab.run("http://lab.test", "https://example.com/", "mobile"))
    assert (metrics["score"], metrics["speed_index_ms"], metrics["source"]) == (90, 1200, "lab") and extra["screenshot"] is None
    mock_http(monkeypatch, lab, lambda r: httpx.Response(500, json={"error": "Chrome crashed"}))
    metrics, extra = asyncio.run(lab.run("http://lab.test", "https://example.com/", "mobile"))
    assert not metrics["available"] and "Chrome crashed" in metrics["error"] and metrics["score"] is None
    assert "not set up" in asyncio.run(lab.run("", "https://example.com/", "mobile"))[0]["error"]


def test_one_failing_check_does_not_stop_the_others(client, monkeypatch):  # noqa: F811
    async def explode(*a, **k):
        raise RuntimeError("boom")
    monkeypatch.setattr(links, "check", explode)
    monkeypatch.setattr(lab, "run", explode)
    created = client.post("/api/audits", json={"url": "broken-parts.example.com"}).json()
    done = client.get(f"/api/audits/{created['id']}").json()
    assert done["status"] == "completed" and done["links"] is None and done["scores"]["seo"] is not None
    assert done["performance"]["mobile"]["score"] is None and "progress" not in done


def test_javascript_pages_are_judged_as_visitors_see_them(client, monkeypatch):  # noqa: F811
    async def fetch(url, **kw):
        return FetchResult(url, url, 200, {"content-type": "text/html"}, b"<html><body><div id=root></div></body></html>", 50)

    async def browser(lab_url, url, strategy, **kw):
        return pagespeed.unavailable("x"), {**lab.empty(), "html": SHOP}
    monkeypatch.setattr(audit_runner, "safe_fetch", fetch)
    monkeypatch.setattr(lab, "run", browser)
    result = asyncio.run(audit_runner.collect("https://oakline.example/"))
    found = {i["key"] for i in result["issues"]}
    assert result["seo"]["rendered"] and "no-title" not in found and "no-h1" not in found and "thin-content" in found


def test_recent_results_are_reused_and_say_so(client):  # noqa: F811
    first = client.post("/api/audits", json={"url": "reuse.example.com"}).json()
    again = client.post("/api/audits", json={"url": "reuse.example.com"}).json()
    assert again["id"] != first["id"] and again["status"] == "completed" and again["reused_from"] == first["created_at"]
    full = client.get(f"/api/audits/{again['id']}").json()
    assert full["results"] and full["scores"] == client.get(f"/api/audits/{first['id']}").json()["scores"]
    assert client.get(f"/api/audits/{again['id']}/report.pdf").content.startswith(b"%PDF")
    fresh = client.post("/api/audits", json={"url": "reuse.example.com", "fresh": True}).json()
    assert "reused_from" not in fresh
    summary = client.get(f"/api/audits/{first['id']}?view=summary").json()
    assert summary["summary"] and summary["scores"] and "browser" not in summary


def test_progress_is_reported():
    saved = []

    async def save(steps):
        saved.append({s["key"]: s["state"] for s in steps})

    async def go():
        p = audit_runner.Progress(save)

        async def ok():
            return 1
        return await p.track("links", ok(), None)
    assert asyncio.run(go()) == 1 and [s["links"] for s in saved] == ["running", "done"]


@pytest.fixture
def audit():
    d = read()
    f = Facts(AVAILABLE, seo.analyze_html(HTML, "https://example.com/"), facts().performance, site.empty(), d["content"], d["business"])
    return {"availability": AVAILABLE, "seo": f.seo, **d, **evaluate(f)}


def test_ai_notes_with_a_key(monkeypatch, audit):
    sent = []
    notes = {"summary": "Fine.", "business_insights": ["a"], "recommendations": ["b"]}

    def reply(request):
        sent.append(request)
        return httpx.Response(200, json={"output": [{"type": "reasoning"}, {"type": "message", "content": [{"type": "output_text", "text": json.dumps(notes)}]}]})
    monkeypatch.setattr(openai, "settings", SimpleNamespace(openai_api_key="test-key", openai_model="test-model"))
    mock_http(monkeypatch, openai, reply)
    result = asyncio.run(provider.add_insights(audit, "openai"))
    assert (result["provider"], result["text"], result["recommendations"]) == ("openai", "Fine.", ["b"])
    assert "test-key" not in json.dumps(result) and "hello@oakline.example" not in sent[0].content.decode()


@pytest.mark.parametrize("response", [httpx.Response(401, json={}), httpx.Response(200, json={"output": []})])
def test_ai_failure_never_reaches_the_audit(monkeypatch, audit, response):
    monkeypatch.setattr(openai, "settings", SimpleNamespace(openai_api_key="k", openai_model="m"))
    mock_http(monkeypatch, openai, lambda r: response)
    assert asyncio.run(provider.add_insights(audit, "openai")) is None
    assert asyncio.run(provider.add_insights(audit, "")) is None


def test_a_failed_lookup_only_costs_the_shortcut(client, monkeypatch):  # noqa: F811
    from app.api import audit as audit_api

    async def broken(*a):
        raise httpx.ConnectError("database is away")
    monkeypatch.setattr(audit_api.repo, "find_recent", broken)
    assert client.post("/api/audits", json={"url": "example.com"}).status_code == 202


def test_typing_mistakes_do_not_use_up_the_limit(client, monkeypatch):  # noqa: F811
    from app.api import audit as audit_api
    from app.security.ratelimit import RateLimiter
    limiter = RateLimiter(1, 60)
    monkeypatch.setattr(audit_api, "scan_limiter", limiter)
    assert [client.post("/api/audits", json={"url": u}).status_code for u in ("not a url", "ftp://x.com", "example.com", "example.com")] == [422, 422, 202, 429]


def test_supabase_lists_stay_small(monkeypatch):
    from app.database import repository
    seen = []

    def reply(request):
        seen.append(request.url.params)
        return httpx.Response(200, json=[{"id": "1", "url": "u", "user_id": "me", "status": "queued", "error": None, "scores": None}])
    mock_http(monkeypatch, repository, reply)
    repo = repository.SupabaseRepository("https://x.test", "sb_secret_test")
    rows = asyncio.run(repo.list_for_user("me"))
    assert "scores" not in rows[0] and rows[0]["summary"]
    assert "*" not in seen[0]["select"] and "browser" not in seen[0]["select"]  # screenshots would exceed the response limit
    asyncio.run(repo.find_recent("https://a.example/", None, 10))
    assert (seen[1]["user_id"], seen[1]["result->>reused_from"], seen[1]["status"]) == ("is.null", "is.null", "eq.completed")


LHR = {"categories": {"performance": {"score": None, "auditRefs": []}}, "audits": {
    "largest-contentful-paint": {"score": None, "scoreDisplayMode": "error", "errorMessage": "The page did not display content that qualifies (NO_LCP)"},
    "total-blocking-time": {"score": None, "scoreDisplayMode": "error", "errorMessage": "x (NO_LCP)"},
    "first-contentful-paint": {"score": 1, "numericValue": 607.6}, "cumulative-layout-shift": {"score": 1, "numericValue": 0},
    "speed-index": {"score": 1, "numericValue": 900}, "unused-javascript": {"score": None, "scoreDisplayMode": "error", "errorMessage": "boom"},
    "image-delivery-insight": {"score": None, "scoreDisplayMode": "notApplicable"}, "cache-insight": {"score": 1, "scoreDisplayMode": "metricSavings"}}}


def _perf_results(metrics, lab_data=None):
    from tests.test_rules import facts
    report = evaluate(replace(facts(mobile=metrics, desktop=metrics), lab=lab_data))
    return {r["key"]: r for r in report["results"] if r["category"] == "performance"}, report


def test_missing_lcp_keeps_the_rest_and_never_counts_as_passed():
    from app.scanners import pagespeed
    m = pagespeed.parse({"lighthouseResult": LHR})
    assert (m["score"], m["lcp_ms"], m["tbt_ms"], m["fcp_ms"], m["cls"], m["speed_index_ms"]) == (None, None, None, 607.6, 0, 900)
    assert m["available"] and "fades in" in m["missing"]["lcp_ms"] and "fades in" in m["error"]
    results, report = _perf_results(m)
    assert results["mobile-lcp_ms"]["status"] == results["mobile-tbt_ms"]["status"] == results["mobile-inp_ms"]["status"] == "no_data"
    assert "fades in" in results["mobile-lcp_ms"]["reason"] and "Field data unavailable" in results["mobile-inp_ms"]["reason"]
    assert results["mobile-fcp_ms"]["status"] == results["cache-policy"]["status"] == "passed"
    assert results["unused-js"]["status"] == "no_data"  # it broke off; this used to count as passed
    assert "image-delivery" not in results
    assert report["scores"]["performance"] is None


def test_text_compression_uses_real_transfer_sizes():
    from app.scanners import pagespeed
    m = pagespeed.parse({"lighthouseResult": LHR})

    def status(text):
        res = {"count": 3, "bytes": 1000, "third_party_count": 0, "text": text}
        return _perf_results(m, {"resources": res, "layout": None, "axe": None})[0].get("text-compression", {}).get("status")
    assert status({"checked": 4, "uncompressed": 0, "bytes": 0, "examples": []}) == "passed"
    assert status({"checked": 4, "uncompressed": 1, "bytes": 90_000, "examples": ["https://a.test/app.js"]}) == "failed"
    assert status({"checked": 0, "uncompressed": 0, "bytes": 0, "examples": []}) is None  # does not apply


def test_inp_needs_enough_real_visits():
    from app.services import vitals
    rows = [{"device": "mobile", "metric": "INP", "value": v} for v in range(100, 1000, 100)]
    perf = {"mobile": {"inp_ms": None, "tbt_ms": 50}, "desktop": {"inp_ms": None}}
    vitals.attach(perf, rows)
    assert perf["mobile"]["inp_ms"] is None and perf["mobile"]["field"]["inp_ms"] == {"visits": 9, "value": None}
    vitals.attach(perf, rows + [{"device": "mobile", "metric": "INP", "value": 1000}])
    assert perf["mobile"]["inp_ms"] == 800 and perf["desktop"]["inp_ms"] is None


def test_vitals_endpoint_only_accepts_the_page_itself(client):  # noqa: F811
    from app.api.deps import repo
    client.post("/api/audits", json={"url": "https://www.example.com/shop"})

    def send(origin="https://example.com", **changes):
        body = {"page": "https://example.com/shop/?email=me@x.com", "device": "mobile", "metric": "INP", "value": 120, "id": "v5-1234567-89"} | changes
        return client.post("/api/vitals", content=json.dumps(body), headers={"Origin": origin, "Content-Type": "text/plain"}).status_code
    assert send() == 204 and send(value=240) == 204
    stored = asyncio.run(repo.field_values("example.com/shop"))
    assert [(r["value"], r["page"]) for r in stored] == [(240.0, "example.com/shop")]  # one visit, no query string
    assert send(origin="https://evil.example") == 403
    assert send(origin="https://other.org", page="https://other.org/") == 403  # never audited
    assert [send(value=v) for v in (-1, "NaN", 1e9)] == [422] * 3 and send(metric="TBT") == 422
    assert client.post("/api/vitals", content="nonsense", headers={"Origin": "https://example.com"}).status_code == 422
