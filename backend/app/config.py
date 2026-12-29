import os
from dataclasses import dataclass, field

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass


def _env(name: str, default: str = "") -> str:
    return os.getenv(name, default).strip()


@dataclass(frozen=True)
class Settings:
    insight_provider: str = field(default_factory=lambda: _env("INSIGHT_PROVIDER").lower())
    pagespeed_api_key: str = field(default_factory=lambda: _env("PAGESPEED_API_KEY"))
    supabase_url: str = field(default_factory=lambda: _env("SUPABASE_URL").rstrip("/"))
    supabase_anon_key: str = field(default_factory=lambda: _env("SUPABASE_ANON_KEY"))
    supabase_service_key: str = field(default_factory=lambda: _env("SUPABASE_SERVICE_ROLE_KEY"))
    n8n_webhook_url: str = field(default_factory=lambda: _env("N8N_WEBHOOK_URL"))
    n8n_webhook_secret: str = field(default_factory=lambda: _env("N8N_WEBHOOK_SECRET"))
    frontend_origin: str = field(default_factory=lambda: _env("FRONTEND_ORIGIN") or "http://localhost:5173")
    # Vercel sets VERCEL=1, overwrites X-Forwarded-For itself, and may stop work once a response is sent.
    serverless: bool = field(default_factory=lambda: _env("VERCEL") == "1")
    trust_proxy: bool = field(default_factory=lambda: _env("TRUST_PROXY").lower() == "true" or _env("VERCEL") == "1")

    @property
    def database_enabled(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_key)

    @property
    def auth_enabled(self) -> bool:
        return bool(self.supabase_url and self.supabase_anon_key)

    @property
    def origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.frontend_origin.split(",") if o.strip() and o.strip() != "*"]


settings = Settings()
