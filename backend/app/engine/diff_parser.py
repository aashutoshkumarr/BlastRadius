"""
Module 2: Diff Parser (Patch padhna, line alag karna)

Single responsibility:
  - Parse unified diff patches with EXACT old & new line numbers
  - Separate `removed_lines` and `added_lines` with line-number evidence
  - Classify every file strictly into one of 5 types:
      "logic" | "test" | "docs" | "config" | "migration"
  - Detect cosmetic-only ("sajawat") changes: whitespace, comments, logs, docs
  - Never decides risk or contract breaks (that belongs to contract_detector / risk_engine)
"""

from __future__ import annotations

import re
from typing import Any

# File classification patterns
TEST_FILE_RE = re.compile(r"(test|spec|__tests__)", re.IGNORECASE)
MIGRATION_FILE_RE = re.compile(
    r"(migration|migrations/|alembic|prisma/|drizzle/|\.sql$|schema\.(prisma|sql|graphql))",
    re.IGNORECASE,
)
CONFIG_FILE_RE = re.compile(
    r"(^\.env|/\.env|config|\.(ya?ml|toml|ini|cfg|conf|env)$|dockerfile|docker-compose|package\.json$|tsconfig|vite\.config|settings\.py$)",
    re.IGNORECASE,
)
DOC_FILE_RE = re.compile(
    r"(^docs?/|\.(md|mdx|txt|rst|adoc)$|(^|/)(readme|license|changelog|contributing|authors|notice|codeowners)(\.|$))",
    re.IGNORECASE,
)

# Line content patterns
COMMENT_RE = re.compile(r"^\s*(//|#|/\*|\*|\*/|<!--|\"\"\"|'''|--\s)")
LOG_LINE_RE = re.compile(r"\b(logger\.|logging\.|console\.(log|debug|info|warn|error)|print\()", re.IGNORECASE)
HUNK_RE = re.compile(r"^@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@")


def classify_file_type(filename: str, is_test_hint: bool = False) -> str:
    """Strictly classify every changed file into: logic, test, docs, config, migration."""
    name = (filename or "").strip()
    if is_test_hint or TEST_FILE_RE.search(name):
        return "test"
    if MIGRATION_FILE_RE.search(name):
        return "migration"
    if DOC_FILE_RE.search(name):
        return "docs"
    if CONFIG_FILE_RE.search(name):
        return "config"
    return "logic"


def is_meaningful_line(line: str) -> bool:
    """True if a line contains real code (ignores blank lines, whitespace & comments)."""
    s = line.strip()
    if not s:
        return False
    if COMMENT_RE.match(s):
        return False
    return True


def is_cosmetic_line(line: str) -> bool:
    """True if a line is blank, comment, or a pure log statement."""
    if not is_meaningful_line(line):
        return True
    return bool(LOG_LINE_RE.search(line.strip()))


def parse_unified_patch(patch: str) -> dict[str, Any]:
    """
    Parse a unified diff patch and keep EXACT old & new line numbers.
    Returns:
      - lines: structured viewer lines
      - removed_lines: [{"line": old_ln, "text": content}]
      - added_lines:   [{"line": new_ln, "text": content}]
    """
    lines: list[dict[str, Any]] = []
    removed_lines: list[dict[str, Any]] = []
    added_lines: list[dict[str, Any]] = []

    old_ln = 1
    new_ln = 1

    for raw in (patch or "").splitlines():
        hm = HUNK_RE.match(raw)
        if hm:
            old_ln = int(hm.group(1))
            new_ln = int(hm.group(2))
            continue
        if raw.startswith("---") or raw.startswith("+++"):
            continue
        if raw.startswith("-"):
            text = raw[1:]
            removed_lines.append({"line": old_ln, "text": text})
            lines.append({"ln": old_ln, "type": "del", "text": raw})
            old_ln += 1
        elif raw.startswith("+"):
            text = raw[1:]
            added_lines.append({"line": new_ln, "text": text})
            lines.append({"ln": new_ln, "type": "add", "text": raw})
            new_ln += 1
        else:
            lines.append({"ln": new_ln, "type": "ctx", "text": raw})
            old_ln += 1
            new_ln += 1

    return {
        "lines": lines,
        "removed_lines": removed_lines,
        "added_lines": added_lines,
    }


def _whitespace_only_change(removed: list[dict[str, Any]], added: list[dict[str, Any]]) -> bool:
    """True when removed and added non-empty tokens match after collapsing whitespace."""
    rem_norm = [re.sub(r"\s+", " ", r["text"]).strip() for r in removed if r["text"].strip()]
    add_norm = [re.sub(r"\s+", " ", a["text"]).strip() for a in added if a["text"].strip()]
    return rem_norm == add_norm


def parse_pr_diff(files: list[dict[str, Any]]) -> dict[str, Any]:
    """Parse all PR files into clean line-numbered structures & metrics."""
    parsed_files: list[dict[str, Any]] = []
    total_additions = 0
    total_deletions = 0
    logic_lines = 0
    test_lines = 0
    test_files_changed = 0
    has_non_cosmetic_logic = False
    has_config_or_migration = False
    primary_diff: dict[str, Any] | None = None

    type_counts = {"logic": 0, "test": 0, "docs": 0, "config": 0, "migration": 0}

    for f in files:
        filename = f.get("filename", "")
        additions = int(f.get("additions", 0))
        deletions = int(f.get("deletions", 0))
        patch = f.get("patch", "")
        is_test_hint = bool(f.get("is_test_file", False))

        total_additions += additions
        total_deletions += deletions

        file_type = classify_file_type(filename, is_test_hint=is_test_hint)
        type_counts[file_type] += 1

        parsed = parse_unified_patch(patch)
        rem_items = parsed["removed_lines"]
        add_items = parsed["added_lines"]
        all_changed = rem_items + add_items

        # Check if this individual file is cosmetic-only ("sajawat")
        if file_type == "docs":
            file_cosmetic = True
        elif not patch:
            file_cosmetic = False
        elif _whitespace_only_change(rem_items, add_items):
            file_cosmetic = True
        else:
            file_cosmetic = all(is_cosmetic_line(item["text"]) for item in all_changed)

        meaningful_count = sum(1 for item in all_changed if is_meaningful_line(item["text"]))
        if not patch and (additions + deletions) > 0:
            meaningful_count = int((additions + deletions) * 0.72)

        if file_type == "test":
            test_files_changed += 1
            test_lines += meaningful_count
        elif file_type == "migration":
            has_config_or_migration = True
            has_non_cosmetic_logic = True
            logic_lines += meaningful_count
        elif file_type == "config":
            has_config_or_migration = True
            if not file_cosmetic:
                has_non_cosmetic_logic = True
                logic_lines += meaningful_count
        elif file_type == "logic":
            if not file_cosmetic:
                has_non_cosmetic_logic = True
                logic_lines += meaningful_count

        if primary_diff is None and parsed["lines"] and file_type != "test":
            primary_diff = {"file": filename, "lines": parsed["lines"][:18]}

        parsed_files.append(
            {
                "filename": filename,
                "file_type": file_type,
                "is_test": file_type == "test",
                "is_doc": file_type == "docs",
                "is_cosmetic_only": file_cosmetic,
                "additions": additions,
                "deletions": deletions,
                "removed_lines": rem_items,
                "added_lines": add_items,
                # Legacy plain-text convenience lists
                "removed": [r["text"] for r in rem_items],
                "added": [a["text"] for a in add_items],
                "meaningful_lines": 0 if file_cosmetic else meaningful_count,
                "patch": patch,
            }
        )

    docs_or_log_only = (len(files) > 0) and (not has_non_cosmetic_logic) and (not has_config_or_migration)
    test_ratio = round(test_lines / max(1, logic_lines), 2) if logic_lines > 0 else 1.0

    return {
        "files": parsed_files,
        "file_type_counts": type_counts,
        "files_changed": len(files),
        "total_additions": total_additions,
        "total_deletions": total_deletions,
        "total_lines": total_additions + total_deletions,
        "logic_lines": 0 if docs_or_log_only else logic_lines,
        "test_lines": test_lines,
        "test_files_changed": test_files_changed,
        "test_ratio": test_ratio,
        "docs_or_log_only": docs_or_log_only,
        "primary_diff": primary_diff,
    }
