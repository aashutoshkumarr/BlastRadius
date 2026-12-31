"""
token_vault.py — Keeps user GitHub OAuth tokens encrypted server-side.

Rules:
  - Token NEVER leaves the server (browser only gets an opaque HttpOnly session cookie)
  - Token encrypted using keyed HMAC-SHA256 stream cipher derived from SESSION_SECRET
  - One-click logout wipes the session and token immediately
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
from typing import Any

from app.config import SESSION_SECRET

_SESSIONS: dict[str, dict[str, Any]] = {}
_OAUTH_STATES: set[str] = set()


def _keystream(nonce: bytes, length: int) -> bytes:
    key = SESSION_SECRET.encode("utf-8")
    out = bytearray()
    counter = 0
    while len(out) < length:
        block = hmac.new(key, nonce + counter.to_bytes(4, "big"), hashlib.sha256).digest()
        out.extend(block)
        counter += 1
    return bytes(out[:length])


def encrypt_token(plain: str) -> str:
    raw = plain.encode("utf-8")
    nonce = secrets.token_bytes(16)
    stream = _keystream(nonce, len(raw))
    cipher = bytes(a ^ b for a, b in zip(raw, stream))
    return base64.urlsafe_b64encode(nonce + cipher).decode("ascii")


def decrypt_token(blob: str) -> str:
    data = base64.urlsafe_b64decode(blob.encode("ascii"))
    nonce, cipher = data[:16], data[16:]
    stream = _keystream(nonce, len(cipher))
    plain = bytes(a ^ b for a, b in zip(cipher, stream))
    return plain.decode("utf-8")


def issue_oauth_state() -> str:
    state = secrets.token_urlsafe(24)
    _OAUTH_STATES.add(state)
    return state


def consume_oauth_state(state: str) -> bool:
    if state in _OAUTH_STATES:
        _OAUTH_STATES.remove(state)
        return True
    return False


def create_session(access_token: str, user: dict[str, Any]) -> str:
    session_id = secrets.token_urlsafe(32)
    _SESSIONS[session_id] = {
        "enc_token": encrypt_token(access_token),
        "user": {
            "login": user.get("login", ""),
            "name": user.get("name") or user.get("login", ""),
            "avatar_url": user.get("avatar_url", ""),
        },
    }
    return session_id


def get_session_user(session_id: str | None) -> dict[str, Any] | None:
    if not session_id or session_id not in _SESSIONS:
        return None
    return _SESSIONS[session_id]["user"]


def get_session_token(session_id: str | None) -> str | None:
    if not session_id or session_id not in _SESSIONS:
        return None
    return decrypt_token(_SESSIONS[session_id]["enc_token"])


def delete_session(session_id: str | None) -> None:
    if session_id and session_id in _SESSIONS:
        del _SESSIONS[session_id]
