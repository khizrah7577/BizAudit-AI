import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .api import audit, reports, vitals
from .api.deps import repo
from .config import settings
from .insights.provider import get_provider

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = FastAPI(title="BizAudit AI API", version="3.0.0")
app.add_middleware(CORSMiddleware, allow_origins=settings.origins, allow_methods=["GET", "POST"],
                   allow_headers=["Authorization", "Content-Type"])


@app.middleware("http")
async def limit_body(request: Request, call_next):
    # The /run route never reads a body, and clients may omit the length when there is none.
    if request.method == "POST" and not request.url.path.endswith("/run"):
        length = request.headers.get("content-length")
        if not length or not length.isdigit() or int(length) > 10_000:
            return JSONResponse({"detail": "Request body too large or length missing."}, status_code=413)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.get("/api/health")
async def health():
    return {"status": "ok",
            "features": {"lab": bool(settings.lab_url), "pagespeed": bool(settings.pagespeed_api_key), "rules": True,
                         "database": repo.persistent, "auth": settings.auth_enabled,
                         "n8n": bool(settings.n8n_webhook_url),
                         "insights": get_provider(settings.insight_provider) is not None}}


app.include_router(audit.router)
app.include_router(reports.router)
app.include_router(vitals.router)
