"""
GitHub Webhook Route — Auto PR Comment on `opened`, `synchronize`, `reopened`.

Security & reliability rules:
  1. Verify HMAC-SHA256 signature (`X-Hub-Signature-256`) using `hmac.compare_digest`
     -> unsigned or tampered webhook events are REJECTED immediately with 401!
  2. Respond immediately with 202 Accepted (`{"ok": true, "status": "queued"}`)
  3. Run analysis + single-comment upsert in FastAPI BackgroundTasks
"""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
from typing import Any

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request

from app.config import GITHUB_WEBHOOK_SECRET
from app.models.schemas import AnalyzeRequest
from app.routes.analyze import run_analysis
from app.services.comment_service import format_pr_comment, upsert_pr_comment

router = APIRouter(prefix="/webhook", tags=["webhook"])
logger = logging.getLogger("blastradius.webhook")
HANDLED_ACTIONS = {"opened", "synchronize", "reopened"}


def verify_github_signature(raw_body: bytes, signature_header: str, secret: str) -> bool:
    """Constant-time HMAC-SHA256 signature check matching GitHub's X-Hub-Signature-256."""
    if not secret or not signature_header or not signature_header.startswith("sha256="):
        return False
    expected = "sha256=" + hmac.new(
        secret.encode("utf-8"), raw_body, hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, signature_header.strip())


async def _process_pr_webhook(pr_url: str, owner: str, repo: str, pr_number: int) -> None:
    try:
        report = await run_analysis(AnalyzeRequest(url=pr_url, force_refresh=False))
        body = format_pr_comment(report)
        res = await upsert_pr_comment(owner, repo, pr_number, body)
        logger.info("Webhook processed %s/%s#%s -> score=%s comment=%s", owner, repo, pr_number, report.get("score"), res.get("action"))
    except Exception:
        logger.exception("Webhook processing failed for %s/%s#%s", owner, repo, pr_number)


@router.post("/github", status_code=202)
async def github_webhook(request: Request, background_tasks: BackgroundTasks) -> dict[str, Any]:
    raw_body = await request.body()
    sig_header = request.headers.get("X-Hub-Signature-256", "")
    event = request.headers.get("X-GitHub-Event", "")

    # Rule 1: Always verify webhook authenticity before trusting payload!
    if not verify_github_signature(raw_body, sig_header, GITHUB_WEBHOOK_SECRET):
        raise HTTPException(
            status_code=401,
            detail="Webhook signature invalid hai — jhoothi ya unsigned khabar reject kar di gayi.",
        )

    if event == "ping":
        return {"ok": True, "status": "pong"}

    if event != "pull_request":
        return {"ok": True, "status": "ignored", "event": event}

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid JSON payload.") from exc

    action = payload.get("action", "")
    if action not in HANDLED_ACTIONS:
        return {"ok": True, "status": "ignored", "action": action}

    pr = payload.get("pull_request") or {}
    repo_obj = payload.get("repository") or {}
    pr_url = pr.get("html_url", "")
    owner = (repo_obj.get("owner") or {}).get("login", "")
    repo = repo_obj.get("name", "")
    pr_number = int(pr.get("number", 0))

    if not (pr_url and owner and repo and pr_number):
        raise HTTPException(status_code=400, detail="PR details incomplete in webhook payload.")

    # Rule 2: Instant 202 ACK — run heavy analysis & comment upsert in background!
    background_tasks.add_task(_process_pr_webhook, pr_url, owner, repo, pr_number)
    return {
        "ok": True,
        "status": "queued",
        "action": action,
        "pr_number": pr_number,
    }
