import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileText,
  GitPullRequest,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { pick } from "../i18n";

const PR_URL_RE = /^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+\/?$/i;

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

export default function Dashboard({
  reports,
  health,
  onAnalyze,
  onOpenReport,
  onNavigate,
}) {
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");

  const total = reports.length;
  const highCount = reports.filter((r) => r.tier === "high").length;
  const cautionCount = reports.filter((r) => r.tier === "medium").length;
  const safeCount = reports.filter((r) => r.tier === "low").length;

  const tierBadge = {
    high: { bg: "rgba(239,68,68,0.14)", border: "rgba(239,68,68,0.34)", color: "#fca5a5", label: "High Risk" },
    medium: { bg: "rgba(245,158,11,0.14)", border: "rgba(245,158,11,0.34)", color: "#fcd34d", label: "Caution" },
    low: { bg: "rgba(34,197,94,0.14)", border: "rgba(34,197,94,0.34)", color: "#86efac", label: "Safe" },
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = url.trim();
    if (!cleaned) {
      setErr("Paste a GitHub PR link first.");
      return;
    }
    if (!PR_URL_RE.test(cleaned)) {
      setErr("Invalid GitHub PR URL. Expected: https://github.com/org/repo/pull/123");
      return;
    }
    setErr("");
    onAnalyze(cleaned);
  };

  const demoCards = [
    { label: "#418 · API field rename", score: "84", tier: "high", url: "https://github.com/acme-pay/auth-service/pull/418" },
    { label: "#421 · Large refactor", score: "35", tier: "medium", url: "https://github.com/acme-pay/payment-service/pull/421" },
    { label: "#425 · Safe helper fix", score: "12", tier: "low", url: "https://github.com/acme-pay/auth-service/pull/425" },
  ];

  return (
    <main className="br-dark-stage relative min-h-[calc(100vh-56px)] flex-1 overflow-x-clip px-5 pb-16 pt-7 text-slate-100">
      <div className="br-aurora-orb -top-20 left-[12%] h-[340px] w-[340px] bg-blue-600/20" aria-hidden="true" />
      <div className="br-aurora-orb br-aurora-orb-b top-[120px] right-[6%] h-[300px] w-[300px] bg-rose-600/14" aria-hidden="true" />
      <div className="br-grid-lines pointer-events-none absolute inset-x-0 top-0 h-[520px]" aria-hidden="true" />

      <div className="relative mx-auto max-w-[1060px] space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-sky-400 uppercase">Overview</p>
            <h1 className="mt-1 text-[26px] font-semibold tracking-tight text-white">Dashboard</h1>
            <p className="mt-1 text-[13.5px] text-slate-400">
              Monitor analyzed Pull Requests, high-risk alerts, and live engine status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("validation")}
            className="br-glass cursor-pointer rounded-lg px-3.5 py-2 text-[12.5px] font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white"
          >
            View 100-PR Validation →
          </button>
        </div>

        {/* 4 Live KPI Cards */}
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {[
            { icon: FileText, label: "Total Reports", value: total, color: "#f8fafc" },
            { icon: ShieldAlert, label: "High Risk", value: highCount, color: "#fca5a5" },
            { icon: AlertTriangle, label: "Caution", value: cautionCount, color: "#fcd34d" },
            { icon: CheckCircle2, label: "Safe to Merge", value: safeCount, color: "#86efac" },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="br-glass rounded-[14px] p-5">
                <div className="flex items-center justify-between text-slate-400">
                  <span className="text-[12px] font-medium">{stat.label}</span>
                  <Icon className="h-4 w-4" style={{ color: stat.color }} />
                </div>
                <div className="mt-2 tabular-nums text-[32px] font-semibold tracking-tight" style={{ color: stat.color }}>
                  {stat.value}
                </div>
              </div>
            );
          })}
        </div>

        {/* Quick Analyze Bar */}
        <section className="br-glass rounded-[14px] p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14.5px] font-semibold text-white">Quick PR Analysis</h2>
            <div className="flex flex-wrap gap-2">
              {demoCards.map((d) => (
                <button
                  key={d.url}
                  type="button"
                  onClick={() => onAnalyze(d.url)}
                  className="cursor-pointer rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11.5px] font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white"
                >
                  {d.label} <span className="ml-1 text-slate-500">({d.score})</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex flex-1 items-center">
              <GitPullRequest className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
              <input
                id="dashboard-pr-input"
                type="text"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (err) setErr("");
                }}
                placeholder="https://github.com/org/repo/pull/123"
                className="h-11 w-full rounded-lg border border-white/15 bg-slate-950/75 pl-10 pr-4 text-[13.5px] text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-500 to-sky-500 px-5 text-[13.5px] font-semibold text-white transition-all hover:brightness-110"
            >
              <span>Analyze PR</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
          {err && <p className="mt-2 text-[12.5px] font-medium text-rose-400">{err}</p>}
        </section>

        {/* Recent Reports Table */}
        <section className="br-glass overflow-hidden rounded-[14px]">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
            <h2 className="text-[15px] font-semibold text-white">Recent PR Reports</h2>
            <button
              type="button"
              onClick={() => onNavigate("reports")}
              className="cursor-pointer text-[12.5px] font-medium text-sky-400 hover:text-sky-300"
            >
              View all →
            </button>
          </div>

          {reports.length === 0 ? (
            <div className="px-5 py-12 text-center text-[13.5px] text-slate-400">
              No PR reports saved yet — analyze one above or click a sample PR.
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {reports.slice(0, 6).map((r) => {
                const tb = tierBadge[r.tier] || tierBadge.low;
                return (
                  <div
                    key={r.cache_key || r.url}
                    onClick={() => onOpenReport(r.report_id, r.url)}
                    className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] text-slate-400">
                        {r.repo} {r.prNumber} · {r.author} · {timeAgo(r.saved_at)}
                      </div>
                      <div className="mt-0.5 truncate text-[14.5px] font-semibold text-white">
                        {pick(r.title)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className="tabular-nums rounded-full border px-2.5 py-0.5 text-[12px] font-semibold"
                        style={{ background: tb.bg, borderColor: tb.border, color: tb.color }}
                      >
                        {r.score} / 100 · {tb.label}
                      </span>
                      <span className="text-[12.5px] font-medium text-sky-400">Open →</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* System Status Strip */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="br-glass flex items-center gap-3 rounded-[12px] px-4 py-3.5">
            <Database className="h-4.5 w-4.5 text-sky-300" />
            <div>
              <div className="text-[11px] text-slate-400">Storage &amp; Cache</div>
              <div className="text-[13px] font-semibold text-white">
                {health?.storage === "mongodb" ? "MongoDB Atlas" : "Local JSON Fallback"}
              </div>
            </div>
          </div>
          <div className="br-glass flex items-center gap-3 rounded-[12px] px-4 py-3.5">
            <Sparkles className="h-4.5 w-4.5 text-emerald-300" />
            <div>
              <div className="text-[11px] text-slate-400">Explanation Mode</div>
              <div className="text-[13px] font-semibold text-white">
                {health?.ai_mode === "ai" ? "Gemini AI (Validated)" : "Rule-based Summary"}
              </div>
            </div>
          </div>
          <div className="br-glass flex items-center gap-3 rounded-[12px] px-4 py-3.5">
            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400" />
            <div>
              <div className="text-[11px] text-slate-400">Graph Engine</div>
              <div className="text-[13px] font-semibold text-white">Python FastAPI + NetworkX</div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
