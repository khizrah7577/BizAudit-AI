"""Site-level facts: security headers, cookies, the certificate, robots.txt and the XML sitemap."""
import asyncio
import re
from urllib.parse import urljoin, urlsplit

from ..security.ssrf import FetchError, FetchResult, UnsafeURLError, safe_fetch
from . import tls

HEADERS = ("strict-transport-security", "content-security-policy", "x-content-type-options", "x-frame-options", "referrer-policy")


def empty() -> dict:
    return {"headers": None, "robots_txt": None, "sitemap_xml": None, "sitemap_url": None, "cookies": None, "tls": None, "http_redirects": None}


def read_cookies(lines: list[str]) -> list[dict]:
    """Names and flags only. Values can be personal, so they are never kept."""
    out = []
    for line in lines[:40]:
        first, *rest = line.split(";")
        flags = {p.split("=")[0].strip().lower() for p in rest}
        name = first.split("=")[0].strip()[:80]
        out.append({"name": name, "secure": "secure" in flags, "http_only": "httponly" in flags, "same_site": "samesite" in flags,
                    "session_like": bool(re.search(r"sess|sid\b|auth|token|login|jwt", name, re.I)) and not re.search(r"csrf|xsrf", name, re.I)})
    return out


async def _tls(url: str) -> dict | None:
    try:
        return await tls.inspect(url)
    except Exception:  # any failure here only means the certificate could not be read
        return None


async def _http_redirects(url: str) -> bool | None:
    parts = urlsplit(url)
    if parts.scheme != "https":
        return None
    page = await _get(f"http://{parts.hostname}/")
    return None if page is None else page.final_url.startswith("https://")


async def _get(url: str) -> FetchResult | None:
    try:
        return await safe_fetch(url, max_bytes=200_000, timeout=10)
    except (FetchError, UnsafeURLError):
        return None


def _verdict(page: FetchResult | None, looks_right) -> bool | None:
    """True or False only when the server gave a clear answer; None when it could not be checked."""
    if page is None:
        return None
    if page.status_code == 200:
        return bool(looks_right(page.body))
    return False if page.status_code in (404, 410) else None


def is_robots(body: bytes) -> bool:
    text = body[:20_000].decode("utf-8", "ignore").lower()
    return "<html" not in text and any(k in text for k in ("user-agent", "sitemap:", "disallow"))


def is_sitemap(body: bytes) -> bool:
    return body[:2] == b"\x1f\x8b" or b"<urlset" in body[:5000] or b"<sitemapindex" in body[:5000]


def sitemap_from_robots(body: bytes) -> str | None:
    for line in body.decode("utf-8", "ignore").splitlines():
        name, _, value = line.partition(":")
        if name.strip().lower() == "sitemap" and value.strip():
            return value.strip()
    return None


async def collect(page: FetchResult) -> dict:
    robots_page, default_map, certificate, redirects = await asyncio.gather(
        _get(urljoin(page.final_url, "/robots.txt")), _get(urljoin(page.final_url, "/sitemap.xml")), _tls(page.final_url), _http_redirects(page.final_url))
    robots = _verdict(robots_page, is_robots)
    sitemap, sitemap_url = _verdict(default_map, is_sitemap), urljoin(page.final_url, "/sitemap.xml")
    listed = sitemap_from_robots(robots_page.body) if robots else None
    if not sitemap and listed:
        sitemap_url = urljoin(page.final_url, listed)
        sitemap = _verdict(await _get(sitemap_url), is_sitemap)
    return {"headers": {k: page.headers.get(k) for k in HEADERS}, "robots_txt": robots, "sitemap_xml": sitemap,
            "sitemap_url": sitemap_url if sitemap else None,
            "cookies": read_cookies(page.cookies), "tls": certificate, "http_redirects": redirects}
