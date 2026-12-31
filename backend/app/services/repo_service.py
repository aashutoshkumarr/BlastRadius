"""
repo_service.py — Repo utaarna, file list banana, aur safai (auto-cleanup).

Strategy:
  - Small / medium repo: shallow archive download (depth=1 via GitHub zipball or local temp copy)
  - Large repo guard: caps total parsed files (MAX_SCANNED_FILES) so laptop never hangs
  - Always cleans up temp directory in a `finally` block (zero leftover junk on disk!)
"""

from __future__ import annotations

import io
import shutil
import tempfile
import zipfile
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

import httpx

from app.config import GITHUB_TOKEN

SUPPORTED_EXTS = {".js", ".jsx", ".mjs", ".cjs", ".ts", ".tsx", ".py"}
IGNORE_DIRS = {
    "node_modules",
    ".git",
    "dist",
    "build",
    ".venv",
    "venv",
    "__pycache__",
    ".next",
    "coverage",
    "vendor",
}
MAX_SCANNED_FILES = 400
MAX_ZIP_BYTES = 25 * 1024 * 1024  # 25 MB safety cap for laptop friendliness
MAX_HEADER_LINES = 80             # Only read top imports of each file!


def _should_skip(rel_path: str) -> bool:
    parts = Path(rel_path).parts
    return any(p in IGNORE_DIRS for p in parts)


def list_source_files(root: Path, max_files: int = MAX_SCANNED_FILES) -> tuple[list[Path], bool]:
    """Return supported JS/Python source files under `root` plus a `truncated` flag."""
    found: list[Path] = []
    truncated = False
    for path in root.rglob("*"):
        if not path.is_file():
            continue
        if path.suffix.lower() not in SUPPORTED_EXTS:
            continue
        rel = path.relative_to(root).as_posix()
        if _should_skip(rel):
            continue
        found.append(path)
        if len(found) >= max_files:
            truncated = True
            break
    return found, truncated


def read_file_header(path: Path, max_lines: int = MAX_HEADER_LINES) -> str:
    """Read only the top lines of a file where imports/requires live."""
    lines: list[str] = []
    try:
        with path.open("r", encoding="utf-8", errors="ignore") as f:
            for idx, line in enumerate(f):
                if idx >= max_lines:
                    break
                lines.append(line)
    except OSError:
        return ""
    return "".join(lines)


@contextmanager
def download_github_repo_temp(owner: str, repo: str, ref: str = "HEAD") -> Iterator[Path | None]:
    """
    Download a shallow GitHub zipball (no git history!) into a temp directory.
    Yields Path to extracted repo root, or None if repo is too large / unreachable.
    Guaranteed cleanup when exiting the context manager.
    """
    tmp_dir = Path(tempfile.mkdtemp(prefix=f"br_{repo}_"))
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "BlastRadius-RepoService/2.0",
    }
    if GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {GITHUB_TOKEN}"

    url = f"https://api.github.com/repos/{owner}/{repo}/zipball/{ref}"
    extracted_root: Path | None = None
    try:
        with httpx.Client(timeout=15.0, follow_redirects=True, headers=headers) as client:
            with client.stream("GET", url) as resp:
                if resp.status_code != 200:
                    yield None
                    return
                buf = io.BytesIO()
                total = 0
                for chunk in resp.iter_bytes():
                    total += len(chunk)
                    if total > MAX_ZIP_BYTES:
                        # Large repo guard: skip zip extraction so laptop stays snappy
                        yield None
                        return
                    buf.write(chunk)

        buf.seek(0)
        with zipfile.ZipFile(buf) as zf:
            # Guard against zip-slip and huge member counts
            members = zf.namelist()[:2500]
            for name in members:
                if ".." in Path(name).parts:
                    continue
                zf.extract(name, tmp_dir)

        subdirs = [p for p in tmp_dir.iterdir() if p.is_dir()]
        extracted_root = subdirs[0] if subdirs else tmp_dir
        yield extracted_root
    except Exception:
        yield None
    finally:
        # Always clean up temporary files — zero junk left on disk!
        shutil.rmtree(tmp_dir, ignore_errors=True)
