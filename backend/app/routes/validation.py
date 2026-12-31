"""
GET /validation — Internal / demo-end Score Proof endpoint.

Scores all 100 PRs in MongoDB `past_results` using the EXACT locked
30/25/15/15/10/5 formula and returns Precision, Recall, F1, Accuracy & Confusion Matrix.
"""

from __future__ import annotations

from typing import Any
from fastapi import APIRouter, Query

from app.engine.validator import run_validation_backtest
from app.services.mongo_service import mongo

router = APIRouter(tags=["validation"])


@router.get("/validation")
def validation(threshold: int = Query(default=66, ge=20, le=90)) -> dict[str, Any]:
    past_results = mongo.get_past_results()
    return run_validation_backtest(past_results, threshold=threshold)
