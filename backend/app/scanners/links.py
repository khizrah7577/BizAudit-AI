"""Follows a sample of the page's links and measures its images. Uses the same safe fetcher as everything else."""
import asyncio
from urllib.parse import urljoin, urlsplit

from bs4 import BeautifulSoup

from ..security.ssrf import FetchError, UnsafeURLError, safe_fetch, session

MAX_INTERNAL, MAX_EXTERNAL, MAX_IMAGES = 20, 10, 10
BUDGET_SECONDS = 40


def collect_targets(html: bytes | str, base_url: str) -> dict:
    soup = BeautifulSoup(html, "html.parser")
    host = (urlsplit(base_url).hostname or "").removeprefix("www.")
    internal, external, images = {}, {}, []
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if not href or href.startswith(("#", "mailto:", "tel:", "javascript:", "data:", "sms:")):
            continue
        try:
            url = urljoin(base_url, href).split("#")[0]
            parts = urlsplit(url)
        except ValueError:
            continue
        if parts.scheme not in ("http", "https") or url == base_url:
            continue
        group = internal if (parts.hostname or "").removeprefix("www.") == host else external
        group.setdefault(url, " ".join(a.get_text(" ").split())[:80])
    for img in soup.find_all("img", src=True):
        src = img["src"].strip()
        if src and not src.startswith("data:"):
            try:
                images.append(urljoin(base_url, src))
            except ValueError:
                continue
    return {"internal": internal, "external": external, "images": list(dict.fromkeys(images))}


def verdict(status: int) -> str:
    if status in (404, 410) or status >= 500 and status != 999:
        return "broken"
    # Many sites refuse automated visitors, which says nothing about whether the link works for people.
    return "ok" if status < 400 else "unverified"


async def check(html: bytes | str, base_url: str) -> dict:
    found = collect_targets(html, base_url)
    jobs = [(u, t, True) for u, t in list(found["internal"].items())[:MAX_INTERNAL]]
    jobs += [(u, t, False) for u, t in list(found["external"].items())[:MAX_EXTERNAL]]
    slots = asyncio.Semaphore(6)
    async with session() as client:
        async def visit(url):
            async with slots:
                return await safe_fetch(url, max_bytes=1, timeout=9, client=client)

        async def link(url, text, is_internal):
            row = {"url": url[:300], "text": text, "internal": is_internal, "status": None, "reason": None}
            try:
                page = await visit(url)
                return {**row, "status": page.status_code, "result": verdict(page.status_code), "redirected": bool(page.redirects)}
            except UnsafeURLError:
                return {**row, "result": "unverified", "reason": "Not a public web address."}
            except FetchError as exc:
                gone = "could not be resolved" in str(exc)
                return {**row, "result": "broken" if gone else "unverified", "reason": str(exc)}

        async def image(url):
            try:
                page = await visit(url)
            except (UnsafeURLError, FetchError):
                return None
            size = page.headers.get("content-length", "")
            return {"url": url[:300], "bytes": int(size) if size.isdigit() else None, "type": page.headers.get("content-type", "").split(";")[0][:40]} \
                if page.status_code == 200 else {"url": url[:300], "bytes": None, "type": None, "status": page.status_code}

        tasks = [asyncio.ensure_future(c) for c in [*(link(*j) for j in jobs), *(image(u) for u in found["images"][:MAX_IMAGES])]]
        if tasks:
            await asyncio.wait(tasks, timeout=BUDGET_SECONDS)
        for t in tasks:
            t.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
    done = [t.result() if not t.cancelled() and t.exception() is None else None for t in tasks]
    rows, images = [r for r in done[:len(jobs)] if r], [r for r in done[len(jobs):] if r]
    return {
        "internal_total": len(found["internal"]), "external_total": len(found["external"]), "checked": len(rows),
        "broken": [{k: r[k] for k in ("url", "text", "internal", "status", "reason")} for r in rows if r["result"] == "broken"],
        "unverified": sum(r["result"] == "unverified" for r in rows), "redirected": sum(bool(r.get("redirected")) for r in rows),
        "images": sorted(images, key=lambda i: -(i["bytes"] or 0)), "images_total": len(found["images"]),
    }
