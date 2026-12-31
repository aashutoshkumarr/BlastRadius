"""Environment configuration for BlastRadius backend."""

import os
import secrets
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
# On serverless platforms (Vercel), only /tmp is writable when MongoDB is not configured
DATA_DIR = Path("/tmp/blastradius_data") if os.getenv("VERCEL") else (BACKEND_DIR / "data")
DATA_DIR.mkdir(parents=True, exist_ok=True)

load_dotenv(BACKEND_DIR / ".env")

# Accept either MONGODB_URL or MONGO_URI for frictionless cloud deployment
MONGO_URI = (os.getenv("MONGODB_URL") or os.getenv("MONGO_URI") or "mongodb://127.0.0.1:27017").strip()
MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "blastradius").strip()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()

# Optional server-side fallback token for public/demo API rate limits
GITHUB_TOKEN = os.getenv("GITHUB_TOKEN", "").strip()

# GitHub OAuth (private repos — zero password handling!)
GITHUB_CLIENT_ID = os.getenv("GITHUB_CLIENT_ID", "").strip()
GITHUB_CLIENT_SECRET = os.getenv("GITHUB_CLIENT_SECRET", "").strip()
GITHUB_OAUTH_REDIRECT = os.getenv(
    "GITHUB_OAUTH_REDIRECT", "http://127.0.0.1:8000/auth/github/callback"
).strip()

# GitHub Webhook HMAC-SHA256 secret (verifies incoming PR events are genuine)
GITHUB_WEBHOOK_SECRET = os.getenv("GITHUB_WEBHOOK_SECRET", "").strip()

# Secret used to encrypt OAuth tokens at rest & sign sessions
SESSION_SECRET = os.getenv("SESSION_SECRET", "").strip() or secrets.token_hex(32)

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://127.0.0.1:5174").strip().rstrip("/")
_vercel_url = os.getenv("VERCEL_URL", "").strip()
_vercel_origin = f"https://{_vercel_url}" if _vercel_url else ""

_raw_origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174",
)
CORS_ORIGINS = list(
    dict.fromkeys(
        [o.strip().rstrip("/") for o in _raw_origins.split(",") if o.strip()]
        + ([FRONTEND_URL] if FRONTEND_URL else [])
        + ([_vercel_origin] if _vercel_origin else [])
    )
)
