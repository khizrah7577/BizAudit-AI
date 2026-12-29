"""Site-level facts: security headers, robots.txt and the XML sitemap."""
import asyncio
from urllib.parse import urljoin

from ..security.ssrf import FetchError, FetchResult, UnsafeURLError, safe_fetch

HEADERS = ("strict-transport-security", "content-security-policy", "x-content-type-options", "x-frame-options", "referrer-policy")


def empty() -> dict:
    return {"headers": None, "robots_txt": None, "sitemap_xml": None, "sitemap_url": None}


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
    robots_page, default_map = await asyncio.gather(_get(urljoin(page.final_url, "/robots.txt")),
                                                    _get(urljoin(page.final_url, "/sitemap.xml")))
    robots = _verdict(robots_page, is_robots)
    sitemap, sitemap_url = _verdict(default_map, is_sitemap), urljoin(page.final_url, "/sitemap.xml")
    listed = sitemap_from_robots(robots_page.body) if robots else None
    if not sitemap and listed:
        sitemap_url = urljoin(page.final_url, listed)
        sitemap = _verdict(await _get(sitemap_url), is_sitemap)
    return {"headers": {k: page.headers.get(k) for k in HEADERS}, "robots_txt": robots, "sitemap_xml": sitemap,
            "sitemap_url": sitemap_url if sitemap else None}
