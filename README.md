# BlastRadius

[![Live Demo](https://img.shields.io/badge/Live%20Demo-blastradius--live.vercel.app-1d4ed8?style=flat-square&logo=vercel)](https://blastradius-live.vercel.app)

**Merge karne se pehle batao, kya tootega.**  
*Predict merge risk and downstream blast radius before a Pull Request breaks production.*

> **Try it live:** [https://blastradius-live.vercel.app](https://blastradius-live.vercel.app) — click `#418` for an instant demo report (no login required).

![BlastRadius Report Preview](docs/report-preview.png)

## Problem

A developer changing a file usually only sees that single file. They cannot immediately see:
- Which other services or modules import and depend on it
- Whether an API response rename (`userId` → `user_id`) breaks another team's consumer
- Whether the same file had 3–4 recent bug fixes or reverts in the past 60 days
- Whether tests were updated in proportion to the logic changed

BlastRadius surfaces all of this **before merge** — from a single PR link.

## How It Works

```mermaid
flowchart LR
  U[User / GitHub PR] --> FE["React + Tailwind (Vercel Services)"]
  FE --> API["Python FastAPI (Vercel Services)"]
  API --> CACHE["PR URL + Commit SHA Cache"]
  CACHE --> GH["GitHub API (Diff, Files, Commits)"]
  GH --> ENG["Diff Parser · Contract Detector · NetworkX Graph · History · Risk Engine"]
  ENG --> AI["Gemini Explainer (Validated, 8s timeout)"]
  ENG --> DB["MongoDB Atlas (reports · repo_data · past_results)"]
  AI --> FE
```

1. **PR Fetcher & Diff Parser** — fetches PR metadata, paginated files (100+ supported), and commits; separates logic lines from comments/docs/tests and tracks exact line numbers.
2. **Contract Detector** — catches public API field renames, removed exports, breaking DB migrations, and behavior-changing config edits (ignores internal local variable renames).
3. **Dependency Graph (`NetworkX`)** — parses static JS/TS (`import`/`require`) and Python (`from`/`import`) imports, walks **reverse BFS up to depth 3**, and highlights critical paths (`auth`, `payment`, `login`, `db`, `session`).
4. **History Analyzer** — checks 60-day commit history per file (noise-filtered for `"fix typo"`/`"fix readme"`, heavier weight on `revert`), cached for 24 hours.
5. **Risk Engine (Deterministic)** — computes a repeatable `0–100` score using 6 modular factor functions + 3 guardrails.
6. **Test Recommender & Reviewer Finder** — surfaces matching/graph-linked/impacted tests (plus explicit missing-test warnings) and suggests up to 2 non-author reviewers (`CODEOWNERS` → history → impacted owners).
7. **AI Explainer (Gemini, optional)** — turns the already-computed report into 2–3 plain lines and an actionable **safe rollout path**. Strict validator rejects hallucinated numbers or unknown filenames and falls back to deterministic templates within 8 seconds.

## Risk Score Formula (`30 + 25 + 15 + 15 + 10 + 5 = 100`)

| Factor | Max | Rule |
| :--- | :-: | :--- |
| **Contract Break** | **30** | API rename / removed export = `30` · Breaking DB migration = `24` · Config = `10` · None = `0` |
| **Blast Radius** | **25** | Reverse BFS depth 1–3 + extra weight for critical paths (`auth`, `payment`, `db`, `session`) |
| **Missing Tests** | **15** | Test-to-logic ratio (NOT raw test file count!) — 0 test lines = `15`, partial = `7–10`, strong = `0–2` |
| **Past Bug History** | **15** | 60-day bug fixes: `0→0`, `1→4`, `2→8`, `3→12`, `4+→15` (reverts weighted heavier) |
| **Change Size** | **10** | Executable logic lines only: `≤50→2`, `≤200→5`, `≤500→8`, `>500→10` |
| **Author Familiarity** | **5** | Prior PRs on file: `0→5`, `1–2→3`, `3–4→1`, `5+→0` |

**3 Hard Guardrails:**
1. **Docs/Log Cap:** comments, logs, or docs only → score **≤ `15`**
2. **Contract Break Floor:** public contract broken → score **≥ `66`** (`high_risk`)
3. **Contract + No Test Floor:** contract broken with zero tests → score **≥ `75`**

**Verdict Bands:** `0–30` Safe · `31–65` Caution · `66–100` High Risk

## Validation Results (100 Historical PRs — `70 Train / 30 Holdout`)

*Note: Evaluated on a seeded reproducible benchmark cohort of 100 closed JS/Python PRs (`past_results`).*

| Metric | Overall (100) | Train (70) | Unseen Holdout (30) |
| :--- | :-: | :-: | :-: |
| **Danger Catch Rate (Recall)** | **71.4%** (`25/35`) | `66.7%` | **78.6%** |
| **False Alarm Rate** | **7.7%** (`5/65`) | `8.2%` | **6.2%** |
| **Safe Prediction Reliability** | **93.8%** (`45/48`) | `91.7%` | **100.0%** |

**Actual bug rate by tier:** Safe (`0–30`) **6.2%** → Caution (`31–65`) **31.8%** → High Risk (`66–100`) **83.3%**

## Tech Stack & Why

- **React + JavaScript + Tailwind CSS (Vite)** — calm, white GitHub/Linear/Vercel-inspired UI that renders fast; no business logic in the browser
- **Python + FastAPI + NetworkX** — ideal for AST/diff parsing, directed graph reverse BFS, PageRank load, and deterministic scoring
- **MongoDB (`pymongo`)** — stores 3 collections (`reports`, `repo_data`, `past_results`) with `PR URL + commit SHA` caching *(gracefully falls back to local JSON when `MONGO_URI` is unavailable)*
- **Gemini API** — strictly explains pre-computed reports with anti-hallucination validation (never computes the score)

## What BlastRadius Does NOT Do (Honest Limitations)

- Does **not** auto-fix or write code (other AI reviewers already focus on code style/bugs)
- Does **not** catch dynamic runtime-only dependencies (static import parsing only)
- Commit-message bug history detection is heuristic (some bugs may be missed or misclassified)
- Initial support targets **JavaScript/TypeScript and Python** repositories

## Deployment

### Option A — Single-URL Deploy on Vercel Services (Active)
This repo ships both **React + Vite** (`frontend/`) and **Python FastAPI** (`backend/`) under one URL using [vercel.json](vercel.json) (`Vercel Services`, currently in Beta):
- **Live URL:** [https://blastradius-live.vercel.app](https://blastradius-live.vercel.app)
- **Optional Environment Variables** (Project Settings → Environment Variables):
  - `MONGO_URI` (or `MONGODB_URL`) — MongoDB Atlas M0 connection string *(falls back to ephemeral `/tmp/blastradius_data` JSON when unset)*
  - `GITHUB_TOKEN` — raises GitHub API limit from `60/hr` to `5,000/hr`
  - `GEMINI_API_KEY` — enables live Gemini explanations *(falls back to template explainer when unset)*
  - `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_WEBHOOK_SECRET` — enables private-repo OAuth & auto PR comments

### Option B — Split Deploy (Render + Vercel)
1. **Database (MongoDB Atlas M0):** Create a free cluster, copy `MONGO_URI`.
2. **Backend (Render):** Connect repo → Blueprint uses [render.yaml](render.yaml) (`rootDir: backend`, `startCommand: uvicorn app.main:app --host 0.0.0.0 --port $PORT`). Add `MONGO_URI`, `FRONTEND_URL`, `CORS_ORIGINS`, and optional keys above.
3. **Frontend (Vercel):** Import `frontend` as Root Directory and set `VITE_API_URL` to your Render backend URL.

## Run Locally

```powershell
# Backend (FastAPI :8000)
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend (Vite :5173)
cd frontend
npm install
npm run dev
```
