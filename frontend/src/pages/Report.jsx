import { useState } from "react";
import { AlertCircle, GitBranch, MessageSquare, RefreshCw, Share2, ThumbsDown, ThumbsUp } from "lucide-react";
import { pick } from "../i18n";
import { submitFeedback } from "../services/api";
import RiskMeter from "../components/RiskMeter";
import Graph from "../components/Graph";
import Table from "../components/Table";
import TestList from "../components/TestList";

export default function Report({ report, t, lang, onOpenComment, onCopy, onReanalyze }) {
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [requested, setRequested] = useState({});
  const [feedback, setFeedback] = useState(null); // "correct" | "incorrect" | null

  const handleFeedback = async (isAccurate) => {
    try {
      await submitFeedback(report.report_id, isAccurate);
      setFeedback(isAccurate ? "correct" : "incorrect");
    } catch {
      // Quietly ignore if offline
    }
  };

  const tierColors = {
    high: { bg: "#fef2f2", border: "#fecaca", text: "#b91c1c" },
    medium: { bg: "#fffbeb", border: "#fde68a", text: "#b45309" },
    low: { bg: "#f0fdf4", border: "#bbf7d0", text: "#15803d" },
  };
  const tc = tierColors[report.tier] || tierColors.high;
  const hasContractAlert = Boolean(report.contract?.contract_break || report.contract?.db_schema_change);

  const shareUrl = `${window.location.origin}${window.location.pathname}?report=${report.report_id}`;

  return (
    <main className="mx-auto max-w-[1240px] px-5 pb-16 pt-6">
      {/* Top PR metadata + Share / Re-analyze / PR comment */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] pb-4">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold tracking-tight text-[#111827]">
            {pick(report.title, lang)}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-[#6b7280]">
            <span className="font-medium text-[#374151]">{report.repo}</span>
            <span>{report.prNumber}</span>
            <span>·</span>
            <span>{report.author}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <GitBranch className="h-3.5 w-3.5" />
              {report.base_branch || "main"}
            </span>
            <span>·</span>
            <span>{pick(report.surfaceSummary, lang)}</span>
            {report.previous_score !== null && report.previous_score !== undefined && report.previous_score !== report.score && (
              <>
                <span>·</span>
                <span className="rounded border border-[#d1d5db] bg-white px-2 py-0.5 text-[11.5px] font-semibold tabular-nums text-[#111827]">
                  {report.previous_score} → {report.score}
                </span>
              </>
            )}
            {report.cache_hit && (
              <>
                <span>·</span>
                <span className="rounded border border-[#e5e7eb] bg-[#f6f8fa] px-2 py-0.5 text-[11.5px] font-medium text-[#374151]">
                  {lang === "hi" ? `Purani report (${String(report.head_sha || "").slice(0, 7)})` : `Cached (${String(report.head_sha || "").slice(0, 7)})`}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCopy(shareUrl, lang === "hi" ? "Report link copy ho gaya!" : "Report link copied!")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d1d5db] bg-white px-3 py-1.5 text-[13px] font-medium text-[#111827] transition-colors hover:bg-[#f6f8fa]"
          >
            <Share2 className="h-3.5 w-3.5 text-[#6b7280]" />
            {lang === "hi" ? "Share link" : "Share"}
          </button>
          <button
            type="button"
            onClick={() => onReanalyze(report.url)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d1d5db] bg-white px-3 py-1.5 text-[13px] font-medium text-[#111827] transition-colors hover:bg-[#f6f8fa]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#6b7280]" />
            {lang === "hi" ? "Dobara jaanch" : "Re-analyze"}
          </button>
          <button
            type="button"
            onClick={onOpenComment}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d1d5db] bg-white px-3 py-1.5 text-[13px] font-medium text-[#111827] transition-colors hover:bg-[#f6f8fa]"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[#6b7280]" />
            {t.prComment}
          </button>
        </div>
      </div>

      {/* Exact 2-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_340px]">
        {/* LEFT WIDE */}
        <div className="flex min-w-0 flex-col gap-7">
          {/* 1. Verdict Banner */}
          <div className="rounded-[10px] border px-5 py-4" style={{ background: tc.bg, borderColor: tc.border }}>
            <p className="text-[19px] font-semibold tracking-tight" style={{ color: tc.text }}>
              {t.verdictPrefix[report.tier]}
            </p>
            {hasContractAlert && (
              <div className="mt-2.5 flex items-center gap-2 border-t border-[#fecaca] pt-2.5 text-[13.5px] font-medium text-[#991b1b]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  {lang === "hi" ? "Contract Break pakda gaya: " : "Contract Break detected: "}
                  <strong>{pick(report.contract.summary, lang)}</strong>
                  {lang === "hi" ? " (score kam se kam 66)" : " (minimum score 66)"}
                </span>
              </div>
            )}
          </div>

          {/* 2. Wajah + Surakshit rasta */}
          <section className="space-y-4">
            <div>
              <h2 className="mb-2 text-[13px] font-semibold tracking-wide text-[#6b7280] uppercase">{t.reasonHeading}</h2>
              <p
                className="br-reason max-w-[72ch] text-[15.5px] leading-[1.65] text-[#374151]"
                dangerouslySetInnerHTML={{ __html: pick(report.reasonLead, lang) }}
              />
            </div>

            {report.safe_path && (
              <div className="rounded-[10px] border border-[#e5e7eb] bg-[#f6f8fa] px-4 py-3.5">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold tracking-wide text-[#111827] uppercase">
                    {lang === "hi" ? "Surakshit rasta" : "Safe rollout path"}
                  </span>
                  <span className="text-[11px] font-medium text-[#6b7280]">
                    {report.ai_mode === "ai" ? "AI summary" : "Rule summary"}
                  </span>
                </div>
                <p
                  className="br-reason text-[14px] leading-relaxed text-[#374151]"
                  dangerouslySetInnerHTML={{ __html: pick(report.safe_path, lang) }}
                />
              </div>
            )}
          </section>

          {/* 3. Asar ka naksha (pan + zoom + node details) */}
          {Array.isArray(report.nodes) && report.nodes.length > 0 && (
            <Graph
              report={report}
              selectedNodeId={selectedNodeId}
              setSelectedNodeId={setSelectedNodeId}
              t={t}
              lang={lang}
            />
          )}

          {/* 4. Kya toot sakta hai (sorted highest risk first) */}
          {Array.isArray(report.breaks) && report.breaks.length > 0 && (
            <Table breaks={report.breaks} t={t} lang={lang} onSelectNode={setSelectedNodeId} />
          )}

          {/* 5. Badli hui files list */}
          {Array.isArray(report.changed_files) && report.changed_files.length > 0 && (
            <section className="br-surface overflow-hidden">
              <div className="border-b border-[#e5e7eb] px-5 py-3.5">
                <h2 className="text-[15px] font-semibold text-[#111827]">
                  {lang === "hi" ? "Badli hui files" : "Changed files"}
                </h2>
              </div>
              <ul className="divide-y divide-[#e5e7eb]">
                {report.changed_files.map((f) => (
                  <li key={f.filename} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-[13px]">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-medium text-[#111827]">{f.filename}</span>
                      {f.risky && (
                        <span className="shrink-0 rounded-full border border-[#fecaca] bg-[#fef2f2] px-2 py-0.5 text-[10.5px] font-medium text-[#b91c1c]">
                          {lang === "hi" ? "Sabse khatarnak" : "Highest risk"}
                        </span>
                      )}
                      {f.is_test && (
                        <span className="shrink-0 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-2 py-0.5 text-[10.5px] font-medium text-[#15803d]">
                          Test
                        </span>
                      )}
                    </div>
                    <div className="tabular-nums text-[12px]">
                      <span className="font-medium text-[#15803d]">+{f.additions}</span>
                      <span className="mx-1 text-[#d1d5db]">/</span>
                      <span className="font-medium text-[#b91c1c]">−{f.deletions}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {/* 6. Sahi / Galat feedback bar (saved to MongoDB `past_results`) */}
          <section className="br-surface flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <span className="text-[13.5px] font-medium text-[#374151]">
              {feedback
                ? lang === "hi"
                  ? "Shukriya! Tumhara jawab save ho gaya — aage score behtar karne me kaam aayega."
                  : "Thanks! Saved to past results for future score calibration."
                : lang === "hi"
                  ? "Kya ye report sahi thi?"
                  : "Was this risk report accurate?"}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleFeedback(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12.5px] font-medium transition-colors"
                style={{
                  borderColor: feedback === "correct" ? "#bbf7d0" : "#d1d5db",
                  background: feedback === "correct" ? "#f0fdf4" : "#ffffff",
                  color: feedback === "correct" ? "#15803d" : "#111827",
                }}
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                {lang === "hi" ? "Ye sahi pakda" : "Accurate"}
              </button>
              <button
                type="button"
                onClick={() => handleFeedback(false)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12.5px] font-medium transition-colors"
                style={{
                  borderColor: feedback === "incorrect" ? "#fecaca" : "#d1d5db",
                  background: feedback === "incorrect" ? "#fef2f2" : "#ffffff",
                  color: feedback === "incorrect" ? "#b91c1c" : "#111827",
                }}
              >
                <ThumbsDown className="h-3.5 w-3.5" />
                {lang === "hi" ? "Ye galat hai" : "Inaccurate"}
              </button>
            </div>
          </section>
        </div>

        {/* RIGHT NARROW */}
        <aside className="flex flex-col gap-6 lg:sticky lg:top-20">
          <RiskMeter score={report.score} tier={report.tier} label={t.riskScoreLabel} />

          {/* Score kyu aaya — ALL 6 factors (including 0-pt!) with 1-line reason */}
          <section className="br-surface p-5">
            <h2 className="mb-4 text-[14px] font-semibold text-[#111827]">{t.scoreWhyHeading}</h2>
            <div className="flex flex-col gap-4">
              {report.factors.map((f, idx) => {
                const pct = f.normalized ?? Math.round((f.pts / f.max) * 100);
                const barColor = pct >= 70 ? "#b91c1c" : pct >= 40 ? "#b45309" : f.pts === 0 ? "#d1d5db" : "#6b7280";
                return (
                  <div key={idx}>
                    <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
                      <span className="font-medium text-[#111827]">{pick(f.name, lang)}</span>
                      <span className="tabular-nums text-[12px] font-semibold text-[#374151]">
                        {f.pts} / {f.max}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#e5e7eb]">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: barColor }} />
                    </div>
                    <p className="mt-1 text-[11.5px] text-[#6b7280]">
                      {pick(f.note, lang)}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <TestList report={report} t={t} lang={lang} onCopy={onCopy} />

          {Array.isArray(report.reviewers) && report.reviewers.length > 0 && (
            <section className="br-surface p-5">
              <h2 className="mb-3.5 text-[14px] font-semibold text-[#111827]">{t.reviewerHeading}</h2>
              <div className="flex flex-col divide-y divide-[#e5e7eb]">
                {report.reviewers.slice(0, 2).map((rev, idx) => (
                  <div key={rev.handle} className={idx > 0 ? "pt-4 mt-4" : ""}>
                    <div className="flex items-start gap-3">
                      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#111827] text-[12.5px] font-semibold text-white">
                        {rev.initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[14px] font-semibold text-[#111827]">{rev.name}</span>
                          {idx === 1 && (
                            <span className="text-[11px] text-[#6b7280]">({lang === "hi" ? "backup" : "backup"})</span>
                          )}
                        </div>
                        <div className="text-[12px] text-[#6b7280]">{rev.handle}</div>
                        <p className="mt-1 text-[12.5px] leading-snug text-[#374151]">{pick(rev.why, lang)}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRequested((prev) => ({ ...prev, [rev.handle]: !prev[rev.handle] }))}
                      className="mt-3 w-full cursor-pointer rounded-md border px-3 py-1.5 text-[12.5px] font-medium transition-colors"
                      style={{
                        borderColor: requested[rev.handle] ? "#bbf7d0" : idx === 0 ? "#1d4ed8" : "#d1d5db",
                        background: requested[rev.handle] ? "#f0fdf4" : idx === 0 ? "#1d4ed8" : "#ffffff",
                        color: requested[rev.handle] ? "#15803d" : idx === 0 ? "#ffffff" : "#111827",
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
    </main>
  );
}
