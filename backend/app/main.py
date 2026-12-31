"""BlastRadius FastAPI Entrypoint — Exact Final Architecture."""

from __future__ import annotations

import logging

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import CORS_ORIGINS
from app.routes import analyze, auth, health, history, report, validation, webhook

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("blastradius")

app = FastAPI(
    title="BlastRadius API",
    description=(
        "Deterministic pre-merge risk scoring (30/25/15/15/10/5 + 3 guardrails), "
        "NetworkX dependency mapping, PR+commit SHA caching, and 100-PR validation."
    ),
    version="2.0.0",
)

# Strict CORS: allow ONLY configured frontend origins (NO wildcard "*"),
# with credentials=True so HttpOnly OAuth session cookies work across Vercel <-> Render.
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.exception_handler(HTTPException)
async def uniform_http_exception(request: Request, exc: HTTPException) -> JSONResponse:
    if exc.status_code >= 500:
        logger.error("HTTP %s on %s %s: %s", exc.status_code, request.method, request.url.path, exc.detail)
    return JSONResponse(
        status_code=exc.status_code,
        content={"ok": False, "error": str(exc.detail), "detail": str(exc.detail)},
    )


@app.exception_handler(Exception)
async def uniform_generic_exception(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "ok": False,
            "error": "System me kuch gadbad ho gayi. Thodi der baad dobara try karo.",
            "detail": "System me kuch gadbad ho gayi. Thodi der baad dobara try karo.",
        },
    )

# Exact 4 core public routes (+ internal /validation proof, /auth OAuth & /webhook auto-comment)
app.include_router(health.router)
app.include_router(analyze.router)
app.include_router(report.router)
app.include_router(history.router)
app.include_router(validation.router)
app.include_router(auth.router)
app.include_router(webhook.router)
