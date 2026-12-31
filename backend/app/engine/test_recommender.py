"""
Module 7: Test Recommender (Kaunse test chalao — naam + command ke saath)

3 Discovery Methods:
  1. By Name     : `auth.js` -> `auth.test.js`, `auth.spec.js`, `test_auth.py`, `auth_test.py`
  2. By Graph    : test files in `repo_edges` that import the changed file (strongest proof!)
  3. By Impacted : tests for affected services (e.g. Payment) even if Payment wasn't edited

Rules:
  - Priority order: own test -> critical affected (auth/payment/login/session) -> other affected
  - Strictly capped at MAX_TESTS = 5
  - Missing tests are NEVER hidden: emits red warning + manual check advice
  - Generates repo-appropriate runnable command (`npm test ...` vs `pytest ...`)
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from app.engine.dependency_graph import is_critical_path

MAX_TESTS = 5
TEST_FILE_RE = re.compile(r"(test|spec|__tests__)", re.IGNORECASE)


def _is_test_path(fpath: str) -> bool:
    return bool(TEST_FILE_RE.search(fpath or ""))


def _stem_base(fpath: str) -> str:
    """'src/auth/auth.js' -> 'auth', 'tests/test_payment.py' -> 'payment'."""
    stem = Path(fpath).stem.lower()
    stem = re.sub(r"(\.test|\.spec|_test|_spec)$", "", stem)
    stem = re.sub(r"^(test_|spec_)", "", stem)
    return stem


def _manual_check_hint(area_name: str) -> dict[str, str]:
    low = area_name.lower()
    if "session" in low or "token" in low or "auth" in low or "login" in low:
        return {
            "hi": "Token khatm hone pe login dobara mangta hai ya nahi, ye haath se dekho.",
            "en": "Manually verify expired tokens prompt re-login properly.",
        }
    if "payment" in low or "checkout" in low or "charge" in low:
        return {
            "hi": "Checkout karke confirm karo ki payment 200 OK aur sahi amount charge kar raha hai.",
            "en": "Manually verify checkout completes with HTTP 200 and accurate amount.",
        }
    if "profile" in low or "user" in low:
        return {
            "hi": "Login ke baad profile page khol ke dekho sab fields dikh rahi hain ya nahi.",
            "en": "Manually verify profile page loads all user fields after login.",
        }
    return {
        "hi": f"{area_name} ka main flow ek baar haath se chala ke verify karo.",
        "en": f"Manually smoke-test the primary {area_name} flow before merging.",
    }


def _detect_test_runner(all_files: list[str], selected_test_files: list[str]) -> str:
    pool = selected_test_files or all_files
    if any(p.lower().endswith(".py") for p in pool):
        return "pytest"
    return "npm"


def _build_command(runner: str, test_files: list[str]) -> str:
    if not test_files:
        return "pytest" if runner == "pytest" else "npm test"
    joined = " ".join(test_files)
    if runner == "pytest":
        return f"pytest {joined}"
    # Keep concise file names for npm test when paths are clear
    return f"npm test {joined}"


def recommend_tests(
    *,
    repo: str,
    pr_number: str,
    contract: dict[str, Any],
    graph: dict[str, Any],
    changed_files: list[str] | None = None,
    repo_files: list[str] | None = None,
    repo_edges: list[dict[str, Any]] | None = None,
    test_files_changed: int = 0,
    preset_tests: list[dict[str, Any]] | None = None,
    preset_cmd: str | None = None,
) -> tuple[list[dict[str, Any]], str]:
    if preset_tests is not None and preset_cmd is not None:
        return preset_tests[:MAX_TESTS], preset_cmd

    all_repo_files = list(repo_files or [])
    all_test_files = [f for f in all_repo_files if _is_test_path(f)]
    changed = list(changed_files or [])
    code_changed = [f for f in changed if not _is_test_path(f)]
    edges = list(repo_edges or [])

    discovered: list[dict[str, Any]] = []
    seen_files: set[str] = set()

    def add_test(fpath: str, priority: int, source: str, label_hi: str, label_en: str) -> None:
        if fpath in seen_files:
            return
        seen_files.add(fpath)
        discovered.append(
            {
                "id": f"t-{len(discovered) + 1}",
                "name": {"hi": Path(fpath).name, "en": Path(fpath).name},
                "file": fpath,
                "priority": priority,
                "source": source,
                "why": {"hi": label_hi, "en": label_en},
                "missing": False,
            }
        )

    # ── Method 1: By Name (auth.js -> auth.test.js / test_auth.py) ───────────
    changed_stems = {_stem_base(f) for f in code_changed if _stem_base(f)}
    for tf in all_test_files:
        if _stem_base(tf) in changed_stems:
            add_test(tf, 1, "name", "Badli hui file ka apna test", "Direct test matching changed file")

    # ── Method 2: By Dependency Graph (test file imports changed file) ───────
    code_set = set(code_changed)
    for e in edges:
        src, dst = e.get("from", ""), e.get("to", "")
        if _is_test_path(src) and dst in code_set:
            add_test(src, 1, "graph", f"Graph saboot: {Path(dst).name} ko seedha bulati hai", f"Imports {Path(dst).name} directly")

    # ── Method 3: By Impacted Area (Payment/Profile affected -> run their tests!)
    affected_items = graph.get("affected") or []
    if not affected_items:
        affected_items = [
            {
                "name": n.get("label", ""),
                "file": n.get("path", ""),
                "risk": n.get("tier", "low"),
                "critical": bool(n.get("critical") or is_critical_path(n.get("label", "") + " " + n.get("path", ""))),
            }
            for n in graph.get("nodes", [])
            if n.get("role") != "core" and n.get("tier") != "low"
        ]

    missing_warnings: list[dict[str, Any]] = []
    for area in affected_items:
        area_name = area.get("name", "Module")
        area_stem = _stem_base(area.get("file", "")) or area_name.lower()
        is_crit = bool(area.get("critical") or is_critical_path(area_name))
        prio = 2 if is_crit else 3

        matched_for_area = [
            tf for tf in all_test_files
            if area_stem in _stem_base(tf) or area_stem in tf.lower()
        ]
        if matched_for_area:
            for tf in matched_for_area[:2]:
                add_test(
                    tf,
                    prio,
                    "impact",
                    f"{area_name} asar me hai — iska test chalao",
                    f"{area_name} is impacted — run its test",
                )
        elif area.get("risk") in ("high", "medium") or is_crit:
            missing_warnings.append(
                {
                    "id": f"miss-{len(missing_warnings) + 1}",
                    "name": {
                        "hi": f"{area_name} ke liye test hai hi nahi",
                        "en": f"No test found for {area_name}",
                    },
                    "file": f"{area_name} — missing test",
                    "priority": prio,
                    "source": "missing",
                    "why": {
                        "hi": f"{area_name} ke liye test hai hi nahi. Yahan sabse zyada khatra hai.",
                        "en": f"No test exists for {area_name}. Highest blind-spot risk.",
                    },
                    "manual_check": _manual_check_hint(area_name),
                    "missing": True,
                }
            )

    # Fallback when no repo files were available yet (e.g. huge repo >25MB)
    if not discovered and not missing_warnings:
        label = "API Contract / Schema Test" if contract.get("contract_break") else "Impacted Module Tests"
        missing_warnings.append(
            {
                "id": "miss-fallback",
                "name": {"hi": label, "en": label},
                "file": "tests/ (verify manually)",
                "priority": 1,
                "source": "missing",
                "why": {
                    "hi": "Is change ke liye matching test file nahi mili — merge se pehle check karo.",
                    "en": "No matching test file found — verify impacted flows before merging.",
                },
                "manual_check": _manual_check_hint(label),
                "missing": test_files_changed == 0,
            }
        )

    # Sort: priority ascending, real runnable tests before missing placeholders, cap at MAX_TESTS = 5
    combined = sorted(
        discovered + missing_warnings,
        key=lambda x: (x["priority"], 1 if x["missing"] else 0),
    )[:MAX_TESTS]

    runnable_paths = [t["file"] for t in combined if not t["missing"]]
    runner = _detect_test_runner(all_repo_files or changed, runnable_paths)
    cmd = _build_command(runner, runnable_paths)
    return combined, cmd
