import httpx

from ..config import settings


class AuthError(Exception):
    pass


async def user_from_header(authorization: str | None) -> dict | None:
    """None for anonymous requests; raises AuthError for a bad token."""
    if not authorization:
        return None
    if not authorization.lower().startswith("bearer ") or not settings.auth_enabled:
        raise AuthError("Sign-in is not available or the token is malformed.")
    token = authorization[7:].strip()
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.get(f"{settings.supabase_url}/auth/v1/user",
                                 headers={"apikey": settings.supabase_anon_key, "Authorization": f"Bearer {token}"})
    except httpx.HTTPError:
        raise AuthError("Could not verify your session.")
    if r.status_code != 200:
        raise AuthError("Your session has expired. Sign in again.")
    data = r.json()
    return {"id": data["id"], "email": data.get("email")}
