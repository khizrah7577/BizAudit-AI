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

    def named(tag) -> bool:
        return bool(tag.get_text(strip=True) or tag.get("aria-label") or tag.get("aria-labelledby") or tag.get("title")
                    or any(i.get("alt") for i in tag.find_all("img"))
                    or any(t.get_text(strip=True) for t in tag.find_all("title")))

    links = soup.find_all("a", href=True)
    fields = [f for f in soup.find_all(["input", "select", "textarea"])
              if (f.get("type") or "text").lower() not in ("hidden", "submit", "button", "reset", "image")]
    label_for = {label.get("for") for label in soup.find_all("label") if label.get("for")}

    def labelled(field) -> bool:
        return bool(field.get("aria-label") or field.get("aria-labelledby") or field.get("title")
                    or (field.get("id") and field["id"] in label_for) or field.find_parent("label"))

    insecure = None
    if urlsplit(base_url).scheme == "https":
        sources = [t.get("src") for t in soup.find_all(["img", "script", "iframe", "source", "video", "audio"])]
        sources += [t.get("href") for t in soup.find_all("link", rel=True)
                    if {"stylesheet", "icon", "preload"} & {r.lower() for r in t["rel"]}]
        insecure = sum(1 for u in sources if u and u.strip().lower().startswith("http://"))

    script_hosts = {(urlsplit(urljoin(base_url, s["src"])).hostname or "").removeprefix("www.")
                    for s in soup.find_all("script", src=True) if not s["src"].startswith("data:")} - {host, ""}

    structured = bool(soup.find("script", type="application/ld+json") or soup.find(attrs={"itemscope": True}))
    lang = _clean(soup.html.get("lang"), 40) if soup.html else ""

    og = {}
    for tag in soup.find_all("meta", property=True):
        prop = str(tag.get("property", "")).lower()
        if prop.startswith("og:"):
            og[prop] = _clean(tag.get("content"), 300)

    links_unnamed = sum(1 for a in links if not named(a))
    responsive = {
        "srcset_images": sum(1 for i in images if i.get("srcset")) + len(soup.select("picture source[srcset]")),
        "inline_media_queries": any("@media" in s.get_text() for s in soup.find_all("style")),
    }

    # Last, because it removes tags whose text visitors never see.
    for tag in soup(["script", "style", "noscript", "template", "svg"]):
        tag.decompose()
    word_count = len((soup.body or soup).get_text(" ").split())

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
        "word_count": word_count,
        "structured_data": structured,
        "lang": lang or None,
        "form_fields": len(fields),
        "form_fields_unlabelled": sum(1 for f in fields if not labelled(f)),
        "links_total": len(links),
        "links_unnamed": links_unnamed,
        "insecure_resources": insecure,
        "responsive_signals": responsive,
        "script_hosts": sorted(script_hosts)[:30],
    }
