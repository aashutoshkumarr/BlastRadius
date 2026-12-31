"""
MongoDB Service — 3 Exact Collections + PR+Commit Cache Key.

Collections:
  1. reports      -> PR link + head_sha cache key, report_id, score, reasons, tests, timestamp
  2. repo_data    -> Repo files & dependency graph snapshot
  3. past_results -> 100 historical PRs with real `caused_bug` outcomes for Score Proof

If MongoDB is unreachable on localhost, transparently persists the exact same
3 collections in `backend/data/{reports,repo_data,past_results}.json`.
"""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from typing import Any

from app.config import DATA_DIR, MONGO_DB_NAME, MONGO_URI
from app.engine.validator import seed_100_historical_prs

COLLECTIONS = ["reports", "repo_data", "past_results"]
REPORTS_FILE = DATA_DIR / "reports.json"
REPO_DATA_FILE = DATA_DIR / "repo_data.json"
PAST_RESULTS_FILE = DATA_DIR / "past_results.json"


class MongoService:
    def __init__(self) -> None:
        self.mode = "local_json"
        self.client = None
        self.db = None
        self._connect()
        self._ensure_past_results_seeded()

    def _connect(self) -> None:
        try:
            from pymongo import MongoClient

            client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=1200)
            client.admin.command("ping")
            self.client = client
            self.db = client[MONGO_DB_NAME]
            self.mode = "mongodb"
        except Exception:
            self.client = None
            self.db = None
            self.mode = "local_json"
            for f in (REPORTS_FILE, REPO_DATA_FILE, PAST_RESULTS_FILE):
                if not f.exists():
                    f.write_text("[]", encoding="utf-8")

    def _read_json(self, path) -> list[dict[str, Any]]:
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            return data if isinstance(data, list) else []
        except Exception:
            return []

    def _write_json(self, path, rows: list[dict[str, Any]]) -> None:
        path.write_text(json.dumps(rows, indent=2, ensure_ascii=False), encoding="utf-8")

    def _ensure_past_results_seeded(self) -> None:
        if self.mode == "mongodb" and self.db is not None:
            col = self.db["past_results"]
            if col.count_documents({}) < 100:
                col.delete_many({})
                col.insert_many(seed_100_historical_prs())
            return

        existing = self._read_json(PAST_RESULTS_FILE)
        if len(existing) < 100:
            self._write_json(PAST_RESULTS_FILE, seed_100_historical_prs())

    # ── Collection 1: reports (cache key = url::head_sha) ────────────────────
    @staticmethod
    def make_cache_key(url: str, head_sha: str) -> str:
        return f"{url.strip().lower()}::{(head_sha or 'head').strip().lower()}"

    def get_latest_report_for_url(self, url: str) -> dict[str, Any] | None:
        """Return the most recent saved report for this PR URL (any commit SHA), for 84 -> 52 delta."""
        norm = url.strip().lower()
        if self.mode == "mongodb" and self.db is not None:
            doc = (
                self.db["reports"]
                .find_one({"url": {"$regex": f"^{norm}$", "$options": "i"}}, {"_id": 0}, sort=[("saved_at", -1)])
            )
            return doc.get("report") if doc else None

        for row in self._read_json(REPORTS_FILE):
            if (row.get("url") or "").strip().lower() == norm:
                return row.get("report")
        return None

    def get_cached_report(self, url: str, head_sha: str) -> dict[str, Any] | None:
        cache_key = self.make_cache_key(url, head_sha)
        if self.mode == "mongodb" and self.db is not None:
            doc = self.db["reports"].find_one({"cache_key": cache_key}, {"_id": 0})
            return doc.get("report") if doc else None

        for row in self._read_json(REPORTS_FILE):
            if row.get("cache_key") == cache_key:
                return row.get("report")
        return None

    def get_report_by_id(self, report_id: str) -> dict[str, Any] | None:
        if self.mode == "mongodb" and self.db is not None:
            doc = self.db["reports"].find_one({"report_id": report_id}, {"_id": 0})
            return doc.get("report") if doc else None

        for row in self._read_json(REPORTS_FILE):
            if row.get("report_id") == report_id:
                return row.get("report")
        return None

    def save_report(self, report: dict[str, Any]) -> dict[str, Any]:
        head_sha = report.get("head_sha", "head")
        url = report.get("url", "")
        cache_key = self.make_cache_key(url, head_sha)
        report_id = report.get("report_id") or str(uuid.uuid4())[:8]

        report["report_id"] = report_id
        report["cache_key"] = cache_key
        report["saved_at"] = datetime.now(timezone.utc).isoformat()

        doc = {
            "report_id": report_id,
            "cache_key": cache_key,
            "url": url,
            "head_sha": head_sha,
            "repo": report.get("repo"),
            "prNumber": report.get("prNumber"),
            "title": report.get("title"),
            "author": report.get("author"),
            "score": report.get("score"),
            "tier": report.get("tier"),
            "source": report.get("source"),
            "saved_at": report["saved_at"],
            "report": report,
        }

        if self.mode == "mongodb" and self.db is not None:
            self.db["reports"].update_one({"cache_key": cache_key}, {"$set": doc}, upsert=True)
        else:
            rows = [r for r in self._read_json(REPORTS_FILE) if r.get("cache_key") != cache_key]
            rows.insert(0, doc)
            self._write_json(REPORTS_FILE, rows[:50])

        return report

    def list_reports(self, limit: int = 25) -> list[dict[str, Any]]:
        if self.mode == "mongodb" and self.db is not None:
            cursor = (
                self.db["reports"]
                .find({}, {"_id": 0, "report": 0})
                .sort("saved_at", -1)
                .limit(limit)
            )
            return list(cursor)

        return [{k: v for k, v in r.items() if k != "report"} for r in self._read_json(REPORTS_FILE)[:limit]]

    # ── Collection 2: repo_data ──────────────────────────────────────────────
    def get_repo_snapshot(self, repo: str) -> dict[str, Any] | None:
        if self.mode == "mongodb" and self.db is not None:
            return self.db["repo_data"].find_one({"repo": repo}, {"_id": 0})
        for row in self._read_json(REPO_DATA_FILE):
            if row.get("repo") == repo:
                return row
        return None

    def save_repo_snapshot(self, repo: str, nodes: list[dict[str, Any]], edges: list[dict[str, Any]], files: list[str] | None = None) -> None:
        doc = {
            "repo": repo,
            "node_count": len(nodes),
            "edge_count": len(edges),
            "files": files if files is not None else [n.get("path") for n in nodes if n.get("path")],
            "edges": edges,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        if self.mode == "mongodb" and self.db is not None:
            self.db["repo_data"].update_one({"repo": repo}, {"$set": doc}, upsert=True)
            return

        rows = [r for r in self._read_json(REPO_DATA_FILE) if r.get("repo") != repo]
        rows.insert(0, doc)
        self._write_json(REPO_DATA_FILE, rows[:30])

    # ── File History 24h Cache (stored inside `repo_data` collection) ────────
    def get_file_history_cache(self, repo: str, filename: str, max_age_seconds: int = 86400) -> dict[str, Any] | None:
        key = f"history::{repo.lower()}::{filename}"
        doc = None
        if self.mode == "mongodb" and self.db is not None:
            doc = self.db["repo_data"].find_one({"repo": key}, {"_id": 0})
        else:
            for row in self._read_json(REPO_DATA_FILE):
                if row.get("repo") == key:
                    doc = row
                    break
        if not doc:
            return None
        updated = doc.get("updated_at")
        if updated:
            try:
                age = (datetime.now(timezone.utc) - datetime.fromisoformat(updated)).total_seconds()
                if age > max_age_seconds:
                    return None
            except Exception:
                return None
        return doc.get("history")

    def save_file_history_cache(self, repo: str, filename: str, history_data: dict[str, Any]) -> None:
        key = f"history::{repo.lower()}::{filename}"
        doc = {
            "repo": key,
            "kind": "file_history",
            "filename": filename,
            "history": history_data,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        if self.mode == "mongodb" and self.db is not None:
            self.db["repo_data"].update_one({"repo": key}, {"$set": doc}, upsert=True)
            return
        rows = [r for r in self._read_json(REPO_DATA_FILE) if r.get("repo") != key]
        rows.insert(0, doc)
        self._write_json(REPO_DATA_FILE, rows[:80])

    # ── Collection 3: past_results ───────────────────────────────────────────
    def record_user_feedback(
        self,
        *,
        report_id: str,
        report: dict[str, Any],
        is_accurate: bool,
    ) -> dict[str, Any]:
        """Save user 'Ye sahi pakda' / 'Ye galat hai' feedback into `past_results`."""
        entry = {
            "pr_id": f"FB-{report_id}",
            "report_id": report_id,
            "repo": report.get("repo", ""),
            "url": report.get("url", ""),
            "head_sha": report.get("head_sha", ""),
            "file": (report.get("changed_files") or [{}])[0].get("filename", ""),
            "title": (report.get("title") or {}).get("en", ""),
            "score": int(report.get("score", 0)),
            "verdict": report.get("verdict", ""),
            "user_feedback": "correct" if is_accurate else "incorrect",
            "caused_bug": bool(
                (report.get("verdict") == "high_risk" and is_accurate)
                or (report.get("verdict") != "high_risk" and not is_accurate)
            ),
            "source": "user_feedback",
            "recorded_at": datetime.now(timezone.utc).isoformat(),
        }
        if self.mode == "mongodb" and self.db is not None:
            self.db["past_results"].update_one({"pr_id": entry["pr_id"]}, {"$set": entry}, upsert=True)
            return entry

        rows = [r for r in self._read_json(PAST_RESULTS_FILE) if r.get("pr_id") != entry["pr_id"]]
        rows.insert(0, entry)
        self._write_json(PAST_RESULTS_FILE, rows[:500])
        return entry

    def get_past_results(self) -> list[dict[str, Any]]:
        if self.mode == "mongodb" and self.db is not None:
            return list(self.db["past_results"].find({}, {"_id": 0}))
        return self._read_json(PAST_RESULTS_FILE)


mongo = MongoService()
