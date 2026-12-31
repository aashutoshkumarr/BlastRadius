"""
Module 3: Contract Detector (Naam badla, export hata, API toota)

Important rule (#6):
  - ONLY flag changes that cross a PUBLIC/EXTERNAL boundary:
      * return statements / API responses (`return { ... }`, `res.json(...)`, `JSONResponse(...)`)
      * exported functions, classes, constants, types (`export ...`, public Python `def/class`)
      * DB schema / migrations (`file_type == "migration"` or SQL DDL)
      * Config settings (`file_type == "config"` or retry/timeout/env settings)
  - DO NOT cry wolf on internal local variable renames (`const temp = ...`, `let count = ...`)!
    Those are kept quietly in `internal_renames` and NEVER trigger a Contract Break.
"""

from __future__ import annotations

import re
from typing import Any

# External boundary line patterns
RETURN_API_RE = re.compile(
    r"\b(return\s*[\{\(\[]|res\.(json|send)\(|JSONResponse\(|status\(\d+\)\.json\(|response_model|@app\.|@router\.)",
    re.IGNORECASE,
)
OBJECT_FIELD_RE = re.compile(r'["\']?([A-Za-z_][A-Za-z0-9_]*)["\']?\s*:\s*([^,}\n]+)')
INLINE_PAIR_RE = re.compile(r'["\']?([A-Za-z_][A-Za-z0-9_]*)["\']?\s*[:=]\s*([^,;}\n]+)')
LOCAL_VAR_RE = re.compile(r"^\s*(?:const|let|var)\s+([A-Za-z_]\w*)\s*=")
PY_LOCAL_VAR_RE = re.compile(r"^\s*([a-z_][a-z0-9_]*)\s*=\s*(?!.*(?:Schema|Column|Field))")

# Public exports / functions / classes
JS_EXPORT_RE = re.compile(
    r"^\s*export\s+(?:default\s+)?(?:async\s+)?(?:function|const|let|class|interface|type)\s+([A-Za-z_]\w*)"
)
PY_TOP_DEF_RE = re.compile(r"^(?:async\s+)?(?:def|class)\s+([A-Za-z][A-Za-z0-9_]*)")

DB_DDL_RE = re.compile(
    r"\b(ALTER\s+TABLE|DROP\s+COLUMN|DROP\s+TABLE|CREATE\s+TABLE|ADD\s+COLUMN|Column\()\b",
    re.IGNORECASE,
)
CONFIG_KEY_RE = re.compile(r"\b(retry|maxRetries|timeout|backoff|rateLimit|threshold|limit|env)\b", re.IGNORECASE)
LOG_RE = re.compile(r"\b(logger\.|logging\.|console\.(log|debug|info|warn|error)|print\()", re.IGNORECASE)


def _norm(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", name.lower())


def _infer_value_kind(expr: str) -> str:
    e = (expr or "").strip()
    if re.match(r"^['\"`]", e) or "String(" in e or "str(" in e:
        return "string"
    if re.match(r"^-?\d+(\.\d+)?$", e) or "Number(" in e or "int(" in e or "float(" in e:
        return "number"
    if e in ("true", "false", "True", "False"):
        return "boolean"
    if e.startswith("["):
        return "array"
    if e.startswith("{"):
        return "object"
    return "unknown"


def _extract_object_fields(text: str) -> list[tuple[str, str]]:
    """Extract (key, expr) pairs from a return/object/JSON line."""
    # Focus inside `{ ... }` if present so `return { userId: u.id }` yields [('userId', 'u.id')]
    m = re.search(r"\{([^}]*)\}", text)
    target = m.group(1) if m else text
    return [(k, v.strip()) for k, v in OBJECT_FIELD_RE.findall(target)]


def _is_external_context(line_text: str, surrounding_return: bool) -> bool:
    s = line_text.strip()
    if LOG_RE.search(s) or s.startswith(("//", "#")):
        return False
    if RETURN_API_RE.search(s):
        return True
    if surrounding_return and OBJECT_FIELD_RE.search(s) and not LOCAL_VAR_RE.match(line_text):
        return True
    return False


def _detect_local_renames(removed_items: list[dict[str, Any]], added_items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Track purely INTERNAL local variable renames (reported quietly, NOT breaking)."""
    rem_vars: list[tuple[int, str]] = []
    add_vars: list[tuple[int, str]] = []
    for r in removed_items:
        m = LOCAL_VAR_RE.match(r["text"]) or PY_LOCAL_VAR_RE.match(r["text"])
        if m and not r["text"].lstrip().startswith("export "):
            rem_vars.append((r["line"], m.group(1)))
    for a in added_items:
        m = LOCAL_VAR_RE.match(a["text"]) or PY_LOCAL_VAR_RE.match(a["text"])
        if m and not a["text"].lstrip().startswith("export "):
            add_vars.append((a["line"], m.group(1)))

    add_names = {n for _, n in add_vars}
    rem_names = {n for _, n in rem_vars}
    found: list[dict[str, Any]] = []
    for rl, rn in rem_vars:
        if rn in add_names:
            continue
        for al, an in add_vars:
            if an in rem_names or rn == an:
                continue
            if _norm(rn) == _norm(an) or abs(rl - al) <= 2:
                found.append({"from": rn, "to": an, "line": al})
                break
    return found


def detect_contract_changes(diff_result: dict[str, Any]) -> dict[str, Any]:
    """
    Detect real breaking contracts with exact file + line evidence.
    Ignores internal-only variable renames and cosmetic/docs/test changes.
    """
    renames: list[dict[str, Any]] = []
    internal_renames: list[dict[str, Any]] = []
    removed_exports: list[dict[str, Any]] = []
    api_shape_changes: list[dict[str, Any]] = []
    evidence: list[dict[str, Any]] = []

    db_schema_change = False
    config_change = False

    for f in diff_result.get("files", []):
        file_type = f.get("file_type", "logic")
        if file_type in ("test", "docs") or f.get("is_cosmetic_only"):
            continue

        filename = f["filename"]
        rem_items = f.get("removed_lines", [])
        add_items = f.get("added_lines", [])
        added_blob = "\n".join(a["text"] for a in add_items)

        # File-level migration / config signals
        if file_type == "migration":
            db_schema_change = True
            evidence.append(
                {
                    "kind": "migration",
                    "file": filename,
                    "line": (add_items[0]["line"] if add_items else (rem_items[0]["line"] if rem_items else 1)),
                    "before": rem_items[0]["text"].strip() if rem_items else "",
                    "after": add_items[0]["text"].strip() if add_items else "",
                }
            )
        if file_type == "config":
            config_change = True

        # Check line-level DB DDL & config behavior keywords
        for item in rem_items + add_items:
            if DB_DDL_RE.search(item["text"]):
                db_schema_change = True
            if CONFIG_KEY_RE.search(item["text"]) and not LOG_RE.search(item["text"]):
                config_change = True

        # Check removed exports / public top-level functions (NO replacement!)
        for r in rem_items:
            em = JS_EXPORT_RE.match(r["text"]) or PY_TOP_DEF_RE.match(r["text"])
            if em:
                sym = em.group(1)
                if sym and not re.search(rf"\b{re.escape(sym)}\b", added_blob):
                    entry = {"symbol": sym, "file": filename, "line": r["line"], "before": r["text"].strip()}
                    removed_exports.append(entry)
                    evidence.append(
                        {
                            "kind": "removed_export",
                            "file": filename,
                            "line": r["line"],
                            "before": r["text"].strip(),
                            "after": "",
                        }
                    )

        # Determine if patch touches a return / API response object
        patch_text = f.get("patch", "")
        in_return_context = bool(RETURN_API_RE.search(patch_text))

        # Collect external/public field key-values from removed vs added lines
        rem_fields: dict[str, tuple[int, str, str]] = {}
        add_fields: dict[str, tuple[int, str, str]] = {}

        for r in rem_items:
            if _is_external_context(r["text"], in_return_context):
                for k, v in _extract_object_fields(r["text"]):
                    rem_fields[k] = (r["line"], v, r["text"].strip())
        for a in add_items:
            if _is_external_context(a["text"], in_return_context):
                for k, v in _extract_object_fields(a["text"]):
                    add_fields[k] = (a["line"], v, a["text"].strip())

        # 1) Detect API response field renames (userId -> user_id)
        removed_only = [k for k in rem_fields if k not in add_fields]
        added_only = [k for k in add_fields if k not in rem_fields]
        for rk in removed_only:
            r_line, _, r_text = rem_fields[rk]
            matched_rename = None
            for ak in added_only:
                if _norm(rk) == _norm(ak) and rk != ak:
                    a_line, _, a_text = add_fields[ak]
                    matched_rename = {
                        "from": rk,
                        "to": ak,
                        "file": filename,
                        "line": a_line,
                        "before": r_text,
                        "after": a_text,
                    }
                    renames.append(matched_rename)
                    evidence.append(
                        {
                            "kind": "field_rename",
                            "file": filename,
                            "line": a_line,
                            "before": r_text,
                            "after": a_text,
                        }
                    )
                    break

            # 2) Removed API response field with no rename replacement
            if not matched_rename and in_return_context:
                api_shape_changes.append(
                    {
                        "kind": "field_removed",
                        "field": rk,
                        "file": filename,
                        "line": r_line,
                        "before": r_text,
                    }
                )

        # 3) Detect API response field type change (e.g. number -> string)
        for k in set(rem_fields) & set(add_fields):
            _, rv, r_text = rem_fields[k]
            a_line, av, a_text = add_fields[k]
            tk_old = _infer_value_kind(rv)
            tk_new = _infer_value_kind(av)
            if tk_old != "unknown" and tk_new != "unknown" and tk_old != tk_new:
                api_shape_changes.append(
                    {
                        "kind": "type_changed",
                        "field": k,
                        "from_type": tk_old,
                        "to_type": tk_new,
                        "file": filename,
                        "line": a_line,
                        "before": r_text,
                        "after": a_text,
                    }
                )
                evidence.append(
                    {
                        "kind": "type_changed",
                        "file": filename,
                        "line": a_line,
                        "before": r_text,
                        "after": a_text,
                    }
                )

        # 4) Record internal-only renames quietly (NEVER treated as contract break!)
        for ir in _detect_local_renames(rem_items, add_items):
            ir["file"] = filename
            internal_renames.append(ir)

    contract_break = bool(renames or removed_exports or api_shape_changes)

    if contract_break:
        kind = "breaking_api"
        if renames:
            r0 = renames[0]
            summary = {
                "hi": f"Field renamed ({r0['from']} → {r0['to']}, line {r0['line']})",
                "en": f"Field renamed ({r0['from']} → {r0['to']}, line {r0['line']})",
            }
        elif removed_exports:
            e0 = removed_exports[0]
            summary = {
                "hi": f"Export hataya ({e0['symbol']}, line {e0['line']})",
                "en": f"Export removed ({e0['symbol']}, line {e0['line']})",
            }
        else:
            s0 = api_shape_changes[0]
            summary = {
                "hi": f"API jawab badla ({s0['field']}, line {s0['line']})",
                "en": f"API response changed ({s0['field']}, line {s0['line']})",
            }
    elif db_schema_change:
        kind = "breaking_migration"
        summary = {"hi": "DB schema / migration badla", "en": "DB schema / migration changed"}
    elif config_change:
        kind = "config_change"
        summary = {"hi": "Config / retry rule badla", "en": "Config / retry rule changed"}
    else:
        kind = "none"
        summary = {"hi": "Unchanged (Safe)", "en": "Unchanged (Safe)"}

    return {
        "contract_kind": kind,
        "contract_break": contract_break,
        "db_schema_change": db_schema_change,
        "config_change": config_change,
        "renames": renames,
        "removed_exports": removed_exports,
        "api_shape_changes": api_shape_changes,
        "internal_renames": internal_renames,
        "evidence": evidence,
        "summary": summary,
    }
