import asyncio
import gzip

import httpx
import pytest

from app.security import ssrf
from app.security.ratelimit import RateLimiter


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


def test_rate_limit():
    limiter = RateLimiter(2, 60)
    assert [limiter.allow("a", now=t) for t in (0, 1, 2, 61)] == [True, True, False, True]
