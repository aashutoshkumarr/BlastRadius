import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  Gauge,
  GitBranch,
  GitPullRequest,
  Layers,
  Network,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { pick } from "../i18n";
import { useCountUp, useInView, useScrollProgress } from "../hooks/useScrollEffects";
import {
  FaqSection,
  HowItWorksSection,
  TrustSection,
  WhatDetectsSection,
  WhoIsItForSection,
  WhyBlastRadiusSection,
} from "../components/HomeSections";

const PR_URL_RE = /^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+\/?$/i;

const SCENARIOS = [
  {
    id: "login-api",
    url: "https://github.com/acme-pay/auth-service/pull/418",
    repo: "acme-pay/auth-service",
    pr: "#418",
    score: 84,
    tier: "high",
    verdict: "High Risk",
    badge: "Breaking",
    file: "src/auth/loginResponse.ts",
    diff: [
      { ln: "41", type: "ctx", text: "export function formatLogin() {" },
      { ln: "42", type: "ctx", text: "  return { accessToken," },
      { ln: "43", type: "del", text: "    userId: user.id," },
      { ln: "43", type: "add", text: "    user_id: user.id," },
      { ln: "44", type: "ctx", text: "    expiresIn: 3600 };" },
    ],
    rollout: "Emit both userId & user_id first, migrate callers, then remove the old field.",
    coreLabel: "loginResponse.ts",
    nodes: [
      { id: "payment", label: "Payment", sub: "checkout 500", x: 64, y: 42, tier: "high", impact: "Reads session.userId → receives undefined" },
      { id: "profile", label: "Profile", sub: "session error", x: 64, y: 184, tier: "high", impact: "Calls /users/undefined right after login" },
      { id: "mobile", label: "Mobile App", sub: "non-null crash", x: 356, y: 42, tier: "high", impact: "Shipped iOS/Android builds expect userId" },
      { id: "analytics", label: "Analytics", sub: "null metrics", x: 356, y: 118, tier: "medium", impact: "Drops attribution to anonymous" },
      { id: "notify", label: "Notify", sub: "unaffected", x: 356, y: 190, tier: "low", impact: "Reads email only — completely safe" },
    ],
    factors: [
      { label: "Contract", pts: 30, max: 30 },
      { label: "Blast", pts: 20, max: 25 },
      { label: "Tests", pts: 15, max: 15 },
      { label: "History", pts: 12, max: 15 },
      { label: "Size", pts: 2, max: 10 },
      { label: "Author", pts: 5, max: 5 },
    ],
  },
  {
    id: "large-refactor",
    url: "https://github.com/acme-pay/payment-service/pull/421",
    repo: "acme-pay/payment-service",
    pr: "#421",
    score: 35,
    tier: "medium",
    verdict: "Caution",
    badge: "Large PR",
    file: "src/gateway/retryPolicy.ts",
    diff: [
      { ln: "11", type: "ctx", text: "export function runWithRetry(fn, o) {" },
      { ln: "12", type: "del", text: "  const wait = o.backoff;" },
      { ln: "12", type: "add", text: "  const wait = jitterBackoff(o);" },
      { ln: "13", type: "ctx", text: "  return sleep(wait).then(fn);" },
      { ln: "14", type: "ctx", text: "}" },
    ],
    rollout: "Contract intact & tests updated. Roll out via canary first and monitor p99 latency.",
    coreLabel: "retryPolicy.ts",
    nodes: [
      { id: "gateway", label: "Gateway", sub: "watch latency", x: 64, y: 48, tier: "medium", impact: "Jitter adjusts backoff window — confirm p99" },
      { id: "webhook", label: "Webhooks", sub: "watch dedup", x: 64, y: 180, tier: "medium", impact: "Verify idempotency window on retries" },
      { id: "orders", label: "Orders", sub: "safe polling", x: 356, y: 66, tier: "low", impact: "Async polling absorbs retry timing" },
      { id: "receipts", label: "Receipts", sub: "unaffected", x: 356, y: 170, tier: "low", impact: "Runs only after final settlement" },
    ],
    factors: [
      { label: "Contract", pts: 0, max: 30 },
      { label: "Blast", pts: 15, max: 25 },
      { label: "Tests", pts: 2, max: 15 },
      { label: "History", pts: 8, max: 15 },
      { label: "Size", pts: 10, max: 10 },
      { label: "Author", pts: 0, max: 5 },
    ],
  },
  {
    id: "safe-change",
    url: "https://github.com/acme-pay/auth-service/pull/425",
    repo: "acme-pay/auth-service",
    pr: "#425",
    score: 12,
    tier: "low",
    verdict: "Safe",
    badge: "Tested",
    file: "src/utils/formatError.ts",
    diff: [
      { ln: "9", type: "ctx", text: "export function formatExpiry(sec) {" },
      { ln: "10", type: "del", text: "  return `${sec}s`;" },
      { ln: "10", type: "add", text: "  return `${Math.max(0, sec)}s`;" },
      { ln: "11", type: "ctx", text: "}" },
      { ln: "12", type: "ctx", text: "// +14 unit test lines added" },
    ],
    rollout: "10 logic lines with matching unit tests. Safe to merge once CI checks pass.",
    coreLabel: "formatError.ts",
    nodes: [
      { id: "logger", label: "Logger", sub: "safe string", x: 74, y: 116, tier: "low", impact: "Formats debug TTL output safely" },
      { id: "banner", label: "Auth UI", sub: "no negative", x: 346, y: 116, tier: "low", impact: "Prevents displaying negative expiry" },
    ],
    factors: [
      { label: "Contract", pts: 0, max: 30 },
      { label: "Blast", pts: 4, max: 25 },
      { label: "Tests", pts: 0, max: 15 },
      { label: "History", pts: 4, max: 15 },
      { label: "Size", pts: 2, max: 10 },
      { label: "Author", pts: 2, max: 5 },
    ],
  },
];

const TICKER_ITEMS = [
  { pr: "#418", label: "contract_break · userId → user_id", score: "84", tier: "high" },
  { pr: "GUARDRAIL", label: "Contract break + 0 tests → floor ≥ 75", score: "75+", tier: "high" },
  { pr: "#421", label: "refactor · 800 logic lines · tests updated", score: "35", tier: "medium" },
  { pr: "CACHE", label: "Key = PR URL + commit SHA (local hit 6.9ms)", score: "FAST", tier: "low" },
  { pr: "#425", label: "formatExpiry clamp · unit tests passing", score: "12", tier: "low" },
  { pr: "GUARDRAIL", label: "Docs / comments only → capped ≤ 15", score: "≤15", tier: "low" },
  { pr: "GRAPH", label: "NetworkX reverse BFS traversal · depth 1–3", score: "LIVE", tier: "medium" },
  { pr: "BENCH", label: "Holdout recall 78.6% · false alarms 6.2%", score: "100 PRs", tier: "low" },
];

const WEIGHTS_DATA = [
  { name: "Contract Break", max: 30, desc: "Public API rename, removed export, breaking DB migration, or config shift", color: "#ef4444" },
  { name: "Blast Radius", max: 25, desc: "Reverse dependency depth (1–3) weighted by critical paths (auth, payment, db)", color: "#f97316" },
  { name: "Missing Tests", max: 15, desc: "Test-to-logic ratio rather than raw test file count", color: "#f59e0b" },
  { name: "Past Bug History", max: 15, desc: "60-day commit fixes & reverts (noise-filtered for typos/docs)", color: "#eab308" },
  { name: "Change Size", max: 10, desc: "Executable logic lines only (blanks and comments excluded)", color: "#3b82f6" },
  { name: "Author Familiarity", max: 5, desc: "Prior commits by the PR author on the changed file", color: "#06b6d4" },
];

const TIER_STYLE = {
  high: { dot: "#ef4444", stroke: "#ef4444", text: "#fca5a5", bg: "rgba(239,68,68,0.14)", border: "rgba(239,68,68,0.34)", edge: "#ef4444" },
  medium: { dot: "#f59e0b", stroke: "#f59e0b", text: "#fcd34d", bg: "rgba(245,158,11,0.14)", border: "rgba(245,158,11,0.34)", edge: "#f59e0b" },
  low: { dot: "#22c55e", stroke: "#22c55e", text: "#86efac", bg: "rgba(34,197,94,0.14)", border: "rgba(34,197,94,0.32)", edge: "#64748b" },
};

function handleSpotlightMove(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

function BenchmarkStats() {
  const [ref, inView] = useInView({ threshold: 0.25 });
  const catchRate = useCountUp(78.6, inView, 950, 1);
  const falseAlarm = useCountUp(6.2, inView, 950, 1);
  const safeRel = useCountUp(100, inView, 900, 0);
  const factors = useCountUp(6, inView, 700, 0);

  const items = [
    { val: `${factors}`, suffix: " Factors", label: "Deterministic 30/25/15/15/10/5 formula + 3 guardrails", color: "#f8fafc" },
    { val: `${catchRate}`, suffix: "%", label: "Bad-outcome PRs caught on unseen 30-PR holdout", color: "#fca5a5" },
    { val: `${falseAlarm}`, suffix: "%", label: "False alarm rate on unseen holdout PRs", color: "#93c5fd" },
    { val: `${safeRel}`, suffix: "%", label: "Safe-band holdout reliability (0 silent misses)", color: "#86efac" },
  ];

  return (
    <section ref={ref} className="relative border-y border-white/10 bg-slate-950/60 backdrop-blur-md">
      <div className="mx-auto grid max-w-[1160px] grid-cols-2 divide-y divide-white/10 px-5 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {items.map((item, idx) => (
          <div
            key={item.label}
            className={`br-reveal px-4 py-9 text-center sm:px-6 ${inView ? "is-visible" : ""} ${idx === 1 ? "br-reveal-d1" : idx === 2 ? "br-reveal-d2" : idx === 3 ? "br-reveal-d3" : ""}`}
          >
            <div className="tabular-nums text-[34px] font-semibold tracking-tight sm:text-[40px]" style={{ color: item.color }}>
              {item.val}
              <span className="text-[22px] font-medium opacity-85">{item.suffix}</span>
            </div>
            <p className="mx-auto mt-1.5 max-w-[200px] text-[12.5px] leading-snug text-slate-400">
              {item.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Home({ t, demos, onAnalyze, error }) {
  const [url, setUrl] = useState("https://github.com/acme-pay/auth-service/pull/418");
  const [localError, setLocalError] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hoveredNodeId, setHoveredNodeId] = useState(null);

  const { y: scrollY, progress: scrollProgress } = useScrollProgress();
  const [weightsRef, weightsInView] = useInView({ threshold: 0.2 });
  const [stepsRef, stepsInView] = useInView({ threshold: 0.2 });
  const [ctaRef, ctaInView] = useInView({ threshold: 0.2 });

  const scenario = SCENARIOS[activeIdx];
  const activeStyle = TIER_STYLE[scenario.tier];
  const hoveredNode = scenario.nodes.find((n) => n.id === hoveredNodeId) || scenario.nodes[0];

  // Auto-cycle live console preview every 4.5s unless paused
  useEffect(() => {
    if (paused) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SCENARIOS.length);
      setHoveredNodeId(null);
    }, 4500);
    return () => window.clearInterval(id);
  }, [paused]);

  const fallbackDemos = [
    { id: "login-api", url: "https://github.com/acme-pay/auth-service/pull/418", prNumber: "#418", tier: "high", score: 84, title: "Small cleanup in login API response" },
    { id: "large-refactor", url: "https://github.com/acme-pay/payment-service/pull/421", prNumber: "#421", tier: "medium", score: 35, title: "Large refactor (with tests)" },
    { id: "safe-change", url: "https://github.com/acme-pay/auth-service/pull/425", prNumber: "#425", tier: "low", score: 12, title: "Small safe helper change" },
  ];
  const examples = demos.length > 0 ? demos : fallbackDemos;

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = url.trim();
    if (!cleaned) {
      setLocalError("Paste a GitHub Pull Request URL first.");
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

  // Real scroll-driven 3D tilt → flattens cleanly as you scroll down
  const tiltFactor = Math.max(0, 1 - scrollY / 420);
  const previewRotateX = (tiltFactor * 6.5).toFixed(2);
  const previewScale = (1 - tiltFactor * 0.032).toFixed(3);
  const orbShiftY = Math.min(220, scrollY * 0.28);

  // Semicircle arc length (r = 68 -> pi * 68 = 213.63) for silky-smooth strokeDashoffset animation
  const arcLen = Math.PI * 68;
  const arcOffset = arcLen * (1 - scenario.score / 100);

  return (
    <main className="br-dark-stage relative min-h-screen overflow-x-clip text-slate-100">
      {/* Scroll progress hairline along very top */}
      <div
        className="pointer-events-none fixed left-0 top-14 z-50 h-[2px] origin-left bg-gradient-to-r from-blue-500 via-sky-400 to-rose-500 transition-transform duration-75"
        style={{ width: "100%", transform: `scaleX(${scrollProgress})` }}
        aria-hidden="true"
      />

      {/* Ambient floating aurora orbs with scroll parallax */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="br-aurora-orb -top-24 left-[12%] h-[420px] w-[420px] bg-blue-600/25"
          style={{ marginTop: `${orbShiftY}px` }}
        />
        <div
          className="br-aurora-orb br-aurora-orb-b top-[140px] right-[6%] h-[360px] w-[360px] bg-rose-600/18"
          style={{ marginTop: `${orbShiftY * 0.7}px` }}
        />
        <div
          className="br-aurora-orb br-aurora-orb-c top-[640px] left-[32%] h-[440px] w-[520px] bg-cyan-500/12"
        />
        <div
          className="br-grid-lines absolute inset-x-0 top-0 h-[820px]"
          style={{ transform: `translateY(${scrollY * 0.12}px)` }}
        />
      </div>

      {/* ── HERO SECTION ────────────────────────────────────────────── */}
      <section className="relative mx-auto flex max-w-[1160px] flex-col items-center px-5 pb-16 pt-14 text-center sm:pt-20">
        <div className="br-fade-up br-glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-medium text-slate-200">
          <span className="br-live-dot h-2 w-2 rounded-full bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.8)]" />
          <span>Live Pre-Merge Risk Engine</span>
          <span className="text-slate-600">·</span>
          <span className="text-sky-300">Python + NetworkX</span>
        </div>

        <h1 className="br-fade-up br-delay-1 br-text-shimmer mt-6 max-w-[780px] text-[40px] font-semibold leading-[1.06] tracking-[-0.04em] sm:text-[62px]">
          {t.homeTitle}
        </h1>

        <p className="br-fade-up br-delay-2 mt-5 max-w-[580px] text-[16px] leading-[1.65] text-slate-400 sm:text-[17px]">
          {t.homeSubtitle}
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
              placeholder={t.homePlaceholder}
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

        {/* 3 Glass Example PR Cards */}
        <div className="br-fade-up br-delay-3 mt-7 grid w-full max-w-[880px] grid-cols-1 gap-3 text-left sm:grid-cols-3">
          {examples.map((ex, i) => {
            const st = TIER_STYLE[ex.tier] || TIER_STYLE.low;
            const isActive = activeIdx === i;
            return (
              <button
                key={ex.id}
                type="button"
                onMouseEnter={() => {
                  setActiveIdx(i);
                  setPaused(true);
                  setHoveredNodeId(null);
                }}
                onMouseLeave={() => setPaused(false)}
                onClick={() => {
                  setLocalError("");
                  onAnalyze(ex.url);
                }}
                className="br-glass br-glass-hover br-spotlight flex cursor-pointer flex-col justify-between gap-2.5 rounded-[12px] p-4 text-left"
                onMouseMove={handleSpotlightMove}
                style={{
                  borderColor: isActive ? st.border : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-white">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: st.dot, boxShadow: `0 0 8px ${st.dot}` }}
                    />
                    {ex.prNumber}
                  </span>
                  <span
                    className="tabular-nums rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                    style={{ background: st.bg, borderColor: st.border, color: st.text }}
                  >
                    {ex.score ?? (ex.tier === "high" ? 84 : ex.tier === "medium" ? 35 : 12)} / 100
                  </span>
                </div>
                <span className="line-clamp-1 text-[12.5px] font-medium text-slate-300">
                  {pick(ex.title)}
                </span>
              </button>
            );
          })}
        </div>

        {/* ── Scroll-Tilted Live Auto-Cycling 3-Pane Console Preview ──── */}
        <div
          className="br-fade-up br-delay-4 relative mt-14 w-full"
          style={{
            perspective: "1400px",
          }}
        >
          <div
            className="br-glass relative overflow-hidden rounded-[16px] text-left shadow-[0_32px_90px_-30px_rgba(0,0,0,0.85)] transition-transform duration-150 ease-out"
            style={{
              transform: `rotateX(${previewRotateX}deg) scale(${previewScale})`,
              transformOrigin: "center top",
            }}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            {/* Subtle top glow border edge */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-[1px]"
              style={{
                background: `linear-gradient(90deg, transparent 0%, ${activeStyle.dot} 50%, transparent 100%)`,
                opacity: 0.75,
              }}
              aria-hidden="true"
            />

            {/* Console Header + Scenario Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-slate-950/70 px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <span className="text-[12px] font-medium text-slate-300">
                  {scenario.repo}{" "}
                  <span className="text-slate-500">{scenario.pr} · demo simulation</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-white/10 bg-slate-900/80 p-0.5 text-[11px] font-medium">
                  {SCENARIOS.map((sc, i) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        setActiveIdx(i);
                        setHoveredNodeId(null);
                      }}
                      className="cursor-pointer rounded-md px-2.5 py-1 transition-colors"
                      style={{
                        background: activeIdx === i ? "rgba(255,255,255,0.1)" : "transparent",
                        color: activeIdx === i ? "#ffffff" : "#94a3b8",
                      }}
                    >
                      {sc.pr} · {sc.score}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onAnalyze(scenario.url)}
                  className="group inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-sky-400 hover:text-sky-300"
                >
                  <span>Full report</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </div>

            {/* 3-Pane Body */}
            <div className="grid grid-cols-1 divide-y divide-white/10 lg:grid-cols-[275px_1fr_248px] lg:divide-x lg:divide-y-0">
              {/* Pane 1: Contract Diff with scanning beam */}
              <div className="relative flex flex-col justify-between overflow-hidden bg-slate-950/45 p-4">
                <div>
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                      Contract diff
                    </span>
                    <span
                      className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        background: activeStyle.bg,
                        borderColor: activeStyle.border,
                        color: activeStyle.text,
                      }}
                    >
                      {scenario.badge}
                    </span>
                  </div>
                  <p className="mb-2 truncate text-[12px] font-medium text-slate-200">
                    {scenario.file}
                  </p>
                  <div className="relative overflow-hidden rounded-lg border border-white/10 bg-[#050810] text-[11px] leading-[1.75]">
                    {/* Moving scanner line */}
                    <div
                      className="br-scanline pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-transparent via-sky-400/15 to-transparent"
                      aria-hidden="true"
                    />
                    {scenario.diff.map((line, i) => (
                      <div
                        key={`${scenario.id}-${i}`}
                        className="px-2.5 py-0.5 font-mono"
                        style={{
                          background:
                            line.type === "del"
                              ? "rgba(239,68,68,0.16)"
                              : line.type === "add"
                                ? "rgba(34,197,94,0.15)"
                                : "transparent",
                          color:
                            line.type === "del"
                              ? "#fca5a5"
                              : line.type === "add"
                                ? "#86efac"
                                : "#94a3b8",
                        }}
                      >
                        <span className="mr-2 text-slate-600">{line.ln}</span>
                        <span>{line.type === "del" ? "− " : line.type === "add" ? "+ " : "  "}</span>
                        {line.text}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 rounded-lg border border-white/10 bg-white/[0.03] p-3">
                  <div className="text-[10.5px] font-semibold tracking-wide text-slate-200 uppercase">
                    Recommended rollout
                  </div>
                  <p className="mt-1 text-[11.5px] leading-snug text-slate-400">
                    {scenario.rollout}
                  </p>
                </div>
              </div>

              {/* Pane 2: Animated Blast Radius Graph w/ travelling signal particles */}
              <div className="relative flex flex-col justify-between bg-[#070b15]/80 p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    <span className="br-live-dot h-1.5 w-1.5 rounded-full" style={{ background: activeStyle.dot }} />
                    Live impact propagation
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {paused ? "Paused · hover to inspect" : "Auto-cycling scenarios"}
                  </span>
                </div>

                <svg viewBox="0 0 420 232" className="h-auto w-full select-none" role="img" aria-label="Animated dependency propagation graph">
                  <defs>
                    <pattern id="dark-preview-dots" width="18" height="18" patternUnits="userSpaceOnUse">
                      <circle cx="1.2" cy="1.2" r="0.85" fill="rgba(148,163,184,0.18)" />
                    </pattern>
                    <filter id="node-glow" x="-40%" y="-40%" width="180%" height="180%">
                      <feGaussianBlur stdDeviation="3" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>
                  <rect width="420" height="232" fill="url(#dark-preview-dots)" rx="8" />

                  {/* Radiating radar rings */}
                  <circle cx="210" cy="116" r="36" fill="none" stroke={activeStyle.dot} strokeOpacity="0.4" strokeWidth="1" className="br-radar-ring" />
                  <circle cx="210" cy="116" r="36" fill="none" stroke={activeStyle.dot} strokeOpacity="0.3" strokeWidth="1" className="br-radar-ring br-radar-ring-delay" />

                  {/* Flowing edges + glowing moving signal dot */}
                  {scenario.nodes.map((n, idx) => {
                    const ns = TIER_STYLE[n.tier];
                    const pathD = `M 210 116 L ${n.x} ${n.y}`;
                    const active = hoveredNode?.id === n.id;
                    return (
                      <g key={`${scenario.id}-e-${n.id}`}>
                        <path
                          d={pathD}
                          fill="none"
                          stroke={ns.edge}
                          strokeWidth={active ? 2.4 : 1.4}
                          strokeOpacity={active ? 0.95 : 0.6}
                          strokeDasharray={n.tier === "low" ? undefined : "5 4"}
                          className={n.tier === "low" ? undefined : "br-dash-flow"}
                        />
                        {n.tier !== "low" && (
                          <circle r="3" fill={ns.dot} filter="url(#node-glow)">
                            <animateMotion dur={`${1.8 + idx * 0.25}s`} repeatCount="indefinite" path={pathD} />
                          </circle>
                        )}
                      </g>
                    );
                  })}

                  {/* Core node */}
                  <rect x="148" y="91" width="124" height="50" rx="9" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.5" />
                  <text x="210" y="111" textAnchor="middle" fill="#60a5fa" className="text-[8.5px] font-semibold tracking-wider uppercase">
                    Changed File
                  </text>
                  <text x="210" y="128" textAnchor="middle" fill="#f8fafc" className="text-[11px] font-semibold">
                    {scenario.coreLabel}
                  </text>

                  {/* Dependent nodes */}
                  {scenario.nodes.map((n) => {
                    const ns = TIER_STYLE[n.tier];
                    const active = hoveredNode?.id === n.id;
                    return (
                      <g
                        key={`${scenario.id}-n-${n.id}`}
                        onMouseEnter={() => setHoveredNodeId(n.id)}
                        onClick={() => onAnalyze(scenario.url)}
                        className="cursor-pointer"
                      >
                        {active && (
                          <rect x={n.x - 53} y={n.y - 25} width="106" height="50" rx="9" fill="none" stroke="#38bdf8" strokeWidth="1.5" />
                        )}
                        <rect
                          x={n.x - 50}
                          y={n.y - 22}
                          width="100"
                          height="44"
                          rx="8"
                          fill="#0b1222"
                          stroke={ns.stroke}
                          strokeOpacity={active ? 1 : 0.65}
                          strokeWidth={active ? 1.8 : 1.25}
                        />
                        <text x={n.x} y={n.y - 2} textAnchor="middle" fill="#f8fafc" className="text-[11px] font-semibold">
                          {n.label}
                        </text>
                        <text x={n.x} y={n.y + 12} textAnchor="middle" fill={ns.text} className="text-[9px] font-medium">
                          {n.sub}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Dynamic Inspector Strip */}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/75 px-3 py-2 text-[11.5px]">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ background: TIER_STYLE[hoveredNode.tier].dot }}
                    />
                    <span className="font-semibold text-white">{hoveredNode.label}:</span>
                    <span className="text-slate-300">{hoveredNode.impact}</span>
                  </div>
                  <span className="text-[10.5px] font-semibold uppercase" style={{ color: TIER_STYLE[hoveredNode.tier].text }}>
                    {hoveredNode.tier === "high" ? "High risk" : hoveredNode.tier === "medium" ? "Caution" : "Safe"}
                  </span>
                </div>
              </div>

              {/* Pane 3: Animated Score Gauge & Factor Bars */}
              <div className="flex flex-col justify-between bg-slate-950/45 p-4 text-center">
                <div>
                  <div className="mb-1 text-left text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    Risk verdict
                  </div>
                  <svg viewBox="0 0 180 105" className="mx-auto w-full max-w-[180px]" role="img" aria-label={`${scenario.score} out of 100`}>
                    <path d="M 22 92 A 68 68 0 0 1 158 92" fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="12" strokeLinecap="round" />
                    <path
                      d="M 22 92 A 68 68 0 0 1 158 92"
                      fill="none"
                      stroke={activeStyle.dot}
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={arcLen.toFixed(2)}
                      strokeDashoffset={arcOffset.toFixed(2)}
                      style={{
                        filter: `drop-shadow(0 0 8px ${activeStyle.dot}66)`,
                        transition: "stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1), stroke 350ms ease",
                      }}
                    />
                    <text x="90" y="79" textAnchor="middle" fill="#ffffff" className="tabular-nums text-[40px] font-semibold tracking-tight">
                      {scenario.score}
                    </text>
                    <text x="90" y="96" textAnchor="middle" fill={activeStyle.text} className="tabular-nums text-[11px] font-medium">
                      / 100 · {scenario.verdict}
                    </text>
                  </svg>
                </div>

                <div className="mt-3 space-y-2 text-left">
                  {scenario.factors.map((f) => {
                    const pct = Math.round((f.pts / f.max) * 100);
                    const c = pct >= 70 ? "#ef4444" : pct >= 40 ? "#f59e0b" : f.pts === 0 ? "#475569" : "#38bdf8";
                    return (
                      <div key={f.label}>
                        <div className="mb-0.5 flex items-center justify-between text-[10.5px]">
                          <span className="text-slate-400">{f.label}</span>
                          <span className="tabular-nums font-semibold text-slate-200">
                            {f.pts}/{f.max}
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full transition-all duration-500 ease-out"
                            style={{ width: `${pct}%`, background: c }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── LIVE MOVING MARQUEE STREAM ──────────────────────────────── */}
      <div className="br-marquee-wrap relative overflow-hidden border-y border-white/10 bg-[#050810]/85 py-3">
        <div className="br-marquee-track items-center gap-4">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => {
            const st = TIER_STYLE[item.tier];
            return (
              <div
                key={i}
                className="inline-flex shrink-0 items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-[12px]"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: st.dot }} />
                <span className="font-semibold text-white">{item.pr}</span>
                <span className="text-slate-400">{item.label}</span>
                <span
                  className="tabular-nums rounded border px-1.5 py-0.5 text-[10.5px] font-semibold"
                  style={{ background: st.bg, borderColor: st.border, color: st.text }}
                >
                  {item.score}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── COUNT-UP BENCHMARK STRIP ────────────────────────────────── */}
      <BenchmarkStats />

      {/* ── 3. WHY BLASTRADIUS? ─────────────────────────────────────── */}
      <div id="why">
        <WhyBlastRadiusSection />
      </div>

      {/* ── 4. WHAT BLASTRADIUS DETECTS ─────────────────────────────── */}
      <div id="detects">
        <WhatDetectsSection />
      </div>

      {/* ── 5. TRANSPARENT SCORING ENGINE ───────────────────────────── */}
      <section id="scoring" ref={weightsRef} className="relative mx-auto max-w-[1160px] px-5 py-20">
        <div className={`br-reveal mb-10 flex flex-wrap items-end justify-between gap-4 ${weightsInView ? "is-visible" : ""}`}>
          <div>
            <p className="text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
              Transparent Scoring Engine
            </p>
            <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-white sm:text-[34px]">
              Every score adds up to 100 — zero guesswork.
            </h2>
          </div>
          <p className="max-w-[390px] text-[14px] leading-relaxed text-slate-400">
            AI never picks the number. Six modular Python factors compute the exact risk score, protected by 3 hard guardrails.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.9fr]">
          {/* Animated horizontal factor weights */}
          <div className={`br-glass br-reveal rounded-[14px] p-6 ${weightsInView ? "is-visible" : ""}`}>
            <div className="space-y-5">
              {WEIGHTS_DATA.map((w, idx) => (
                <div key={w.name}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2">
                    <span className="text-[14px] font-semibold text-white">{w.name}</span>
                    <span className="tabular-nums text-[13px] font-semibold text-slate-300">
                      {w.max} pts
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-1000 ease-out"
                      style={{
                        width: weightsInView ? `${(w.max / 30) * 100}%` : "0%",
                        transitionDelay: `${idx * 90}ms`,
                        background: w.color,
                        boxShadow: `0 0 12px ${w.color}55`,
                      }}
                    />
                  </div>
                  <p className="mt-1 text-[12px] text-slate-400">{w.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 3 Hard Guardrail Cards */}
          <div className="flex flex-col gap-4">
            {[
              {
                badge: "Cap ≤ 15",
                title: "Docs & comment cap",
                desc: "Comment, log, or README-only PRs can never trigger false High Risk alarms regardless of diff size.",
                color: "#86efac",
                bg: "rgba(34,197,94,0.12)",
                border: "rgba(34,197,94,0.28)",
              },
              {
                badge: "Floor ≥ 66",
                title: "Public contract floor",
                desc: "Any breaking API rename or removed export is forced into High Risk so tiny breaking PRs never slip through.",
                color: "#fca5a5",
                bg: "rgba(239,68,68,0.12)",
                border: "rgba(239,68,68,0.28)",
              },
              {
                badge: "Floor ≥ 75",
                title: "Contract + zero tests",
                desc: "Breaking a public contract with zero test coverage immediately escalates to critical merge risk.",
                color: "#fcd34d",
                bg: "rgba(245,158,11,0.12)",
                border: "rgba(245,158,11,0.28)",
              },
            ].map((g, i) => (
              <div
                key={g.title}
                onMouseMove={handleSpotlightMove}
                className={`br-glass br-glass-hover br-spotlight br-reveal flex-1 rounded-[14px] p-5 ${weightsInView ? "is-visible" : ""} ${i === 1 ? "br-reveal-d1" : i === 2 ? "br-reveal-d2" : ""}`}
              >
                <span
                  className="inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{ color: g.color, background: g.bg, borderColor: g.border }}
                >
                  {g.badge}
                </span>
                <h3 className="mt-3 text-[15.5px] font-semibold text-white">{g.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">{g.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 6. HOW IT WORKS (4-STEP USER JOURNEY) ───────────────────── */}
      <div id="how-it-works">
        <HowItWorksSection />
      </div>

      {/* ── 7. ARCHITECTURE (PYTHON ANALYSIS PIPELINE) ──────────────── */}
      <section id="architecture" ref={stepsRef} className="relative mx-auto max-w-[1160px] px-5 pb-20">
        <div className={`br-reveal mb-8 flex flex-wrap items-end justify-between gap-4 ${stepsInView ? "is-visible" : ""}`}>
          <div>
            <p className="text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
              Architecture
            </p>
            <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-white">
              Built like an engineer, not a prompt wrapper.
            </h2>
          </div>
          <p className="max-w-[380px] text-[13.5px] text-slate-400">
            9 modular Python stages behind a single clean React dashboard.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              step: "01",
              icon: GitBranch,
              title: "Parse contracts & diffs",
              desc: "Reads paginated GitHub diffs line by line, separates logic from docs/tests, and detects public API renames, removed exports, and DB migrations.",
            },
            {
              step: "02",
              icon: Network,
              title: "Trace reverse blast radius",
              desc: "Builds a directed import graph with NetworkX and walks reverse dependencies (depth 1–3) to flag critical paths like Auth and Payments.",
            },
            {
              step: "03",
              icon: Gauge,
              title: "Score, test & route safely",
              desc: "Applies the 6-factor engine + 3 guardrails, recommends exact tests and non-author reviewers, and outputs a concrete rollout path.",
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

        {/* 9-Module Pipeline Strip */}
        <div className={`br-glass br-reveal mt-6 flex flex-wrap items-center justify-center gap-2 rounded-[12px] px-5 py-3.5 text-[11.5px] font-medium text-slate-300 ${stepsInView ? "is-visible" : ""}`}>
          {[
            "PR Fetcher",
            "Diff Parser",
            "Contract Detector",
            "Dependency Graph",
            "History Analyzer",
            "Risk Engine",
            "Test Recommender",
            "Reviewer Finder",
            "AI Explainer",
          ].map((mod, idx) => (
            <span key={mod} className="inline-flex items-center gap-2">
              <span className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-slate-200">
                {mod}
              </span>
              {idx < 8 && <span className="text-slate-600">→</span>}
            </span>
          ))}
        </div>
      </section>

      {/* ── 8. WHO IS IT FOR? ───────────────────────────────────────── */}
      <WhoIsItForSection />

      {/* ── 9. TRUST & TRANSPARENCY ─────────────────────────────────── */}
      <div id="trust">
        <TrustSection />
      </div>

      {/* ── 10. FREQUENTLY ASKED QUESTIONS ──────────────────────────── */}
      <div id="faq">
        <FaqSection />
      </div>

      {/* ── 11. FINAL CTA & UPGRADED FOOTER ─────────────────────────── */}
      <section ref={ctaRef} className="relative mx-auto max-w-[1160px] px-5 pb-16">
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
              Launch the #418 demo report instantly — zero login needed for public GitHub repositories.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onAnalyze("https://github.com/acme-pay/auth-service/pull/418")}
              className="group inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-white px-5 py-2.5 text-[14px] font-semibold text-slate-950 transition-colors hover:bg-slate-200"
            >
              <span>Launch #418 Demo</span>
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
                Pre-merge pull request risk analysis powered by deterministic Python scoring and reverse dependency graphs.
              </p>
            </div>

            <nav className="flex flex-wrap gap-x-6 gap-y-2 text-[12.5px] text-slate-300" aria-label="Footer navigation">
              <a href="#why" className="transition-colors hover:text-white">Why BlastRadius</a>
              <a href="#detects" className="transition-colors hover:text-white">Detections</a>
              <a href="#scoring" className="transition-colors hover:text-white">Scoring</a>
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
                JS/TS &amp; Python supported
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-sky-400" />
                PR URL + commit SHA caching
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5" />
              Benchmark metrics: seeded 100-PR JS/Python cohort (70/30 split)
            </span>
          </div>
        </footer>
      </section>
    </main>
  );
}
