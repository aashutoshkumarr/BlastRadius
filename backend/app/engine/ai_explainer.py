"""
Module 9: AI Explainer (Report samjhana + surakshit rasta)

Rules:
  1. AI faisla nahi lega — sirf samjhayega. (Never receives full source code!)
  2. Build deterministic `template` explanation FIRST (summary + actionable safe_path)
  3. Call Gemini with strict rules & 8s hard timeout
  4. VALIDATE AI response before trusting it:
       - Reject if it invents ANY number not present in the provided report facts
       - Reject if it mentions ANY filename not present in the report
     On failure or validation error -> silently fall back to `template`.
  5. Output: {"summary": {"hi", "en"}, "safe_path": {"hi", "en"}, "source": "ai" | "template"}
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from app.services.gemini_service import call_gemini_json

NUMBER_RE = re.compile(r"\b\d+\b")
FILE_RE = re.compile(r"\b[\w./-]+\.(?:js|jsx|mjs|cjs|ts|tsx|py|sql|json|ya?ml|kt|go|java)\b", re.IGNORECASE)


def build_safe_path(
    *,
    contract: dict[str, Any],
    affected_names: list[str],
    tier: str,
    diff: dict[str, Any],
) -> dict[str, str]:
    """Deterministic actionable rollout strategy — never vague fluff."""
    renames = contract.get("renames") or []
    removed = contract.get("removed_exports") or []
    impacted_str = " aur ".join(affected_names[:2]) if affected_names else "callers"
    impacted_en = " and ".join(affected_names[:2]) if affected_names else "callers"

    if renames:
        r = renames[0]
        msg = (
            f"Do not rename in one step. Emit both <code>{r['from']}</code> and <code>{r['to']}</code> "
            f"temporarily, migrate {impacted_en}, then remove the old field in a follow-up PR."
        )
        return {"hi": msg, "en": msg}

    if removed:
        sym = removed[0]["symbol"] if isinstance(removed[0], dict) else str(removed[0])
        msg = (
            f"Avoid deleting <code>{sym}</code> directly. Mark it deprecated with a warning first, "
            f"and remove it once all callers migrate."
        )
        return {"hi": msg, "en": msg}

    if contract.get("db_schema_change"):
        msg = (
            "Use expand-and-contract: add the new column as nullable first, dual-write and backfill, "
            "then drop the old column in a later deploy."
        )
        return {"hi": msg, "en": msg}

    if diff.get("docs_or_log_only") or tier == "low":
        msg = "Safe to merge directly once standard CI checks pass."
        return {"hi": msg, "en": msg}

    if tier == "medium":
        msg = (
            "Roll out gradually (staging/canary first), run the listed tests, and monitor "
            "latency and error rates before full traffic."
        )
        return {"hi": msg, "en": msg}

    msg = "Add the missing tests and get review sign-off from impacted owners before merging."
    return {"hi": msg, "en": msg}


def build_template_explanation(
    *,
    score: int,
    tier: str,
    contract: dict[str, Any],
    affected_names: list[str],
    diff: dict[str, Any],
    bug_fixes_60d: int,
    preset_summary: dict[str, str] | None = None,
) -> dict[str, Any]:
    """Guaranteed fallback explanation built purely from deterministic facts."""
    if preset_summary:
        summary = preset_summary
    elif contract.get("contract_break"):
        impacted_hi = " aur ".join(affected_names[:2]) if affected_names else "connected services"
        impacted_en = " and ".join(affected_names[:2]) if affected_names else "connected services"
        renames = contract.get("renames") or []
        if renames:
            r = renames[0]
            msg = (
                f"Risk is <strong>{score}</strong>. API field renamed "
                f"(<code>{r['from']}</code> → <code>{r['to']}</code>), impacting {impacted_en}. "
                f"Tests updated: <strong>{diff.get('test_files_changed', 0)}</strong>."
            )
            summary = {"hi": msg, "en": msg}
        else:
            msg = f"Risk is <strong>{score}</strong>. Contract break impacts {impacted_en}; tests updated: {diff.get('test_files_changed', 0)}."
            summary = {"hi": msg, "en": msg}
    elif diff.get("docs_or_log_only"):
        msg = f"Risk is only <strong>{score}</strong>. Only docs, comments, or logs changed — no runtime or API impact."
        summary = {"hi": msg, "en": msg}
    elif tier == "medium":
        msg = f"Risk is <strong>{score}</strong>. <strong>{diff.get('logic_lines', 0)} logic lines</strong> changed with contracts intact. Review and test before merging."
        summary = {"hi": msg, "en": msg}
    else:
        msg = f"Risk is only <strong>{score}</strong>. Small, contained change ({bug_fixes_60d} recent bugs)."
        summary = {"hi": msg, "en": msg}

    safe_path = build_safe_path(
        contract=contract,
        affected_names=affected_names,
        tier=tier,
        diff=diff,
    )
    return {"summary": summary, "safe_path": safe_path, "source": "template"}


def _collect_allowed_facts(payload: dict[str, Any], known_files: list[str]) -> tuple[set[str], set[str]]:
    """Build allowlists of numbers and filenames that AI is permitted to mention."""
    allowed_nums = {"0", "1", "2", "3", "60", "100"}
    blob = json.dumps(payload)
    for num in NUMBER_RE.findall(blob):
        allowed_nums.add(num)

    allowed_files: set[str] = set()
    for f in known_files:
        norm = f.replace("\\", "/").lower()
        allowed_files.add(norm)
        allowed_files.add(Path(norm).name.lower())
    return allowed_nums, allowed_files


def validate_ai_output(
    parsed: dict[str, Any],
    allowed_nums: set[str],
    allowed_files: set[str],
) -> bool:
    """
    Reject hallucinated AI outputs containing:
      1. Any number NOT in our provided report facts
      2. Any filename NOT in our provided report files
    """
    summary = parsed.get("summary")
    safe_path = parsed.get("safe_path")
    if not (isinstance(summary, dict) and isinstance(safe_path, dict)):
        return False

    texts = [summary.get("hi", ""), summary.get("en", ""), safe_path.get("hi", ""), safe_path.get("en", "")]
    if not all(isinstance(t, str) and len(t.strip()) >= 12 for t in texts):
        return False

    combined = " ".join(texts)
    # Strip tiny HTML tags if present
    plain = re.sub(r"<[^>]+>", " ", combined)

    # Check 1: invented numbers
    for num in NUMBER_RE.findall(plain):
        if num not in allowed_nums:
            return False

    # Check 2: invented filenames
    for match in FILE_RE.findall(plain):
        low = match.replace("\\", "/").lower()
        if low not in allowed_files and Path(low).name.lower() not in allowed_files:
            return False

    return True


async def generate_ai_explanation(
    *,
    score: int,
    verdict: str,
    tier: str,
    contract: dict[str, Any],
    affected_names: list[str],
    diff: dict[str, Any],
    bug_fixes_60d: int,
    known_files: list[str],
    preset_summary: dict[str, str] | None = None,
) -> dict[str, Any]:
    """
    Always builds template first; upgrades to Gemini ONLY if configured, timely (<=8s),
    and passes strict anti-hallucination validation.
    """
    fallback = build_template_explanation(
        score=score,
        tier=tier,
        contract=contract,
        affected_names=affected_names,
        diff=diff,
        bug_fixes_60d=bug_fixes_60d,
        preset_summary=preset_summary,
    )

    # Compact fact-only payload (NO raw source code!)
    compact_payload = {
        "score": score,
        "verdict": verdict,
        "contract_break": contract.get("summary", {}).get("en", "None"),
        "affected": affected_names[:5],
        "logic_lines": diff.get("logic_lines", 0),
        "tests_updated": diff.get("test_files_changed", 0),
        "bug_fixes_60d": bug_fixes_60d,
        "files": [Path(f).name for f in known_files[:6]],
    }

    prompt = f"""You are a senior software engineer summarizing a pull request risk report.
Explain the risk in 2-3 concise, clear English sentences.
Then suggest one practical, safe rollout strategy to merge without breaking consumers.

Rules:
- Use ONLY the facts provided below. Never invent any new numbers or filenames.
- Never change or recompute the risk score.
- Make the rollout strategy concrete (e.g., dual-field migration, deprecation, canary rollout).
- Return STRICT valid JSON only (no markdown fences):
  {{"summary": {{"hi": "<same English summary>", "en": "<English summary>"}}, "safe_path": {{"hi": "<same English path>", "en": "<English path>"}}}}

Report:
{json.dumps(compact_payload, ensure_ascii=False)}"""

    raw_text = await call_gemini_json(prompt)
    if not raw_text:
        return fallback

    try:
        parsed = json.loads(raw_text)
    except Exception:
        return fallback

    allowed_nums, allowed_files = _collect_allowed_facts(compact_payload, known_files)
    if not validate_ai_output(parsed, allowed_nums, allowed_files):
        return fallback

    return {
        "summary": {"hi": parsed["summary"]["hi"].strip(), "en": parsed["summary"]["en"].strip()},
        "safe_path": {"hi": parsed["safe_path"]["hi"].strip(), "en": parsed["safe_path"]["en"].strip()},
        "source": "ai",
    }
