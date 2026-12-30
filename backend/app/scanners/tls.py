"""Reads the site's TLS certificate over a connection to the address that was checked."""
import asyncio
import ssl
from datetime import datetime, timezone
from urllib.parse import urlsplit

from ..security.ssrf import resolve_public


async def inspect(url: str) -> dict | None:
    parts = urlsplit(url)
    if parts.scheme != "https":
        return None
    port = parts.port or 443
    ip = await resolve_public(parts.hostname, port)
    _, writer = await asyncio.wait_for(
        asyncio.open_connection(ip, port, ssl=ssl.create_default_context(), server_hostname=parts.hostname), 10)
    try:
        connection = writer.get_extra_info("ssl_object")
        return summary(connection.getpeercert(), connection.version())
    finally:
        writer.close()


def summary(cert: dict, protocol: str | None, now: datetime | None = None) -> dict:
    expires = datetime.fromtimestamp(ssl.cert_time_to_seconds(cert["notAfter"]), timezone.utc)
    issuer = {k: v for part in cert.get("issuer", ()) for k, v in part}
    return {"issuer": issuer.get("organizationName") or issuer.get("commonName"), "expires": expires.isoformat(),
            "days_left": (expires - (now or datetime.now(timezone.utc))).days, "protocol": protocol}
