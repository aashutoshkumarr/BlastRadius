# BlastRadius

Know what will break before you merge.

[Live Demo](https://blastradius-live.vercel.app) · Demo Video *(coming soon)*

![BlastRadius High Risk Report](docs/report-preview.png)

## Problem

A developer changes a small file and assumes it looks safe.
After merging, login breaks or checkout starts throwing 500s —
because that single file was imported across multiple services, or an API response field changed.
BlastRadius surfaces all of this **before merge** from a single Pull Request URL.

## What it does

Paste a GitHub PR link and BlastRadius shows:
- **Deterministic Risk Score (0–100)** with a clear breakdown for every factor
- **Contract break evidence** — exact file and line where a public API or export changed
- **Dependency impact map** — which downstream services or modules depend on the change
- **Tests to run first** — missing test coverage warnings and copyable test commands
- **Suggested reviewers** — top non-author contributors based on file history and ownership
- **Recommended rollout path** — practical steps to merge safely without breaking callers

## How it works

```text
React (JavaScript) -> Python FastAPI -> GitHub API
                                     -> Dependency Graph (NetworkX)
                                     -> Risk Engine (Deterministic)
                                     -> MongoDB (Cache + History)
                                     -> Gemini API (Validated Summary)
```

**9 backend modules:** PR Fetcher, Diff Parser, Contract Detector, Dependency Graph, History Analyzer, Risk Engine, Test Recommender, Reviewer Finder, AI Explainer.

**AI never decides the score — it only explains it. Every score is computed deterministically.**

## Risk Score

| Factor | Max | Rule |
|---|---|---|
| Contract Break | 30 | API field rename / removed export = 30, DB migration = 24, config = 10 |
| Blast Radius | 25 | Reverse dependency BFS (depth 1–3) + critical paths (`auth`, `payment`, `db`) |
| Missing Tests | 15 | Test-to-logic ratio (not raw file count) — zero test lines = 15 |
| Past Bug History | 15 | Bug fixes in past 60 days: 0→0, 1→4, 2→8, 3→12, 4+→15 |
| Change Size | 10 | Executable logic lines only: ≤50→2, ≤200→5, ≤500→8, >500→10 |
| Author Familiarity | 5 | Prior commits on file: 0→5, 1–2→3, 3–4→1, 5+→0 |

**Guardrails:** Contract breaks force a minimum score of **66** (**75** with zero tests). Docs/comment-only changes are capped at **15**.

## Validation

Evaluated on 100 closed JS/Python PRs (`70 train / 30 unseen holdout` split; reproducible seeded benchmark cohort):
- **Danger catch rate (recall):** **71.4%** (`25/35`) *(unseen holdout: **78.6%**)*
- **False alarm rate:** **7.7%** (`5/65`) *(unseen holdout: **6.2%**)*
- **Safe-band reliability:** **93.8%** (`45/48`) *(unseen holdout: **100.0%**)*

## Tech Stack

- **Frontend:** React + JavaScript + Tailwind CSS — fast, minimalist UI with no scoring logic in the browser
- **Backend:** Python + FastAPI — clean diff parsing, contract detection, and REST APIs
- **Graph Engine:** NetworkX — reverse dependency BFS traversal and impact load analysis
- **Database:** MongoDB — `reports` (`PR URL + commit SHA` cache), `repo_data`, and `past_results`
- **AI:** Gemini API — strictly summarizes pre-computed report facts (8s timeout, hallucination check)
- **Deploy:** Vercel Services *(Beta)* — React frontend and FastAPI backend under a single URL

## Run Locally

Backend:
```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend:
```powershell
cd frontend
npm install
npm run dev
```

Required / optional environment variables (keep in `.env`, never commit):
- `MONGO_URI` (or `MONGODB_URL`) — MongoDB connection string *(falls back to local JSON when unset)*
- `GITHUB_TOKEN` — increases GitHub API limit from `60/hr` to `5,000/hr`
- `GEMINI_API_KEY` — enables live Gemini summaries *(falls back to rule-based summary when unset)*
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_WEBHOOK_SECRET` — enables private-repo OAuth & auto PR comments

## Limitations

- Initial support targets **JavaScript/TypeScript and Python** repositories
- Static import parsing cannot catch dynamic runtime-only dependencies
- Bug history detection relies on commit-message heuristics and may miss or misclassify items
- Validation metrics are measured on a seeded reproducible JS/Python benchmark cohort
- BlastRadius does not auto-fix or write code — it surfaces merge risk and rollout guidance
