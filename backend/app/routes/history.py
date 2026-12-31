"""GET /history — Previously analyzed PR reports from MongoDB `reports`."""

from __future__ import annotations

from typing import Any
from fastapi import APIRouter, Query

from app.services.mongo_service import mongo

router = APIRouter(tags=["history"])


@router.get("/history")
def get_history(limit: int = Query(default=25, ge=1, le=50)) -> dict[str, Any]:
    return {
        "storage": mongo.mode,
        "reports": mongo.list_reports(limit=limit),
    }
