"""Receives real-visitor measurements from sites that added /vitals.js. No cookies, IP addresses or visitor IDs are stored."""
import json
import logging
import math
import re
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Request, Response

from ..security.ratelimit import RateLimiter
from ..services.vitals import LIMITS, page_key
from .deps import client_ip, repo

log = logging.getLogger("bizaudit.vitals")
router = APIRouter(prefix="/api/vitals", tags=["vitals"])
limiter = RateLimiter(limit=60, window_seconds=60)
HOST = re.compile(r"[a-z0-9.-]{1,253}")
VISIT = re.compile(r"[\w-]{8,60}")


@router.post("", status_code=204)
async def record(request: Request) -> Response:
    if not limiter.allow(client_ip(request)):
        raise HTTPException(429, "Too many requests.")
    try:
        # Sent as plain text, because browsers would otherwise ask for permission first and drop the message on page close.
        data = json.loads(await request.body())
        page, metric, value = str(data["page"]), data["metric"], float(data["value"])
        visit, device = str(data["id"]), data["device"]
        host = urlsplit(page).hostname
    except (ValueError, TypeError, KeyError):
        raise HTTPException(422, "Unreadable measurement.")
    if metric not in LIMITS or device not in ("mobile", "desktop") or not VISIT.fullmatch(visit) \
            or not math.isfinite(value) or not 0 <= value <= LIMITS[metric]:
        raise HTTPException(422, "Unreadable measurement.")
    # Browsers set Origin themselves, so one site cannot send numbers for another through its visitors.
    if not host or not HOST.fullmatch(host) or urlsplit(request.headers.get("origin", "")).hostname != host:
        raise HTTPException(403, "Measurements must come from the page they describe.")
    try:
        if not await repo.knows_site(host):
            raise HTTPException(403, "Audit this site first.")
        await repo.save_vital({"id": f"{metric}-{visit}", "page": page_key(page), "device": device, "metric": metric, "value": value})
    except HTTPException:
        raise
    except Exception:
        log.warning("Could not store a measurement", exc_info=True)
        raise HTTPException(503, "Measurements cannot be stored right now.")
    return Response(status_code=204)
