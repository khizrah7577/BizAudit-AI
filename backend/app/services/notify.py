import hashlib
import hmac
import json
import logging

import httpx

log = logging.getLogger("bizaudit.n8n")


async def audit_completed(audit: dict, webhook_url: str, secret: str = "") -> None:
    """Optional. A failing webhook never affects the audit."""
    if not webhook_url:
        return
    body = json.dumps({"event": "audit.completed", "audit_id": audit["id"], "url": audit["url"],
                       "status": audit["status"], "issue_count": len(audit.get("issues") or [])}).encode()
    headers = {"Content-Type": "application/json"}
    if secret:
        headers["X-BizAudit-Signature"] = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.post(webhook_url, content=body, headers=headers)
            r.raise_for_status()
    except (httpx.HTTPError, httpx.InvalidURL):
        log.warning("n8n webhook failed for audit %s", audit["id"])
