# BlastRadius

Merge karne se pehle batao, kya tootega.

[Live Demo](https://blastradius-live.vercel.app) · Demo Video *(coming soon)*

![BlastRadius High Risk Report](docs/report-preview.png)

## Problem

Developer ek chhoti file badalta hai, use lagta hai sab thik hai.
Merge ke baad pata chalta hai login band ho gaya, payment atak gaya,
kyunki wo chhoti file 20 jagah use ho rahi thi, ya API ka jawab badal gaya tha.
BlastRadius ye sab **merge se pehle** dikha deta hai — sirf ek PR link se.

## What it does

PR ka link do, BlastRadius batayega:
- **Risk Score 0–100**, har factor ki wajah ke saath
- **Contract toota hai ya nahi**, file aur line ke saboot ke saath
- **Asar ka naksha** — is change se kaun-kaun se modules/services toot sakte hain
- **Kaunse test chalane hain** (missing test warning + copyable command ke saath)
- **Kise review ke liye bulao** — jisne is code ko sabse zyada badla hai (author excluded)
- **Surakshit rasta** — bina tode safely merge karne ka practical tareeka

## How it works

```text
React (JavaScript) -> Python FastAPI -> GitHub API
                                     -> Dependency Graph (NetworkX)
                                     -> Risk Engine (Deterministic)
                                     -> MongoDB (Cache + History)
                                     -> Gemini API (Validated Summary)
```

**Backend ke 9 hisse:** PR Fetcher, Diff Parser, Contract Detector, Dependency Graph, History Analyzer, Risk Engine, Test Recommender, Reviewer Finder, AI Explainer.

**AI faisla nahi leta, sirf samjhata hai. Score hisaab se aata hai.**

## Risk Score

| Factor | Max | Rule |
|---|---|---|
| Contract Break | 30 | API field rename / export delete = 30, DB migration = 24, config = 10 |
| Blast Radius | 25 | Reverse dependency walk (depth 1–3) + critical paths (`auth`, `payment`, `db`) |
| Missing Tests | 15 | Test-to-logic ratio (count nahi) — zero test lines = 15 |
| Past Bug History | 15 | Pichhle 60 din me bug fixes: 0→0, 1→4, 2→8, 3→12, 4+→15 |
| Change Size | 10 | Sirf logic lines: ≤50→2, ≤200→5, ≤500→8, >500→10 |
| Author Familiarity | 5 | Is file pe purane commits: 0→5, 1–2→3, 3–4→1, 5+→0 |

Contract toota to score kam se kam **66** (bina test ke **75**). Sirf docs/comments badle to **15** se upar nahi.

## Validation

100 purane merged JS/Python PR pe parkha gaya (`70 train / 30 unseen holdout` split; reproducible seeded benchmark cohort):
- Bura anjaam wale PR me se **71.4%** (`25/35`) pehle hi High Risk pakde gaye *(unseen holdout pe **78.6%**)*
- Bina wajah High Risk bole gaye: **7.7%** (`5/65`) *(unseen holdout pe **6.2%**)*
- Safe bole gaye PR me se sach me safe nikle: **93.8%** (`45/48`) *(unseen holdout pe **100.0%**)*

## Tech Stack

- **Frontend:** React + JavaScript + Tailwind CSS — fast, clean UI; browser sirf report dikhata hai
- **Backend:** Python + FastAPI — diff parsing, risk scoring aur API ke liye simple aur fast
- **Graph Engine:** NetworkX — reverse dependency walk (BFS) aur impact load calculation
- **Database:** MongoDB — `reports` (`PR URL + commit SHA` cache), `repo_data`, aur `past_results`
- **AI:** Gemini API — sirf pehle se nikli report ko asaan bhasha me samjhane ke liye (8s timeout, hallucination check)
- **Deploy:** Vercel Services *(Beta)* — frontend aur FastAPI backend ek hi URL pe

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

Required / optional environment variables (`.env` me rakho, code me kabhi mat commit karo):
- `MONGO_URI` (or `MONGODB_URL`) — MongoDB connection string *(unset hone pe local JSON fallback chalta hai)*
- `GITHUB_TOKEN` — GitHub rate limit `60/hr` → `5,000/hr`
- `GEMINI_API_KEY` — live AI explanation *(unset hone pe rule-based summary chalti hai)*
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_WEBHOOK_SECRET` — private repo OAuth aur auto PR comments ke liye

## Limitations

- Abhi JavaScript/TypeScript aur Python repo pe sabse sahi kaam karta hai
- Kuch sambandh code chalte waqt (dynamically) bante hain, wo static import parsing me nahi dikhte
- Bug history commit messages ke shabdon pe aadharit hai — kabhi miss ya galat count ho sakta hai
- Validation numbers seeded reproducible JS/Python benchmark cohort pe calculate hue hain
- BlastRadius code fix nahi karta — sirf merge se pehle khatra aur surakshit rasta batata hai
