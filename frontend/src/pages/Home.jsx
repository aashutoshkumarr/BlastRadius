import { useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileWarning,
  GitPullRequest,
  Layers,
  Network,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TestTube2,
  Users,
} from "lucide-react";
import { useInView, useScrollProgress } from "../hooks/useScrollEffects";
import {
  FaqSection,
  HowItWorksSection,
  TrustSection,
  WhatDetectsSection,
  WhoIsItForSection,
  WhyBlastRadiusSection,
} from "../components/HomeSections";
import ScrollEffectsChrome from "../components/ScrollEffectsChrome";

const PR_URL_RE = /^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+\/?$/i;

const EXAMPLE_PRS = [
  {
    id: "login-api",
    url: "https://github.com/acme-pay/auth-service/pull/418",
    pr: "#418",
    badge: "High Risk",
    title: "Login API field renamed (userId → user_id)",
    subtitle: "Shows how an 8-line change can break Payment and Profile.",
    score: "84 / 100",
    tier: "high",
  },
  {
    id: "large-refactor",
    url: "https://github.com/acme-pay/payment-service/pull/421",
    pr: "#421",
    badge: "Caution",
    title: "Large refactor with tests updated",
    subtitle: "Shows why big changes stay moderate when contracts are safe.",
    score: "35 / 100",
    tier: "medium",
  },
  {
    id: "safe-change",
    url: "https://github.com/acme-pay/auth-service/pull/425",
    pr: "#425",
    badge: "Safe",
    title: "Small helper fix with unit tests",
    subtitle: "Shows a low-risk PR ready to merge once CI passes.",
    score: "12 / 100",
    tier: "low",
  },
];

const REPORT_HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: "Clear Risk Verdict",
    desc: "A single 0–100 score labeled Safe, Caution, or High Risk so you know whether to merge or pause.",
    color: "#86efac",
  },
  {
    icon: FileWarning,
    title: "Exact Breaking Line",
    desc: "Points to the exact file and line number where an API field or export was renamed or removed.",
    color: "#fca5a5",
  },
  {
    icon: Network,
    title: "Visual Impact Map",
    desc: "Shows every downstream file or service that imports or depends on the code you changed.",
    color: "#93c5fd",
  },
  {
    icon: TestTube2,
    title: "Tests & Reviewers",
    desc: "Lists which tests to run before merging and suggests the teammates who know the code best.",
    color: "#fcd34d",
  },
];

const RISK_LEVELS = [
  {
    range: "0 – 30",
    label: "Safe to Merge",
    desc: "Small, contained change with no broken APIs and tests in place. Normal review is enough.",
    dot: "#22c55e",
    bg: "rgba(34, 197, 94, 0.09)",
    border: "rgba(34, 197, 94, 0.28)",
    text: "#86efac",
    icon: CheckCircle2,
  },
  {
    range: "31 – 65",
    label: "Review Carefully",
    desc: "Larger refactor or partial test coverage, though public APIs still work. Double-check key flows.",
    dot: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.09)",
    border: "rgba(245, 158, 11, 0.28)",
    text: "#fcd34d",
    icon: AlertCircle,
  },
  {
    range: "66 – 100",
    label: "High Risk",
    desc: "Breaking API change, missing tests, or heavy impact on critical services like Auth or Payments.",
    dot: "#ef4444",
    bg: "rgba(239, 68, 68, 0.09)",
    border: "rgba(239, 68, 68, 0.28)",
    text: "#fca5a5",
    icon: ShieldAlert,
  },
];

const SCORE_SIGNALS = [
  {
    title: "Breaking API or database change",
    desc: "Renaming a response field, deleting an exported function, or altering a schema carries the biggest risk.",
  },
  {
    title: "How many services depend on it",
    desc: "Files used by Auth, Payment, or multiple modules affect far more users than an isolated helper.",
  },
  {
    title: "Missing test updates",
    desc: "Changing application logic without updating matching tests leaves regressions undetected.",
  },
  {
    title: "Recent bug fixes on the same file",
    desc: "Files that broke repeatedly in the last 60 days are more likely to break again.",
  },
  {
    title: "Size of the logic change",
    desc: "Larger edits are harder to review carefully (comments and docs-only edits do not trigger High Risk).",
  },
  {
    title: "Author familiarity",
    desc: "First-time edits to an unfamiliar module get a small extra nudge to request an owner review.",
  },
];

const TIER_STYLE = {
  high: { dot: "#ef4444", text: "#fca5a5", bg: "rgba(239,68,68,0.14)", border: "rgba(239,68,68,0.34)" },
  medium: { dot: "#f59e0b", text: "#fcd34d", bg: "rgba(245,158,11,0.14)", border: "rgba(245,158,11,0.34)" },
  low: { dot: "#22c55e", text: "#86efac", bg: "rgba(34,197,94,0.14)", border: "rgba(34,197,94,0.32)" },
};

function handleSpotlightMove(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

export default function Home({ t, onAnalyze, error }) {
  const [url, setUrl] = useState("");
  const [localError, setLocalError] = useState("");

  const { y: scrollY, progress: scrollProgress } = useScrollProgress();
  const [highlightsRef, highlightsInView] = useInView({ threshold: 0.15 });
  const [riskRef, riskInView] = useInView({ threshold: 0.15 });
  const [stepsRef, stepsInView] = useInView({ threshold: 0.15 });
  const [ctaRef, ctaInView] = useInView({ threshold: 0.15 });

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = url.trim();
    if (!cleaned) {
      setLocalError("Paste a GitHub Pull Request URL first — or click one of the example PRs below.");
      return;
    }
    if (!PR_URL_RE.test(cleaned)) {
      setLocalError("Invalid GitHub PR URL. Expected format: https://github.com/org/repo/pull/123");
      return;
    }
    setLocalError("");
    onAnalyze(cleaned);
  };

  const shownError = localError || error;
  // Continuous scroll-linked GPU parallax (gentle hero depth recede + ambient orb drift)
  const heroProgress = Math.min(1, Math.max(0, scrollY / 580));
  const heroTranslateY = (heroProgress * 44).toFixed(1);
  const heroScale = (1 - heroProgress * 0.045).toFixed(3);
  const heroOpacity = (1 - heroProgress * 0.55).toFixed(3);
  const orbTopShift = (scrollY * 0.16).toFixed(1);
  const orbMidShift = (scrollY * 0.09).toFixed(1);
  const orbLowShift = (scrollY * -0.05).toFixed(1);

  return (
    <main className="br-dark-stage relative min-h-screen overflow-x-clip text-slate-100">
      {/* Scroll progress hairline along very top */}
      <div
        className="pointer-events-none fixed left-0 top-14 z-50 h-[2px] origin-left bg-gradient-to-r from-blue-500 via-sky-400 to-rose-500 transition-transform duration-75"
        style={{ width: "100%", transform: `scaleX(${scrollProgress})` }}
        aria-hidden="true"
      />

      <ScrollEffectsChrome scrollY={scrollY} />

      {/* Ambient floating aurora orbs with continuous full-page scroll parallax */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="br-aurora-orb -top-24 left-[12%] h-[420px] w-[420px] bg-blue-600/25"
          style={{ translate: `0 ${orbTopShift}px` }}
        />
        <div
          className="br-aurora-orb br-aurora-orb-b top-[140px] right-[6%] h-[360px] w-[360px] bg-rose-600/18"
          style={{ translate: `0 ${orbMidShift}px` }}
        />
        <div
          className="br-aurora-orb br-aurora-orb-c top-[900px] left-[28%] h-[460px] w-[540px] bg-cyan-500/12"
          style={{ translate: `0 ${orbMidShift}px` }}
        />
        <div
          className="br-aurora-orb top-[2100px] right-[10%] h-[440px] w-[440px] bg-indigo-600/16"
          style={{ translate: `0 ${orbLowShift}px` }}
        />
        <div
          className="br-aurora-orb br-aurora-orb-b bottom-[180px] left-[8%] h-[380px] w-[380px] bg-blue-500/14"
        />
        <div
          className="br-grid-lines absolute inset-x-0 top-0 h-[860px]"
          style={{ transform: `translate3d(0, ${(scrollY * 0.14).toFixed(1)}px, 0)` }}
        />
      </div>

      {/* ── 1. HERO SECTION (Recedes smoothly on scroll) ────────────── */}
      <section
        id="hero"
        className="relative mx-auto flex max-w-[1160px] flex-col items-center px-5 pb-16 pt-16 text-center sm:pt-24"
        style={{
          transform: `translate3d(0, ${heroTranslateY}px, 0) scale(${heroScale})`,
          opacity: heroOpacity,
          transformOrigin: "center top",
          willChange: "transform, opacity",
        }}
      >
        <div className="br-fade-up br-glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-medium text-slate-200">
          <span className="br-live-dot h-2 w-2 rounded-full bg-emerald-400" />
          <span>Pre-Merge Pull Request Risk Checker</span>
        </div>

        <h1 className="br-fade-up br-delay-1 br-text-shimmer mt-6 max-w-[780px] text-[40px] font-semibold leading-[1.06] tracking-[-0.04em] sm:text-[62px]">
          {t.homeTitle}
        </h1>

        <p className="br-fade-up br-delay-2 mt-5 max-w-[590px] text-[16px] leading-[1.65] text-slate-400 sm:text-[17px]">
          Paste any public GitHub Pull Request link to see breaking API changes, affected services, missing tests, and a clear merge verdict — before your code reaches production.
        </p>

        {/* Glass PR Command Bar */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="br-fade-up br-delay-2 br-glass mt-9 flex w-full max-w-[680px] flex-col gap-2.5 rounded-[14px] p-2 sm:flex-row sm:items-center sm:focus-within:border-sky-400/70 sm:focus-within:shadow-[0_0_0_4px_rgba(56,189,248,0.12)]"
        >
          <div className="relative flex flex-1 items-center">
            <GitPullRequest className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
            <label htmlFor="home-pr-input" className="sr-only">
              GitHub Pull Request URL
            </label>
            <input
              id="home-pr-input"
              type="text"
              inputMode="url"
              spellCheck={false}
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (localError) setLocalError("");
              }}
              placeholder="Paste a GitHub PR link (e.g. https://github.com/org/repo/pull/123)"
              className="h-12 w-full min-w-0 flex-1 rounded-[10px] border border-white/10 bg-slate-950/70 pl-10 pr-4 text-[14px] text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none sm:h-11 sm:border-0 sm:bg-transparent sm:pr-2"
            />
          </div>
          <button
            type="submit"
            className="group inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-gradient-to-r from-blue-500 to-sky-500 px-5 text-[14px] font-semibold text-white shadow-[0_6px_24px_-6px_rgba(59,130,246,0.75)] transition-all hover:brightness-110 sm:h-11"
          >
            <span>{t.analyzeCta}</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </form>

        {shownError && (
          <p role="alert" className="mt-3 max-w-[600px] text-[13px] font-medium text-rose-400">
            {shownError}
          </p>
        )}

        {/* Clear, self-explanatory Example PR Cards (one click opens full interactive report) */}
        <div className="br-fade-up br-delay-3 mt-10 w-full max-w-[960px]">
          <p className="mb-3 text-[12px] font-medium text-slate-400">
            No link handy? Click any sample Pull Request below to open a full report:
          </p>
          <div className="grid grid-cols-1 gap-3.5 text-left sm:grid-cols-3">
            {EXAMPLE_PRS.map((ex) => {
              const st = TIER_STYLE[ex.tier];
              return (
                <button
                  key={ex.id}
                  type="button"
                  onMouseMove={handleSpotlightMove}
                  onClick={() => {
                    setLocalError("");
                    onAnalyze(ex.url);
                  }}
                  className="br-glass br-glass-hover br-spotlight group flex cursor-pointer flex-col justify-between gap-3 rounded-[14px] p-5 text-left"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-white">
                        <span className="h-2 w-2 rounded-full" style={{ background: st.dot }} />
                        {ex.pr} · {ex.badge}
                      </span>
                      <span
                        className="tabular-nums rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                        style={{ background: st.bg, borderColor: st.border, color: st.text }}
                      >
                        {ex.score}
                      </span>
                    </div>
                    <h2 className="mt-3 text-[14.5px] font-semibold leading-snug text-white">
                      {ex.title}
                    </h2>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-400">
                      {ex.subtitle}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[12px] font-medium text-sky-400 group-hover:text-sky-300">
                    Open report
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 2. WHAT EVERY REPORT GIVES YOU (Replaces cryptic ticker & ML strip) ── */}
      <section
        id="inside-report"
        ref={highlightsRef}
        className="relative border-y border-white/10 bg-slate-950/55 py-14 backdrop-blur-md"
      >
        <div className={`br-divider-sweep absolute inset-x-0 top-0 ${highlightsInView ? "is-visible" : ""}`} aria-hidden="true" />
        <div className="mx-auto max-w-[1160px] px-5">
          <div className={`br-reveal mb-8 text-center ${highlightsInView ? "is-visible" : ""}`}>
            <p className="text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
              Inside Every Report
            </p>
            <h2 className="mt-1.5 text-[24px] font-semibold tracking-tight text-white sm:text-[28px]">
              Four clear answers before you click merge.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {REPORT_HIGHLIGHTS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  onMouseMove={handleSpotlightMove}
                  className={`br-glass br-glass-hover br-spotlight br-reveal rounded-[14px] p-5 ${highlightsInView ? "is-visible" : ""} ${idx === 1 ? "br-reveal-d1" : idx === 2 ? "br-reveal-d2" : idx === 3 ? "br-reveal-d3" : ""}`}
                >
                  <div
                    className="mb-3.5 grid h-10 w-10 place-items-center rounded-lg border border-white/15 bg-white/5"
                    style={{ color: item.color }}
                  >
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                  </div>
                  <h3 className="text-[15px] font-semibold text-white">{item.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 3. WHY BLASTRADIUS? ─────────────────────────────────────── */}
      <div id="why">
        <WhyBlastRadiusSection />
      </div>

      {/* ── 4. WHAT BLASTRADIUS DETECTS ─────────────────────────────── */}
      <div id="detects">
        <WhatDetectsSection />
      </div>

      {/* ── 5. HOW RISK LEVELS WORK (Replaces confusing cap/floor & rainbow bars) ── */}
      <section id="scoring" ref={riskRef} className="relative mx-auto max-w-[1160px] px-5 py-20">
        <div className={`br-reveal mb-10 flex flex-wrap items-end justify-between gap-4 ${riskInView ? "is-visible" : ""}`}>
          <div>
            <p className="text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
              Simple Risk Scoring
            </p>
            <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-white sm:text-[34px]">
              One clear score from 0 to 100 — easy to read in seconds.
            </h2>
          </div>
          <p className="max-w-[390px] text-[14px] leading-relaxed text-slate-400">
            The same PR always gets the same score. It is calculated by clear engineering rules, never by AI guesswork.
          </p>
        </div>

        {/* 3 Clear Score Bands */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {RISK_LEVELS.map((band, idx) => {
            const Icon = band.icon;
            return (
              <div
                key={band.range}
                className={`br-reveal rounded-[14px] border p-6 backdrop-blur-md ${riskInView ? "is-visible" : ""} ${idx === 1 ? "br-reveal-d1" : idx === 2 ? "br-reveal-d2" : ""}`}
                style={{ background: band.bg, borderColor: band.border }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="tabular-nums text-[26px] font-semibold tracking-tight text-white">
                    {band.range}
                  </span>
                  <Icon className="h-5 w-5" style={{ color: band.text }} />
                </div>
                <p className="mt-2 text-[14.5px] font-semibold" style={{ color: band.text }}>
                  {band.label}
                </p>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-300">
                  {band.desc}
                </p>
              </div>
            );
          })}
        </div>

        {/* Plain-English "What pushes a score higher?" */}
        <div className={`br-glass br-reveal mt-6 rounded-[14px] p-6 ${riskInView ? "is-visible" : ""}`}>
          <h3 className="text-[15px] font-semibold text-white">
            What pushes a PR&apos;s risk score higher?
          </h3>
          <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {SCORE_SIGNALS.map((sig) => (
              <div key={sig.title} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                <div>
                  <p className="text-[13.5px] font-medium text-white">{sig.title}</p>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-400">{sig.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 6. HOW IT WORKS (4-STEP USER JOURNEY) ───────────────────── */}
      <div id="how-it-works">
        <HowItWorksSection />
      </div>

      {/* ── 7. ARCHITECTURE (CLEAN PIPELINE) ────────────────────────── */}
      <section id="architecture" ref={stepsRef} className="relative mx-auto max-w-[1160px] px-5 pb-20">
        <div className={`br-reveal mb-8 flex flex-wrap items-end justify-between gap-4 ${stepsInView ? "is-visible" : ""}`}>
          <div>
            <p className="text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
              Under The Hood
            </p>
            <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-white">
              Clean Python backend, fast React interface.
            </h2>
          </div>
          <p className="max-w-[380px] text-[13.5px] text-slate-400">
            React only displays the report. Every calculation runs in modular Python services.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              step: "01",
              icon: GitPullRequest,
              title: "Fetch & read changes",
              desc: "Pulls PR metadata, full file lists, and commits from GitHub. Separates logic code from tests, docs, and comments.",
            },
            {
              step: "02",
              icon: Network,
              title: "Check contracts & callers",
              desc: "Finds renamed API fields, removed exports, and downstream files that import the modified module.",
            },
            {
              step: "03",
              icon: Users,
              title: "Score & suggest next steps",
              desc: "Computes the 0–100 score, highlights tests to run, suggests reviewers, and writes a clear summary.",
            },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                onMouseMove={handleSpotlightMove}
                className={`br-glass br-glass-hover br-spotlight br-reveal rounded-[14px] p-6 ${stepsInView ? "is-visible" : ""} ${idx === 1 ? "br-reveal-d1" : idx === 2 ? "br-reveal-d2" : ""}`}
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="grid h-10 w-10 place-items-center rounded-lg border border-white/15 bg-white/5 text-sky-300">
                    <Icon className="h-5 w-5" strokeWidth={1.75} />
                  </div>
                  <span className="tabular-nums text-[12px] font-semibold text-slate-500">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-[16px] font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── 8. WHO IS IT FOR? ───────────────────────────────────────── */}
      <div id="teams">
        <WhoIsItForSection />
      </div>

      {/* ── 9. TRUST & TRANSPARENCY ─────────────────────────────────── */}
      <div id="trust">
        <TrustSection />
      </div>

      {/* ── 10. FREQUENTLY ASKED QUESTIONS ──────────────────────────── */}
      <div id="faq">
        <FaqSection />
      </div>

      {/* ── 11. FINAL CTA & FOOTER ──────────────────────────────────── */}
      <section ref={ctaRef} className="relative mx-auto max-w-[1160px] px-5 pb-16">
        <div className={`br-divider-sweep mb-12 ${ctaInView ? "is-visible" : ""}`} aria-hidden="true" />
        <div
          className={`br-glass br-reveal flex flex-col items-center justify-between gap-6 rounded-[18px] px-6 py-10 text-center sm:flex-row sm:px-10 sm:text-left ${ctaInView ? "is-visible" : ""}`}
          style={{
            background:
              "radial-gradient(ellipse 75% 120% at 85% 50%, rgba(59,130,246,0.18), transparent 65%), rgba(15,23,42,0.72)",
          }}
        >
          <div>
            <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              Try BlastRadius
            </div>
            <h2 className="mt-1.5 text-[24px] font-semibold tracking-tight text-white sm:text-[28px]">
              Know what breaks before you click merge.
            </h2>
            <p className="mt-1.5 text-[14px] text-slate-400">
              Open the #418 sample report in one click — no login required for public repositories.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onAnalyze("https://github.com/acme-pay/auth-service/pull/418")}
              className="group inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-white px-5 py-2.5 text-[14px] font-semibold text-slate-950 transition-colors hover:bg-slate-200"
            >
              <span>Try Sample PR #418</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <a
              href="https://github.com/aashutoshkumarr/BlastRadius"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-[10px] border border-white/15 bg-white/5 px-5 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-white/10"
            >
              GitHub Repository
            </a>
          </div>
        </div>

        <footer className="mt-12 border-t border-white/10 pt-8 text-[12.5px] text-slate-400">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
            <div className="max-w-[340px]">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-white">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" stroke="#60a5fa" strokeOpacity="0.65" strokeWidth="1.75" />
                  <circle cx="12" cy="12" r="3.2" fill="#f8fafc" />
                </svg>
                <span>BlastRadius</span>
              </div>
              <p className="mt-2 leading-relaxed text-slate-400">
                Pre-merge pull request risk analysis showing what could break before your code hits production.
              </p>
            </div>

            <nav className="flex flex-wrap gap-x-6 gap-y-2 text-[12.5px] text-slate-300" aria-label="Footer navigation">
              <a href="#why" className="transition-colors hover:text-white">Why BlastRadius</a>
              <a href="#detects" className="transition-colors hover:text-white">Detections</a>
              <a href="#scoring" className="transition-colors hover:text-white">Risk Levels</a>
              <a href="#how-it-works" className="transition-colors hover:text-white">How It Works</a>
              <a href="#architecture" className="transition-colors hover:text-white">Architecture</a>
              <a href="#trust" className="transition-colors hover:text-white">Trust</a>
              <a href="#faq" className="transition-colors hover:text-white">FAQ</a>
            </nav>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5 text-[12px] text-slate-500">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Public repos require zero sign-in
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-slate-400" />
                JavaScript, TypeScript &amp; Python
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-sky-400" />
                Repeat checks cached automatically
              </span>
            </div>
            <span>Built with React + Python FastAPI</span>
          </div>
        </footer>
      </section>
    </main>
  );
}
