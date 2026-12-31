"""GET /health — System status & locked formula weights."""

from __future__ import annotations

from typing import Any
from fastapi import APIRouter

from app.config import GEMINI_API_KEY, GITHUB_TOKEN
from app.engine.weights import BANDS, GUARDRAILS, WEIGHTS
from app.services.mongo_service import COLLECTIONS, mongo

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "engine": "python-fastapi",
        "graph_engine": "networkx",
        "storage": mongo.mode,
        "collections": COLLECTIONS,
        "ai_mode": "gemini" if GEMINI_API_KEY else "template",
        "github_auth": bool(GITHUB_TOKEN),
        "weights": WEIGHTS,
        "guardrails": GUARDRAILS,
        "bands": BANDS,
    }
