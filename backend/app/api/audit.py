from urllib.parse import urlsplit

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field

from ..config import settings
from ..security.ssrf import FetchError, UnsafeURLError, normalize_url, resolve_public
from ..services.audit_runner import run_audit
from .deps import client_ip, current_user, owned_audit, read_limiter, repo, scan_limiter

router = APIRouter(prefix="/api/audits", tags=["audits"])


class AuditRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    url: str = Field(min_length=3, max_length=2048)


@router.post("", status_code=202)
async def create_audit(body: AuditRequest, request: Request, tasks: BackgroundTasks, user=Depends(current_user)):
    if not scan_limiter.allow(client_ip(request)):
        raise HTTPException(429, "Too many audits. Please wait a few minutes.")
    try:
        url = normalize_url(body.url)
        parts = urlsplit(url)
        await resolve_public(parts.hostname, parts.port or (443 if parts.scheme == "https" else 80))
    except UnsafeURLError as exc:
        raise HTTPException(422, str(exc))
    except FetchError:
        pass  # A domain that does not resolve is a valid audit result: "unavailable".
    record = await repo.create(url, user["id"] if user else None)
    if not settings.serverless:
        tasks.add_task(run_audit, record["id"], repo)
    return record


@router.post("/{audit_id}/run")
async def run_queued_audit(audit_id: str, request: Request, user=Depends(current_user)):
    """Run a queued audit inside this request, so hosts that stop after responding still finish it.

    Safe to call at any time: an audit that has already started is returned unchanged.
    """
    if not read_limiter.allow(client_ip(request)):
        raise HTTPException(429, "Too many requests.")
    audit = await owned_audit(audit_id, user)
    if audit["status"] == "queued":
        await run_audit(audit_id, repo)
        audit = await owned_audit(audit_id, user)
    return audit


@router.get("")
async def list_audits(user=Depends(current_user)):
    if not user:
        raise HTTPException(401, "Sign in to list your saved audits.")
    return await repo.list_for_user(user["id"])


@router.get("/{audit_id}")
async def get_audit(audit_id: str, request: Request, user=Depends(current_user)):
    if not read_limiter.allow(client_ip(request)):
        raise HTTPException(429, "Too many requests.")
    return await owned_audit(audit_id, user)
