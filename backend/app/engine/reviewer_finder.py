"""
Module 8: Reviewer Finder (Kise review ke liye bulao)

3 Sources (priority order):
  1. CODEOWNERS file   (team-declared owner for changed paths — highest priority!)
  2. History Analyzer  (top contributor to the changed file)
  3. Impacted Owner    (owner of affected downstream area like Payment)

Strict Exclusions:
  - PR author (NEVER suggest someone to review their own PR!)
  - Bot accounts (`[bot]`, dependabot, renovate, github-actions, etc.)
  - Inactive accounts (last commit older than 365 days)

Always returns up to 2 reviewers (primary + backup) with plain-language reason.
"""

from __future__ import annotations

import fnmatch
import re
from datetime import datetime, timedelta, timezone
from typing import Any

MAX_REVIEWERS = 2
INACTIVE_DAYS = 365

BOT_RE = re.compile(
    r"(\[bot\]$|^dependabot|^renovate|^github-actions|^codecov|^snyk|^greenkeeper|^mergify|^bot[-_]|[-_]bot$)",
    re.IGNORECASE,
)


def is_bot_account(handle_or_name: str) -> bool:
    clean = (handle_or_name or "").strip().lstrip("@")
    if not clean:
        return True
    return bool(BOT_RE.search(clean))


def is_inactive(last_commit_iso: str | None, max_days: int = INACTIVE_DAYS) -> bool:
    if not last_commit_iso:
        return False
    try:
        dt = datetime.fromisoformat(last_commit_iso.replace("Z", "+00:00"))
        return (datetime.now(timezone.utc) - dt) > timedelta(days=max_days)
    except Exception:
        return False


def parse_codeowners(content: str) -> list[tuple[str, list[str]]]:
    """Parse standard GitHub CODEOWNERS lines into [(glob_pattern, ['@alice', '@bob'])]."""
    rules: list[tuple[str, list[str]]] = []
    for raw in (content or "").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split()
        if len(parts) < 2:
            continue
        pattern = parts[0].lstrip("/")
        owners = [p for p in parts[1:] if p.startswith("@")]
        if owners:
            rules.append((pattern, owners))
    return rules


def match_codeowners(changed_files: list[str], rules: list[tuple[str, list[str]]]) -> list[tuple[str, str]]:
    """Return [(owner_handle, matched_pattern)] using last-match-wins like GitHub."""
    matched: list[tuple[str, str]] = []
    seen: set[str] = set()
    for fpath in changed_files:
        norm = fpath.lstrip("/")
        winning_rule = None
        for pattern, owners in rules:
            if fnmatch.fnmatch(norm, pattern) or fnmatch.fnmatch(norm, f"{pattern}*") or pattern == "*":
                winning_rule = (pattern, owners)
        if winning_rule:
            pat, owners = winning_rule
            for o in owners:
                clean = o.lower()
                if clean not in seen:
                    seen.add(clean)
                    matched.append((o, pat))
    return matched


def _make_reviewer(handle: str, source: str, why_hi: str, why_en: str) -> dict[str, Any]:
    clean = handle.lstrip("@")
    return {
        "initials": clean[:2].upper(),
        "name": clean,
        "handle": f"@{clean}",
        "source": source,
        "why": {"hi": why_hi, "en": why_en},
    }


def find_reviewers(
    *,
    author_login: str,
    changed_files: list[str] | None = None,
    history_reviewers: list[dict[str, Any]] | None = None,
    impacted_owners: list[dict[str, Any]] | None = None,
    codeowners_content: str = "",
    preset_reviewers: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    norm_author = (author_login or "").strip().lower().lstrip("@")
    selected: list[dict[str, Any]] = []
    seen: set[str] = set()

    def try_add(candidate: dict[str, Any]) -> None:
        if len(selected) >= MAX_REVIEWERS:
            return
        handle = (candidate.get("handle") or candidate.get("name") or "").strip().lstrip("@")
        low = handle.lower()
        if not handle or low == norm_author or low in seen:
            return
        if is_bot_account(handle):
            return
        if is_inactive(candidate.get("last_commit_date")):
            return
        seen.add(low)
        selected.append(candidate)

    # Curated demo presets (still filtered for author/bot!)
    if preset_reviewers is not None:
        for r in preset_reviewers:
            try_add(r)
        return selected

    # ── Priority 1: CODEOWNERS file (team-defined owners) ────────────────────
    if codeowners_content and changed_files:
        rules = parse_codeowners(codeowners_content)
        for owner_handle, pat in match_codeowners(changed_files, rules):
            try_add(
                _make_reviewer(
                    owner_handle,
                    "codeowners",
                    f"CODEOWNERS me `{pat}` ka official malik hai.",
                    f"Listed as owner for `{pat}` in CODEOWNERS.",
                )
            )

    # ── Priority 2: History Analyzer (top committers on changed file) ────────
    for r in history_reviewers or []:
        try_add({**r, "source": r.get("source", "history")})

    # ── Priority 3: Impacted Area Owners (e.g. Payment owner) ────────────────
    for r in impacted_owners or []:
        try_add({**r, "source": r.get("source", "impacted")})

    # Honest fallback if no eligible reviewer could be resolved
    if not selected:
        return [
            _make_reviewer(
                "team-owner",
                "fallback",
                "Is repo ka CODEOWNERS / commit history token set karke real owners lao.",
                "Add GITHUB_TOKEN or CODEOWNERS to resolve historical owners.",
            )
        ]

    return selected
