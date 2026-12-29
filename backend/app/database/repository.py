"""Storage. Supabase (PostgREST with the server-side service key) or in-memory for local trials."""
import uuid
from datetime import datetime, timezone
from urllib.parse import urlsplit

import httpx


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_record(url: str, user_id: str | None) -> dict:
    return {"id": str(uuid.uuid4()), "url": url, "user_id": user_id, "status": "queued", "error": None,
            "created_at": now(), "updated_at": now()}


class MemoryRepository:
    persistent = False

    def __init__(self, capacity: int = 200):
        self.items: dict[str, dict] = {}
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
        return sorted(rows, key=lambda r: r["created_at"], reverse=True)[:50]


RESULT_KEYS = ("availability", "seo", "seo_error", "performance", "site", "issues", "scores", "recommendations", "checks", "insights")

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
        rows = await self._call("GET", "audits", params={"user_id": f"eq.{user_id}", "select": "*",
                                                         "order": "created_at.desc", "limit": "50"})
        return [self._flatten(r) for r in rows]

    async def log_report(self, audit_id):
        await self._call("POST", "reports", json={"audit_id": audit_id, "format": "pdf"})


def make_repository(settings):
    if settings.database_enabled:
        return SupabaseRepository(settings.supabase_url, settings.supabase_service_key)
    return MemoryRepository()
