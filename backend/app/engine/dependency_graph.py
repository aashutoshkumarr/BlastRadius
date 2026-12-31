"""
Module 4: Dependency Graph Engine (Naksha banana + ulta chalna)

Graph edge direction (caller -> callee):
  Payment ──> Auth
  Profile ──> Auth
  Order   ──> Payment

When `Auth` changes, we walk BACKWARDS (reverse BFS, MAX_DEPTH = 3):
  - Depth 1 (direct dependent)   -> risk: "high"
  - Depth 2 (indirect dependent) -> risk: "medium"
  - Depth 3 (distant dependent)  -> risk: "low"

Includes criticality detection (`auth`, `payment`, `login`, `db`, `session`, ...),
real NetworkX PageRank load scores, and honest disclosure that dynamic runtime
imports are not captured statically.
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Any

import networkx as nx

from app.engine.import_parser import build_repo_edges
from app.engine.weights import CRITICAL_PATH_KEYWORDS
from app.services.repo_service import list_source_files, read_file_header

MAX_BLAST_DEPTH = 3
STATIC_LIMITATION_NOTE = {
    "hi": "Sirf static imports padhe gaye hain — runtime pe banne wale dynamic sambandh isme shamil nahi hain.",
    "en": "Static imports only — dynamic runtime dependencies are not captured.",
}


def is_critical_path(text: str) -> bool:
    low = (text or "").lower()
    return any(kw in low for kw in (*CRITICAL_PATH_KEYWORDS, "db", "session", "database"))


def friendly_module_name(file_path: str) -> str:
    """Turn 'src/payment/pay.js' -> 'Payment' (human-friendly name, never raw path clutter)."""
    parts = Path(file_path).parts
    stem = Path(file_path).stem
    ignore = {"index", "main", "app", "pay", "client", "handler", "service", "routes"}
    if stem.lower() in ignore and len(parts) >= 2:
        raw = parts[-2]
    else:
        raw = stem
    clean = raw.replace("_", " ").replace("-", " ").strip()
    return clean.title()[:20] if clean else file_path.split("/")[-1][:20]


def scan_local_repo_graph(repo_root: Path) -> dict[str, Any]:
    """Scan a checked-out repo directory into reusable {files, edges, truncated} snapshot."""
    paths, truncated = list_source_files(repo_root)
    headers: dict[str, str] = {}
    for p in paths:
        rel = p.relative_to(repo_root).as_posix()
        headers[rel] = read_file_header(p)
    edges = build_repo_edges(headers)
    return {
        "files": sorted(headers.keys()),
        "edges": edges,
        "truncated": truncated,
    }


def _depth_to_risk(depth: int) -> str:
    if depth <= 1:
        return "high"
    if depth == 2:
        return "medium"
    return "low"


def trace_blast_radius(
    changed_file: str,
    repo_edges: list[dict[str, Any]],
    *,
    max_depth: int = MAX_BLAST_DEPTH,
) -> dict[str, Any]:
    """
    Build caller->callee NetworkX DiGraph, then walk REVERSE edges up to `max_depth`
    from `changed_file` to find EVERY file that genuinely depends on it.
    """
    G = nx.DiGraph()
    for e in repo_edges:
        src, dst = e["from"], e["to"]
        G.add_edge(src, dst)
    if changed_file not in G:
        G.add_node(changed_file)

    # Reverse graph: Auth -> Payment -> Order
    rev = G.reverse(copy=False)
    distances = nx.single_source_shortest_path_length(rev, changed_file, cutoff=max_depth)
    distances.pop(changed_file, None)

    try:
        pagerank = nx.pagerank(rev, alpha=0.85) if len(G.nodes) > 1 else {changed_file: 1.0}
    except Exception:
        pagerank = {n: 1.0 / max(1, len(G.nodes)) for n in G.nodes}

    affected: list[dict[str, Any]] = []
    for fpath, depth in sorted(distances.items(), key=lambda x: (x[1], -int(is_critical_path(x[0])), x[0])):
        affected.append(
            {
                "name": friendly_module_name(fpath),
                "file": fpath,
                "depth": int(depth),
                "risk": _depth_to_risk(int(depth)),
                "critical": is_critical_path(fpath),
                "load_score": round(float(pagerank.get(fpath, 0.0)) * 100, 1),
            }
        )

    # Build clean radial UI nodes + ONLY genuinely connected edges inside the subgraph
    cx, cy = 410, 230
    nodes: list[dict[str, Any]] = [
        {
            "id": changed_file,
            "x": cx,
            "y": cy,
            "w": 176,
            "h": 64,
            "role": "core",
            "tier": "core",
            "label": Path(changed_file).name[:22],
            "sub": "changed file",
            "path": changed_file,
            "team": Path(changed_file).parts[1] if len(Path(changed_file).parts) > 2 else "Core",
            "traffic": "Root",
            "critical": is_critical_path(changed_file),
            "load_score": round(float(pagerank.get(changed_file, 0.0)) * 100, 1),
            "impactLabel": {"hi": "Changed file", "en": "Changed file"},
            "desc": {
                "hi": f"`{changed_file}` badli hai. Reverse import trace se {len(affected)} files asar me mili.",
                "en": f"`{changed_file}` changed. Reverse import trace discovered {len(affected)} dependent files.",
            },
            "snippet": f"Changed file: {changed_file}",
        }
    ]

    # Group radial placement cleanly by depth ring (1, 2, 3)
    by_depth: dict[int, list[dict[str, Any]]] = {1: [], 2: [], 3: []}
    for item in affected[:12]:
        by_depth.setdefault(item["depth"], []).append(item)

    ring_radii = {1: (185, 115), 2: (285, 170), 3: (350, 200)}
    for depth, items in by_depth.items():
        if not items:
            continue
        rx, ry = ring_radii.get(depth, (300, 180))
        for idx, item in enumerate(items):
            ang = (-150 + (300 / max(1, len(items))) * idx + (depth - 1) * 18) * math.pi / 180
            nodes.append(
                {
                    "id": item["file"],
                    "x": round(cx + rx * math.cos(ang)),
                    "y": round(cy + ry * math.sin(ang)),
                    "w": 160,
                    "h": 54,
                    "role": "service",
                    "tier": item["risk"],
                    "label": item["name"],
                    "sub": f"depth {depth}",
                    "path": item["file"],
                    "team": Path(item["file"]).parts[1] if len(Path(item["file"]).parts) > 2 else "Module",
                    "traffic": "Critical" if item["critical"] else "Standard",
                    "critical": item["critical"],
                    "load_score": item["load_score"],
                    "impactLabel": {"hi": f"Kadam {depth}", "en": f"Depth {depth}"},
                    "desc": {
                        "hi": f"`{changed_file}` se {depth} kadam door juda hai{' (khaas Jagah)' if item['critical'] else ''}.",
                        "en": f"{depth} hop(s) upstream from `{changed_file}`{' (critical path)' if item['critical'] else ''}.",
                    },
                    "snippet": f"depends on -> {changed_file} (depth {depth})",
                }
            )

    shown_ids = {n["id"] for n in nodes}
    ui_edges = []
    for e in repo_edges:
        if e["from"] in shown_ids and e["to"] in shown_ids:
            depth = distances.get(e["from"], 3)
            ui_edges.append({"from": e["to"], "to": e["from"], "tier": _depth_to_risk(depth)})

    depth_counts = {
        1: sum(1 for a in affected if a["depth"] == 1),
        2: sum(1 for a in affected if a["depth"] == 2),
        3: sum(1 for a in affected if a["depth"] == 3),
    }
    critical_hits = sum(1 for a in affected if a["critical"])
    critical_names = [a["name"] for a in affected if a["critical"]]

    return {
        "changed_file": changed_file,
        "affected": affected,
        "nodes": nodes,
        "edges": ui_edges,
        "limitation_note": STATIC_LIMITATION_NOTE,
        "metrics": {
            "total_nodes": len(nodes),
            "reachable_dependents": len(affected),
            "depth_1_count": depth_counts[1],
            "depth_2_count": depth_counts[2],
            "depth_3_count": depth_counts[3],
            "breaking_count": depth_counts[1],
            "warning_count": depth_counts[2],
            "critical_hits": critical_hits,
            "critical_names": critical_names[:4],
            "graph_density": round(float(nx.density(G)), 3) if len(G.nodes) > 1 else 0.0,
            "highest_load_node": affected[0]["name"] if affected else None,
        },
    }


def build_dependency_graph(
    nodes: list[dict[str, Any]],
    edges: list[dict[str, Any]],
    core_id: str = "core",
) -> dict[str, Any]:
    """Enrich curated service-catalog graphs (demo scenarios) with real NetworkX metrics."""
    G = nx.DiGraph()
    node_map = {n["id"]: dict(n) for n in nodes}

    for n in nodes:
        G.add_node(n["id"], tier=n.get("tier", "low"), role=n.get("role", "service"))
    for e in edges:
        if e["from"] in node_map and e["to"] in node_map:
            G.add_edge(e["from"], e["to"], tier=e.get("tier", "low"))

    reachable = set(nx.descendants(G, core_id)) if core_id in G else set()
    distances = nx.single_source_shortest_path_length(G, core_id) if core_id in G else {}

    if len(G.nodes) > 1:
        try:
            pagerank = nx.pagerank(G.reverse(), alpha=0.85)
        except Exception:
            pagerank = {nid: 1.0 / len(G.nodes) for nid in G.nodes}
        centrality = nx.degree_centrality(G)
    else:
        pagerank = {nid: 1.0 for nid in G.nodes}
        centrality = {nid: 0.0 for nid in G.nodes}

    enriched: list[dict[str, Any]] = []
    critical_hits = 0
    critical_names: list[str] = []
    for nid, n in node_map.items():
        n["distance"] = int(distances.get(nid, 99))
        n["centrality"] = round(float(centrality.get(nid, 0.0)), 3)
        n["load_score"] = round(float(pagerank.get(nid, 0.0)) * 100, 1)
        crit = is_critical_path(n.get("path", "") + " " + n.get("label", ""))
        n["critical"] = crit
        if crit and nid in reachable:
            critical_hits += 1
            critical_names.append(n.get("label", nid))
        enriched.append(n)

    breaking = [n for n in enriched if n["id"] in reachable and n.get("tier") == "high"]
    warnings = [n for n in enriched if n["id"] in reachable and n.get("tier") == "medium"]
    non_core = [n for n in enriched if n.get("role") != "core"]
    busiest = max(non_core, key=lambda x: x["load_score"], default=None)

    return {
        "nodes": enriched,
        "edges": edges,
        "limitation_note": STATIC_LIMITATION_NOTE,
        "metrics": {
            "total_nodes": len(enriched),
            "reachable_dependents": len(reachable),
            "depth_1_count": sum(1 for n in enriched if n["distance"] == 1),
            "depth_2_count": sum(1 for n in enriched if n["distance"] == 2),
            "depth_3_count": sum(1 for n in enriched if n["distance"] == 3),
            "breaking_count": len(breaking),
            "warning_count": len(warnings),
            "critical_hits": critical_hits,
            "critical_names": critical_names[:4],
            "graph_density": round(float(nx.density(G)), 3) if len(G.nodes) > 1 else 0.0,
            "highest_load_node": busiest["label"] if busiest else None,
        },
    }


def synthesize_graph_from_files(
    repo: str,
    diff_result: dict[str, Any],
    contract: dict[str, Any],
) -> dict[str, Any]:
    """Fallback file-level graph when repo zipball cannot be downloaded (e.g. >25MB repo)."""
    cx, cy = 410, 230
    files = diff_result.get("files", [])
    code_files = [f for f in files if f.get("file_type") not in ("test", "docs")]
    primary = code_files[0] if code_files else (files[0] if files else {"filename": "changed_file", "additions": 0, "deletions": 0, "patch": "", "file_type": "docs"})
    short_name = primary["filename"].split("/")[-1][:22]
    total_lines = primary["additions"] + primary["deletions"]

    core_tier = (
        "high"
        if contract["contract_break"] or contract["db_schema_change"]
        else "medium"
        if contract["config_change"]
        else "low"
    )

    nodes: list[dict[str, Any]] = [
        {
            "id": "core",
            "x": cx,
            "y": cy,
            "w": 176,
            "h": 64,
            "role": "core",
            "tier": "core",
            "label": short_name,
            "sub": f"{repo.split('/')[-1]} · {total_lines} lines",
            "path": primary["filename"],
            "team": repo.split("/")[0],
            "traffic": "Live PR",
            "impactLabel": {"hi": "Root Change", "en": "Root Change"},
            "desc": {"hi": f"Is PR me mukhya badlav `{primary['filename']}` me hua hai.", "en": f"Primary changed file from the live PR diff."},
            "snippet": "\n".join((primary.get("patch") or "").splitlines()[:5]) or primary["filename"],
        }
    ]
    edges: list[dict[str, Any]] = []
    satellites: list[dict[str, Any]] = []

    if contract["contract_break"]:
        satellites.append(
            {
                "id": "contract-node",
                "tier": "high",
                "label": "API Contract",
                "sub": "Public interface",
                "path": primary["filename"],
                "team": "Consumers",
                "traffic": "External",
                "impactLabel": {"hi": "Breaking", "en": "Breaking"},
                "desc": {"hi": "Public contract badla — callers toot sakte hain.", "en": "Public contract break detected."},
                "snippet": str(contract["renames"][0] if contract["renames"] else (contract["removed_exports"][0] if contract["removed_exports"] else contract.get("api_shape_changes", ["Contract changed"])[0])),
            }
        )

    for idx, f in enumerate([x for x in files if x["filename"] != primary["filename"]][:6]):
        t_tier = "low" if f.get("file_type") in ("test", "docs") else (core_tier if idx < 2 else "medium")
        satellites.append(
            {
                "id": f"file-{idx}",
                "tier": t_tier,
                "label": f["filename"].split("/")[-1][:22],
                "sub": f"+{f['additions']} / -{f['deletions']} lines",
                "path": f["filename"],
                "team": repo.split("/")[0],
                "traffic": "Repo file",
                "impactLabel": {"hi": f.get("file_type", "file").title(), "en": f.get("file_type", "file").title()},
                "desc": {"hi": f"`{primary['filename']}` ke saath badli hui file.", "en": f"Changed alongside `{primary['filename']}`."},
                "snippet": "\n".join((f.get("patch") or "").splitlines()[:4]) or f["filename"],
            }
        )

    count = len(satellites)
    rx, ry = 250, 145
    for idx, sat in enumerate(satellites):
        ang = (-90 + (360 / max(1, count)) * idx) * math.pi / 180
        sat["x"] = round(cx + rx * math.cos(ang))
        sat["y"] = round(cy + ry * math.sin(ang))
        sat["w"] = 166
        sat["h"] = 56
        sat["role"] = "service"
        nodes.append(sat)
        edges.append({"from": "core", "to": sat["id"], "tier": sat["tier"]})

    return build_dependency_graph(nodes, edges, core_id="core")
