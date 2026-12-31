import { useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Code2,
  Database,
  FileCode2,
  FlaskConical,
  GitMerge,
  GitPullRequest,
  History,
  Link2,
  Lock,
  Minus,
  Network,
  Radar,
  ShieldCheck,
  Terminal,
  UserCheck,
  Users,
} from "lucide-react";
import { useInView } from "../hooks/useScrollEffects";

function handleSpotlightMove(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

/* ── Section 3: Why BlastRadius? ─────────────────────────────────────── */
const COMPARISON_ROWS = [
  {
    aspect: "Primary question",
    traditional: "Is the syntax or style inside this file clean?",
    blastradius: "Which services and contracts break after merge?",
  },
  {
    aspect: "Scope analyzed",
    traditional: "Single changed file or isolated diff hunks",
    blastradius: "Reverse dependency graph up to 3 hops deep",
  },
  {
    aspect: "Risk scoring",
    traditional: "Subjective LLM opinions that vary every run",
    blastradius: "Deterministic 0–100 formula + 3 hard guardrails",
  },
  {
    aspect: "Test guidance",
    traditional: "Generic reminders to \"write more tests\"",
    blastradius: "Exact test-to-logic ratio + missing test warnings",
  },
  {
    aspect: "Reviewer routing",
    traditional: "Manual guesswork or round-robin team ping",
    blastradius: "Top non-author owners from CODEOWNERS & history",
  },
];

export function WhyBlastRadiusSection() {
  const [ref, inView] = useInView({ threshold: 0.15 });

  return (
    <section ref={ref} className="relative mx-auto max-w-[1160px] px-5 py-20">
      <div className={`br-reveal mb-10 flex flex-wrap items-end justify-between gap-4 ${inView ? "is-visible" : ""}`}>
        <div>
          <p className="text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
            Why BlastRadius?
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-white sm:text-[34px]">
            Traditional code review vs. impact analysis.
          </h2>
        </div>
        <p className="max-w-[390px] text-[14px] leading-relaxed text-slate-400">
          Other tools catch bugs inside your file. BlastRadius predicts what breaks outside it before you click merge.
        </p>
      </div>

      <div className={`br-glass br-reveal overflow-hidden rounded-[16px] ${inView ? "is-visible" : ""}`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-[13.5px]">
            <thead className="border-b border-white/10 bg-slate-950/65 text-[11.5px] font-semibold tracking-wider uppercase">
              <tr>
                <th className="px-6 py-4 text-slate-400">Capability</th>
                <th className="px-6 py-4 text-slate-400">Traditional Code Review</th>
                <th className="px-6 py-4 text-sky-300">BlastRadius Impact Analysis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.aspect} className="transition-colors hover:bg-white/[0.02]">
                  <td className="px-6 py-4 font-semibold whitespace-nowrap text-white">
                    {row.aspect}
                  </td>
                  <td className="px-6 py-4 text-slate-400">
                    <span className="inline-flex items-start gap-2">
                      <Minus className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
                      <span>{row.traditional}</span>
                    </span>
                  </td>
                  <td className="px-6 py-4 font-medium text-slate-100">
                    <span className="inline-flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{row.blastradius}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

/* ── Section 4: What BlastRadius Detects ─────────────────────────────── */
const DETECTIONS = [
  {
    icon: Code2,
    tag: "Contract",
    title: "API field renames",
    desc: "Catches public payload renames like userId → user_id with exact file and line proof while ignoring internal variable refactors.",
    accent: "#fca5a5",
  },
  {
    icon: FileCode2,
    tag: "Contract",
    title: "Removed exports & symbols",
    desc: "Flags deleted public functions, types, or module exports that downstream services still import.",
    accent: "#fca5a5",
  },
  {
    icon: Database,
    tag: "Schema",
    title: "Breaking DB migrations",
    desc: "Detects risky SQL/schema changes, column drops, and altered constraints before they touch production data.",
    accent: "#fcd34d",
  },
  {
    icon: Network,
    tag: "Graph",
    title: "Downstream blast radius",
    desc: "Walks reverse static imports up to 3 hops deep with NetworkX, weighting critical paths like Auth and Payments higher.",
    accent: "#93c5fd",
  },
  {
    icon: FlaskConical,
    tag: "Quality",
    title: "Missing test coverage",
    desc: "Compares executable logic lines against updated test lines (ratio, not raw file count) and surfaces missing-test gaps.",
    accent: "#fcd34d",
  },
  {
    icon: History,
    tag: "History",
    title: "60-day bug hotspots",
    desc: "Analyzes recent commit history for bug fixes and reverts (filtering out typo/docs noise) to spot fragile files.",
    accent: "#86efac",
  },
];

export function WhatDetectsSection() {
  const [ref, inView] = useInView({ threshold: 0.15 });

  return (
    <section ref={ref} className="relative mx-auto max-w-[1160px] px-5 pb-20">
      <div className={`br-reveal mb-10 flex flex-wrap items-end justify-between gap-4 ${inView ? "is-visible" : ""}`}>
        <div>
          <p className="text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
            What BlastRadius Detects
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-white sm:text-[34px]">
            Six signals that catch hidden merge risk.
          </h2>
        </div>
        <p className="max-w-[380px] text-[14px] leading-relaxed text-slate-400">
          Built to surface real production risks on JavaScript, TypeScript, and Python pull requests.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {DETECTIONS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              onMouseMove={handleSpotlightMove}
              className={`br-glass br-glass-hover br-spotlight br-reveal rounded-[14px] p-6 ${inView ? "is-visible" : ""} ${idx % 3 === 1 ? "br-reveal-d1" : idx % 3 === 2 ? "br-reveal-d2" : ""}`}
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="grid h-10 w-10 place-items-center rounded-lg border border-white/15 bg-white/5" style={{ color: item.accent }}>
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10.5px] font-semibold tracking-wide text-slate-300 uppercase">
                  {item.tag}
                </span>
              </div>
              <h3 className="text-[15.5px] font-semibold text-white">{item.title}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-slate-400">{item.desc}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ── Section 6: How It Works (4-step user journey) ───────────────────── */
const JOURNEY_STEPS = [
  {
    num: "01",
    icon: Link2,
    title: "Paste a PR link",
    desc: "Drop any public GitHub Pull Request URL — no setup, no repo upload, no config file required.",
  },
  {
    num: "02",
    icon: GitPullRequest,
    title: "Parse diff & contracts",
    desc: "Fetches paginated files and commits, isolates executable logic lines, and detects breaking API or schema edits.",
  },
  {
    num: "03",
    icon: Radar,
    title: "Trace blast radius",
    desc: "Maps downstream callers with NetworkX reverse BFS, checks 60-day bug history, and computes the 0–100 score.",
  },
  {
    num: "04",
    icon: GitMerge,
    title: "Review & merge safely",
    desc: "Run the exact recommended tests, request the right non-author reviewer, and follow the staged rollout path.",
  },
];

export function HowItWorksSection() {
  const [ref, inView] = useInView({ threshold: 0.15 });

  return (
    <section ref={ref} className="relative mx-auto max-w-[1160px] px-5 pb-20">
      <div className={`br-reveal mb-10 flex flex-wrap items-end justify-between gap-4 ${inView ? "is-visible" : ""}`}>
        <div>
          <p className="text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
            How It Works
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-white sm:text-[34px]">
            From PR link to merge decision in four steps.
          </h2>
        </div>
        <p className="max-w-[380px] text-[14px] leading-relaxed text-slate-400">
          Cached by PR URL + commit SHA so repeat checks return instantly while new commits re-analyze automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {JOURNEY_STEPS.map((step, idx) => {
          const Icon = step.icon;
          return (
            <div
              key={step.num}
              onMouseMove={handleSpotlightMove}
              className={`br-glass br-glass-hover br-spotlight br-reveal relative rounded-[14px] p-6 ${inView ? "is-visible" : ""} ${idx === 1 ? "br-reveal-d1" : idx === 2 ? "br-reveal-d2" : idx === 3 ? "br-reveal-d3" : ""}`}
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="grid h-10 w-10 place-items-center rounded-lg border border-sky-400/25 bg-sky-500/10 text-sky-300">
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <span className="tabular-nums text-[12px] font-semibold text-slate-500">
                  {step.num}
                </span>
              </div>
              <h3 className="text-[15.5px] font-semibold text-white">{step.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-400">{step.desc}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ── Section 8: Who Is It For? ───────────────────────────────────────── */
const AUDIENCES = [
  {
    icon: Terminal,
    title: "Individual Developers",
    desc: "Catch unintended side effects before opening or merging a PR — know exactly which files depend on your edit and which tests to run first.",
    bullets: ["Spot renamed API fields early", "Skip blind manual grep searches", "Ship refactors with confidence"],
  },
  {
    icon: UserCheck,
    title: "Tech Leads & Reviewers",
    desc: "Prioritize PR review queues by objective risk score instead of diff line count. Spend deep review time on High Risk changes, not README typos.",
    bullets: ["6-factor transparent breakdown", "Auto-matched non-author reviewers", "Concrete safe rollout advice"],
  },
  {
    icon: Users,
    title: "Engineering Teams",
    desc: "Protect shared services across frontend, mobile, and backend teams with webhook-driven PR comments and traceable risk history.",
    bullets: ["Single-comment upsert (no spam)", "PR URL + commit SHA caching", "Shareable team report links"],
  },
];

export function WhoIsItForSection() {
  const [ref, inView] = useInView({ threshold: 0.15 });

  return (
    <section ref={ref} className="relative mx-auto max-w-[1160px] px-5 pb-20">
      <div className={`br-reveal mb-10 flex flex-wrap items-end justify-between gap-4 ${inView ? "is-visible" : ""}`}>
        <div>
          <p className="text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
            Who Is It For?
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-white sm:text-[34px]">
            Built for everyone who ships code.
          </h2>
        </div>
        <p className="max-w-[380px] text-[14px] leading-relaxed text-slate-400">
          One report serves the author writing the patch, the lead reviewing it, and the team maintaining downstream consumers.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {AUDIENCES.map((aud, idx) => {
          const Icon = aud.icon;
          return (
            <div
              key={aud.title}
              onMouseMove={handleSpotlightMove}
              className={`br-glass br-glass-hover br-spotlight br-reveal flex flex-col rounded-[14px] p-6 ${inView ? "is-visible" : ""} ${idx === 1 ? "br-reveal-d1" : idx === 2 ? "br-reveal-d2" : ""}`}
            >
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-lg border border-white/15 bg-white/5 text-sky-300">
                <Icon className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <h3 className="text-[16px] font-semibold text-white">{aud.title}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-slate-400">{aud.desc}</p>
              <ul className="mt-5 space-y-2 border-t border-white/10 pt-4 text-[12.5px] text-slate-300">
                {aud.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ── Section 9: Trust & Transparency ─────────────────────────────────── */
const TRUST_PILLARS = [
  {
    icon: Lock,
    title: "Privacy & minimal access",
    points: [
      "Public repositories work with zero login or tokens",
      "Optional GitHub OAuth never asks for passwords",
      "Tokens stay encrypted server-side — never sent to the browser",
      "Disconnect anytime with one click",
    ],
  },
  {
    icon: ShieldCheck,
    title: "Deterministic scoring",
    points: [
      "Same PR + same commit always produces the exact same score",
      "AI never calculates scores or alters factor weights",
      "Optional Gemini summaries pass an anti-hallucination check (8s timeout)",
      "Automatically falls back to rule-based summaries if AI is offline",
    ],
  },
  {
    icon: AlertTriangle,
    title: "Honest limitations",
    points: [
      "Targets JavaScript, TypeScript, and Python repositories first",
      "Static import parsing cannot detect dynamic runtime-only edges",
      "Commit-message bug detection is heuristic and may miss items",
      "100-PR validation metrics come from a seeded reproducible benchmark cohort",
    ],
  },
];

export function TrustSection() {
  const [ref, inView] = useInView({ threshold: 0.15 });

  return (
    <section ref={ref} className="relative mx-auto max-w-[1160px] px-5 pb-20">
      <div className={`br-reveal mb-10 flex flex-wrap items-end justify-between gap-4 ${inView ? "is-visible" : ""}`}>
        <div>
          <p className="text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
            Trust &amp; Transparency
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-white sm:text-[34px]">
            No black boxes. Clear boundaries.
          </h2>
        </div>
        <p className="max-w-[390px] text-[14px] leading-relaxed text-slate-400">
          Every risk score shows exact evidence, and we state honestly what the engine cannot see.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {TRUST_PILLARS.map((pillar, idx) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              onMouseMove={handleSpotlightMove}
              className={`br-glass br-glass-hover br-spotlight br-reveal rounded-[14px] p-6 ${inView ? "is-visible" : ""} ${idx === 1 ? "br-reveal-d1" : idx === 2 ? "br-reveal-d2" : ""}`}
            >
              <div className="mb-4 flex items-center gap-3">
                <div className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 bg-white/5 text-slate-200">
                  <Icon className="h-4.5 w-4.5" strokeWidth={1.75} />
                </div>
                <h3 className="text-[15.5px] font-semibold text-white">{pillar.title}</h3>
              </div>
              <ul className="space-y-2.5 text-[13px] leading-relaxed text-slate-400">
                {pillar.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400/75" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ── Section 10: Frequently Asked Questions ──────────────────────────── */
const FAQS = [
  {
    q: "Does BlastRadius use AI to decide the risk score?",
    a: "No. Risk scores (0–100) are computed strictly by a deterministic Python engine using 6 weighted factors and 3 hard guardrails. Running the same PR commit twice always yields the same score. AI is optional and only summarizes already-computed facts — with an 8-second timeout and an anti-hallucination check that rejects invented numbers or filenames.",
  },
  {
    q: "How is BlastRadius different from CodeRabbit or other AI PR reviewers?",
    a: "Traditional AI reviewers inspect code quality, syntax, and potential bugs inside the changed file. BlastRadius answers a different question: if this PR merges right now, what downstream services or contracts will break, how risky is it numerically, which tests should run first, and who owns the impacted code?",
  },
  {
    q: "Do I need to install anything or sign in to try it?",
    a: "No. Any public GitHub Pull Request works immediately from a single URL with zero login or repo upload. Optional GitHub OAuth is only needed if you want to analyze private repositories.",
  },
  {
    q: "Will it slow down or crash on large repositories?",
    a: "No. BlastRadius parses file headers for static imports, caps shallow zipball scans safely, caches repository dependency snapshots in MongoDB, and caches PR reports by PR URL + latest commit SHA so repeat analyses return immediately.",
  },
  {
    q: "What languages are supported right now?",
    a: "BlastRadius currently targets JavaScript, TypeScript, and Python repositories. Other languages still receive basic diff size, test-ratio, and commit history signals, though deep import/contract parsing is optimized for JS/TS and Python.",
  },
  {
    q: "Can BlastRadius auto-fix my code?",
    a: "No — by design. Instead of rewriting your patch, BlastRadius surfaces the exact breaking line, affected services, missing tests, and a practical staged rollout path so engineers stay in control of production changes.",
  },
];

export function FaqSection() {
  const [ref, inView] = useInView({ threshold: 0.12 });
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <section ref={ref} className="relative mx-auto max-w-[900px] px-5 pb-20">
      <div className={`br-reveal mb-10 text-center ${inView ? "is-visible" : ""}`}>
        <p className="text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
          Frequently Asked Questions
        </p>
        <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-white sm:text-[34px]">
          Everything you might ask before trying it.
        </h2>
      </div>

      <div className={`br-glass br-reveal divide-y divide-white/10 overflow-hidden rounded-[16px] ${inView ? "is-visible" : ""}`}>
        {FAQS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q}>
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                aria-expanded={isOpen}
                className="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-4.5 text-left transition-colors hover:bg-white/[0.02]"
              >
                <span className="text-[15px] font-medium text-white">{item.q}</span>
                <ChevronDown
                  className="h-4.5 w-4.5 shrink-0 text-slate-400 transition-transform duration-200"
                  style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)" }}
                />
              </button>
              {isOpen && (
                <div className="px-6 pb-5 text-[13.5px] leading-relaxed text-slate-400">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
