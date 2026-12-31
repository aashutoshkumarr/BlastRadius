import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, GitPullRequest } from "lucide-react";
import { fetchHistory } from "../services/api";
import { pick } from "../i18n";
import { useInView, useScrollProgress } from "../hooks/useScrollEffects";

const PR_URL_RE = /^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+\/?$/i;

const SCENARIOS = [
  {
    id: "login-api",
    url: "https://github.com/acme-pay/auth-service/pull/418",
    repo: "acme-pay/auth-service",
    pr: "#418",
    shortLabel: "Login API rename",
    score: 84,
    tier: "high",
    verdict: "High Risk",
    file: "src/auth/loginResponse.ts",
    diff: [
      { ln: "41", type: "ctx", text: "export function formatLogin(user, token) {" },
      { ln: "42", type: "ctx", text: "  return { accessToken: token," },
      { ln: "43", type: "del", text: "    userId: user.id," },
      { ln: "43", type: "add", text: "    user_id: user.id," },
      { ln: "44", type: "ctx", text: "    expiresIn: 3600 };" },
    ],
    summary: "Public field renamed from userId to user_id with zero tests updated.",
    coreLabel: "loginResponse.ts",
    nodes: [
      { id: "payment", label: "Payment", sub: "checkout 500", x: 74, y: 46, tier: "high", impact: "Reads session.userId — receives undefined." },
      { id: "profile", label: "Profile", sub: "blank state", x: 74, y: 182, tier: "high", impact: "Calls /users/undefined after login." },
      { id: "mobile", label: "Mobile App", sub: "parse error", x: 346, y: 46, tier: "high", impact: "Shipped builds expect non-null userId." },
      { id: "analytics", label: "Analytics", sub: "null metrics", x: 346, y: 114, tier: "medium", impact: "Drops user attribution to anonymous." },
      { id: "notify", label: "Notify", sub: "no impact", x: 346, y: 182, tier: "low", impact: "Reads email only — unaffected." },
    ],
    factors: [
      { label: "Contract break", pts: 30, max: 30 },
      { label: "Blast radius", pts: 20, max: 25 },
      { label: "Missing tests", pts: 15, max: 15 },
      { label: "Past bug history", pts: 12, max: 15 },
      { label: "Change size", pts: 2, max: 10 },
      { label: "Author familiarity", pts: 5, max: 5 },
    ],
  },
  {
    id: "large-refactor",
    url: "https://github.com/acme-pay/payment-service/pull/421",
    repo: "acme-pay/payment-service",
    pr: "#421",
    shortLabel: "Large refactor",
    score: 35,
    tier: "medium",
    verdict: "Caution",
    file: "src/gateway/retryPolicy.ts",
    diff: [
      { ln: "11", type: "ctx", text: "export function runWithRetry(fn, opts) {" },
      { ln: "12", type: "del", text: "  const wait = opts.backoff;" },
      { ln: "12", type: "add", text: "  const wait = computeJitterBackoff(opts);" },
      { ln: "13", type: "ctx", text: "  return sleep(wait).then(fn);" },
      { ln: "14", type: "ctx", text: "}" },
    ],
    summary: "800 logic lines refactored with tests updated and contracts intact.",
    coreLabel: "retryPolicy.ts",
    nodes: [
      { id: "gateway", label: "Gateway", sub: "watch p99", x: 74, y: 56, tier: "medium", impact: "Backoff timing shifted — confirm p99 latency." },
      { id: "webhook", label: "Webhooks", sub: "watch dedup", x: 74, y: 172, tier: "medium", impact: "Verify duplicate retry window." },
      { id: "orders", label: "Orders", sub: "no impact", x: 346, y: 68, tier: "low", impact: "Async polling absorbs retry timing." },
      { id: "receipts", label: "Receipts", sub: "no impact", x: 346, y: 162, tier: "low", impact: "Triggers only after settlement." },
    ],
    factors: [
      { label: "Contract break", pts: 0, max: 30 },
      { label: "Blast radius", pts: 15, max: 25 },
      { label: "Missing tests", pts: 2, max: 15 },
      { label: "Past bug history", pts: 8, max: 15 },
      { label: "Change size", pts: 10, max: 10 },
      { label: "Author familiarity", pts: 0, max: 5 },
    ],
  },
  {
    id: "safe-change",
    url: "https://github.com/acme-pay/auth-service/pull/425",
    repo: "acme-pay/auth-service",
    pr: "#425",
    shortLabel: "Safe helper",
    score: 12,
    tier: "low",
    verdict: "Safe",
    file: "src/utils/formatError.ts",
    diff: [
      { ln: "9", type: "ctx", text: "export function formatExpiry(sec) {" },
      { ln: "10", type: "del", text: "  return `${sec}s`;" },
      { ln: "10", type: "add", text: "  return `${Math.max(0, sec)}s`;" },
      { ln: "11", type: "ctx", text: "}" },
      { ln: "12", type: "ctx", text: "// +14 unit test lines added" },
    ],
    summary: "10 logic lines changed with matching unit tests. Ready to merge.",
    coreLabel: "formatError.ts",
    nodes: [
      { id: "logger", label: "Logger", sub: "no impact", x: 84, y: 114, tier: "low", impact: "Receives formatted display string." },
      { id: "banner", label: "Auth UI", sub: "no impact", x: 336, y: 114, tier: "low", impact: "Prevents negative expiry labels." },
    ],
    factors: [
      { label: "Contract break", pts: 0, max: 30 },
      { label: "Blast radius", pts: 4, max: 25 },
      { label: "Missing tests", pts: 0, max: 15 },
      { label: "Past bug history", pts: 4, max: 15 },
      { label: "Change size", pts: 2, max: 10 },
      { label: "Author familiarity", pts: 2, max: 5 },
    ],
  },
];

const MODEL_WEIGHTS = [
  { factor: "Contract break", max: "30", rule: "Public API rename or removed export = 30, DB migration = 24, config = 10" },
  { factor: "Blast radius", max: "25", rule: "Reverse dependency BFS (depth 1–3) weighted by critical paths" },
  { factor: "Missing tests", max: "15", rule: "Test-to-logic ratio (zero test lines = 15, strong coverage = 0–2)" },
  { factor: "Past bug history", max: "15", rule: "Bug fixes in past 60 days: 0→0, 1→4, 2→8, 3→12, 4+→15" },
  { factor: "Change size", max: "10", rule: "Executable logic lines only (excludes blanks and comments)" },
  { factor: "Author familiarity", max: "5", rule: "Prior commits by author on the changed file" },
];

const GUARDRAILS = [
  { rule: "Cap ≤ 15", title: "Docs & comments only", desc: "Prevents README, comment, or log edits from triggering false alarms." },
  { rule: "Floor ≥ 66", title: "Public contract break", desc: "Forces any breaking API rename or removed export into High Risk." },
  { rule: "Floor ≥ 75", title: "Contract break + 0 tests", desc: "Escalates unverified breaking changes immediately." },
];

const TIER_DOT = {
  high: "#ef4444",
  medium: "#f59e0b",
  low: "#22c55e",
};

const TIER_TEXT = {
  high: "#f87171",
  medium: "#fbbf24",
  low: "#4ade80",
};

function timeAgo(iso) {
  if (!iso) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const m = Math.floor(diffSec / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export default function Home({ t, onAnalyze, onOpenReport, error }) {
  const [url, setUrl] = useState("https://github.com/acme-pay/auth-service/pull/418");
  const [localError, setLocalError] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [selectedNodeId, setSelectedNodeId] = useState("payment");
  const [recentReports, setRecentReports] = useState([]);

  const { progress: scrollProgress } = useScrollProgress();
  const [recentRef, recentInView] = useInView({ threshold: 0.15 });
  const [specRef, specInView] = useInView({ threshold: 0.15 });

  useEffect(() => {
    let active = true;
    fetchHistory(6)
      .then((res) => {
        if (active && Array.isArray(res.reports)) {
          setRecentReports(res.reports);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const scenario = SCENARIOS[activeIdx];
  const selectedNode = scenario.nodes.find((n) => n.id === selectedNodeId) || scenario.nodes[0];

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
  const arcLen = Math.PI * 56;
  const arcOffset = arcLen * (1 - scenario.score / 100);

  return (
    <main className="br-workbench-bg relative min-h-screen overflow-x-clip text-[#fafafa]">
      {/* Thin quiet scroll indicator */}
      <div
        className="pointer-events-none fixed left-0 top-14 z-50 h-[1px] origin-left bg-[#e4e4e7]/70"
        style={{ width: "100%", transform: `scaleX(${scrollProgress})` }}
        aria-hidden="true"
      />

      {/* Barely-perceptible architectural grid */}
      <div className="br-subtle-grid pointer-events-none absolute inset-x-0 top-0 h-[520px]" aria-hidden="true" />

      <div className="relative mx-auto max-w-[1200px] px-5 pb-20 pt-14 sm:pt-18">
        {/* ── Minimal Hero Header ───────────────────────────────────── */}
        <section className="mx-auto max-w-[740px] text-center">
          <p className="br-fade-up text-[12px] font-medium tracking-wide text-[#a1a1aa] uppercase">
            Pre-Merge PR Risk Analysis
          </p>
          <h1 className="br-fade-up br-delay-1 mt-3 text-[36px] font-semibold leading-[1.1] tracking-[-0.035em] text-[#fafafa] sm:text-[52px]">
            {t.homeTitle}
          </h1>
          <p className="br-fade-up br-delay-2 mx-auto mt-4 max-w-[540px] text-[15.5px] leading-[1.6] text-[#a1a1aa]">
            Paste a GitHub Pull Request URL to detect breaking contract changes, trace reverse dependencies, and score merge risk deterministically.
          </p>

          {/* Clean Monochrome URL Input Bar */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="br-fade-up br-delay-2 mx-auto mt-8 flex w-full max-w-[640px] flex-col gap-2 sm:flex-row sm:items-center sm:rounded-[10px] sm:border sm:border-[#27272a] sm:bg-[#111113] sm:p-1.5 sm:focus-within:border-[#52525b]"
          >
            <div className="relative flex flex-1 items-center">
              <GitPullRequest className="pointer-events-none absolute left-3 h-4 w-4 text-[#71717a]" />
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
                className="h-11 w-full min-w-0 flex-1 rounded-[8px] border border-[#27272a] bg-[#111113] pl-9 pr-3 text-[13.5px] text-[#fafafa] placeholder-[#71717a] focus:border-[#52525b] focus:outline-none sm:h-10 sm:rounded-none sm:border-0 sm:bg-transparent"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[7px] bg-[#fafafa] px-5 text-[13.5px] font-medium text-[#09090b] transition-colors hover:bg-[#e4e4e7] sm:h-10"
            >
              <span>{t.analyzeCta}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>

          {shownError && (
            <p role="alert" className="mt-3 text-[13px] font-medium text-[#f87171]">
              {shownError}
            </p>
          )}
        </section>

        {/* ── Single Clean Interactive Workbench Panel ──────────────── */}
        <section className="br-fade-up br-delay-3 mt-14 overflow-hidden rounded-[12px] border border-[#27272a] bg-[#111113]">
          {/* Panel Tab Header (no traffic-light dots) */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272a] bg-[#0c0c0e] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1">
              {SCENARIOS.map((sc, i) => {
                const active = activeIdx === i;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setActiveIdx(i);
                      setSelectedNodeId(sc.nodes[0].id);
                    }}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-[6px] px-3 py-1.5 text-[12.5px] font-medium transition-colors"
                    style={{
                      background: active ? "#18181b" : "transparent",
                      color: active ? "#fafafa" : "#71717a",
                      border: active ? "1px solid #27272a" : "1px solid transparent",
                    }}
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: TIER_DOT[sc.tier] }} />
                    <span>{sc.pr}</span>
                    <span className="hidden text-[#a1a1aa] sm:inline">{sc.shortLabel}</span>
                    <span className="tabular-nums text-[11.5px] text-[#71717a]">{sc.score}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onAnalyze(scenario.url)}
              className="inline-flex cursor-pointer items-center gap-1 text-[12.5px] font-medium text-[#d4d4d8] transition-colors hover:text-white"
            >
              <span>Open full report</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 3-Column Precision Workbench Body */}
          <div className="grid grid-cols-1 divide-y divide-[#27272a] lg:grid-cols-[310px_1fr_256px] lg:divide-x lg:divide-y-0">
            {/* Column 1: Diff Snippet */}
            <div className="flex flex-col justify-between p-5">
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-medium text-[#a1a1aa]">Diff</span>
                  <span className="truncate font-mono text-[11px] text-[#71717a]">{scenario.file}</span>
                </div>
                <div className="overflow-hidden rounded-[8px] border border-[#27272a] bg-[#09090b] py-1.5 font-mono text-[11.5px] leading-[1.75]">
                  {scenario.diff.map((line, i) => (
                    <div
                      key={`${scenario.id}-${i}`}
                      className="truncate px-3"
                      style={{
                        background:
                          line.type === "del"
                            ? "rgba(239, 68, 68, 0.12)"
                            : line.type === "add"
                              ? "rgba(34, 197, 94, 0.10)"
                              : "transparent",
                        color:
                          line.type === "del"
                            ? "#fca5a5"
                            : line.type === "add"
                              ? "#86efac"
                              : "#71717a",
                      }}
                    >
                      <span className="mr-3 inline-block w-4 select-none text-[#3f3f46]">{line.ln}</span>
                      <span>{line.type === "del" ? "- " : line.type === "add" ? "+ " : "  "}</span>
                      {line.text}
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 border-t border-[#27272a] pt-4">
                <p className="text-[11.5px] font-medium text-[#71717a]">Summary</p>
                <p className="mt-1 text-[13px] leading-relaxed text-[#d4d4d8]">
                  {scenario.summary}
                </p>
              </div>
            </div>

            {/* Column 2: Clean Monochrome Dependency Graph */}
            <div className="flex flex-col justify-between bg-[#0c0c0e] p-5">
              <div className="mb-2 flex items-center justify-between text-[11.5px]">
                <span className="font-medium text-[#a1a1aa]">Reverse dependency impact</span>
                <span className="text-[#52525b]">Click a node to inspect</span>
              </div>

              <svg viewBox="0 0 420 228" className="h-auto w-full select-none" role="img" aria-label="Dependency impact graph">
                {scenario.nodes.map((n) => {
                  const isHigh = n.tier === "high";
                  const isSelected = selectedNode.id === n.id;
                  const stroke = isHigh ? "#ef4444" : n.tier === "medium" ? "#f59e0b" : "#3f3f46";
                  return (
                    <path
                      key={`${scenario.id}-e-${n.id}`}
                      d={`M 210 114 L ${n.x} ${n.y}`}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={isSelected ? 1.8 : 1.15}
                      strokeOpacity={isSelected ? 0.95 : isHigh ? 0.65 : 0.45}
                      strokeDasharray={isHigh ? "4 4" : undefined}
                      className={isHigh ? "br-dash-flow" : undefined}
                    />
                  );
                })}

                {/* Core Changed File */}
                <rect x="148" y="90" width="124" height="48" rx="8" fill="#18181b" stroke="#52525b" strokeWidth="1.25" />
                <text x="210" y="109" textAnchor="middle" fill="#a1a1aa" className="text-[9px] font-medium uppercase tracking-wider">
                  Changed
                </text>
                <text x="210" y="126" textAnchor="middle" fill="#fafafa" className="text-[11px] font-semibold">
                  {scenario.coreLabel}
                </text>

                {/* Dependent Nodes */}
                {scenario.nodes.map((n) => {
                  const isSelected = selectedNode.id === n.id;
                  const dot = TIER_DOT[n.tier];
                  return (
                    <g
                      key={`${scenario.id}-n-${n.id}`}
                      onClick={() => setSelectedNodeId(n.id)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={n.x - 52}
                        y={n.y - 22}
                        width="104"
                        height="44"
                        rx="7"
                        fill={isSelected ? "#18181b" : "#111113"}
                        stroke={isSelected ? "#e4e4e7" : "#27272a"}
                        strokeWidth={isSelected ? 1.5 : 1}
                      />
                      <circle cx={n.x - 36} cy={n.y - 3} r="2.6" fill={dot} />
                      <text x={n.x - 28} y={n.y + 1} fill="#fafafa" className="text-[11px] font-medium">
                        {n.label}
                      </text>
                      <text x={n.x} y={n.y + 14} textAnchor="middle" fill="#71717a" className="text-[9.5px]">
                        {n.sub}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="mt-2 flex items-center justify-between gap-3 rounded-[7px] border border-[#27272a] bg-[#111113] px-3 py-2 text-[12px]">
                <div className="min-w-0 truncate">
                  <span className="font-medium text-[#fafafa]">{selectedNode.label}</span>
                  <span className="mx-1.5 text-[#52525b]">·</span>
                  <span className="text-[#a1a1aa]">{selectedNode.impact}</span>
                </div>
                <span className="shrink-0 text-[11px] font-medium" style={{ color: TIER_TEXT[selectedNode.tier] }}>
                  {selectedNode.tier === "high" ? "High" : selectedNode.tier === "medium" ? "Caution" : "Safe"}
                </span>
              </div>
            </div>

            {/* Column 3: Monochrome Score Gauge + Clean Breakdown */}
            <div className="flex flex-col justify-between p-5">
              <div>
                <span className="text-[11.5px] font-medium text-[#a1a1aa]">Risk score</span>
                <svg viewBox="0 0 160 90" className="mx-auto mt-1 w-full max-w-[160px]" role="img" aria-label={`${scenario.score} out of 100`}>
                  <path d="M 24 78 A 56 56 0 0 1 136 78" fill="none" stroke="#27272a" strokeWidth="9" strokeLinecap="round" />
                  <path
                    d="M 24 78 A 56 56 0 0 1 136 78"
                    fill="none"
                    stroke={TIER_DOT[scenario.tier]}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={arcLen.toFixed(2)}
                    strokeDashoffset={arcOffset.toFixed(2)}
                    style={{ transition: "stroke-dashoffset 550ms cubic-bezier(0.22, 1, 0.36, 1), stroke 250ms ease" }}
                  />
                  <text x="80" y="68" textAnchor="middle" fill="#fafafa" className="tabular-nums text-[34px] font-semibold tracking-tight">
                    {scenario.score}
                  </text>
                  <text x="80" y="84" textAnchor="middle" fill="#71717a" className="tabular-nums text-[10.5px] font-medium">
                    / 100 · {scenario.verdict}
                  </text>
                </svg>
              </div>

              <div className="mt-4 space-y-2.5 border-t border-[#27272a] pt-4">
                {scenario.factors.map((f) => {
                  const pct = Math.round((f.pts / f.max) * 100);
                  return (
                    <div key={f.label}>
                      <div className="mb-1 flex items-center justify-between text-[11.5px]">
                        <span className="text-[#a1a1aa]">{f.label}</span>
                        <span className="tabular-nums font-medium text-[#e4e4e7]">
                          {f.pts}/{f.max}
                        </span>
                      </div>
                      <div className="h-[3px] overflow-hidden rounded-full bg-[#27272a]">
                        <div
                          className="h-full rounded-full transition-all duration-500 ease-out"
                          style={{
                            width: `${pct}%`,
                            background: f.pts === 0 ? "#3f3f46" : pct >= 70 && scenario.tier === "high" ? "#ef4444" : "#d4d4d8",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ── Live Recent Analyses Table (Real Backend Data) ────────── */}
        <section
          ref={recentRef}
          className={`br-reveal mt-16 ${recentInView ? "is-visible" : ""}`}
        >
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-[16px] font-semibold tracking-tight text-[#fafafa]">
              Recent analyses
            </h2>
            <span className="text-[12px] text-[#71717a]">
              {recentReports.length > 0 ? `${recentReports.length} saved reports` : "Example Pull Requests"}
            </span>
          </div>

          <div className="overflow-hidden rounded-[10px] border border-[#27272a] bg-[#111113]">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="border-b border-[#27272a] bg-[#0c0c0e] text-[11.5px] font-medium text-[#71717a]">
                <tr>
                  <th className="px-4 py-2.5">Pull Request</th>
                  <th className="hidden px-4 py-2.5 sm:table-cell">Repository</th>
                  <th className="hidden px-4 py-2.5 md:table-cell">When</th>
                  <th className="px-4 py-2.5 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272a]">
                {(recentReports.length > 0
                  ? recentReports
                  : SCENARIOS.map((s) => ({
                      report_id: null,
                      url: s.url,
                      prNumber: s.pr,
                      repo: s.repo,
                      title: s.shortLabel,
                      score: s.score,
                      tier: s.tier,
                      saved_at: null,
                    }))
                ).map((row) => (
                  <tr
                    key={row.cache_key || row.url}
                    onClick={() => {
                      if (row.report_id && onOpenReport) {
                        onOpenReport(row.report_id, row.url);
                      } else {
                        onAnalyze(row.url);
                      }
                    }}
                    className="cursor-pointer transition-colors hover:bg-[#18181b]"
                  >
                    <td className="px-4 py-3 font-medium text-[#fafafa]">
                      <span className="mr-2 tabular-nums text-[#71717a]">{row.prNumber}</span>
                      {pick(row.title)}
                    </td>
                    <td className="hidden px-4 py-3 text-[#a1a1aa] sm:table-cell">{row.repo}</td>
                    <td className="hidden px-4 py-3 text-[#71717a] md:table-cell">
                      {row.saved_at ? timeAgo(row.saved_at) : "Demo"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#fafafa]">
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: TIER_DOT[row.tier] || "#71717a" }} />
                        {row.score}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ── Clean Monochrome Scoring Spec (Table + Guardrails) ────── */}
        <section
          ref={specRef}
          className={`br-reveal mt-16 grid grid-cols-1 gap-8 border-t border-[#27272a] pt-14 lg:grid-cols-[1.4fr_0.9fr] ${specInView ? "is-visible" : ""}`}
        >
          <div>
            <h2 className="text-[16px] font-semibold tracking-tight text-[#fafafa]">
              Deterministic risk model
            </h2>
            <p className="mt-1.5 text-[13.5px] text-[#a1a1aa]">
              Scores are computed purely by six weighted Python modules summing to 100. Validated on 100 closed JS/Python PRs (70/30 split) — 78.6% holdout catch rate, 6.2% false alarms.
            </p>

            <div className="mt-5 overflow-hidden rounded-[10px] border border-[#27272a] bg-[#111113]">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead className="border-b border-[#27272a] bg-[#0c0c0e] text-[11.5px] font-medium text-[#71717a]">
                  <tr>
                    <th className="px-4 py-2.5">Factor</th>
                    <th className="px-4 py-2.5">Rule</th>
                    <th className="px-4 py-2.5 text-right">Max</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272a]">
                  {MODEL_WEIGHTS.map((w) => (
                    <tr key={w.factor}>
                      <td className="px-4 py-2.5 font-medium whitespace-nowrap text-[#fafafa]">{w.factor}</td>
                      <td className="px-4 py-2.5 text-[#a1a1aa]">{w.rule}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-medium text-[#e4e4e7]">{w.max}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h2 className="text-[16px] font-semibold tracking-tight text-[#fafafa]">
              Hard guardrails
            </h2>
            <p className="mt-1.5 text-[13.5px] text-[#a1a1aa]">
              Applied after summing weights to eliminate obvious false positives and silent misses.
            </p>

            <div className="mt-5 divide-y divide-[#27272a] overflow-hidden rounded-[10px] border border-[#27272a] bg-[#111113]">
              {GUARDRAILS.map((g) => (
                <div key={g.title} className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-medium text-[#fafafa]">{g.title}</span>
                    <span className="tabular-nums rounded border border-[#27272a] bg-[#18181b] px-2 py-0.5 text-[11px] font-medium text-[#d4d4d8]">
                      {g.rule}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#71717a]">{g.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Minimal Footer */}
        <footer className="mt-16 flex flex-wrap items-center justify-between gap-3 border-t border-[#27272a] pt-6 text-[12px] text-[#71717a]">
          <span>BlastRadius — Pre-merge PR risk analysis for JavaScript/TypeScript &amp; Python.</span>
          <span>Public repos require zero sign-in · Cached by PR URL + commit SHA</span>
        </footer>
      </div>
    </main>
  );
}
