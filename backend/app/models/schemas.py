"""Pydantic schemas defining BlastRadius API request & response contracts."""

from __future__ import annotations

from typing import Any
from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    url: str = Field(..., min_length=4, description="GitHub Pull Request URL or demo PR URL")
    force_refresh: bool = Field(
        default=False,
        description="Bypass PR+commit SHA cache and recompute fresh report",
    )


class LocalizedText(BaseModel):
    hi: str
    en: str


class ScoreFactor(BaseModel):
    key: str
    name: LocalizedText
    pts: int
    max: int
    normalized: int
    note: LocalizedText


class HealthResponse(BaseModel):
    status: str
    engine: str
    graph_engine: str
    storage: str
    collections: list[str]
    ai_mode: str
    github_auth: bool
    weights: dict[str, Any]
