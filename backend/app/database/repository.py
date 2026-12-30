"""Storage. Supabase (PostgREST with the server-side service key) or in-memory for local trials."""
import random
import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit

import httpx

from ..services.vitals import DAYS as FIELD_DAYS


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_record(url: str, user_id: str | None) -> dict:
    return {"id": str(uuid.uuid4()), "url": url, "user_id": user_id, "status": "queued", "error": None,
            "created_at": now(), "updated_at": now()}


def since(minutes: int) -> str:
    return (datetime.now(timezone.utc) - timedelta(minutes=minutes)).isoformat()


def site_names(host: str) -> tuple[str, str]:
    bare = host.removeprefix("www.")
    return bare, f"www.{bare}"


# What the overview, history and comparison pages need. Full reports hold screenshots and long lists.
SUMMARY_KEYS = ("id", "url", "user_id", "status", "error", "created_at", "updated_at", "scores", "issues", "recommendations", "reused_from")


def summarise(audit: dict) -> dict:
    return {**{k: audit[k] for k in SUMMARY_KEYS if k in audit}, "summary": True}


class MemoryRepository:
    persistent = False

    def __init__(self, capacity: int = 200):
        self.items: dict[str, dict] = {}
        self.vitals: dict[str, dict] = {}
        self.capacity = capacity

    async def create(self, url, user_id):
        record = new_record(url, user_id)
        while len(self.items) >= self.capacity:
            self.items.pop(next(iter(self.items)))
        self.items[record["id"]] = record
        return dict(record)

    async def get(self, audit_id):
        record = self.items.get(audit_id)
        return dict(record) if record else None

    async def claim(self, audit_id):
        """Move a queued audit to running. Returns None if someone else got there first."""
        record = self.items.get(audit_id)
        if not record or record["status"] != "queued":
            return None
        record.update(status="running", updated_at=now())
        return dict(record)

    async def update(self, audit_id, fields):
        self.items[audit_id].update(fields, updated_at=now())

    async def save_results(self, audit_id, audit):
        self.items[audit_id] = {**audit, "updated_at": now()}

    async def list_for_user(self, user_id):
        rows = [dict(r) for r in self.items.values() if r["user_id"] == user_id]
        return [summarise(r) for r in sorted(rows, key=lambda r: r["created_at"], reverse=True)[:50]]

    async def save_progress(self, audit_id, steps):
        self.items[audit_id]["progress"] = steps

    async def find_recent(self, url, user_id, minutes):
        rows = [r for r in self.items.values() if r["url"] == url and r["user_id"] == user_id and r["status"] == "completed"
                and r["created_at"] > since(minutes) and not r.get("reused_from")]
        return dict(max(rows, key=lambda r: r["created_at"])) if rows else None

    async def knows_site(self, host):
        return any(urlsplit(r["url"]).hostname in site_names(host) for r in self.items.values())

    async def save_vital(self, row):
        self.vitals[row["id"]] = {**row, "created_at": now()}
        while len(self.vitals) > 5000:
            self.vitals.pop(next(iter(self.vitals)))

    async def field_values(self, page):
        return [r for r in self.vitals.values() if r["page"] == page and r["created_at"] > since(FIELD_DAYS * 1440)]


RESULT_KEYS = ("availability", "seo", "seo_error", "performance", "site", "issues", "scores", "recommendations", "checks", "insights",
               "results", "content", "business", "links", "browser", "reused_from")

SCORE_KEYS = ("overall", "performance", "seo", "mobile", "accessibility", "security", "coverage")


class SupabaseRepository:
    """audits.result holds the full report; child tables hold the same data for querying."""
    persistent = True

    def __init__(self, url: str, service_key: str):
        self.base = f"{url}/rest/v1"
        self.headers = {"apikey": service_key}
        if not service_key.startswith("sb_"):  # Only the older JWT keys may be used as a bearer token.
            self.headers["Authorization"] = f"Bearer {service_key}"

    async def _call(self, method, table, *, params=None, json=None, prefer=None):
        headers = dict(self.headers)
        if prefer:
            headers["Prefer"] = prefer
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.request(method, f"{self.base}/{table}", params=params, json=json, headers=headers)
            r.raise_for_status()
            return r.json() if r.content else []

    @staticmethod
    def _flatten(row):
        result = row.pop("result", None) or {}
        row.pop("website_id", None)
        return {**row, **result}

    async def create(self, url, user_id):
        record = new_record(url, user_id)
        domain = urlsplit(url).hostname
        params = {"domain": f"eq.{domain}", "user_id": f"eq.{user_id}" if user_id else "is.null", "select": "id"}
        sites = await self._call("GET", "websites", params=params)
        if not sites:
            sites = await self._call("POST", "websites", json={"domain": domain, "user_id": user_id},
                                     prefer="return=representation")
        await self._call("POST", "audits", json={**record, "website_id": sites[0]["id"]})
        return record

    async def get(self, audit_id):
        rows = await self._call("GET", "audits", params={"id": f"eq.{audit_id}", "select": "*"})
        return self._flatten(rows[0]) if rows else None

    async def claim(self, audit_id):
        rows = await self._call("PATCH", "audits", params={"id": f"eq.{audit_id}", "status": "eq.queued"},
                                json={"status": "running", "updated_at": now()}, prefer="return=representation")
        return self._flatten(rows[0]) if rows else None

    async def update(self, audit_id, fields):
        await self._call("PATCH", "audits", params={"id": f"eq.{audit_id}"}, json={**fields, "updated_at": now()})

    async def save_results(self, audit_id, audit):
        issues = [{"audit_id": audit_id, **i} for i in audit["issues"]]
        if issues:
            await self._call("POST", "audit_checks", json=issues)
        metrics = [{"audit_id": audit_id, "strategy": s,
                    **{k: m[k] for k in ("score", "lcp_ms", "cls", "inp_ms", "fcp_ms", "tbt_ms", "error")}}
                   for s, m in audit["performance"].items()]
        await self._call("POST", "performance_metrics", json=metrics)
        scores = audit["scores"]
        await self._call("POST", "audit_scores", json={"audit_id": audit_id, **{k: scores[k] for k in SCORE_KEYS}})
        # Last, so "completed" is only visible once everything is stored.
        await self.update(audit_id, {"status": audit["status"], "result": {k: audit.get(k) for k in RESULT_KEYS}})

    async def list_for_user(self, user_id):
        rows = await self._call("GET", "audits", params={"user_id": f"eq.{user_id}", "order": "created_at.desc", "limit": "50",
                                                         "select": "id,url,user_id,status,error,created_at,updated_at,scores:result->scores,"
                                                                   "issues:result->issues,recommendations:result->recommendations"})
        return [summarise({k: v for k, v in r.items() if v is not None or k in ("error", "user_id")}) for r in rows]

    async def save_progress(self, audit_id, steps):
        await self.update(audit_id, {"result": {"progress": steps}})

    async def find_recent(self, url, user_id, minutes):
        rows = await self._call("GET", "audits", params={
            "url": f"eq.{url}", "user_id": f"eq.{user_id}" if user_id else "is.null", "status": "eq.completed",
            "created_at": f"gt.{since(minutes)}", "result->>reused_from": "is.null", "select": "*", "order": "created_at.desc", "limit": "1"})
        return self._flatten(rows[0]) if rows else None

    async def knows_site(self, host):
        return bool(await self._call("GET", "websites", params={"domain": f"in.({','.join(site_names(host))})", "select": "id", "limit": "1"}))

    async def save_vital(self, row):
        # One visit can report twice when its value gets worse; the later value replaces the first.
        await self._call("POST", "web_vitals", json={**row, "created_at": now()}, params={"on_conflict": "id"}, prefer="resolution=merge-duplicates")
        if random.random() < 0.01:
            await self._call("DELETE", "web_vitals", params={"created_at": f"lt.{since((FIELD_DAYS + 7) * 1440)}"})

    async def field_values(self, page):
        rows = []
        for device in ("mobile", "desktop"):
            for metric in ("INP", "LCP", "CLS"):
                rows += await self._call("GET", "web_vitals", params={
                    "page": f"eq.{page}", "device": f"eq.{device}", "metric": f"eq.{metric}", "created_at": f"gt.{since(FIELD_DAYS * 1440)}",
                    "select": "device,metric,value", "order": "created_at.desc", "limit": "1000"})
        return rows

    async def log_report(self, audit_id):
        await self._call("POST", "reports", json={"audit_id": audit_id, "format": "pdf"})


def make_repository(settings):
    if settings.database_enabled:
        return SupabaseRepository(settings.supabase_url, settings.supabase_service_key)
    return MemoryRepository()
