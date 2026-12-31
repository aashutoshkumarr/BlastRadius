"""
gemini_service.py — Sirf Gemini API se baat karega.

- Hard timeout: 8.0 seconds (never hangs the user!)
- Sends ONLY the structured fact payload built by `ai_explainer.py` (never raw source code)
- Reads GEMINI_API_KEY strictly from `.env` (never hardcoded, logged, or returned)
- Returns raw JSON text on success, or None on any failure/timeout
"""

from __future__ import annotations

import httpx

from app.config import GEMINI_API_KEY, GEMINI_MODEL

GEMINI_TIMEOUT_SEC = 8.0


def is_gemini_configured() -> bool:
    return bool(GEMINI_API_KEY)


async def call_gemini_json(prompt: str) -> str | None:
    """Call Gemini generateContent endpoint with strict 8-second timeout."""
    if not GEMINI_API_KEY:
        return None

    endpoint = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
    )

    try:
        async with httpx.AsyncClient(timeout=GEMINI_TIMEOUT_SEC) as client:
            resp = await client.post(
                endpoint,
                json={"contents": [{"parts": [{"text": prompt}]}]},
            )
            if resp.status_code != 200:
                return None
            data = resp.json()
            text = (
                data["candidates"][0]["content"]["parts"][0]["text"]
                .strip()
                .removeprefix("```json")
                .removeprefix("```")
                .removesuffix("```")
                .strip()
            )
            return text or None
    except Exception:
        return None
