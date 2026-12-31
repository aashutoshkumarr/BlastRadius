import { useState } from "react";
import {
  Activity,
  AlertCircle,
  Bug,
  ExternalLink,
  FileCode2,
  FileWarning,
  GitBranch,
  History as HistoryIcon,
  MessageSquare,
  Network,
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
    high: {
      bg: "rgba(239, 68, 68, 0.1)",
      border: "rgba(239, 68, 68, 0.34)",
      text: "#fca5a5",
      dot: "#ef4444",
    },
    medium: {
      bg: "rgba(245, 158, 11, 0.1)",
      border: "rgba(245, 158, 11, 0.34)",
      text: "#fcd34d",
      dot: "#f59e0b",
    },
    low: {
      bg: "rgba(34, 197, 94, 0.1)",
      border: "rgba(34, 197, 94, 0.34)",
      text: "#86efac",
      dot: "#22c55e",
    },
  };
  const tc = tierColors[report.tier] || tierColors.high;
  const hasContractAlert = Boolean(report.contract?.contract_break || report.contract?.db_schema_change);

  const shareUrl = `${window.location.origin}${window.location.pathname}?report=${report.report_id}`;
  const dependentCount =
    report.graphMetrics?.reachable_dependents ??
    Math.max(0, (report.nodes?.length || 1) - 1);
  const fileCount = report.changed_files?.length ?? report.diff_metrics?.files_changed ?? 0;
  const bugs60d = report.history?.bug_fixes_60d ?? 0;

  return (
    <main className="br-dark-stage relative min-h-[calc(100vh-56px)] overflow-x-clip px-5 pb-20 pt-7 text-slate-100">
      <div className="br-aurora-orb -top-24 left-[12%] h-[380px] w-[380px] bg-blue-600/20" aria-hidden="true" />
      <div className="br-aurora-orb br-aurora-orb-b top-[180px] right-[4%] h-[340px] w-[340px] bg-rose-600/15" aria-hidden="true" />
      <div className="br-grid-lines pointer-events-none absolute inset-x-0 top-0 h-[620px]" aria-hidden="true" />

      <div className="relative mx-auto max-w-[1240px]">
        {/* Top PR metadata + Share / Re-analyze / PR comment */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="min-w-0">
            <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: tc.dot }} />
              <span>{report.repo}</span>
              <span className="text-slate-500">{report.prNumber}</span>
            </div>
            <h1 className="text-[22px] font-semibold tracking-tight text-white sm:text-[26px]">
              {pick(report.title)}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-slate-400">
              <span className="font-medium text-slate-200">{report.author}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <GitBranch className="h-3.5 w-3.5 text-slate-400" />
                {report.base_branch || "main"}
              </span>
              <span>·</span>
              <span>{pick(report.surfaceSummary)}</span>
              {report.previous_score !== null && report.previous_score !== undefined && report.previous_score !== report.score && (
                <>
                  <span>·</span>
                  <span className="rounded border border-sky-400/35 bg-sky-500/15 px-2 py-0.5 text-[11.5px] font-semibold tabular-nums text-sky-300">
                    {report.previous_score} → {report.score}
                  </span>
                </>
              )}
              {report.cache_hit && (
                <>
                  <span>·</span>
                  <span className="rounded border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[11.5px] font-medium text-slate-300">
                    Cached ({String(report.head_sha || "").slice(0, 7)})
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCopy(shareUrl, "Report link copied")}
              className="br-glass inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white"
            >
              <Share2 className="h-3.5 w-3.5 text-slate-400" />
              {t.shareLink}
            </button>
            <button
              type="button"
              onClick={() => onReanalyze(report.url)}
              className="br-glass inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5 text-slate-400" />
              {t.reanalyze}
            </button>
            <button
              type="button"
              onClick={onOpenComment}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-[13px] font-semibold text-slate-950 transition-colors hover:bg-slate-200"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {t.prComment}
            </button>
          </div>
        </div>

        {/* Crisp 4-Card Executive Summary Strip */}
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { icon: Activity, label: "Risk Score", value: `${report.score} / 100`, color: tc.text },
            { icon: FileCode2, label: "Files Changed", value: `${fileCount}`, color: "#f8fafc" },
            { icon: Network, label: "Impacted Services", value: `${dependentCount}`, color: "#93c5fd" },
            { icon: Bug, label: "Bug Fixes (60d)", value: `${bugs60d}`, color: bugs60d >= 3 ? "#fca5a5" : "#fcd34d" },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="br-glass flex items-center gap-3 rounded-[12px] px-4 py-3.5">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-400">{stat.label}</div>
                  <div className="tabular-nums text-[18px] font-semibold" style={{ color: stat.color }}>
                    {stat.value}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Real 10-Step Pipeline Trace Strip */}
        <div className="br-glass mb-7 flex flex-wrap items-center gap-2 rounded-[10px] px-4 py-2.5 text-[11.5px] text-slate-300">
          <span className="mr-1 font-semibold tracking-wider text-sky-400 uppercase">Pipeline:</span>
          {[
            report.cache_hit ? "Cache Hit (URL + SHA)" : report.source === "demo" ? "Sample PR Fixture" : "GitHub API Fetch",
            "Diff & Contract",
            report.graph_cached ? "Graph (Cached)" : "Graph (NetworkX)",
            report.history?.history_unavailable ? "History (Unavailable)" : "History (60d)",
            "Risk Engine",
            report.ai_mode === "ai" ? "Gemini Summary" : "Rule Summary",
            report.storage_mode === "mongodb" ? "Saved (MongoDB)" : "Saved (Local JSON)",
          ].map((stage, i) => (
            <span key={stage} className="inline-flex items-center gap-2">
              <span className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 text-slate-200">
                {stage}
              </span>
              {i < 6 && <span className="text-slate-600">→</span>}
            </span>
          ))}
        </div>

        {/* Main 2-Column Workspace Layout */}
        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[1fr_348px]">
          {/* LEFT WIDE */}
          <div className="flex min-w-0 flex-col gap-6">
            {/* 1. Verdict Banner */}
            <div
              id="sec-verdict"
              className="scroll-mt-20 rounded-[14px] border px-5 py-4 backdrop-blur-md"
              style={{ background: tc.bg, borderColor: tc.border }}
            >
              <div className="flex items-center gap-2.5">
                <span className="br-live-dot h-2.5 w-2.5 rounded-full" style={{ background: tc.dot }} />
                <p className="text-[19px] font-semibold tracking-tight" style={{ color: tc.text }}>
                  {t.verdictPrefix[report.tier]}
                </p>
              </div>
              {hasContractAlert && (
                <div className="mt-3 flex items-center gap-2 border-t border-rose-500/25 pt-3 text-[13.5px] font-medium text-rose-200">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>
                    Contract break detected: <strong>{pick(report.contract.summary)}</strong> (minimum score 66)
                  </span>
                </div>
              )}
            </div>

            {/* 2. Summary + Recommended Rollout Path */}
            <section id="sec-summary" className="br-glass scroll-mt-20 space-y-4 rounded-[14px] p-5">
              <div>
                <h2 className="mb-1.5 text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
                  {t.reasonHeading}
                </h2>
                <p
                  className="max-w-[72ch] text-[15px] leading-[1.65] text-slate-200 [&_code]:rounded [&_code]:border [&_code]:border-white/15 [&_code]:bg-slate-950/70 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.88em] [&_code]:text-sky-200 [&_strong]:font-semibold [&_strong]:text-white"
                  dangerouslySetInnerHTML={{ __html: pick(report.reasonLead) }}
                />
              </div>

              {report.safe_path && (
                <div className="rounded-[10px] border border-white/10 bg-slate-950/60 px-4 py-3.5">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
                      {t.safePathHeading}
                    </span>
                    <span className="text-[11px] font-medium text-slate-400">
                      {report.ai_mode === "ai" ? "AI summary (validated)" : "Rule summary"}
                    </span>
                  </div>
                  <p
                    className="text-[13.5px] leading-relaxed text-slate-300 [&_code]:rounded [&_code]:border [&_code]:border-white/15 [&_code]:bg-white/5 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.88em] [&_code]:text-white"
                    dangerouslySetInnerHTML={{ __html: pick(report.safe_path) }}
                  />
                </div>
              )}
            </section>

            {/* 2b. Contract & Line-Level Evidence Proof */}
            <section id="sec-contract" className="br-glass scroll-mt-20 overflow-hidden rounded-[14px]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <FileWarning className="h-4 w-4" style={{ color: hasContractAlert ? "#fca5a5" : "#86efac" }} />
                  <h2 className="text-[15px] font-semibold text-white">Contract Evidence &amp; Proof</h2>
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
                  <div className="space-y-3">
                    {report.contract.evidence.slice(0, 4).map((ev, i) => (
                      <div key={i} className="overflow-hidden rounded-lg border border-white/10 bg-[#050810]">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950/80 px-3.5 py-2 text-[12px]">
                          <span className="font-mono text-slate-200">
                            {ev.file}
                            {ev.line ? <span className="text-sky-400">:{ev.line}</span> : null}
                          </span>
                          <span className="rounded border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-rose-300 uppercase">
                            {String(ev.kind || "break").replace(/_/g, " ")}
                          </span>
                        </div>
                        <div className="font-mono text-[11.5px] leading-[1.7]">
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
                    ))}
                  </div>
                ) : (
                  <p className="text-[13.5px] text-emerald-300">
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
                      {report.history.recent_bug_commits.slice(0, 4).map((c, idx) => (
                        <li
                          key={`${c.sha}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/50 px-3 py-2 text-[12.5px]"
                        >
                          <div className="min-w-0 flex-1 truncate text-slate-200">
                            <span className="mr-2 font-mono text-[11px] text-sky-400">
                              {String(c.sha || "").slice(0, 7)}
                            </span>
                            {c.message}
                          </div>
                          <span
                            className="shrink-0 rounded px-1.5 py-0.5 text-[10.5px] font-semibold uppercase"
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

            {/* 3. Impact Map */}
            {Array.isArray(report.nodes) && report.nodes.length > 0 && (
              <div id="sec-map" className="scroll-mt-20">
                <Graph
                  report={report}
                  selectedNodeId={selectedNodeId}
                  setSelectedNodeId={setSelectedNodeId}
                  t={t}
                />
                {report.graph_limitation && (
                  <p className="mt-2 px-1 text-[11.5px] text-slate-500">
                    Note: {pick(report.graph_limitation)}
                  </p>
                )}
              </div>
            )}

            {/* 4. What Could Break */}
            {Array.isArray(report.breaks) && report.breaks.length > 0 && (
              <div id="sec-breaks" className="scroll-mt-20">
                <Table breaks={report.breaks} t={t} onSelectNode={setSelectedNodeId} />
              </div>
            )}

            {/* 5. Changed Files List */}
            {Array.isArray(report.changed_files) && report.changed_files.length > 0 && (
              <section className="br-glass overflow-hidden rounded-[14px]">
                <div className="border-b border-white/10 px-5 py-3.5">
                  <h2 className="text-[15px] font-semibold text-white">{t.changedFilesHeading}</h2>
                </div>
                <ul className="divide-y divide-white/10">
                  {report.changed_files.map((f) => (
                    <li
                      key={f.filename}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-[13px] transition-colors hover:bg-white/[0.02]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-mono text-[12.5px] text-slate-200">{f.filename}</span>
                        {f.risky && (
                          <span className="shrink-0 rounded-full border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-medium text-rose-300">
                            {t.highestRiskBadge}
                          </span>
                        )}
                        {f.is_test && (
                          <span className="shrink-0 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-medium text-emerald-300">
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

            {/* 6. Feedback Bar */}
            <section className="br-glass flex flex-wrap items-center justify-between gap-3 rounded-[14px] px-5 py-4">
              <span className="text-[13.5px] font-medium text-slate-300">
                {feedback
                  ? "Thanks — saved to past results for future score calibration."
                  : "Was this risk report accurate?"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleFeedback(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition-colors"
                  style={{
                    borderColor: feedback === "correct" ? "rgba(34,197,94,0.5)" : "rgba(255,255,255,0.14)",
                    background: feedback === "correct" ? "rgba(34,197,94,0.16)" : "rgba(255,255,255,0.04)",
                    color: feedback === "correct" ? "#86efac" : "#e2e8f0",
                  }}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  Accurate
                </button>
                <button
                  type="button"
                  onClick={() => handleFeedback(false)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition-colors"
                  style={{
                    borderColor: feedback === "incorrect" ? "rgba(239,68,68,0.5)" : "rgba(255,255,255,0.14)",
                    background: feedback === "incorrect" ? "rgba(239,68,68,0.16)" : "rgba(255,255,255,0.04)",
                    color: feedback === "incorrect" ? "#fca5a5" : "#e2e8f0",
                  }}
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                  Inaccurate
                </button>
              </div>
            </section>
          </div>

          {/* RIGHT NARROW */}
          <aside className="flex flex-col gap-6 lg:sticky lg:top-20">
            <RiskMeter
              score={report.score}
              tier={report.tier}
              label={t.riskScoreLabel}
              previousScore={report.previous_score}
            />

            {/* Score breakdown — ALL 6 factors */}
            <section id="sec-breakdown" className="br-glass scroll-mt-20 rounded-[14px] p-5">
              <h2 className="mb-4 text-[14px] font-semibold text-white">{t.scoreWhyHeading}</h2>
              <div className="flex flex-col gap-4">
                {report.factors.map((f, idx) => {
                  const pct = f.normalized ?? Math.round((f.pts / f.max) * 100);
                  const barColor =
                    pct >= 70 ? "#ef4444" : pct >= 40 ? "#f59e0b" : f.pts === 0 ? "#475569" : "#38bdf8";
                  return (
                    <div key={idx}>
                      <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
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
                      <p className="mt-1 text-[11.5px] leading-snug text-slate-400">
                        {pick(f.note)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            <div id="sec-tests" className="scroll-mt-20">
              <TestList report={report} t={t} onCopy={onCopy} />
            </div>

            {Array.isArray(report.reviewers) && report.reviewers.length > 0 && (
              <section id="sec-reviewers" className="br-glass scroll-mt-20 rounded-[14px] p-5">
                <h2 className="mb-3.5 text-[14px] font-semibold text-white">{t.reviewerHeading}</h2>
                <div className="flex flex-col divide-y divide-white/10">
                  {report.reviewers.slice(0, 2).map((rev, idx) => (
                    <div key={rev.handle} className={idx > 0 ? "mt-4 pt-4" : ""}>
                      <div className="flex items-start gap-3">
                        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-sky-400/30 bg-sky-500/15 text-[12.5px] font-semibold text-sky-200">
                          {rev.initials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[14px] font-semibold text-white">{rev.name}</span>
                            {idx === 1 && (
                              <span className="text-[11px] text-slate-400">({t.backupLabel})</span>
                            )}
                          </div>
                          <div className="text-[12px] text-slate-400">{rev.handle}</div>
                          <p className="mt-1 text-[12.5px] leading-snug text-slate-300">{pick(rev.why)}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRequested((prev) => ({ ...prev, [rev.handle]: !prev[rev.handle] }))}
                        className="mt-3 w-full cursor-pointer rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition-colors"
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
          </aside>
        </div>
      </div>
    </main>
  );
}
