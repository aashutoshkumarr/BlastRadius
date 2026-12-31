"""
Module 1: PR Fetcher (Link samajhna + data saaf karna)

Strict single responsibility:
  - Parse & validate PR URL BEFORE calling GitHub
  - Ask github_service for raw PR metadata, paginated files, and commits
  - Identify test files right here (`test`, `spec`, `__tests__`)
  - Return a clean, normalized dictionary ready for Diff Parser & Risk Engine
"""

from __future__ import annotations

import re
from typing import Any

from app.services.github_service import fetch_pr_raw

PR_URL_RE = re.compile(
    r"^https?://(?:www\.)?github\.com/([^/\s]+)/([^/\s]+)/pull/(\d+)/?$",
    re.IGNORECASE,
)

TEST_FILE_RE = re.compile(
    r"(test|spec|__tests__)",
    re.IGNORECASE,
)


def parse_pr_url(url: str) -> dict[str, Any]:
    """Extract owner, repo, pr_number strictly. Rejects invalid URLs without hitting GitHub."""
    cleaned = (url or "").strip()
    m = PR_URL_RE.match(cleaned)
    if not m:
        raise ValueError("Invalid GitHub PR URL. Expected: https://github.com/org/repo/pull/123")

    owner = m.group(1)
    repo = m.group(2)
    pr_number = int(m.group(3))
    return {
        "owner": owner,
        "repo": repo,
        "pr_number": pr_number,
        "url": f"https://github.com/{owner}/{repo}/pull/{pr_number}",
    }


def is_test_file_path(filename: str) -> bool:
    """Detect test files early so downstream Missing Tests stays consistent."""
    return bool(TEST_FILE_RE.search(filename or ""))


def normalize_pr_payload(parsed_url: dict[str, Any], raw: dict[str, Any]) -> dict[str, Any]:
    """Convert raw GitHub API JSON into BlastRadius's clean, predictable PR schema."""
    pr = raw.get("pr") or {}
    raw_files = raw.get("files") or []
    raw_commits = raw.get("commits") or []

    files: list[dict[str, Any]] = []
    for f in raw_files:
        filename = f.get("filename", "")
        files.append(
            {
                "filename": filename,
                "status": f.get("status", "modified"),
                "additions": int(f.get("additions", 0)),
                "deletions": int(f.get("deletions", 0)),
                "changes": int(f.get("changes", 0)),
                "patch": f.get("patch", ""),
                "is_test_file": is_test_file_path(filename),
            }
        )

    commits: list[dict[str, Any]] = []
    authors_seen: list[str] = []
    for c in raw_commits:
        author_obj = c.get("author") or {}
        commit_info = c.get("commit") or {}
        login = author_obj.get("login") or (commit_info.get("author") or {}).get("name") or "unknown"
        if login not in authors_seen:
            authors_seen.append(login)
        commits.append(
            {
                "sha": c.get("sha", ""),
                "author": login,
                "message": (commit_info.get("message") or "").splitlines()[0][:140],
                "date": (commit_info.get("author") or {}).get("date", ""),
            }
        )

    user = pr.get("user") or {}
    head = pr.get("head") or {}
    base = pr.get("base") or {}
    owner = parsed_url["owner"]
    repo = parsed_url["repo"]
    pr_number = parsed_url["pr_number"]
    author_login = user.get("login", "unknown")

    return {
        "owner": owner,
        "repo_name": repo,
        "repo": f"{owner}/{repo}",
        "pr_number": pr_number,
        "prNumber": f"#{pr_number}",
        "url": parsed_url["url"],
        "title_raw": pr.get("title", f"PR #{pr_number}"),
        "title": {"hi": pr.get("title", f"PR #{pr_number}"), "en": pr.get("title", f"PR #{pr_number}")},
        "state": pr.get("state", "open"),
        "author": f"@{author_login}",
        "author_login": author_login,
        "author_association": pr.get("author_association", "NONE"),
        "head_branch": head.get("ref", ""),
        "base_branch": base.get("ref", "main"),
        "head_sha": head.get("sha", "unknown"),
        "commit_count": len(commits),
        "commit_authors": authors_seen,
        "commits": commits,
        "files_count": len(files),
        "files_truncated": bool(raw.get("files_truncated", False)),
        "test_files_count": sum(1 for f in files if f["is_test_file"]),
        "files": files,
        "source": "github_live",
    }


async def fetch_and_normalize_pr(url: str, token: str | None = None) -> dict[str, Any]:
    """Full PR Fetcher pipeline: validate URL -> talk to GitHub -> normalize schema."""
    parsed = parse_pr_url(url)
    raw = await fetch_pr_raw(parsed["owner"], parsed["repo"], parsed["pr_number"], token=token)
    return normalize_pr_payload(parsed, raw)
