"""Optional extension point for an AI provider. Nothing is registered, and no audit feature depends on it.

To add one later (for example Ollama), write a class with a `name` and an async `generate(audit)` that
returns text, then add it to PROVIDERS and set INSIGHT_PROVIDER. See docs/ARCHITECTURE.md.
"""
import logging
from typing import Protocol

log = logging.getLogger("bizaudit.insights")


class InsightProvider(Protocol):
    name: str

    async def generate(self, audit: dict) -> str: ...


PROVIDERS: dict[str, type] = {}


def get_provider(name: str) -> InsightProvider | None:
    return PROVIDERS[name]() if name in PROVIDERS else None


async def add_insights(audit: dict, name: str) -> dict | None:
    """Extra commentary, or None. A failing provider never affects the audit."""
    provider = get_provider(name)
    if provider is None:
        return None
    try:
        return {"provider": provider.name, "text": await provider.generate(audit)}
    except Exception:
        log.exception("Insight provider %s failed", name)
        return None
