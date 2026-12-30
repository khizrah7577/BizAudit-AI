"""The whole flow without any key, AI service or network."""
import pathlib

import httpx
import pytest
from fastapi.testclient import TestClient

from app.api import audit as audit_api
from app.main import app
from app.scanners import lab, links, pagespeed, site, tls
from app.security.ssrf import FetchError, FetchResult
from app.services import audit_runner
from tests.test_rules import HTML


@pytest.fixture
def client(monkeypatch):
    async def fetch(url, **kw):
        if "down" in url:
            raise FetchError("Could not connect to the website.")
        if url.endswith((".txt", ".xml")):
            return FetchResult(url, url, 404, {}, b"", 5)
        return FetchResult(url, url, 200, {"content-type": "text/html"}, HTML.encode(), 120)

    async def resolve(host, port):
        return "93.184.216.34"

    async def no_certificate(url):
        return None
    monkeypatch.setattr(audit_runner, "safe_fetch", fetch)
    monkeypatch.setattr(site, "safe_fetch", fetch)
    monkeypatch.setattr(audit_api, "resolve_public", resolve)
    monkeypatch.setattr(links, "safe_fetch", fetch)
    monkeypatch.setattr(tls, "inspect", no_certificate)
    monkeypatch.setattr(audit_api.repo, "items", {})
    monkeypatch.setattr(audit_api.scan_limiter, "allow", lambda key: True)
    return TestClient(app)


def test_audit_and_report_without_any_key(client):
    created = client.post("/api/audits", json={"url": "example.com"})
    assert created.status_code == 202
    done = client.get(f"/api/audits/{created.json()['id']}").json()
    assert done["status"] == "completed" and done["insights"] is None
    assert done["scores"]["performance"] is None and done["scores"]["seo"] is not None
    assert "no-robots-txt" in {i["key"] for i in done["issues"]}
    assert "lighthouse_audits" not in done["performance"]["mobile"]
    pdf = client.get(f"/api/audits/{done['id']}/report.pdf")
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")


def test_offline_site(client):
    created = client.post("/api/audits", json={"url": "down.example.com"}).json()
    done = client.get(f"/api/audits/{created['id']}").json()
    assert done["status"] == "completed" and done["scores"]["overall"] is None
    assert client.get(f"/api/audits/{done['id']}/report.pdf").content.startswith(b"%PDF")


def test_private_addresses_are_refused():
    # No fixture here: this must go through the real address check.
    for url in ("http://127.0.0.1", "http://169.254.169.254/latest", "http://localhost"):
        assert TestClient(app).post("/api/audits", json={"url": url}).status_code == 422


def test_bad_requests(client):
    assert client.get("/api/audits/not-an-id").status_code == 404
    assert client.get("/api/audits").status_code == 401


def test_ai_is_optional_and_not_a_dependency():
    root = pathlib.Path(__file__).parents[1]
    assert "openai" not in (root / "requirements.txt").read_text(encoding="utf-8").lower()
    for path in root.glob("app/**/*.py"):
        if path.parent.name != "insights" and path.name != "config.py":
            assert "openai" not in path.read_text(encoding="utf-8").lower(), path


def test_pagespeed_reports_refusals(monkeypatch):
    import asyncio
    real = httpx.AsyncClient
    monkeypatch.setattr(pagespeed.httpx, "AsyncClient",
                        lambda **kw: real(transport=httpx.MockTransport(lambda r: httpx.Response(403, json={}))))
    result = asyncio.run(pagespeed.run("https://example.com", "mobile", "test-key"))
    assert not result["available"] and "403" in result["error"] and result["score"] is None


def test_serverless_audit_runs_inside_its_own_request(client, monkeypatch):
    monkeypatch.setattr(audit_api, "settings", type("S", (), {"serverless": True}))
    created = client.post("/api/audits", json={"url": "example.com"}).json()
    path = f"/api/audits/{created['id']}"
    assert client.get(path).json()["status"] == "queued"
    bare = client.build_request("POST", f"{path}/run")
    bare.headers.pop("content-length", None)  # curl and some proxies leave it out
    done = client.send(bare).json()
    assert done["status"] == "completed"
    assert client.post(f"{path}/run").json() == done  # a second call changes nothing


def test_an_audit_is_claimed_once():
    import asyncio
    from app.database.repository import MemoryRepository

    async def go():
        repo = MemoryRepository()
        audit = await repo.create("https://example.com", None)
        return [await repo.claim(audit["id"]) for _ in range(2)]
    first, second = asyncio.run(go())
    assert first["status"] == "running" and second is None


def test_supabase_claim_is_conditional_and_supports_both_key_types(monkeypatch):
    import asyncio
    from app.database import repository
    real, seen = httpx.AsyncClient, []

    def reply(request):
        seen.append(request)
        return httpx.Response(200, json=[])
    monkeypatch.setattr(repository.httpx, "AsyncClient",
                        lambda **kw: real(transport=httpx.MockTransport(reply)))
    for key in ("sb_secret_test", "eyJtest"):
        assert asyncio.run(repository.SupabaseRepository("https://x.test", key).claim("abc")) is None
    assert seen[0].method == "PATCH" and seen[0].url.params["status"] == "eq.queued"
    assert "authorization" not in seen[0].headers and seen[1].headers["authorization"] == "Bearer eyJtest"
