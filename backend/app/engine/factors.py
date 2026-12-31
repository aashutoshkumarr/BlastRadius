"""
factors.py — 6 Standalone Risk Factor Functions.

Every factor returns a uniform dict with:
  - key        : factor identifier
  - name       : localized title (hi/en)
  - pts        : earned score points
  - max        : maximum allowed points
  - normalized : 0-100 percentage for UI bars
  - note       : 1-line human reason (hi/en)
  - evidence   : list of concrete file/line proofs
"""

from __future__ import annotations

from typing import Any

from app.engine.weights import (
    BUG_HISTORY_BUCKETS,
    CHANGE_SIZE_THRESHOLDS,
    CONTRACT_SCORES,
    WEIGHTS,
)


def _pack(
    *,
    key: str,
    name_hi: str,
    name_en: str,
    pts: int,
    max_pts: int,
    note_hi: str,
    note_en: str,
    evidence: list[str] | None = None,
) -> dict[str, Any]:
    clamped = max(0, min(max_pts, int(pts)))
    return {
        "key": key,
        "name": {"hi": name_hi, "en": name_en},
        "pts": clamped,
        "max": max_pts,
        "normalized": round((clamped / max_pts) * 100) if max_pts else 0,
        "note": {"hi": note_hi, "en": note_en},
        "evidence": evidence or [],
    }


def score_contract_break(
    *,
    contract_kind: str,
    evidence_items: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Factor 1 (max 30): Public API rename, removed export, DB migration, or config."""
    pts = CONTRACT_SCORES.get(contract_kind, 0)
    ev = [
        f"{item.get('file', '')}:{item.get('line', '')}"
        for item in (evidence_items or [])[:4]
        if item.get("file")
    ]
    if contract_kind == "breaking_api":
        note_hi = "API field rename ya export hataya — contract toota, isiliye 30 me se 30"
        note_en = "Public API rename or removed export — 30 / 30"
    elif contract_kind == "breaking_migration":
        note_hi = "Database migration / schema badla, isiliye 30 me se 24"
        note_en = "Database migration / schema change — 24 / 30"
    elif contract_kind == "config_change":
        note_hi = "Behavior-changing config badla, isiliye 30 me se 10"
        note_en = "Behavior-changing config updated — 10 / 30"
    else:
        note_hi = "Koi API, export ya schema nahi toota"
        note_en = "No API, export, or schema break detected"

    return _pack(
        key="contract_break",
        name_hi="Contract toota hai",
        name_en="Contract break",
        pts=pts,
        max_pts=WEIGHTS["contract_break"],
        note_hi=note_hi,
        note_en=note_en,
        evidence=ev,
    )


def score_blast_radius(
    *,
    reachable_dependents: int,
    breaking_count: int,
    critical_hits: int,
    docs_or_log_only: bool,
    depth_1_count: int = 0,
    depth_2_count: int = 0,
    depth_3_count: int = 0,
    critical_names: list[str] | None = None,
    impacted_labels: list[str] | None = None,
) -> dict[str, Any]:
    """
    Factor 2 (max 25): Real reverse-dependency Blast Radius.
    Depth-1 (direct) > Depth-2 > Depth-3, plus extra weight for critical paths
    (auth, payment, login, db, session).
    """
    if docs_or_log_only:
        return _pack(
            key="blast_radius",
            name_hi="Asar kitna bada hai",
            name_en="Blast radius",
            pts=0,
            max_pts=WEIGHTS["blast_radius"],
            note_hi="Sirf comments, logs ya docs badle hain — 0 asar",
            note_en="Comments, logs, or docs only — zero runtime impact",
            evidence=[],
        )

    if depth_1_count or depth_2_count or depth_3_count:
        raw = depth_1_count * 4 + depth_2_count * 2 + depth_3_count * 1 + critical_hits * 2
    else:
        raw = reachable_dependents * 2 + breaking_count * 2 + critical_hits * 1

    pts = min(WEIGHTS["blast_radius"], max(0, raw))
    crit_list = [n for n in (critical_names or []) if n][:3]
    if reachable_dependents == 0:
        hi = "Koi aur file ispe nirbhar nahi hai — 0 asar"
        en = "No other files depend on this file — 0 impact"
    elif crit_list:
        joined = " aur ".join(crit_list[:2])
        hi = f"{reachable_dependents} file asar me hain, unme {joined} khaas hain."
        en = f"{reachable_dependents} dependent(s), including critical path(s): {', '.join(crit_list)}."
    else:
        hi = f"{reachable_dependents} file asar me hain ({breaking_count} seedha nirbhar)."
        en = f"{reachable_dependents} dependent(s) ({breaking_count} direct)."

    return _pack(
        key="blast_radius",
        name_hi="Asar kitna bada hai",
        name_en="Blast radius",
        pts=pts,
        max_pts=WEIGHTS["blast_radius"],
        note_hi=hi,
        note_en=en,
        evidence=(impacted_labels or [])[:5],
    )


def score_missing_tests(
    *,
    logic_lines: int,
    test_lines: int,
    test_files_changed: int,
    docs_or_log_only: bool,
) -> dict[str, Any]:
    """Factor 3 (max 15): Test-to-logic ratio (never raw file count!)."""
    if docs_or_log_only or logic_lines == 0:
        return _pack(
            key="missing_tests",
            name_hi="Test missing hai",
            name_en="Missing tests",
            pts=0,
            max_pts=WEIGHTS["missing_tests"],
            note_hi="Sirf docs/log change — test zaruri nahi",
            note_en="Docs/log only — tests optional",
        )

    if test_files_changed == 0 or test_lines == 0:
        return _pack(
            key="missing_tests",
            name_hi="Test missing hai",
            name_en="Missing tests",
            pts=15,
            max_pts=WEIGHTS["missing_tests"],
            note_hi="Test ek bhi nahi badla, isiliye 15 me se 15",
            note_en="Logic changed with zero test lines — 15 / 15",
            evidence=[f"logic_lines={logic_lines}, test_lines=0"],
        )

    ratio = test_lines / max(1, logic_lines)
    if ratio < 0.25:
        pts, hi, en = 10, f"Code ke hisaab se test kam hai (ratio {ratio:.2f})", f"Low test-to-logic ratio ({ratio:.2f}x)"
    elif ratio < 0.5:
        pts, hi, en = 7, f"Partial test badla hai (ratio {ratio:.2f})", f"Partial test-to-logic ratio ({ratio:.2f}x)"
    elif ratio < 0.85:
        pts, hi, en = 2, f"Accha test saath me badla (ratio {ratio:.2f})", f"Strong test-to-logic ratio ({ratio:.2f}x)"
    else:
        pts, hi, en = 0, f"Pura test coverage (ratio {ratio:.2f})", f"Full test-to-logic ratio ({ratio:.2f}x)"

    return _pack(
        key="missing_tests",
        name_hi="Test missing hai",
        name_en="Missing tests",
        pts=pts,
        max_pts=WEIGHTS["missing_tests"],
        note_hi=hi,
        note_en=en,
        evidence=[f"logic_lines={logic_lines}, test_lines={test_lines}"],
    )


def score_bug_history(
    *,
    bug_fixes_60d: int,
    reverts_60d: int = 0,
    history_unavailable: bool = False,
) -> dict[str, Any]:
    """Factor 4 (max 15): Bug fixes & reverts on the changed files in the last 60 days."""
    if history_unavailable:
        return _pack(
            key="bug_history",
            name_hi="Purane bug",
            name_en="Past bug history",
            pts=0,
            max_pts=WEIGHTS["bug_history"],
            note_hi="Purana record nahi mil paya — isiliye 0 rakha",
            note_en="Previous commit history unavailable — defaulted to 0",
            evidence=[],
        )

    count = max(0, int(bug_fixes_60d))
    rev = max(0, int(reverts_60d))
    effective = count + (1 if rev > 0 else 0)
    pts = BUG_HISTORY_BUCKETS[4] if effective >= 4 else BUG_HISTORY_BUCKETS.get(effective, 0)

    if rev > 0:
        hi = f"Pichhle 60 din me {count} bug fix ({rev} revert — zyada khatra)"
        en = f"{count} bug fixes in 60 days (includes {rev} revert)"
    else:
        hi = f"Pichhle 60 din me {count} bug fix hue hain"
        en = f"{count} bug fixes in the last 60 days"

    return _pack(
        key="bug_history",
        name_hi="Purane bug",
        name_en="Past bug history",
        pts=pts,
        max_pts=WEIGHTS["bug_history"],
        note_hi=hi,
        note_en=en,
        evidence=[f"bug_fixes_60d={count}, reverts_60d={rev}"],
    )


def score_change_size(*, logic_lines: int, docs_or_log_only: bool) -> dict[str, Any]:
    """Factor 5 (max 10): Executable logic lines only (excludes blanks & comments)."""
    if docs_or_log_only or logic_lines <= 0:
        return _pack(
            key="change_size",
            name_hi="Change kitna bada hai",
            name_en="Change size (logic)",
            pts=0,
            max_pts=WEIGHTS["change_size"],
            note_hi="0 logic lines badli hain",
            note_en="0 executable logic lines changed",
        )

    pts = WEIGHTS["change_size"]
    for limit, bucket_pts in CHANGE_SIZE_THRESHOLDS:
        if logic_lines <= limit:
            pts = bucket_pts
            break

    return _pack(
        key="change_size",
        name_hi="Change kitna bada hai",
        name_en="Change size (logic)",
        pts=pts,
        max_pts=WEIGHTS["change_size"],
        note_hi=f"{logic_lines} logic lines badli (khaali aur comment chhod ke)",
        note_en=f"{logic_lines} logic lines changed (excluding blanks & comments)",
        evidence=[f"logic_lines={logic_lines}"],
    )


def score_author_familiarity(*, author_prior_prs: int) -> dict[str, Any]:
    """Factor 6 (max 5): Author familiarity with the changed file."""
    prior = max(0, int(author_prior_prs))
    if prior == 0:
        pts, hi, en = 5, "Is file me pehli baar change kar rahe hain", "First edit to this file"
    elif prior <= 2:
        pts, hi, en = 3, f"Is file me {prior} purane PR", f"{prior} prior PRs on this file"
    elif prior <= 4:
        pts, hi, en = 1, f"Is file me {prior} purane PR", f"{prior} prior PRs on this file"
    else:
        pts, hi, en = 0, f"Familiar owner ({prior}+ prior PRs)", f"Familiar owner ({prior}+ prior PRs)"

    return _pack(
        key="author_familiarity",
        name_hi="Code jaanta hai ya nahi",
        name_en="Author familiarity",
        pts=pts,
        max_pts=WEIGHTS["author_familiarity"],
        note_hi=hi,
        note_en=en,
        evidence=[f"author_prior_prs={prior}"],
    )
