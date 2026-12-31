import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileWarning,
  GitBranch,
  History as HistoryIcon,
  MessageSquare,
  RefreshCw,
  Share2,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { pick } from "../i18n";
import { submitFeedback } from "../services/api";
import RiskMeter from "../components/RiskMeter";
import Graph from "../components/Graph";
import Table from "../components/Table";
import TestList from "../components/TestList";

export default function Report({ report, t, onOpenComment, onCopy, onReanalyze }) {
  const [tab, setTab] = useState("overview"); // "overview" | "contracts" | "tests" | "pipeline"
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [requested, setRequested] = useState({});
  const [feedback, setFeedback] = useState(null);

  const handleFeedback = async (isAccurate) => {
    try {
      await submitFeedback(report.report_id, isAccurate);
      setFeedback(isAccurate ? "correct" : "incorrect");
    } catch {
      // Quietly ignore if offline
    }
  };

  const tierColors = {
    high: { dot: "#ef4444", text: "#fca5a5", accentBg: "rgba(239, 68, 68, 0.08)", accentBorder: "rgba(239, 68, 68, 0.28)" },
    medium: { dot: "#f59e0b", text: "#fcd34d", accentBg: "rgba(245, 158, 11, 0.08)", accentBorder: "rgba(245, 158, 11, 0.28)" },
    low: { dot: "#22c55e", text: "#86efac", accentBg: "rgba(34, 197, 94, 0.08)", accentBorder: "rgba(34, 197, 94, 0.28)" },
  };
  const tc = tierColors[report.tier] || tierColors.high;
  const hasContractAlert = Boolean(report.contract?.contract_break || report.contract?.db_schema_change);

  const shareUrl = `${window.location.origin}${window.location.pathname}?report=${report.report_id}`;
  const dependentCount =
    report.graphMetrics?.reachable_dependents ??
    Math.max(0, (report.nodes?.length || 1) - 1);
  const fileCount = report.diff_metrics?.files_changed ?? report.changed_files?.length ?? 0;
  const bugs60d = report.history?.bug_fixes_60d ?? 0;
  const breaksCount = report.breaks?.length || 0;
  const testsCount = report.tests?.length || 0;

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "contracts", label: "Contracts & Impact", count: hasContractAlert ? breaksCount || 1 : null },
    { id: "tests", label: "Tests & Reviewers", count: testsCount || null },
    { id: "pipeline", label: "Pipeline & Feedback" },
  ];

  const pipelineSteps = [
    { name: "PR Link Received", detail: `${report.repo} ${report.prNumber}`, status: "done" },
    {
      name: "Cache Check (URL + Commit SHA)",
      detail: report.cache_hit ? `Instant cache hit (${String(report.head_sha || "").slice(0, 7)})` : "Fresh analysis executed",
      status: "done",
    },
    {
      name: "PR Data Fetch",
      detail: report.source === "demo" ? "Sample PR fixture loaded" : "Fetched metadata, files & commits from GitHub API",
      status: "done",
    },
    {
      name: "Diff Parser & Contract Detector",
      detail: hasContractAlert ? `Detected: ${pick(report.contract.summary)}` : "No public API or schema breaks found",
      status: hasContractAlert ? "warn" : "done",
    },
    {
      name: "Dependency Graph & 60-Day History",
      detail: `${dependentCount} dependent(s) mapped${report.graph_cached ? " (cached)" : ""} · ${bugs60d} recent bug fix(es)`,
      status: "done",
    },
    {
      name: "Deterministic Risk Engine",
      detail: `Final score ${report.score}/100 (${report.verdict})`,
      status: "done",
    },
    {
      name: "Summary & Safe Rollout",
      detail: report.ai_mode === "ai" ? "Gemini AI summary (validated)" : "Deterministic rule-based summary",
      status: "done",
    },
    {
      name: "Persisted to Storage",
      detail: report.storage_mode === "mongodb" ? "Saved in MongoDB" : "Saved in Local JSON fallback",
      status: "done",
    },
  ];

  return (
    <main className="br-dark-stage relative min-h-[calc(100vh-56px)] overflow-x-clip px-6 pb-20 pt-8 text-slate-100">
      <div className="br-aurora-orb -top-24 left-[12%] h-[360px] w-[360px] bg-blue-600/18" aria-hidden="true" />
      <div className="br-aurora-orb br-aurora-orb-b top-[160px] right-[4%] h-[320px] w-[320px] bg-rose-600/14" aria-hidden="true" />

      <div className="relative mx-auto max-w-[1140px]">
        {/* ── 1. Clean PR Header Row ─────────────────────────────────── */}
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-slate-400">
              <span className="font-medium text-slate-200">{report.repo}</span>
              <span>{report.prNumber}</span>
              <span>·</span>
              <span>{report.author}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <GitBranch className="h-3.5 w-3.5" />
                {report.base_branch || "main"}
              </span>
              {report.cache_hit && (
                <span className="rounded bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-slate-300">
                  Cached
                </span>
              )}
            </div>
            <h1 className="mt-1.5 text-[24px] font-semibold tracking-tight text-white sm:text-[28px]">
              {pick(report.title)}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCopy(shareUrl, "Report link copied")}
              className="br-glass inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white"
            >
              <Share2 className="h-3.5 w-3.5 text-slate-400" />
              Share
            </button>
            <button
              type="button"
              onClick={() => onReanalyze(report.url)}
              className="br-glass inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5 text-slate-400" />
              Re-analyze
            </button>
            <button
              type="button"
              onClick={onOpenComment}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-slate-950 transition-colors hover:bg-slate-200"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              PR Comment
            </button>
          </div>
        </div>

        {/* ── 2. ONE Unified Hero Verdict + Risk Meter Card ──────────── */}
        <section
          className="br-glass mb-7 grid grid-cols-1 items-center gap-8 rounded-[18px] p-6 sm:p-8 lg:grid-cols-[1fr_290px]"
          style={{
            borderColor: tc.accentBorder,
            background: `linear-gradient(135deg, ${tc.accentBg} 0%, rgba(15, 23, 42, 0.72) 55%)`,
          }}
        >
          <div className="min-w-0 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: tc.dot }} />
              <h2 className="text-[20px] font-semibold tracking-tight sm:text-[22px]" style={{ color: tc.text }}>
                {t.verdictPrefix[report.tier]}
              </h2>
            </div>

            {hasContractAlert && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/12 px-3 py-1.5 text-[13px] font-medium text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>Contract break: {pick(report.contract.summary)}</span>
              </div>
            )}

            <p
              className="max-w-[66ch] text-[15px] leading-[1.65] text-slate-200 [&_code]:rounded [&_code]:border [&_code]:border-white/15 [&_code]:bg-slate-950/60 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.88em] [&_code]:text-white [&_strong]:font-semibold [&_strong]:text-white"
              dangerouslySetInnerHTML={{ __html: pick(report.reasonLead) }}
            />

            {report.safe_path && (
              <p
                className="border-l-2 border-emerald-400/50 pl-3.5 text-[13.5px] leading-relaxed text-slate-300 [&_code]:rounded [&_code]:border [&_code]:border-white/15 [&_code]:bg-white/5 [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.88em] [&_code]:text-white"
              >
                <span className="mr-1.5 font-semibold text-emerald-300">Safe rollout:</span>
                <span dangerouslySetInnerHTML={{ __html: pick(report.safe_path) }} />
              </p>
            )}

            {/* Quiet inline metrics row — no duplicate giant cards */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-[12.5px] text-slate-400">
              <span><strong className="font-semibold text-slate-100">{fileCount}</strong> {fileCount === 1 ? "file" : "files"} analyzed</span>
              <span><strong className="font-semibold text-slate-100">{dependentCount}</strong> impacted services</span>
              <span><strong className="font-semibold text-slate-100">{bugs60d}</strong> bug fixes (60d)</span>
              <span><strong className="font-semibold text-slate-100">{testsCount}</strong> recommended tests</span>
            </div>
          </div>

          <RiskMeter
            score={report.score}
            tier={report.tier}
            label={t.riskScoreLabel}
            previousScore={report.previous_score}
          />
        </section>

        {/* ── 3. Clean Horizontal Report Tabs ────────────────────────── */}
        <div className="mb-7 flex flex-wrap items-center gap-1 border-b border-white/10">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="relative inline-flex cursor-pointer items-center gap-2 px-4 py-3 text-[13.5px] font-medium transition-colors"
                style={{ color: active ? "#ffffff" : "#94a3b8" }}
              >
                <span>{item.label}</span>
                {item.count !== null && item.count !== undefined && (
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums"
                    style={{
                      background: active ? "rgba(56,189,248,0.18)" : "rgba(255,255,255,0.06)",
                      color: active ? "#7dd3fc" : "#94a3b8",
                    }}
                  >
                    {item.count}
                  </span>
                )}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-sky-400" />
                )}
              </button>
            );
          })}
        </div>

        {/* ── TAB 1: OVERVIEW (Impact Map + Clean Score Breakdown) ──── */}
        {tab === "overview" && (
          <div className="grid grid-cols-1 items-start gap-7 xl:grid-cols-[1fr_340px]">
            <div className="min-w-0">
              {Array.isArray(report.nodes) && report.nodes.length > 0 && (
                <>
                  <Graph
                    report={report}
                    selectedNodeId={selectedNodeId}
                    setSelectedNodeId={setSelectedNodeId}
                    t={t}
                  />
                  {report.graph_limitation && (
                    <p className="mt-2.5 text-[12px] text-slate-500">
                      Note: {pick(report.graph_limitation)}
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Clean 6-factor breakdown */}
            <section className="br-glass rounded-[14px] p-6">
              <div className="mb-5 flex items-baseline justify-between">
                <h3 className="text-[15px] font-semibold text-white">Score breakdown</h3>
                <span className="tabular-nums text-[12px] text-slate-400">{report.score} / 100</span>
              </div>
              <div className="space-y-5">
                {report.factors.map((f, idx) => {
                  const pct = f.normalized ?? Math.round((f.pts / f.max) * 100);
                  const barColor =
                    pct >= 70 ? "#ef4444" : pct >= 40 ? "#f59e0b" : f.pts === 0 ? "#334155" : "#38bdf8";
                  return (
                    <div key={idx}>
                      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
                        <span className="font-medium text-slate-200">{pick(f.name)}</span>
                        <span className="tabular-nums text-[12px] font-semibold text-slate-300">
                          {f.pts} / {f.max}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full transition-all duration-700 ease-out"
                          style={{ width: `${pct}%`, background: barColor }}
                        />
                      </div>
                      <p className="mt-1.5 text-[12px] leading-snug text-slate-400">
                        {pick(f.note)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ── TAB 2: CONTRACTS & IMPACT ─────────────────────────────── */}
        {tab === "contracts" && (
          <div className="space-y-6">
            <section className="br-glass overflow-hidden rounded-[14px]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-4">
                <div className="flex items-center gap-2">
                  <FileWarning className="h-4 w-4" style={{ color: hasContractAlert ? "#fca5a5" : "#86efac" }} />
                  <h3 className="text-[15px] font-semibold text-white">Contract Evidence &amp; Proof</h3>
                </div>
                {report.url && report.source !== "demo" && (
                  <a
                    href={`${report.url}/files`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-sky-400 hover:text-sky-300"
                  >
                    <span>Open GitHub Diff</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              <div className="space-y-4 p-5">
                {Array.isArray(report.contract?.evidence) && report.contract.evidence.length > 0 ? (
                  report.contract.evidence.slice(0, 6).map((ev, i) => (
                    <div key={i} className="overflow-hidden rounded-lg border border-white/10 bg-[#050810]">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950/80 px-3.5 py-2 text-[12px]">
                        <span className="font-mono text-slate-200">
                          {ev.file}
                          {ev.line ? <span className="text-sky-400">:{ev.line}</span> : null}
                        </span>
                        <span className="rounded bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-rose-300 uppercase">
                          {String(ev.kind || "break").replace(/_/g, " ")}
                        </span>
                      </div>
                      <div className="font-mono text-[12px] leading-[1.75]">
                        {ev.before && (
                          <div className="overflow-x-auto bg-rose-500/12 px-3.5 py-1 text-rose-300 whitespace-pre">
                            − {ev.before}
                          </div>
                        )}
                        {ev.after && (
                          <div className="overflow-x-auto bg-emerald-500/12 px-3.5 py-1 text-emerald-300 whitespace-pre">
                            + {ev.after}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-[14px] text-emerald-300">
                    No public API rename, removed export, or breaking DB migration detected in this diff.
                  </p>
                )}

                {Array.isArray(report.history?.recent_bug_commits) && report.history.recent_bug_commits.length > 0 && (
                  <div className="border-t border-white/10 pt-4">
                    <div className="mb-2.5 flex items-center gap-2 text-[12px] font-semibold tracking-wider text-slate-400 uppercase">
                      <HistoryIcon className="h-3.5 w-3.5 text-amber-400" />
                      <span>Recent 60-day bug commits</span>
                    </div>
                    <ul className="space-y-2">
                      {report.history.recent_bug_commits.slice(0, 5).map((c, idx) => (
                        <li
                          key={`${c.sha}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/50 px-3.5 py-2.5 text-[12.5px]"
                        >
                          <div className="min-w-0 flex-1 truncate text-slate-200">
                            <span className="mr-2 font-mono text-[11px] text-sky-400">
                              {String(c.sha || "").slice(0, 7)}
                            </span>
                            {c.message}
                          </div>
                          <span
                            className="shrink-0 rounded px-2 py-0.5 text-[10.5px] font-semibold uppercase"
                            style={{
                              background: c.kind === "revert" ? "rgba(239,68,68,0.16)" : "rgba(245,158,11,0.16)",
                              color: c.kind === "revert" ? "#fca5a5" : "#fcd34d",
                            }}
                          >
                            {c.kind || "fix"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>

            {Array.isArray(report.breaks) && report.breaks.length > 0 && (
              <Table
                breaks={report.breaks}
                t={t}
                onSelectNode={(id) => {
                  setSelectedNodeId(id);
                  setTab("overview");
                }}
              />
            )}

            {Array.isArray(report.changed_files) && report.changed_files.length > 0 && (
              <section className="br-glass overflow-hidden rounded-[14px]">
                <div className="border-b border-white/10 px-5 py-3.5">
                  <h3 className="text-[15px] font-semibold text-white">{t.changedFilesHeading}</h3>
                </div>
                <ul className="divide-y divide-white/10">
                  {report.changed_files.map((f) => (
                    <li
                      key={f.filename}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[13px] hover:bg-white/[0.02]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-mono text-[12.5px] text-slate-200">{f.filename}</span>
                        {f.risky && (
                          <span className="shrink-0 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-medium text-rose-300">
                            {t.highestRiskBadge}
                          </span>
                        )}
                        {f.is_test && (
                          <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-medium text-emerald-300">
                            Test
                          </span>
                        )}
                      </div>
                      <div className="tabular-nums font-mono text-[12px]">
                        <span className="font-medium text-emerald-400">+{f.additions}</span>
                        <span className="mx-1.5 text-slate-600">/</span>
                        <span className="font-medium text-rose-400">−{f.deletions}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {/* ── TAB 3: TESTS & REVIEWERS ──────────────────────────────── */}
        {tab === "tests" && (
          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[1.25fr_0.9fr]">
            <TestList report={report} t={t} onCopy={onCopy} />

            {Array.isArray(report.reviewers) && report.reviewers.length > 0 && (
              <section className="br-glass rounded-[14px] p-6">
                <h3 className="mb-4 text-[15px] font-semibold text-white">{t.reviewerHeading}</h3>
                <div className="flex flex-col divide-y divide-white/10">
                  {report.reviewers.slice(0, 2).map((rev, idx) => (
                    <div key={rev.handle} className={idx > 0 ? "mt-5 pt-5" : ""}>
                      <div className="flex items-start gap-3">
                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-sky-400/30 bg-sky-500/15 text-[13px] font-semibold text-sky-200">
                          {rev.initials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[14.5px] font-semibold text-white">{rev.name}</span>
                            {idx === 1 && (
                              <span className="text-[11px] text-slate-400">({t.backupLabel})</span>
                            )}
                          </div>
                          <div className="text-[12px] text-slate-400">{rev.handle}</div>
                          <p className="mt-1.5 text-[13px] leading-snug text-slate-300">{pick(rev.why)}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRequested((prev) => ({ ...prev, [rev.handle]: !prev[rev.handle] }))}
                        className="mt-4 w-full cursor-pointer rounded-lg border px-3 py-2 text-[13px] font-semibold transition-colors"
                        style={{
                          borderColor: requested[rev.handle]
                            ? "rgba(34,197,94,0.45)"
                            : idx === 0
                              ? "rgba(56,189,248,0.4)"
                              : "rgba(255,255,255,0.16)",
                          background: requested[rev.handle]
                            ? "rgba(34,197,94,0.16)"
                            : idx === 0
                              ? "rgba(59,130,246,0.9)"
                              : "rgba(255,255,255,0.05)",
                          color: requested[rev.handle] ? "#86efac" : "#ffffff",
                        }}
                      >
                        {requested[rev.handle] ? t.requestedBtn : t.requestBtn}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* ── TAB 4: PIPELINE & FEEDBACK ────────────────────────────── */}
        {tab === "pipeline" && (
          <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[1.35fr_0.85fr]">
            <section className="br-glass rounded-[14px] p-6">
              <h3 className="mb-5 text-[15px] font-semibold text-white">Analysis Pipeline Trace</h3>
              <ol className="space-y-4">
                {pipelineSteps.map((st, idx) => (
                  <li key={st.name} className="flex items-start gap-3.5">
                    <span
                      className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border"
                      style={{
                        borderColor: st.status === "warn" ? "rgba(239,68,68,0.4)" : "rgba(34,197,94,0.4)",
                        background: st.status === "warn" ? "rgba(239,68,68,0.14)" : "rgba(34,197,94,0.14)",
                        color: st.status === "warn" ? "#fca5a5" : "#4ade80",
                      }}
                    >
                      {st.status === "warn" ? (
                        <AlertCircle className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-white">
                        <span className="mr-2 tabular-nums text-slate-500">0{idx + 1}</span>
                        {st.name}
                      </div>
                      <p className="mt-0.5 text-[12.5px] text-slate-400">{st.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section className="br-glass rounded-[14px] p-6">
              <h3 className="text-[15px] font-semibold text-white">Was this report accurate?</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-400">
                Your feedback is saved to <code className="font-mono text-slate-300">past_results</code> to help calibrate future scoring weights.
              </p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => handleFeedback(true)}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-[13.5px] font-medium transition-colors"
                  style={{
                    borderColor: feedback === "correct" ? "rgba(34,197,94,0.5)" : "rgba(255,255,255,0.14)",
                    background: feedback === "correct" ? "rgba(34,197,94,0.16)" : "rgba(255,255,255,0.04)",
                    color: feedback === "correct" ? "#86efac" : "#e2e8f0",
                  }}
                >
                  <ThumbsUp className="h-4 w-4" />
                  Yes, accurate
                </button>
                <button
                  type="button"
                  onClick={() => handleFeedback(false)}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-[13.5px] font-medium transition-colors"
                  style={{
                    borderColor: feedback === "incorrect" ? "rgba(239,68,68,0.5)" : "rgba(255,255,255,0.14)",
                    background: feedback === "incorrect" ? "rgba(239,68,68,0.16)" : "rgba(255,255,255,0.04)",
                    color: feedback === "incorrect" ? "#fca5a5" : "#e2e8f0",
                  }}
                >
                  <ThumbsDown className="h-4 w-4" />
                  No, inaccurate
                </button>
              </div>
              {feedback && (
                <p className="mt-4 text-[12.5px] text-emerald-300">
                  Saved — thank you for the feedback.
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
