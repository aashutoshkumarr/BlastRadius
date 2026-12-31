"""
POST /analyze — Full 9-step BlastRadius pipeline with PR+Commit SHA caching.
"""

from __future__ import annotations

from typing import Any
from fastapi import APIRouter, HTTPException, Request

from app.engine.ai_explainer import generate_ai_explanation
from app.engine.contract_detector import detect_contract_changes
from app.engine.dependency_graph import (
    build_dependency_graph,
    scan_local_repo_graph,
    synthesize_graph_from_files,
    trace_blast_radius,
)
from app.engine.diff_parser import parse_pr_diff
from app.engine.history_analyzer import analyze_history, analyze_pr_history
from app.engine.pr_fetcher import fetch_and_normalize_pr
from app.engine.risk_engine import compute_risk_score
from app.engine.reviewer_finder import find_reviewers
from app.engine.test_recommender import recommend_tests
from app.models.schemas import AnalyzeRequest
from app.services.github_service import DEMO_PRS, GitHubFetchError, find_demo_by_url
from app.services.mongo_service import mongo
from app.services.repo_service import download_github_repo_temp
from app.services.token_vault import get_session_token

router = APIRouter(tags=["analyze"])


def _build_demo_preview_meta() -> list[dict[str, Any]]:
    return [
        {
            "id": d["id"],
            "url": d["url"],
            "prNumber": d["prNumber"],
            "title": d["title"],
            "score": sum(d["explicit_override"].values()),
            "tier": "high" if sum(d["explicit_override"].values()) >= 66 else ("medium" if sum(d["explicit_override"].values()) >= 31 else "low"),
        }
        for d in DEMO_PRS.values()
    ]


@router.get("/demos")
def list_demos() -> dict[str, Any]:
    return {"demos": _build_demo_preview_meta()}


async def run_analysis(payload: AnalyzeRequest, user_token: str | None = None) -> dict[str, Any]:
    url = payload.url.strip()
    demo = find_demo_by_url(url)

    # ── Step 1: PR Fetcher (or matched benchmark demo) ───────────────────────
    if demo:
        pr_meta = {
            "source": "demo",
            "url": demo["url"],
            "head_sha": demo["head_sha"],
            "repo": demo["repo"],
            "prNumber": demo["prNumber"],
            "base_branch": demo["base_branch"],
            "author": demo["author"],
            "title": demo["title"],
            "files": demo["files"],
        }
    else:
        try:
            pr_meta = await fetch_and_normalize_pr(url, token=user_token)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except GitHubFetchError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    # ── Cache Check (key = PR URL + latest commit SHA) ───────────────────────
    if not payload.force_refresh:
        cached = mongo.get_cached_report(pr_meta["url"], pr_meta["head_sha"])
        if cached:
            cached["cache_hit"] = True
            return cached

    # Check if this PR was analyzed on an EARLIER commit (for 84 -> 52 delta!)
    prev_report = mongo.get_latest_report_for_url(pr_meta["url"])
    previous_score = (
        int(prev_report["score"])
        if prev_report and prev_report.get("head_sha") != pr_meta["head_sha"]
        else (int(prev_report["score"]) if prev_report and payload.force_refresh else None)
    )

    # ── Edge Case: Empty PR (0 changed files) -> score 0, Safe! ──────────────
    if not pr_meta.get("files"):
        empty_report: dict[str, Any] = {
            "url": pr_meta["url"],
            "head_sha": pr_meta["head_sha"],
            "repo": pr_meta["repo"],
            "prNumber": pr_meta["prNumber"],
            "base_branch": pr_meta["base_branch"],
            "head_branch": pr_meta.get("head_branch", ""),
            "author": pr_meta["author"],
            "source": pr_meta["source"],
            "title": pr_meta["title"],
            "surfaceSummary": {"hi": "0 files badli", "en": "0 files changed"},
            "impactSummary": {"hi": "Koi asar nahi", "en": "No impact"},
            "score": 0,
            "raw_total": 0,
            "previous_score": previous_score,
            "score_delta": (0 - previous_score) if previous_score is not None else None,
            "verdict": "safe",
            "tier": "low",
            "guardrails_applied": [],
            "factors": [],
            "reasonLead": {
                "hi": "Is PR me koi file nahi badli — bilkul safe hai.",
                "en": "No files were changed in this PR — completely safe.",
            },
            "safe_path": {
                "hi": "Kuch karne ki zarurat nahi hai.",
                "en": "No action needed.",
            },
            "ai_mode": "template",
            "cache_hit": False,
            "storage_mode": mongo.mode,
            "contract": {"contract_break": False, "db_schema_change": False, "summary": {"hi": "Unchanged", "en": "Unchanged"}},
            "diff_metrics": {"files_changed": 0, "logic_lines": 0, "test_lines": 0, "test_ratio": 1.0, "docs_or_log_only": True},
            "graphMetrics": {"total_nodes": 0, "reachable_dependents": 0, "breaking_count": 0},
            "nodes": [],
            "edges": [],
            "breaks": [],
            "changed_files": [],
            "tests": [],
            "testCmd": "",
            "reviewers": [],
        }
        return mongo.save_report(empty_report)

    # ── Step 2: Diff Parser ──────────────────────────────────────────────────
    diff = parse_pr_diff(pr_meta["files"])

    # ── Step 3: Contract Detector ────────────────────────────────────────────
    contract = detect_contract_changes(diff)

    # ── Step 4: Dependency Graph + reuse/save snapshot in `repo_data` ────────
    graph_cached = False
    repo_files_list: list[str] = []
    repo_edges_list: list[dict[str, Any]] = []
    if demo:
        graph = build_dependency_graph(demo["nodes"], demo["edges"], core_id="core")
        repo_files_list = [f["filename"] for f in diff["files"]]
        repo_edges_list = graph["edges"]
        mongo.save_repo_snapshot(pr_meta["repo"], graph["nodes"], graph["edges"])
    else:
        primary_code = next(
            (f["filename"] for f in diff["files"] if f.get("file_type") not in ("test", "docs")),
            diff["files"][0]["filename"] if diff["files"] else "",
        )
        snapshot = mongo.get_repo_snapshot(pr_meta["repo"])
        repo_edges = None
        if snapshot and snapshot.get("edges"):
            repo_edges = snapshot["edges"]
            repo_files_list = snapshot.get("files", [])
            graph_cached = True
        else:
            with download_github_repo_temp(
                pr_meta["owner"], pr_meta["repo_name"], pr_meta.get("head_sha") or "HEAD"
            ) as repo_root:
                if repo_root is not None:
                    scanned = scan_local_repo_graph(repo_root)
                    repo_edges = scanned["edges"]
                    repo_files_list = scanned["files"]
                    mongo.save_repo_snapshot(pr_meta["repo"], [], repo_edges, files=scanned["files"])

        repo_edges_list = repo_edges or []
        if repo_edges and primary_code:
            graph = trace_blast_radius(primary_code, repo_edges)
        else:
            graph = synthesize_graph_from_files(pr_meta["repo"], diff, contract)

    # ── Step 5: History Analyzer (real 60d commits w/ 24h cache for live PRs) ─
    if demo:
        hist = analyze_history(
            bug_fixes_60d=demo["bug_fixes_60d"],
            author_prior_prs=demo["author_prior_prs"],
        )
    else:
        hist = await analyze_pr_history(
            owner=pr_meta["owner"],
            repo_name=pr_meta["repo_name"],
            repo_full=pr_meta["repo"],
            pr_author=pr_meta["author"],
            diff_files=diff["files"],
        )

    # ── Step 6: Risk Engine (Locked 30/25/15/15/10/5 + 3 Guardrails) ─────────
    impacted_labels = [n["label"] for n in graph["nodes"] if n.get("role") != "core" and n.get("tier") != "low"]
    risk = compute_risk_score(
        contract_kind=contract["contract_kind"],
        contract_break=contract["contract_break"],
        reachable_dependents=graph["metrics"]["reachable_dependents"],
        breaking_count=graph["metrics"]["breaking_count"],
        critical_hits=graph["metrics"]["critical_hits"],
        logic_lines=diff["logic_lines"],
        test_lines=diff["test_lines"],
        test_files_changed=diff["test_files_changed"],
        docs_or_log_only=diff["docs_or_log_only"],
        bug_fixes_60d=hist["bug_fixes_60d"],
        author_prior_prs=hist["author_prior_prs"],
        contract_evidence=contract.get("evidence"),
        impacted_labels=impacted_labels,
        depth_1_count=graph["metrics"].get("depth_1_count", 0),
        depth_2_count=graph["metrics"].get("depth_2_count", 0),
        depth_3_count=graph["metrics"].get("depth_3_count", 0),
        critical_names=graph["metrics"].get("critical_names", []),
        reverts_60d=hist.get("reverts_60d", 0),
        history_unavailable=hist.get("history_unavailable", False),
        explicit_override=demo["explicit_override"] if demo else None,
    )

    # ── Step 7 & 8: Test Recommender + Reviewer Finder ───────────────────────
    tests, test_cmd = recommend_tests(
        repo=pr_meta["repo"],
        pr_number=pr_meta["prNumber"],
        contract=contract,
        graph=graph,
        changed_files=[f["filename"] for f in diff["files"]],
        repo_files=repo_files_list,
        repo_edges=repo_edges_list,
        test_files_changed=diff["test_files_changed"],
        preset_tests=demo["tests"] if demo else None,
        preset_cmd=demo["testCmd"] if demo else None,
    )
    reviewers = find_reviewers(
        author_login=pr_meta["author"],
        changed_files=[f["filename"] for f in diff["files"]],
        history_reviewers=None if demo else hist.get("suggested_reviewers"),
        preset_reviewers=demo["reviewers"] if demo else None,
    )

    # ── Step 9: AI Explainer (validated summary + safe_path, <=8s timeout) ───
    explanation = await generate_ai_explanation(
        score=risk["score"],
        verdict=risk["verdict"],
        tier=risk["tier"],
        contract=contract,
        affected_names=impacted_labels,
        diff=diff,
        bug_fixes_60d=hist["bug_fixes_60d"],
        known_files=[f["filename"] for f in diff["files"]],
        preset_summary=demo["preset_reason"] if demo else None,
    )

    breaks = (
        demo["breaks"]
        if demo
        else [
            {
                "nodeId": n["id"],
                "tier": n["tier"],
                "title": {"hi": n["label"], "en": n["label"]},
                "desc": n["desc"],
            }
            for n in graph["nodes"]
            if n["role"] != "core" and n["tier"] != "low"
        ]
        or [
            {
                "nodeId": graph["nodes"][-1]["id"],
                "tier": "low",
                "title": {"hi": "Kuch nahi toot raha", "en": "Nothing at risk"},
                "desc": {"hi": "No breaking changes detected.", "en": "No breaking changes detected."},
            }
        ]
    )

    # Sort breaks highest risk first (Zyada -> Beech ka -> Safe)
    sev_rank = {"high": 0, "medium": 1, "low": 2}
    breaks.sort(key=lambda b: sev_rank.get(b.get("tier", "low"), 2))

    # Build Changed Files summary with risk tag
    changed_files = []
    for f in diff.get("files", []):
        is_risky = (not f["is_test"] and not f["is_doc"]) and (
            contract["contract_break"] or contract["db_schema_change"] or f["meaningful_lines"] > 100
        )
        changed_files.append(
            {
                "filename": f["filename"],
                "additions": f["additions"],
                "deletions": f["deletions"],
                "is_test": f["is_test"],
                "risky": is_risky,
            }
        )
    changed_files.sort(key=lambda x: (0 if x["risky"] else 1, -(x["additions"] + x["deletions"])))

    report: dict[str, Any] = {
        "url": pr_meta["url"],
        "head_sha": pr_meta["head_sha"],
        "repo": pr_meta["repo"],
        "prNumber": pr_meta["prNumber"],
        "base_branch": pr_meta["base_branch"],
        "head_branch": pr_meta.get("head_branch", ""),
        "commit_count": pr_meta.get("commit_count", 1),
        "commit_authors": pr_meta.get("commit_authors", [pr_meta["author"].lstrip("@")]),
        "files_truncated": pr_meta.get("files_truncated", False),
        "author": pr_meta["author"],
        "source": pr_meta["source"],
        "title": pr_meta["title"],
        "surfaceSummary": demo["surfaceSummary"] if demo else {
            "hi": f"{diff['files_changed']} files · {diff['logic_lines']} logic lines",
            "en": f"{diff['files_changed']} files · {diff['logic_lines']} logic lines",
        },
        "impactSummary": demo["impactSummary"] if demo else {
            "hi": f"{graph['metrics']['reachable_dependents']} connected · {graph['metrics']['breaking_count']} breaking",
            "en": f"{graph['metrics']['reachable_dependents']} connected · {graph['metrics']['breaking_count']} breaking",
        },
        "score": risk["score"],
        "raw_total": risk["raw_total"],
        "previous_score": previous_score,
        "score_delta": (risk["score"] - previous_score) if previous_score is not None else None,
        "verdict": risk["verdict"],
        "tier": risk["tier"],
        "guardrails_applied": risk["guardrails_applied"],
        "factors": risk["factors"],
        "reasonLead": explanation["summary"],
        "safe_path": explanation["safe_path"],
        "ai_mode": explanation["source"],
        "cache_hit": False,
        "storage_mode": mongo.mode,
        "contract": contract,
        "diff_metrics": {
            "files_changed": diff["files_changed"],
            "logic_lines": diff["logic_lines"],
            "test_lines": diff["test_lines"],
            "test_ratio": diff["test_ratio"],
            "docs_or_log_only": diff["docs_or_log_only"],
        },
        "graphMetrics": graph["metrics"],
        "graph_cached": graph_cached,
        "graph_limitation": graph.get("limitation_note"),
        "history": {
            "bug_fixes_60d": hist.get("bug_fixes_60d", 0),
            "reverts_60d": hist.get("reverts_60d", 0),
            "recent_bug_commits": hist.get("recent_bug_commits", []),
            "history_unavailable": hist.get("history_unavailable", False),
            "cache_hits": hist.get("cache_hits", 0),
            "limitation_note": hist.get("limitation_note"),
        },
        "nodes": graph["nodes"],
        "edges": graph["edges"],
        "breaks": breaks,
        "changed_files": changed_files,
        "tests": tests,
        "testCmd": test_cmd,
        "reviewers": reviewers,
    }

    return mongo.save_report(report)


@router.post("/analyze")
async def analyze(payload: AnalyzeRequest, request: Request) -> dict[str, Any]:
    user_token = get_session_token(request.cookies.get("br_session"))
    return await run_analysis(payload, user_token=user_token)
