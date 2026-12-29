from urllib.parse import urljoin, urlsplit

from bs4 import BeautifulSoup


def _clean(text: str | None, limit: int = 500) -> str:
    return " ".join((text or "").split())[:limit]


def analyze_html(html: bytes | str, base_url: str, headers: dict | None = None) -> dict:
    soup = BeautifulSoup(html, "html.parser")
    headers = headers or {}

    def meta(attr: str, value: str) -> str | None:
        tag = soup.find("meta", attrs={attr: lambda v: v and v.lower() == value})
        return _clean(tag.get("content")) if tag else None

    title_tag = (soup.head or soup).find("title")
    images = soup.find_all("img")
    canonical = soup.find("link", rel=lambda v: v and "canonical" in (v if isinstance(v, list) else v.split()))
    host = (urlsplit(base_url).hostname or "").removeprefix("www.")
    internal, external = set(), 0
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if not href or href.startswith(("#", "mailto:", "tel:", "javascript:", "data:")):
            continue
        try:
            absolute = urljoin(base_url, href)
            link_host = (urlsplit(absolute).hostname or "").removeprefix("www.")
        except ValueError:
            continue
        if link_host == host:
            internal.add(absolute.split("#")[0])
        else:
            external += 1

    og = {}
    for tag in soup.find_all("meta", property=True):
        prop = str(tag.get("property", "")).lower()
        if prop.startswith("og:"):
            og[prop] = _clean(tag.get("content"), 300)

    return {
        "title": _clean(title_tag.get_text()) if title_tag else None,
        "meta_description": meta("name", "description"),
        "h1": [_clean(h.get_text(" "), 200) for h in soup.find_all("h1")][:10],
        "h2": [_clean(h.get_text(" "), 200) for h in soup.find_all("h2")][:30],
        "images_total": len(images),
        # alt="" is valid for decorative images, so only a missing attribute counts.
        "images_missing_alt": sum(1 for i in images if i.get("alt") is None),
        "canonical": urljoin(base_url, canonical["href"])[:500] if canonical and canonical.get("href") else None,
        "open_graph": og,
        "robots_meta": meta("name", "robots"),
        "x_robots_tag": headers.get("x-robots-tag"),
        "viewport": meta("name", "viewport"),
        "internal_links": len(internal),
        "external_links": external,
        "responsive_signals": {
            "srcset_images": sum(1 for i in images if i.get("srcset")),
            "inline_media_queries": any("@media" in s.get_text() for s in soup.find_all("style")),
        },
    }
