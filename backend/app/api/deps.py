import uuid
from datetime import datetime, timedelta, timezone

from fastapi import Header, HTTPException, Request

from ..config import settings
from ..database.repository import make_repository
from ..security.auth import AuthError, user_from_header
from ..security.ratelimit import RateLimiter

repo = make_repository(settings)
scan_limiter = RateLimiter(limit=5, window_seconds=600)
read_limiter = RateLimiter(limit=240, window_seconds=60)


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if settings.trust_proxy and forwarded:
        return forwarded.split(",")[-1].strip()  # the entry added by our own proxy
    return request.client.host if request.client else "unknown"


async def current_user(authorization: str | None = Header(default=None)):
    try:
        return await user_from_header(authorization)
    except AuthError as exc:
        raise HTTPException(401, str(exc))


async def owned_audit(audit_id: str, user: dict | None) -> dict:
    """Anonymous audits are readable by anyone holding the random ID; owned ones only by the owner."""
    try:
        uuid.UUID(audit_id)
    except ValueError:
        raise HTTPException(404, "Audit not found.")
    audit = await repo.get(audit_id)
    if not audit or (audit.get("user_id") and (not user or user["id"] != audit["user_id"])):
        raise HTTPException(404, "Audit not found.")
    if audit["status"] in ("queued", "running"):
        age = datetime.now(timezone.utc) - datetime.fromisoformat(audit["updated_at"])
        if age > timedelta(minutes=10):
            audit.update(status="failed", error="The audit was interrupted. Please run it again.")
            await repo.update(audit_id, {"status": "failed", "error": audit["error"]})
    return audit
