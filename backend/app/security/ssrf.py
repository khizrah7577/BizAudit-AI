"""SSRF protection and the only HTTP fetcher allowed to touch user-supplied URLs.

Every hop is validated, and the connection is made to the exact IP address that
was checked (Host header and TLS SNI keep the original name), so a DNS answer
that changes between check and connect cannot redirect the request inward.
"""
import asyncio
import ipaddress
import socket
import time
import zlib
from dataclasses import dataclass, field
from urllib.parse import urljoin, urlsplit, urlunsplit

import httpx

ALLOWED_PORTS = {80, 443}
MAX_REDIRECTS = 5
MAX_BYTES = 2_000_000
TOTAL_TIMEOUT = 20.0
USER_AGENT = "BizAuditBot/1.0 (website audit)"
BLOCKED_SUFFIXES = (".localhost", ".local", ".internal", ".intranet", ".lan", ".home", ".corp", ".arpa", ".test", ".invalid")
# Ranges that wrap an IPv4 address inside IPv6, or are otherwise not public web hosts.
BLOCKED_NETWORKS = [ipaddress.ip_network(n) for n in (
    "64:ff9b::/96", "64:ff9b:1::/48", "2001::/32", "2002::/16", "100.64.0.0/10",
    "192.88.99.0/24", "168.63.129.16/32",
)]


class UnsafeURLError(ValueError):
    pass


class FetchError(Exception):
    pass


@dataclass
class FetchResult:
    requested_url: str
    final_url: str
    status_code: int
    headers: dict
    body: bytes
    response_time_ms: int
    redirects: list = field(default_factory=list)
    truncated: bool = False
    cookies: list = field(default_factory=list)  # raw Set-Cookie values; never stored


def normalize_url(raw: str) -> str:
    """Syntactic validation. Returns a canonical http(s) URL or raises UnsafeURLError."""
    text = (raw or "").strip()
    if not text or len(text) > 2048:
        raise UnsafeURLError("Enter a website address of at most 2048 characters.")
    if any(c.isspace() or ord(c) < 32 or c == "\\" for c in text):
        raise UnsafeURLError("The address contains characters that are not allowed.")
    if "://" not in text:
        text = "https://" + text
    try:
        parts = urlsplit(text)
        port = parts.port
    except ValueError:
        raise UnsafeURLError("That does not look like a valid web address.")
    if parts.scheme.lower() not in ("http", "https"):
        raise UnsafeURLError("Only http and https websites can be audited.")
    if parts.username is not None or parts.password is not None:
        raise UnsafeURLError("Remove the user name or password from the address.")
    host = (parts.hostname or "").rstrip(".").lower()
    if not host:
        raise UnsafeURLError("The address has no domain name.")
    if port is not None and port not in ALLOWED_PORTS:
        raise UnsafeURLError("Only the standard web ports 80 and 443 are allowed.")
    try:
        ipaddress.ip_address(host)
        is_ip = True
    except ValueError:
        is_ip = False
    if not is_ip:
        try:
            host = host.encode("idna").decode("ascii")
        except UnicodeError:
            raise UnsafeURLError("The domain name is not valid.")
        if host == "localhost" or host.endswith(BLOCKED_SUFFIXES) or "." not in host:
            raise UnsafeURLError("Internal and local host names cannot be audited.")
    netloc = f"[{host}]" if ":" in host else host
    if port is not None:
        netloc += f":{port}"
    return urlunsplit((parts.scheme.lower(), netloc, parts.path or "/", parts.query, ""))


def is_public_ip(value: str) -> bool:
    try:
        ip = ipaddress.ip_address(value.split("%")[0])
    except ValueError:
        return False
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    if not ip.is_global or ip.is_multicast or ip.is_reserved or ip.is_unspecified or ip.is_loopback or ip.is_link_local:
        return False
    return not any(ip.version == net.version and ip in net for net in BLOCKED_NETWORKS)


async def resolve_public(host: str, port: int) -> str:
    """Resolve host and require EVERY answer to be public. Returns one address."""
    try:
        infos = await asyncio.get_running_loop().getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except (socket.gaierror, UnicodeError, OSError):
        raise FetchError("The domain name could not be resolved.")
    addresses = [info[4][0] for info in infos]
    if not addresses:
        raise FetchError("The domain name could not be resolved.")
    if not all(is_public_ip(a) for a in addresses):
        raise UnsafeURLError("This address points to a private or internal network and cannot be audited.")
    return sorted(addresses, key=lambda a: ":" in a)[0]  # prefer IPv4


def _pinned(url: str, ip: str) -> tuple[str, str, str]:
    parts = urlsplit(url)
    host = parts.hostname
    literal = f"[{ip}]" if ":" in ip else ip
    suffix = f":{parts.port}" if parts.port else ""
    target = urlunsplit((parts.scheme, literal + suffix, parts.path, parts.query, ""))
    host_header = (f"[{host}]" if ":" in host else host) + suffix
    return target, host_header, host


async def _read_limited(response, limit: int) -> tuple[bytes, bool]:
    """Read at most `limit` DECOMPRESSED bytes (guards against compression bombs)."""
    encoding = response.headers.get("content-encoding", "identity").lower().strip()
    if encoding in ("", "identity"):
        decoder = None
    elif encoding in ("gzip", "x-gzip", "deflate"):
        decoder = zlib.decompressobj(zlib.MAX_WBITS | 32)
    else:
        raise FetchError(f"The server used an unsupported content encoding ({encoding[:30]}).")
    out = bytearray()
    async for chunk in response.aiter_raw():
        if decoder:
            try:
                chunk = decoder.decompress(chunk, limit - len(out) + 1)
            except zlib.error:
                raise FetchError("The server sent a corrupted compressed response.")
        out += chunk
        if len(out) > limit:
            return bytes(out[:limit]), True
    return bytes(out), False


async def _fetch(url: str, client, max_bytes: int) -> FetchResult:
    current = normalize_url(url)
    requested = current
    redirects: list = []
    while True:
        parts = urlsplit(current)
        ip = await resolve_public(parts.hostname, parts.port or (443 if parts.scheme == "https" else 80))
        target, host_header, sni = _pinned(current, ip)
        request = client.build_request(
            "GET", target,
            headers={"Host": host_header, "User-Agent": USER_AGENT, "Accept": "text/html,*/*;q=0.8",
                     "Accept-Encoding": "gzip, deflate"},
            extensions={"sni_hostname": sni},
        )
        started = time.perf_counter()
        response = await client.send(request, stream=True)
        elapsed = int((time.perf_counter() - started) * 1000)
        try:
            location = response.headers.get("location")
            if response.status_code in (301, 302, 303, 307, 308) and location:
                if len(redirects) >= MAX_REDIRECTS:
                    raise FetchError("Too many redirects.")
                nxt = normalize_url(urljoin(current, location))
                redirects.append({"from": current, "to": nxt, "status": response.status_code})
                current = nxt
                continue
            body, truncated = await _read_limited(response, max_bytes)
            headers = {k.lower(): v for k, v in response.headers.items()}
            return FetchResult(requested, current, response.status_code, headers, body, elapsed, redirects, truncated,
                               response.headers.get_list("set-cookie"))
        finally:
            await response.aclose()


def session() -> httpx.AsyncClient:
    """A client to share between several safe_fetch calls."""
    # trust_env=False: never route through environment proxies, which would bypass IP pinning.
    return httpx.AsyncClient(follow_redirects=False, trust_env=False, timeout=10.0)


async def safe_fetch(url: str, max_bytes: int = MAX_BYTES, timeout: float = TOTAL_TIMEOUT,
                     client: httpx.AsyncClient | None = None) -> FetchResult:
    try:
        if client:
            return await asyncio.wait_for(_fetch(url, client, max_bytes), timeout)
        async with session() as own:
            return await asyncio.wait_for(_fetch(url, own, max_bytes), timeout)
    except asyncio.TimeoutError:
        raise FetchError("The website took too long to respond.")
    except httpx.TimeoutException:
        raise FetchError("The connection to the website timed out.")
    except httpx.ConnectError as exc:
        reason = "TLS/SSL certificate problem." if "CERTIFICATE" in str(exc).upper() else "Could not connect to the website."
        raise FetchError(reason)
    except httpx.HTTPError:
        raise FetchError("The website closed the connection or sent an invalid response.")
