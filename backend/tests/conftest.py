"""Tests never use the developer's own keys or services from backend/.env."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
for name in ("LAB_URL", "PAGESPEED_API_KEY", "OPENAI_API_KEY", "INSIGHT_PROVIDER", "SUPABASE_URL", "SUPABASE_ANON_KEY",
             "SUPABASE_SERVICE_ROLE_KEY", "N8N_WEBHOOK_URL", "VERCEL"):
    os.environ[name] = ""
