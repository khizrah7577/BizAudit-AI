import logging

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import Response
from starlette.concurrency import run_in_threadpool

from ..services.pdf_report import build_pdf
from .deps import client_ip, current_user, owned_audit, read_limiter, repo

router = APIRouter(prefix="/api/audits", tags=["reports"])


@router.get("/{audit_id}/report.pdf")
async def download_report(audit_id: str, request: Request, user=Depends(current_user)):
    if not read_limiter.allow(client_ip(request)):
        raise HTTPException(429, "Too many requests.")
    audit = await owned_audit(audit_id, user)
    if audit["status"] != "completed":
        raise HTTPException(409, "The audit is not finished yet.")
    if not audit.get("recommendations"):
        raise HTTPException(409, "This audit was made with an older version. Run it again to get a report.")
    data = await run_in_threadpool(build_pdf, audit)
    if repo.persistent:
        try:
            await repo.log_report(audit_id)
        except Exception:
            logging.getLogger("bizaudit.reports").warning("Could not log report %s", audit_id)
    return Response(data, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="bizaudit-{audit_id[:8]}.pdf"'})
