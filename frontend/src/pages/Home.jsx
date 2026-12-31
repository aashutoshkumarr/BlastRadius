import { useState } from "react";
import { ArrowRight, GitPullRequest, Layers, ShieldAlert, ShieldCheck, Activity, GitBranch, Network, Gauge } from "lucide-react";
import { pick } from "../i18n";

const PR_URL_RE = /^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+\/?$/i;

const PREVIEW_NODES = [
  { id: "payment", label: "Payment", sub: "checkout 500", x: 64, y: 42, tier: "high", impact: "Reads session.userId → receives undefined" },
  { id: "profile", label: "Profile", sub: "session error", x: 64, y: 184, tier: "high", impact: "Calls /users/undefined right after login" },
  { id: "mobile", label: "Mobile App", sub: "non-null crash", x: 356, y: 42, tier: "high", impact: "Older iOS/Android builds expect userId" },
  { id: "analytics", label: "Analytics", sub: "null metrics", x: 356, y: 118, tier: "medium", impact: "Drops attribution to anonymous" },
  { id: "notify", label: "Notify", sub: "unaffected", x: 356, y: 190, tier: "low", impact: "Reads email only — completely safe" },
];

const MINI_FACTORS = [
  { label: "Contract", value: "30/30", color: "#b91c1c" },
  { label: "Blast", value: "20/25", color: "#b91c1c" },
  { label: "Tests", value: "15/15", color: "#b91c1c" },
  { label: "History", value: "12/15", color: "#b91c1c" },
  { label: "Size", value: "2/10", color: "#6b7280" },
  { label: "Author", value: "5/5", color: "#b91c1c" },
];

export default function Home({ t, demos, onAnalyze, error }) {
  const [url, setUrl] = useState("https://github.com/acme-pay/auth-service/pull/418");
  const [localError, setLocalError] = useState("");
  const [hoveredNode, setHoveredNode] = useState(PREVIEW_NODES[0]);

  const fallbackDemos = [
    { id: "login-api", url: "https://github.com/acme-pay/auth-service/pull/418", prNumber: "#418", tier: "high", score: 84, title: "Small cleanup in login API response" },
    { id: "large-refactor", url: "https://github.com/acme-pay/payment-service/pull/421", prNumber: "#421", tier: "medium", score: 35, title: "Large refactor (with tests)" },
    { id: "safe-change", url: "https://github.com/acme-pay/auth-service/pull/425", prNumber: "#425", tier: "low", score: 12, title: "Small safe helper change" },
  ];

  const examples = demos.length > 0 ? demos : fallbackDemos;

  const tierMeta = {
    high: { dot: "#b91c1c", bg: "#fef2f2", border: "#fecaca", text: "#b91c1c", label: "High Risk" },
    medium: { dot: "#b45309", bg: "#fffbeb", border: "#fde68a", text: "#b45309", label: "Caution" },
    low: { dot: "#15803d", bg: "#f0fdf4", border: "#bbf7d0", text: "#15803d", label: "Safe" },
  };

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

  return (
    <main className="relative overflow-hidden bg-white">
      {/* Delicate architectural dot grid fading into pure white */}
      <div className="br-blueprint-grid pointer-events-none absolute inset-x-0 top-0 h-[560px]" aria-hidden="true" />

      {/* ── Hero Section ─────────────────────────────────────────────── */}
      <section className="relative mx-auto flex max-w-[1120px] flex-col items-center px-5 pb-14 pt-14 text-center sm:pt-20">
        <div className="br-fade-up inline-flex items-center gap-2 rounded-full border border-[#e5e7eb] bg-white px-3.5 py-1 text-[12px] font-medium text-[#374151]">
          <span className="br-live-dot h-1.5 w-1.5 rounded-full bg-[#b91c1c]" />
          <span>Deterministic Pre-Merge Risk Engine</span>
          <span className="text-[#d1d5db]">·</span>
          <span className="text-[#6b7280]">Python + NetworkX</span>
        </div>

        <h1 className="br-fade-up br-delay-1 mt-6 max-w-[700px] text-[38px] font-semibold leading-[1.09] tracking-[-0.035em] text-[#111827] sm:text-[54px]">
          {t.homeTitle}
        </h1>

        <p className="br-fade-up br-delay-2 mt-4 max-w-[560px] text-[16px] leading-[1.6] text-[#6b7280]">
          {t.homeSubtitle}
        </p>

        {/* Elevated Command-Style PR URL Bar */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="br-fade-up br-delay-2 mt-9 flex w-full max-w-[660px] flex-col gap-2.5 sm:flex-row sm:items-center sm:rounded-[12px] sm:border sm:border-[#d1d5db] sm:bg-white sm:p-1.5 sm:transition-colors sm:focus-within:border-[#1d4ed8]"
        >
          <div className="relative flex flex-1 items-center">
            <GitPullRequest className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#9ca3af]" />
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
              className="h-12 w-full min-w-0 flex-1 rounded-[10px] border border-[#d1d5db] bg-white pl-10 pr-4 text-[14px] text-[#111827] placeholder-[#6b7280] focus:border-[#1d4ed8] focus:outline-none sm:h-11 sm:rounded-none sm:border-0 sm:pr-2"
            />
          </div>
          <button
            type="submit"
            className="group inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[9px] bg-[#111827] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#1f2937] sm:h-11"
          >
            <span>{t.analyzeCta}</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </form>

        {shownError && (
          <p role="alert" className="mt-3 max-w-[600px] text-[13px] font-medium text-[#b91c1c]">
            {shownError}
          </p>
        )}

        {/* 3 Crisp Example PR Cards */}
        <div className="br-fade-up br-delay-3 mt-7 grid w-full max-w-[780px] grid-cols-1 gap-3 text-left sm:grid-cols-3">
          {examples.map((ex) => {
            const meta = tierMeta[ex.tier] || tierMeta.low;
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setLocalError("");
                  onAnalyze(ex.url);
                }}
                className="br-card-lift flex cursor-pointer flex-col justify-between gap-2 rounded-[10px] border border-[#e5e7eb] bg-white p-3.5 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#111827]">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.dot }} />
                    {ex.prNumber}
                  </span>
                  <span
                    className="tabular-nums rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                    style={{ background: meta.bg, borderColor: meta.border, color: meta.text }}
                  >
                    {ex.score ?? (ex.tier === "high" ? 84 : ex.tier === "medium" ? 35 : 12)} / 100
                  </span>
                </div>
                <span className="line-clamp-1 text-[12.5px] font-medium text-[#374151]">
                  {pick(ex.title)}
                </span>
              </button>
            );
          })}
        </div>

        {/* ── Interactive Live Console Preview ─────────────────────────── */}
        <div className="br-fade-up br-delay-4 mt-14 w-full overflow-hidden rounded-[14px] border border-[#e5e7eb] bg-white text-left">
          {/* Console chrome header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] bg-[#f6f8fa] px-4 py-2.5">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-[#e5e7eb]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#e5e7eb]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#e5e7eb]" />
              </div>
              <span className="text-[12px] font-medium text-[#374151]">
                acme-pay/auth-service <span className="text-[#9ca3af]">#418 · live preview</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => onAnalyze("https://github.com/acme-pay/auth-service/pull/418")}
              className="group inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-[#1d4ed8] hover:text-[#1e40af]"
            >
              <span>Open full interactive report</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>

          {/* 3-Pane Preview Body */}
          <div className="grid grid-cols-1 divide-y divide-[#e5e7eb] lg:grid-cols-[270px_1fr_240px] lg:divide-x lg:divide-y-0">
            {/* Pane 1: Diff & Contract Evidence */}
            <div className="flex flex-col justify-between bg-white p-4">
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wider text-[#6b7280] uppercase">
                    Contract diff
                  </span>
                  <span className="rounded border border-[#fecaca] bg-[#fef2f2] px-1.5 py-0.5 text-[10px] font-semibold text-[#b91c1c]">
                    Breaking
                  </span>
                </div>
                <p className="mb-2 truncate text-[12px] font-medium text-[#111827]">
                  src/auth/loginResponse.ts
                </p>
                <div className="overflow-hidden rounded-md border border-[#e5e7eb] bg-[#f9fafb] text-[11px] leading-[1.65]">
                  <div className="px-2.5 py-0.5 text-[#9ca3af]">41 · export function formatLogin()</div>
                  <div className="px-2.5 py-0.5 text-[#6b7280]">42 · &nbsp;&nbsp;return &#123; accessToken,</div>
                  <div className="bg-[#fef2f2] px-2.5 py-0.5 font-medium text-[#b91c1c]">
                    43 − &nbsp;&nbsp;userId: user.id,
                  </div>
                  <div className="bg-[#f0fdf4] px-2.5 py-0.5 font-medium text-[#15803d]">
                    43 + &nbsp;&nbsp;user_id: user.id,
                  </div>
                  <div className="px-2.5 py-0.5 text-[#6b7280]">44 · &nbsp;&nbsp;expiresIn: 3600 &#125;</div>
                </div>
              </div>

              <div className="mt-4 rounded-md border border-[#e5e7eb] bg-[#f6f8fa] p-2.5">
                <div className="text-[10.5px] font-semibold tracking-wide text-[#111827] uppercase">
                  Rollout path
                </div>
                <p className="mt-1 text-[11.5px] leading-snug text-[#374151]">
                  Emit both <code className="rounded border border-[#e5e7eb] bg-white px-1 text-[10.5px]">userId</code> &amp;{" "}
                  <code className="rounded border border-[#e5e7eb] bg-white px-1 text-[10.5px]">user_id</code> first, then remove old field.
                </p>
              </div>
            </div>

            {/* Pane 2: Animated Blast Radius Signal Graph */}
            <div className="relative flex flex-col justify-between bg-[#fafafa] p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-wider text-[#6b7280] uppercase">
                  Blast radius propagation
                </span>
                <span className="text-[11px] text-[#6b7280]">Hover nodes to inspect</span>
              </div>

              <svg viewBox="0 0 420 232" className="h-auto w-full select-none" role="img" aria-label="Animated dependency impact preview">
                <defs>
                  <pattern id="home-preview-dots" width="18" height="18" patternUnits="userSpaceOnUse">
                    <circle cx="1" cy="1" r="0.8" fill="#e5e7eb" />
                  </pattern>
                </defs>
                <rect width="420" height="232" fill="url(#home-preview-dots)" rx="6" />

                {/* Subtle radar pulse rings radiating from changed file */}
                <circle cx="210" cy="116" r="36" fill="none" stroke="#dc2626" strokeOpacity="0.28" strokeWidth="1" className="br-radar-ring" />
                <circle cx="210" cy="116" r="36" fill="none" stroke="#dc2626" strokeOpacity="0.22" strokeWidth="1" className="br-radar-ring br-radar-ring-delay" />

                {/* Edges with flowing signal pulses */}
                {PREVIEW_NODES.map((n) => {
                  const stroke = n.tier === "high" ? "#dc2626" : n.tier === "medium" ? "#d97706" : "#d1d5db";
                  const active = hoveredNode?.id === n.id;
                  return (
                    <path
                      key={n.id}
                      d={`M 210 116 L ${n.x} ${n.y}`}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={active ? 2.2 : 1.35}
                      strokeOpacity={active ? 0.95 : 0.65}
                      strokeDasharray={n.tier === "low" ? undefined : "5 4"}
                      className={n.tier === "low" ? undefined : "br-dash-flow"}
                    />
                  );
                })}

                {/* Core Changed File Node */}
                <rect x="150" y="92" width="120" height="48" rx="8" fill="#111827" />
                <text x="210" y="112" textAnchor="middle" fill="#9ca3af" className="text-[8.5px] font-semibold tracking-wider uppercase">
                  Changed File
                </text>
                <text x="210" y="128" textAnchor="middle" fill="#ffffff" className="text-[11px] font-semibold">
                  loginResponse.ts
                </text>

                {/* Dependent Nodes */}
                {PREVIEW_NODES.map((n) => {
                  const stroke = n.tier === "high" ? "#b91c1c" : n.tier === "medium" ? "#b45309" : "#d1d5db";
                  const active = hoveredNode?.id === n.id;
                  return (
                    <g
                      key={n.id}
                      onMouseEnter={() => setHoveredNode(n)}
                      onClick={() => onAnalyze("https://github.com/acme-pay/auth-service/pull/418")}
                      className="cursor-pointer"
                    >
                      {active && (
                        <rect x={n.x - 53} y={n.y - 25} width="106" height="50" rx="9" fill="none" stroke="#1d4ed8" strokeWidth="1.5" />
                      )}
                      <rect x={n.x - 50} y={n.y - 22} width="100" height="44" rx="7" fill="#ffffff" stroke={stroke} strokeWidth={active ? 1.8 : 1.25} />
                      <text x={n.x} y={n.y - 2} textAnchor="middle" fill="#111827" className="text-[11px] font-semibold">
                        {n.label}
                      </text>
                      <text x={n.x} y={n.y + 12} textAnchor="middle" fill={n.tier === "low" ? "#6b7280" : stroke} className="text-[9px] font-medium">
                        {n.sub}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Dynamic Hover Inspector Strip */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#e5e7eb] bg-white px-3 py-2 text-[11.5px]">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ background: tierMeta[hoveredNode.tier]?.dot || "#6b7280" }}
                  />
                  <span className="font-semibold text-[#111827]">{hoveredNode.label}:</span>
                  <span className="text-[#374151]">{hoveredNode.impact}</span>
                </div>
                <span className="text-[10.5px] font-medium uppercase text-[#6b7280]">
                  {tierMeta[hoveredNode.tier]?.label}
                </span>
              </div>
            </div>

            {/* Pane 3: Deterministic Score Gauge */}
            <div className="flex flex-col items-center justify-between bg-white p-4 text-center">
              <div className="w-full">
                <div className="mb-2 text-left text-[11px] font-semibold tracking-wider text-[#6b7280] uppercase">
                  Risk verdict
                </div>
                <svg viewBox="0 0 180 105" className="mx-auto w-full max-w-[180px]" role="img" aria-label="84 out of 100 High Risk">
                  <path d="M 22 92 A 68 68 0 0 1 158 92" fill="none" stroke="#e5e7eb" strokeWidth="12" strokeLinecap="round" />
                  <path d="M 22 92 A 68 68 0 0 1 149 58" fill="none" stroke="#b91c1c" strokeWidth="12" strokeLinecap="round" />
                  <text x="90" y="79" textAnchor="middle" fill="#111827" className="tabular-nums text-[40px] font-semibold tracking-tight">
                    84
                  </text>
                  <text x="90" y="96" textAnchor="middle" fill="#6b7280" className="tabular-nums text-[11px] font-medium">
                    / 100 · High Risk
                  </text>
                </svg>
              </div>

              <div className="mt-3 grid w-full grid-cols-2 gap-1.5 text-left">
                {MINI_FACTORS.map((f) => (
                  <div key={f.label} className="flex items-center justify-between rounded border border-[#e5e7eb] bg-[#f9fafb] px-2 py-1 text-[10.5px]">
                    <span className="text-[#6b7280]">{f.label}</span>
                    <span className="tabular-nums font-semibold" style={{ color: f.color }}>
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Verified Formula & Benchmark Strip ───────────────────────── */}
      <section className="border-y border-[#e5e7eb] bg-[#fafafa]">
        <div className="mx-auto grid max-w-[1120px] grid-cols-2 divide-y divide-[#e5e7eb] px-5 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {[
            { value: "6 Factors", label: "Deterministic 30/25/15/15/10/5 formula + 3 guardrails" },
            { value: "78.6%", label: "Bad-outcome PRs caught on unseen 30-PR holdout" },
            { value: "6.2%", label: "False alarm rate on unseen holdout PRs" },
            { value: "100%", label: "Safe-band holdout reliability (0 silent misses)" },
          ].map((stat) => (
            <div key={stat.value} className="px-4 py-7 text-center sm:px-6">
              <div className="tabular-nums text-[28px] font-semibold tracking-tight text-[#111827]">
                {stat.value}
              </div>
              <p className="mt-1 text-[12px] leading-snug text-[#6b7280]">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── 3-Step Architecture Flow ─────────────────────────────────── */}
      <section className="mx-auto max-w-[1120px] px-5 py-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11.5px] font-semibold tracking-wider text-[#6b7280] uppercase">
              How it works
            </p>
            <h2 className="mt-1.5 text-[24px] font-semibold tracking-tight text-[#111827]">
              Built like an engineer, not a prompt wrapper.
            </h2>
          </div>
          <p className="max-w-[380px] text-[13.5px] text-[#6b7280]">
            AI never decides the score — it only explains pre-computed facts with strict validation.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              step: "01",
              icon: GitBranch,
              title: "Parse contracts & diffs",
              desc: "Reads paginated GitHub diffs line by line, separates logic from docs/tests, and catches public API field renames, removed exports, and DB migrations.",
            },
            {
              step: "02",
              icon: Network,
              title: "Trace reverse blast radius",
              desc: "Builds a directed import graph with NetworkX and walks reverse dependencies (depth 1–3) to flag critical downstream services like Auth and Payments.",
            },
            {
              step: "03",
              icon: Gauge,
              title: "Score, test & route safely",
              desc: "Applies the 6-factor formula and 3 guardrails, recommends exact tests and non-author reviewers, and outputs a concrete rollout path.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="br-card-lift rounded-[12px] border border-[#e5e7eb] bg-white p-6"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="grid h-9 w-9 place-items-center rounded-lg border border-[#e5e7eb] bg-[#f6f8fa] text-[#111827]">
                    <Icon className="h-4.5 w-4.5" strokeWidth={1.8} />
                  </div>
                  <span className="tabular-nums text-[12px] font-semibold text-[#9ca3af]">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-[15.5px] font-semibold text-[#111827]">{item.title}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-[#6b7280]">{item.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Crisp minimal honesty footnote */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#e5e7eb] pt-6 text-[12px] text-[#6b7280]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#15803d]" />
              Public repos require zero sign-in
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-[#6b7280]" />
              JS/TS &amp; Python supported
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-[#6b7280]" />
              PR URL + commit SHA caching
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[#9ca3af]">
            <ShieldAlert className="h-3.5 w-3.5" />
            Benchmark metrics: seeded 100-PR JS/Python cohort (70/30 split)
          </span>
        </div>
      </section>
    </main>
  );
}
