"""
Module 5: History Analyzer (Purane bug, author familiarity, reviewer dhundhna)

Fetches last 60 days of commits for the top 5 most important changed files:
  GET /repos/{owner}/{repo}/commits?path={filename}&since={60d ago}

Classifies bug-fix commits while filtering out non-bug "fix" noise:
  - Bug keywords: fix, bug, hotfix, revert, crash, error, patch, broken
  - Ignored noise: "fix typo", "fix comment", "fix formatting", "fix readme", "fix lint", docs/style
  - `revert` is tracked separately & treated as an extra strong instability signal

Caches per-file history in MongoDB `repo_data` for 24 hours so repeated PRs stay fast.
Degrades gracefully if GitHub fails ("purana record nahi mil paya", bug_fixes_60d = 0).
"""

from __future__ import annotations

import re
from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import Any

from app.services.github_service import fetch_file_commits
from app.services.mongo_service import mongo

MAX_HISTORY_FILES = 5
LOOKBACK_DAYS = 60
HISTORY_CACHE_TTL_SEC = 86400  # 24 hours

BUG_KEYWORD_RE = re.compile(
    r"\b(fix|fixes|fixed|bug|hotfix|revert|reverted|crash|crashed|error|patch|broken)\b",
    re.IGNORECASE,
)
REVERT_RE = re.compile(r"\b(revert|reverted)\b", re.IGNORECASE)
NON_BUG_NOISE_RE = re.compile(
    r"\b(typo|typos|comment|comments|readme|docs?|docstring|format|formatting|lint|whitespace|indent|style|spelling|rename\s+comment)\b",
    re.IGNORECASE,
)

HISTORY_LIMITATION_NOTE = {
    "hi": "Commit message ke shabdon se bug pehchane jaate hain — kuch bug chhut sakte hain ya galat count ho sakte hain.",
    "en": "Bug fixes are detected from commit message keywords — heuristic and not 100% exact.",
}


def classify_commit_message(message: str, *, is_doc_or_comment_only: bool = False) -> dict[str, bool]:
    """
    Classify a single commit message into {is_bug_fix, is_revert}.
    Ignores docs/comment-only changes and "fix typo" / "fix lint" noise.
    """
    msg = (message or "").splitlines()[0].strip()
    if not msg or is_doc_or_comment_only:
        return {"is_bug_fix": False, "is_revert": False}

    is_revert = bool(REVERT_RE.search(msg))
    if is_revert:
        return {"is_bug_fix": True, "is_revert": True}

    if not BUG_KEYWORD_RE.search(msg):
        return {"is_bug_fix": False, "is_revert": False}

    # Filter false alarms like "fix typo", "fix readme", "fix formatting"
    # Keep if it ALSO explicitly says bug/crash/error/hotfix/broken!
    has_strong_bug = bool(re.search(r"\b(bug|hotfix|crash|error|broken|patch)\b", msg, re.IGNORECASE))
    if NON_BUG_NOISE_RE.search(msg) and not has_strong_bug:
        return {"is_bug_fix": False, "is_revert": False}

    return {"is_bug_fix": True, "is_revert": False}


def analyze_commit_list(
    filename: str,
    raw_commits: list[dict[str, Any]],
    pr_author: str,
) -> dict[str, Any]:
    """Pure Python analyzer turning raw GitHub file commits into structured proof."""
    norm_author = (pr_author or "").strip().lower().lstrip("@")
    author_counts: Counter[str] = Counter()
    bug_fixes = 0
    reverts = 0
    recent_bug_commits: list[dict[str, str]] = []
    author_prior_edits = 0

    for c in raw_commits:
        c_info = c.get("commit") or {}
        c_author_obj = c.get("author") or {}
        login = (
            c_author_obj.get("login")
            or (c_info.get("author") or {}).get("name")
            or "unknown"
        ).strip()
        msg = (c_info.get("message") or "").splitlines()[0].strip()
        date_str = (c_info.get("author") or {}).get("date", "")
        sha = (c.get("sha") or "")[:7]

        if login and login != "unknown":
            author_counts[login] += 1
        if login.lower().lstrip("@") == norm_author:
            author_prior_edits += 1

        cls = classify_commit_message(msg)
        if cls["is_revert"]:
            reverts += 1
            bug_fixes += 1
            recent_bug_commits.append({"sha": sha, "message": msg[:120], "author": login, "date": date_str, "kind": "revert"})
        elif cls["is_bug_fix"]:
            bug_fixes += 1
            recent_bug_commits.append({"sha": sha, "message": msg[:120], "author": login, "date": date_str, "kind": "fix"})

    total = len(raw_commits)

    # Top reviewer candidate: strictly exclude PR author!
    top_reviewer = None
    for login, cnt in author_counts.most_common():
        if login.lower().lstrip("@") == norm_author:
            continue
        top_reviewer = {
            "initials": login[:2].upper(),
            "name": login,
            "handle": f"@{login}",
            "commit_count": cnt,
            "total_commits": total,
            "why": {
                "hi": f"Is file ke pichhle {total} badlav me se {cnt} isne kiye hain.",
                "en": f"Made {cnt} of the last {total} changes to this file.",
            },
        }
        break

    return {
        "filename": filename,
        "bug_fixes_60d": bug_fixes,
        "reverts_60d": reverts,
        "total_commits_60d": total,
        "author_prior_edits": author_prior_edits,
        "top_reviewer": top_reviewer,
        "recent_bug_commits": recent_bug_commits[:8],
        "unavailable": False,
    }


def _select_top_files(diff_files: list[dict[str, Any]], max_files: int = MAX_HISTORY_FILES) -> list[str]:
    """Prioritize up to 5 most important code/migration/config files (skip docs/tests)."""
    candidates = [f for f in diff_files if f.get("file_type") not in ("docs", "test")]
    if not candidates:
        candidates = diff_files
    candidates.sort(
        key=lambda f: (
            0 if f.get("file_type") == "migration" else (1 if f.get("file_type") == "logic" else 2),
            -int(f.get("meaningful_lines", 0)),
        )
    )
    return [f["filename"] for f in candidates[:max_files]]


async def analyze_pr_history(
    *,
    owner: str,
    repo_name: str,
    repo_full: str,
    pr_author: str,
    diff_files: list[dict[str, Any]],
) -> dict[str, Any]:
    """Fetch (with 24h cache) and aggregate 60-day history across top 5 changed files."""
    selected = _select_top_files(diff_files)
    since_iso = (datetime.now(timezone.utc) - timedelta(days=LOOKBACK_DAYS)).isoformat()

    file_histories: list[dict[str, Any]] = []
    any_unavailable = False
    cache_hits = 0

    for fname in selected:
        cached = mongo.get_file_history_cache(repo_full, fname, max_age_seconds=HISTORY_CACHE_TTL_SEC)
        if cached is not None:
            file_histories.append(cached)
            cache_hits += 1
            continue

        raw = await fetch_file_commits(owner, repo_name, fname, since_iso)
        if raw is None:
            any_unavailable = True
            file_histories.append(
                {
                    "filename": fname,
                    "bug_fixes_60d": 0,
                    "reverts_60d": 0,
                    "total_commits_60d": 0,
                    "author_prior_edits": 0,
                    "top_reviewer": None,
                    "recent_bug_commits": [],
                    "unavailable": True,
                }
            )
            continue

        analyzed = analyze_commit_list(fname, raw, pr_author)
        mongo.save_file_history_cache(repo_full, fname, analyzed)
        file_histories.append(analyzed)

    # Aggregate: take max bug count on the riskiest file (with revert weighted as extra instability)
    max_bugs = max((h["bug_fixes_60d"] for h in file_histories), default=0)
    total_reverts = sum(h["reverts_60d"] for h in file_histories)
    # Effective bug count boosts score when reverts exist
    effective_bugs = max_bugs + (1 if total_reverts > 0 else 0)
    min_author_edits = (
        min((h["author_prior_edits"] for h in file_histories if not h["unavailable"]), default=0)
    )

    # Pick strongest non-author reviewer across scanned files
    reviewers_pool: list[dict[str, Any]] = []
    seen_handles: set[str] = set()
    for h in sorted(file_histories, key=lambda x: x["bug_fixes_60d"], reverse=True):
        tr = h.get("top_reviewer")
        if tr and tr["handle"].lower() not in seen_handles:
            seen_handles.add(tr["handle"].lower())
            reviewers_pool.append(tr)

    all_bug_commits = [
        {**c, "file": h["filename"]}
        for h in file_histories
        for c in h.get("recent_bug_commits", [])
    ][:10]

    all_unavailable = bool(selected) and all(h["unavailable"] for h in file_histories)

    return {
        "files": file_histories,
        "bug_fixes_60d": max_bugs,
        "reverts_60d": total_reverts,
        "effective_bugs_60d": effective_bugs,
        "author_prior_prs": min_author_edits,
        "author_familiar": min_author_edits >= 5,
        "suggested_reviewers": reviewers_pool,
        "recent_bug_commits": all_bug_commits,
        "history_unavailable": all_unavailable,
        "partial_unavailable": any_unavailable,
        "cache_hits": cache_hits,
        "limitation_note": HISTORY_LIMITATION_NOTE,
    }


def analyze_history(
    *,
    bug_fixes_60d: int | None = None,
    author_prior_prs: int | None = None,
    contract: dict[str, Any] | None = None,
    author_association: str = "NONE",
) -> dict[str, Any]:
    """Synchronous helper kept for curated demo PRs."""
    if bug_fixes_60d is None:
        bug_fixes_60d = 0
    if author_prior_prs is None:
        assoc = (author_association or "NONE").upper()
        author_prior_prs = 5 if assoc in {"OWNER", "MEMBER", "COLLABORATOR"} else 0

    return {
        "bug_fixes_60d": int(max(0, bug_fixes_60d)),
        "reverts_60d": 0,
        "effective_bugs_60d": int(max(0, bug_fixes_60d)),
        "author_prior_prs": int(max(0, author_prior_prs)),
        "author_familiar": author_prior_prs >= 5,
        "suggested_reviewers": [],
        "recent_bug_commits": [],
        "history_unavailable": False,
        "partial_unavailable": False,
        "cache_hits": 0,
        "limitation_note": HISTORY_LIMITATION_NOTE,
    }
