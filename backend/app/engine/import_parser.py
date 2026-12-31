"""
import_parser.py — File ke andar sambandh dhundhna (JS/TS + Python).

Reads ONLY the top header of each file and extracts:
  - JavaScript / TypeScript:
      import { login } from './auth'
      import auth from '../services/auth'
      export { x } from './helper'
      const auth = require('./auth')
  - Python:
      from auth import login
      from .auth import login
      import app.services.auth

Note: Dynamic runtime imports (e.g. `require(variable)`) cannot be statically
resolved — the graph report explicitly discloses that limitation.
"""

from __future__ import annotations

import posixpath
import re
from typing import Any

# JS/TS static import / require patterns
JS_IMPORT_FROM_RE = re.compile(
    r"""(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]""",
    re.MULTILINE,
)
JS_REQUIRE_RE = re.compile(r"""require\s*\(\s*['"]([^'"]+)['"]\s*\)""")

# Python static import patterns
PY_FROM_RE = re.compile(r"""^\s*from\s+(\.*[\w.]*)\s+import\b""", re.MULTILINE)
PY_IMPORT_RE = re.compile(r"""^\s*import\s+([\w.,\s]+)""", re.MULTILINE)

RESOLVE_EXTS = ("", ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".py", "/index.js", "/index.ts", "/index.jsx", "/index.tsx", "/__init__.py")


def extract_raw_imports(filename: str, header_text: str) -> list[str]:
    """Extract raw static import specifiers from file header text."""
    specs: list[str] = []
    low = (filename or "").lower()

    if low.endswith(".py"):
        for m in PY_FROM_RE.finditer(header_text):
            mod = m.group(1).strip()
            if mod:
                specs.append(mod)
        for m in PY_IMPORT_RE.finditer(header_text):
            for part in m.group(1).split(","):
                name = part.strip().split(" as ")[0].strip()
                if name:
                    specs.append(name)
    else:
        for m in JS_IMPORT_FROM_RE.finditer(header_text):
            specs.append(m.group(1).strip())
        for m in JS_REQUIRE_RE.finditer(header_text):
            specs.append(m.group(1).strip())

    return specs


def resolve_import_to_file(
    source_file: str,
    specifier: str,
    known_files: set[str],
) -> str | None:
    """
    Resolve a raw specifier to a concrete relative POSIX file path in `known_files`.
    External packages (e.g. 'react', 'fastapi') return None cleanly.
    """
    src = source_file.replace("\\", "/")
    src_dir = posixpath.dirname(src)

    # Case 1: JavaScript / TS relative import ('./auth', '../utils/x')
    if specifier.startswith(".") and not src.endswith(".py"):
        base = posixpath.normpath(posixpath.join(src_dir, specifier))
        for ext in RESOLVE_EXTS:
            cand = base + ext
            if cand in known_files:
                return cand
        return None

    # Case 2: Python relative import ('from .auth import ...' / 'from ..utils import ...')
    if src.endswith(".py") and specifier.startswith("."):
        dots = len(specifier) - len(specifier.lstrip("."))
        remainder = specifier[dots:].replace(".", "/")
        target_dir = src_dir
        for _ in range(max(0, dots - 1)):
            target_dir = posixpath.dirname(target_dir)
        base = posixpath.normpath(posixpath.join(target_dir, remainder)) if remainder else target_dir
        for ext in (".py", "/__init__.py"):
            cand = (base + ext).lstrip("/")
            if cand in known_files:
                return cand
        return None

    # Case 3: Python dotted module import ('from app.engine.auth import login')
    if src.endswith(".py"):
        dotted = specifier.replace(".", "/")
        for ext in (".py", "/__init__.py"):
            cand = dotted + ext
            if cand in known_files:
                return cand
        # Fallback: same-directory import ('from auth import login')
        same_dir = posixpath.normpath(posixpath.join(src_dir, dotted + ".py")).lstrip("/")
        if same_dir in known_files:
            return same_dir

    return None


def build_repo_edges(file_headers: dict[str, str]) -> list[dict[str, Any]]:
    """
    Given {relative_posix_path: header_text}, return directed dependency edges:
      {"from": caller_file, "to": callee_file}
    Meaning `caller_file` DEPENDS ON (imports) `callee_file`.
    """
    known = set(file_headers.keys())
    edges: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()

    for src_file, header in file_headers.items():
        for spec in extract_raw_imports(src_file, header):
            target = resolve_import_to_file(src_file, spec, known)
            if target and target != src_file:
                pair = (src_file, target)
                if pair not in seen:
                    seen.add(pair)
                    edges.append({"from": src_file, "to": target})

    return edges
