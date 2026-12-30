"""Optional AI commentary. No audit feature or score depends on it.

OpenAI is used when OPENAI_API_KEY is set. To add another service, write a class with a `name` and an async
`generate(audit)` that returns {"text": …}, add it to PROVIDERS and set INSIGHT_PROVIDER. See docs/ARCHITECTURE.md.
"""
import logging
from typing import Protocol

from .openai import OpenAIProvider

log = logging.getLogger("bizaudit.insights")


class InsightProvider(Protocol):
    name: str

    async def generate(self, audit: dict) -> dict: ...


PROVIDERS: dict[str, type] = {"openai": OpenAIProvider}


def get_provider(name: str) -> InsightProvider | None:
    return PROVIDERS[name]() if name in PROVIDERS else None


async def add_insights(audit: dict, name: str) -> dict | None:
    """Extra commentary, or None. A failing provider never affects the audit."""
    provider = get_provider(name)
    if provider is None or not (audit.get("availability") or {}).get("available"):
        return None
    try:
        return {"provider": provider.name, **await provider.generate(audit)}
    except Exception as exc:
        log.warning("Insight provider %s failed: %s", name, type(exc).__name__ if not isinstance(exc, RuntimeError) else exc)
        return None
