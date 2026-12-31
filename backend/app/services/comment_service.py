"""
comment_service.py — Auto PR Comment with Single-Comment Upsert (NO PR spam!).

Uses hidden HTML marker `<!-- blastradius-report -->`:
  - First PR open        -> POST creates 1 concise comment
  - New commit pushed    -> PATCH updates the EXISTING comment (never posts a 2nd comment!)
"""

from __future__ import annotations

import re
from typing import Any

import httpx

from app.config import FRONTEND_URL, GITHUB_TOKEN

COMMENT_MARKER = "<!-- blastradius-report -->"
GITHUB_API_BASE = "https://api.github.com"


def format_pr_comment(report: dict[str, Any]) -> str:
    """Keep PR comments short, crisp & scannable: score, 1-line reason, tests, report link."""
    score = report.get("score", 0)
    verdict = report.get("verdict", "safe")
    verdict_label = (
        "High Risk" if verdict == "high_risk" else ("Caution" if verdict == "caution" else "Low Risk")
    )
    dot = "🔴" if verdict == "high_risk" else ("🟡" if verdict == "caution" else "🟢")

    raw_summary = (report.get("reasonLead") or {}).get("en") or (report.get("reasonLead") or {}).get("hi") or ""
    clean_summary = re.sub(r"<[^>]+>", "", raw_summary).strip()

    tests = report.get("tests") or []
    test_lines = "\n".join(
        f"- [ ] `{(t.get('file') or t.get('name', {}).get('en', 'test'))}`"
        for t in tests[:5]
    ) or "- [ ] Standard CI checks"

    report_id = report.get("report_id", "")
    report_url = f"{FRONTEND_URL}/?report={report_id}" if report_id else FRONTEND_URL

    delta_line = ""
    prev = report.get("previous_score")
    if prev is not None and prev != score:
        delta_line = f" *(was {prev} → now {score})*"

    return (
        f"{COMMENT_MARKER}\n"
        f"### {dot} BlastRadius — **Risk {score}/100 ({verdict_label})**{delta_line}\n\n"
        f"{clean_summary}\n\n"
        f"**Tests to run first:**\n{test_lines}\n\n"
        f"[View full report]({report_url})"
    )


async def upsert_pr_comment(
    owner: str,
    repo: str,
    pr_number: int,
    body: str,
    token: str | None = None,
) -> dict[str, Any]:
    """
    Create or update the single BlastRadius comment on a GitHub Pull Request.
    Returns {"action": "updated" | "created" | "skipped", "comment_id": int | None}.
    """
    auth_token = token or GITHUB_TOKEN
    if not auth_token:
        return {"action": "skipped", "reason": "no_token", "comment_id": None}

    headers = {
        "Accept": "application/vnd.github+json",
        "Authorization": f"Bearer {auth_token}",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "BlastRadius-Bot/2.0",
    }

    comments_url = f"{GITHUB_API_BASE}/repos/{owner}/{repo}/issues/{pr_number}/comments"

    async with httpx.AsyncClient(timeout=10.0, headers=headers) as client:
        # 1. Check existing comments for our hidden marker
        list_resp = await client.get(comments_url, params={"per_page": 100})
        if list_resp.status_code != 200:
            return {"action": "failed", "status_code": list_resp.status_code, "comment_id": None}

        existing_id = None
        for c in list_resp.json():
            if COMMENT_MARKER in (c.get("body") or ""):
                existing_id = c.get("id")
                break

        # 2. Update existing comment OR create first comment
        if existing_id is not None:
            patch_resp = await client.patch(
                f"{GITHUB_API_BASE}/repos/{owner}/{repo}/issues/comments/{existing_id}",
                json={"body": body},
            )
            return {
                "action": "updated" if patch_resp.status_code == 200 else "failed",
                "comment_id": existing_id,
            }

        post_resp = await client.post(comments_url, json={"body": body})
        new_id = post_resp.json().get("id") if post_resp.status_code in (200, 201) else None
        return {
            "action": "created" if new_id is not None else "failed",
            "comment_id": new_id,
        }
