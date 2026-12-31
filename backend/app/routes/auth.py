"""
GitHub OAuth Routes — Password kabhi nahi mangenge!

Endpoints:
  GET  /auth/status           -> {"connected": bool, "user": {...} | null, "oauth_configured": bool}
  GET  /auth/github/login     -> redirects to GitHub OAuth authorize screen (read-only + CSRF state)
  GET  /auth/github/callback  -> verifies state, exchanges code, encrypts token, sets HttpOnly cookie
  POST /auth/logout           -> wipes server session & clears cookie (1-click disconnect!)
"""

from __future__ import annotations

from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import RedirectResponse

from app.config import (
    FRONTEND_URL,
    GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET,
    GITHUB_OAUTH_REDIRECT,
)
from app.services.token_vault import (
    consume_oauth_state,
    create_session,
    delete_session,
    get_session_user,
    issue_oauth_state,
)

router = APIRouter(prefix="/auth", tags=["auth"])
COOKIE_NAME = "br_session"


@router.get("/status")
def auth_status(request: Request) -> dict:
    session_id = request.cookies.get(COOKIE_NAME)
    user = get_session_user(session_id)
    return {
        "connected": user is not None,
        "user": user,
        "oauth_configured": bool(GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET),
    }


@router.get("/github/login")
def github_login():
    if not (GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET):
        raise HTTPException(
            status_code=503,
            detail="GitHub OAuth abhi configure nahi hai. Public repos bina login ke chalte hain; private repo ke liye backend/.env me GITHUB_CLIENT_ID aur GITHUB_CLIENT_SECRET dalo.",
        )

    state = issue_oauth_state()
    params = urlencode(
        {
            "client_id": GITHUB_CLIENT_ID,
            "redirect_uri": GITHUB_OAUTH_REDIRECT,
            # Minimal scope: read:user + repo (needed for private repo PR/diff read)
            "scope": "read:user repo",
            "state": state,
        }
    )
    return RedirectResponse(f"https://github.com/login/oauth/authorize?{params}")


@router.get("/github/callback")
async def github_callback(code: str = "", state: str = ""):
    if not code or not state or not consume_oauth_state(state):
        return RedirectResponse(f"{FRONTEND_URL}/?auth_error=invalid_state")

    async with httpx.AsyncClient(timeout=10.0) as client:
        tok_resp = await client.post(
            "https://github.com/login/oauth/access_token",
            headers={"Accept": "application/json"},
            data={
                "client_id": GITHUB_CLIENT_ID,
                "client_secret": GITHUB_CLIENT_SECRET,
                "code": code,
                "redirect_uri": GITHUB_OAUTH_REDIRECT,
            },
        )
        tok_data = tok_resp.json()
        access_token = tok_data.get("access_token")
        if not access_token:
            return RedirectResponse(f"{FRONTEND_URL}/?auth_error=token_exchange_failed")

        user_resp = await client.get(
            "https://api.github.com/user",
            headers={
                "Authorization": f"Bearer {access_token}",
                "Accept": "application/vnd.github+json",
            },
        )
        if user_resp.status_code != 200:
            return RedirectResponse(f"{FRONTEND_URL}/?auth_error=user_fetch_failed")
        user_data = user_resp.json()

    session_id = create_session(access_token, user_data)
    is_https = FRONTEND_URL.startswith("https://")
    redirect = RedirectResponse(f"{FRONTEND_URL}/?connected=1")
    redirect.set_cookie(
        key=COOKIE_NAME,
        value=session_id,
        httponly=True,
        secure=is_https,
        samesite="none" if is_https else "lax",
        max_age=7 * 86400,
    )
    return redirect


@router.post("/logout")
def logout(request: Request, response: Response) -> dict:
    session_id = request.cookies.get(COOKIE_NAME)
    delete_session(session_id)
    response.delete_cookie(COOKIE_NAME)
    return {"ok": True, "connected": False}
