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
        return {
            "hi": (
                f"Naam ekdum se mat badlo. Pehle dono naam bhejo — <code>{r['from']}</code> bhi aur "
                f"<code>{r['to']}</code> bhi. Jab {impacted_str} naye naam pe aa jayein, tab purana hatao."
            ),
            "en": (
                f"Don't rename in one step. Emit both <code>{r['from']}</code> and <code>{r['to']}</code> "
                f"temporarily, migrate {impacted_en}, then remove the old field in a follow-up PR."
            ),
        }

    if removed:
        sym = removed[0]["symbol"] if isinstance(removed[0], dict) else str(removed[0])
        return {
            "hi": (
                f"<code>{sym}</code> ko seedha delete mat karo. Pehle deprecated mark karke warning log lagao; "
                f"saare callers hatne ke baad hi delete karo."
            ),
            "en": (
                f"Avoid deleting <code>{sym}</code> directly. Mark it deprecated with a warning first, "
                f"and remove it once all callers migrate."
            ),
        }

    if contract.get("db_schema_change"):
        return {
            "hi": (
                "Expand-and-contract tareeka apnao: pehle naya column nullable add karo, dual-write chalu karo, "
                "purana data backfill karke hi purana column hatao."
            ),
            "en": (
                "Use expand-and-contract: add the new column as nullable first, dual-write and backfill, "
                "then drop the old column in a later deploy."
            ),
        }

    if diff.get("docs_or_log_only") or tier == "low":
        return {
            "hi": "Seedha merge kar sakte ho — bas regular CI checks green hone do.",
            "en": "Safe to merge directly once standard CI checks pass.",
        }

    if tier == "medium":
        return {
            "hi": (
                "Ek saath 100% users pe mat chhodna. Pehle staging ya canary rollout pe lagao, "
                "tests pass karo aur latency/errors pe 24 ghante nazar rakho."
            ),
            "en": (
                "Roll out gradually (staging/canary first), run the listed tests, and monitor "
                "latency and error rates before full traffic."
            ),
        }

    return {
        "hi": "Merge se pehle saare missing tests likho aur impacted teams se review karao.",
        "en": "Add the missing tests and get review sign-off from impacted owners before merging.",
    }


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
            summary = {
                "hi": (
                    f"Risk <strong>{score}</strong> hai. API ka naam badla gaya hai "
                    f"(<code>{r['from']}</code> → <code>{r['to']}</code>), {impacted_hi} asar me hain. "
                    f"Test updated: <strong>{diff.get('test_files_changed', 0)}</strong>."
                ),
                "en": (
                    f"Risk is <strong>{score}</strong>. API field renamed "
                    f"(<code>{r['from']}</code> → <code>{r['to']}</code>), impacting {impacted_en}. "
                    f"Tests updated: <strong>{diff.get('test_files_changed', 0)}</strong>."
                ),
            }
        else:
            summary = {
                "hi": f"Risk <strong>{score}</strong> hai. Contract toota hai, {impacted_hi} asar me hain, test updated: {diff.get('test_files_changed', 0)}.",
                "en": f"Risk is <strong>{score}</strong>. Contract break impacts {impacted_en}; tests updated: {diff.get('test_files_changed', 0)}.",
            }
    elif diff.get("docs_or_log_only"):
        summary = {
            "hi": f"Risk sirf <strong>{score}</strong> hai. Sirf docs, comments ya log wording badla hai — koi logic ya API impact nahi.",
            "en": f"Risk is only <strong>{score}</strong>. Only docs, comments, or logs changed — no runtime or API impact.",
        }
    elif tier == "medium":
        summary = {
            "hi": f"Risk <strong>{score}</strong> hai. <strong>{diff.get('logic_lines', 0)} logic lines</strong> badli hain, contract safe hai. Review aur test ke baad merge karo.",
            "en": f"Risk is <strong>{score}</strong>. <strong>{diff.get('logic_lines', 0)} logic lines</strong> changed with contracts intact. Review and test before merging.",
        }
    else:
        summary = {
            "hi": f"Risk sirf <strong>{score}</strong> hai. Chhota aur sambhala hua change hai ({bug_fixes_60d} recent bugs).",
            "en": f"Risk is only <strong>{score}</strong>. Small, contained change ({bug_fixes_60d} recent bugs).",
        }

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

    prompt = f"""Tum ek senior engineer ho jo PR review samjha raha hai.
Neeche di gayi report ko 2-3 line me asaan bhasha me samjhao.
Phir ek surakshit rasta batao ki merge kaise karein bina tode.

Niyam:
- Sirf neeche di gayi jaankari use karo. Apni taraf se koi naya number ya nayi file mat jodo.
- Score bilkul mat badlo.
- Safe path practical aur specific ho (jaise dual-field rollout, deprecation, canary).
- SIRF valid JSON wapas do (no markdown fences):
  {{"summary": {{"hi": "...", "en": "..."}}, "safe_path": {{"hi": "...", "en": "..."}}}}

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
