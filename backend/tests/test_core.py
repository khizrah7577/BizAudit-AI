import asyncio
import gzip

import httpx
import pytest

from app.scanners import issues, pagespeed, seo
from app.security import ssrf
from app.security.ratelimit import RateLimiter
from app.services.pdf_report import build_pdf


@pytest.mark.parametrize("url", [
    "http://localhost", "http://127.0.0.1:8000", "ftp://example.com", "https://user:pw@example.com",
    "http://example.com:22", "http://intranet", "http://db.internal", "http://example.com\\@127.0.0.1", "",
])
def test_rejects_unsafe_urls(url):
    with pytest.raises(ssrf.UnsafeURLError):
        ssrf.normalize_url(url)


def test_normalizes():
    assert ssrf.normalize_url("Example.com") == "https://example.com/"


@pytest.mark.parametrize("ip", ["127.0.0.1", "10.0.0.1", "192.168.1.1", "172.16.0.1", "169.254.169.254",
                                "100.64.0.1", "0.0.0.0", "::1", "fe80::1", "fd00:ec2::254", "::ffff:127.0.0.1",
                                "64:ff9b::a9fe:a9fe", "168.63.129.16", "224.0.0.1"])
def test_private_ips_blocked(ip):
    assert not ssrf.is_public_ip(ip)


def test_public_ip_allowed():
    assert ssrf.is_public_ip("93.184.216.34")


@pytest.mark.parametrize("url", ["http://2130706433/", "http://0x7f000001/", "http://127.1.nip.example/"])
def test_dns_answers_are_checked(url, monkeypatch):
    async def fake(self, host, port, **kw):
        return [(2, 1, 6, "", ("93.184.216.34", port)), (2, 1, 6, "", ("127.0.0.1", port))]
    monkeypatch.setattr(asyncio.BaseEventLoop, "getaddrinfo", fake)

    async def go():
        parts = url.split("/")[2]
        if "." not in parts:
            ssrf.normalize_url(url)
        else:
            await ssrf.resolve_public(parts, 80)
    with pytest.raises(ssrf.UnsafeURLError):
        asyncio.run(go())


def _fetch(handler, url="http://example.com/", limit=1000):
    async def go():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler), follow_redirects=False) as client:
            return await ssrf._fetch(url, client, limit)
    return asyncio.run(go())


@pytest.fixture
def dns(monkeypatch):
    async def fake(host, port):
        if host.startswith(("127.", "169.254")):
            raise ssrf.UnsafeURLError("private")
        return "93.184.216.34"
    monkeypatch.setattr(ssrf, "resolve_public", fake)


def test_connection_is_pinned_to_checked_ip(dns):
    seen = {}

    def handler(request):
        seen.update(host=request.url.host, header=request.headers["host"], sni=request.extensions["sni_hostname"])
        return httpx.Response(200, stream=httpx.ByteStream(b"ok"))
    assert _fetch(handler, "https://example.com/").body == b"ok"
    assert seen == {"host": "93.184.216.34", "header": "example.com", "sni": "example.com"}


def test_redirect_to_metadata_blocked(dns):
    with pytest.raises(ssrf.UnsafeURLError):
        _fetch(lambda r: httpx.Response(302, headers={"location": "http://169.254.169.254/latest"}))


def test_gzip_bomb_is_capped(dns):
    bomb = gzip.compress(b"0" * 5_000_000)
    result = _fetch(lambda r: httpx.Response(200, headers={"content-encoding": "gzip"}, stream=httpx.ByteStream(bomb)))
    assert result.truncated and len(result.body) == 1000


HTML = """<html><head><title>Sample Bakery in Town</title><meta name="Description" content="Fresh bread.">
<meta property="og:title" content="x"></head><body><h1>Bread</h1><img src=a><img src=b alt="">
<a href="/menu">m</a><a href="https://other.example.org">o</a></body></html>"""


def _sample_perf():
    mobile = pagespeed.parse({"lighthouseResult": {"categories": {"performance": {"score": 0.42}},
                              "audits": {"largest-contentful-paint": {"numericValue": 6000}}}})
    return {"mobile": mobile, "desktop": pagespeed.unavailable("Google PageSpeed timed out.")}


def test_seo_and_scores():
    data = seo.analyze_html(HTML, "https://example.com/")
    assert data["title"] == "Sample Bakery in Town"
    assert (data["images_total"], data["images_missing_alt"], data["internal_links"]) == (2, 1, 1)
    avail = {"available": True, "status_code": 200, "response_time_ms": 100, "redirects": [], "https": True, "error": None}
    found, scores = issues.build(avail, data, _sample_perf())
    assert {"viewport", "mobile-score", "missing-alt"} <= {i["key"] for i in found}
    assert scores["performance"] == 42 and scores["mobile"] == 17 and scores["desktop_performance"] is None


def test_unavailable_site_has_no_invented_scores():
    skipped = {"mobile": pagespeed.unavailable("x"), "desktop": pagespeed.unavailable("x")}
    avail = {"available": False, "status_code": None, "response_time_ms": None, "redirects": [], "https": True, "error": "down"}
    found, scores = issues.build(avail, None, skipped)
    assert found[0]["priority"] == "Critical" and all(v is None for v in scores.values())


def test_pdf_escapes_untrusted_text():
    avail = {"available": True, "status_code": 200, "response_time_ms": 100, "redirects": [], "https": True, "error": None}
    data = seo.analyze_html(HTML, "https://example.com/")
    found, scores = issues.build(avail, data, _sample_perf())
    found[0]["description"] = "<img src='/etc/passwd'/> <b>unclosed"
    pdf = build_pdf({"url": "https://example.com/?a=<x>&b=1", "created_at": "now", "availability": avail,
                     "performance": _sample_perf(), "scores": scores, "issues": found,
                     "ai": {"available": False, "error": "no key"}})
    assert pdf.startswith(b"%PDF")


def test_rate_limit():
    limiter = RateLimiter(2, 60)
    assert [limiter.allow("a", now=t) for t in (0, 1, 2, 61)] == [True, True, False, True]
