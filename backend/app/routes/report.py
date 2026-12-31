"""GET /report/{report_id} & POST /report/{report_id}/feedback."""

from __future__ import annotations

from typing import Any
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.mongo_service import mongo

router = APIRouter(tags=["report"])


class FeedbackRequest(BaseModel):
    is_accurate: bool


@router.get("/report/{report_id}")
def get_report(report_id: str) -> dict[str, Any]:
    doc = mongo.get_report_by_id(report_id)
    if not doc:
        raise HTTPException(status_code=404, detail=f"Report '{report_id}' not found.")
    return doc


@router.post("/report/{report_id}/feedback")
def submit_feedback(report_id: str, payload: FeedbackRequest) -> dict[str, Any]:
    doc = mongo.get_report_by_id(report_id)
    if not doc:
        raise HTTPException(status_code=404, detail=f"Report '{report_id}' not found.")
    entry = mongo.record_user_feedback(
        report_id=report_id,
        report=doc,
        is_accurate=payload.is_accurate,
    )
    return {"ok": True, "feedback": entry["user_feedback"], "report_id": report_id}
