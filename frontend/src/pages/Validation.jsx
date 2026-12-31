import { useEffect, useState } from "react";
import { fetchValidation } from "../services/api";
import { pick } from "../i18n";

export default function Validation({ t, lang }) {
  const [threshold, setThreshold] = useState(66);
  const [data, setData] = useState(null);
  const [outcomeFilter, setOutcomeFilter] = useState("ALL");
  const [splitFilter, setSplitFilter] = useState("all");

  useEffect(() => {
    let active = true;
    fetchValidation(threshold).then((res) => active && setData(res));
    return () => {
      active = false;
    };
  }, [threshold]);

  if (!data) {
    return (
      <main className="mx-auto max-w-[1240px] px-5 py-16 text-center text-[14px] text-[#6b7280]">
        Running 100-PR validation...
      </main>
    );
  }

  const {
    metrics,
    confusion_matrix: cm,
    split_eval: splitEval,
    tier_breakdown: tiers,
    wins = [],
    mistakes = { missed_bugs: [], false_alarms: [] },
    tuning_log: tuningLog = [],
    limitation_note: limitNote,
    samples,
  } = data;

  const visible = samples.filter((s) => {
    const okOut = outcomeFilter === "ALL" || s.outcome === outcomeFilter;
    const okSplit = splitFilter === "all" || s.split === splitFilter;
    return okOut && okSplit;
  });

  const tierBar = { low: "#15803d", medium: "#b45309", high: "#b91c1c" };

  return (
    <main className="mx-auto flex max-w-[1240px] flex-col gap-7 px-5 pb-16 pt-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e5e7eb] pb-5">
        <div>
          <p className="mb-1 text-[11px] font-semibold tracking-wider text-[#6b7280] uppercase">
            Internal Demo Proof · 70 Train / 30 Holdout
          </p>
          <h1 className="text-[24px] font-semibold tracking-tight text-[#111827]">{t.proofTitle}</h1>
          <p className="mt-1 text-[14px] text-[#6b7280]">
            {lang === "hi"
              ? `${data.total_prs} band JS/Python PRs — 70 pe weight check, bache 30 unseen PRs pe parkha.`
              : `${data.total_prs} closed JS/Python PRs — tuned on 70, evaluated on 30 unseen holdout PRs.`}
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-md border border-[#e5e7eb] bg-[#f6f8fa] px-3.5 py-2">
          <label htmlFor="val-threshold" className="text-[12.5px] font-medium text-[#374151]">{t.thresholdLabel}</label>
          <input
            id="val-threshold"
            type="range"
            min="35"
            max="85"
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-28 cursor-pointer accent-[#1d4ed8]"
          />
          <span className="tabular-nums text-[13px] font-semibold text-[#111827]">≥ {threshold}</span>
        </div>
      </div>

      {/* The 3 Core Plain-Language Numbers */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="br-surface p-6">
          <div className="tabular-nums text-[40px] font-semibold tracking-tight text-[#111827]">
            {metrics.catch_rate_pct}%
          </div>
          <div className="mt-1 text-[14px] font-semibold text-[#111827]">
            {lang === "hi" ? "Khatra pakda kitni baar" : "Danger catch rate"}
          </div>
          <p className="mt-1 text-[12.5px] text-[#6b7280]">
            {cm.tp} / {data.total_actual_bugs}{" "}
            {lang === "hi" ? "bure anjaam wale PR pehle pakde" : "bad-outcome PRs flagged early"}
          </p>
          <div className="mt-3 border-t border-[#e5e7eb] pt-2 text-[11.5px] text-[#6b7280]">
            Train (70): <strong className="text-[#111827]">{splitEval.train.metrics.catch_rate_pct}%</strong> ·
            Holdout (30): <strong className="text-[#111827]">{splitEval.holdout.metrics.catch_rate_pct}%</strong>
          </div>
        </div>

        <div className="br-surface p-6">
          <div className="tabular-nums text-[40px] font-semibold tracking-tight text-[#111827]">
            {metrics.false_alarm_rate_pct}%
          </div>
          <div className="mt-1 text-[14px] font-semibold text-[#111827]">
            {lang === "hi" ? "Bina wajah daraya kitni baar" : "False alarm rate"}
          </div>
          <p className="mt-1 text-[12.5px] text-[#6b7280]">
            {cm.fp} / {cm.fp + cm.tn}{" "}
            {lang === "hi" ? "achhe PR ko High Risk bola" : "clean PRs flagged High Risk"}
          </p>
          <div className="mt-3 border-t border-[#e5e7eb] pt-2 text-[11.5px] text-[#6b7280]">
            Train (70): <strong className="text-[#111827]">{splitEval.train.metrics.false_alarm_rate_pct}%</strong> ·
            Holdout (30): <strong className="text-[#111827]">{splitEval.holdout.metrics.false_alarm_rate_pct}%</strong>
          </div>
        </div>

        <div className="br-surface p-6">
          <div className="tabular-nums text-[40px] font-semibold tracking-tight text-[#15803d]">
            {metrics.safe_reliability_pct}%
          </div>
          <div className="mt-1 text-[14px] font-semibold text-[#111827]">
            {lang === "hi" ? "Safe bola to sach me safe tha" : "Safe prediction reliability"}
          </div>
          <p className="mt-1 text-[12.5px] text-[#6b7280]">
            {splitEval.train.safe_clean + splitEval.holdout.safe_clean} / {splitEval.train.safe_total + splitEval.holdout.safe_total}{" "}
            {lang === "hi" ? "Safe PR sach me clean nikle" : "Safe-scored PRs stayed clean"}
          </p>
          <div className="mt-3 border-t border-[#e5e7eb] pt-2 text-[11.5px] text-[#6b7280]">
            Train (70): <strong className="text-[#111827]">{splitEval.train.metrics.safe_reliability_pct}%</strong> ·
            Holdout (30): <strong className="text-[#111827]">{splitEval.holdout.metrics.safe_reliability_pct}%</strong>
          </div>
        </div>
      </div>

      {/* Wins vs Honest Mistakes (Showing mistakes builds trust!) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="br-surface overflow-hidden">
          <div className="border-b border-[#e5e7eb] px-5 py-3.5">
            <h2 className="text-[15px] font-semibold text-[#111827]">
              {lang === "hi" ? "Sahi pakde (Pehle High Risk bola, sach me toota)" : "Caught early (Predicted High Risk, broke post-merge)"}
            </h2>
          </div>
          <ul className="divide-y divide-[#e5e7eb]">
            {wins.map((w) => (
              <li key={w.pr_id} className="flex items-start justify-between gap-3 px-5 py-3 text-[13px]">
                <div className="min-w-0">
                  <div className="font-medium text-[#111827]">{w.title}</div>
                  <div className="text-[11.5px] text-[#6b7280]">
                    {w.pr_id} · {w.repo} · {w.actual_outcome === "reverted" ? "Reverted" : "Bug fix"}
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-[#bbf7d0] bg-[#f0fdf4] px-2.5 py-0.5 tabular-nums text-[12px] font-semibold text-[#15803d]">
                  {w.score}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="br-surface overflow-hidden">
          <div className="border-b border-[#e5e7eb] px-5 py-3.5">
            <h2 className="text-[15px] font-semibold text-[#111827]">
              {lang === "hi" ? "Jahan galti hui (Imaandari se)" : "Honest mistakes (Where our score missed)"}
            </h2>
          </div>
          <ul className="divide-y divide-[#e5e7eb]">
            {mistakes.missed_bugs.map((m) => (
              <li key={m.pr_id} className="flex items-start justify-between gap-3 px-5 py-3 text-[13px]">
                <div className="min-w-0">
                  <div className="font-medium text-[#111827]">{m.title}</div>
                  <div className="text-[11.5px] text-[#b91c1c]">
                    {lang === "hi" ? "Chhoot gaya (FN)" : "Missed bug (FN)"} · {m.pr_id} · {m.repo}
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-[#fecaca] bg-[#fef2f2] px-2.5 py-0.5 tabular-nums text-[12px] font-semibold text-[#b91c1c]">
                  {m.score}
                </span>
              </li>
            ))}
            {mistakes.false_alarms.slice(0, 2).map((f) => (
              <li key={f.pr_id} className="flex items-start justify-between gap-3 px-5 py-3 text-[13px]">
                <div className="min-w-0">
                  <div className="font-medium text-[#111827]">{f.title}</div>
                  <div className="text-[11.5px] text-[#b45309]">
                    {lang === "hi" ? "False alarm (FP)" : "False alarm (FP)"} · {f.pr_id} · {f.repo}
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-[#fde68a] bg-[#fffbeb] px-2.5 py-0.5 tabular-nums text-[12px] font-semibold text-[#b45309]">
                  {f.score}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Tier Bug Rate + Weight Calibration Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="br-surface flex flex-col p-5">
          <h2 className="mb-1 text-[15px] font-semibold text-[#111827]">
            {lang === "hi" ? "Har tier me asli bug rate" : "Actual bug rate by tier"}
          </h2>
          <p className="mb-5 text-[12.5px] text-[#6b7280]">Formula: 30 / 25 / 15 / 15 / 10 / 5 + 3 guardrails</p>
          <div className="flex flex-1 flex-col justify-center gap-5">
            {tiers.map((tier) => (
              <div key={tier.tier}>
                <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                  <span className="font-medium text-[#111827]">{pick(tier.label, lang)}</span>
                  <span className="tabular-nums font-medium text-[#374151]">
                    {tier.bug_rate_pct}% ({tier.bugs_found}/{tier.total_prs})
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[#e5e7eb]">
                  <div className="h-full rounded-full" style={{ width: `${tier.bug_rate_pct}%`, background: tierBar[tier.tier] }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="br-surface p-5">
          <h2 className="mb-3 text-[15px] font-semibold text-[#111827]">
            {lang === "hi" ? "Weight kaise theek kiye" : "How weights were calibrated"}
          </h2>
          <div className="space-y-3">
            {tuningLog.map((item) => (
              <div key={item.step} className="rounded-lg border border-[#e5e7eb] bg-[#f6f8fa] p-3.5 text-[13px]">
                <div className="font-semibold text-[#111827]">{item.step}</div>
                <div className="mt-0.5 text-[#374151]">{pick(item.change, lang)}</div>
              </div>
            ))}
          </div>
          {limitNote && (
            <p className="mt-4 text-[12px] leading-relaxed text-[#6b7280]">
              {pick(limitNote, lang)}
            </p>
          )}
        </section>
      </div>

      {/* Full 100-PR Table with Split Filter */}
      <section className="br-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-[#111827]">
            100 Historical PRs (<code className="rounded border border-[#e5e7eb] bg-[#f6f8fa] px-1.5 py-0.5 text-[12px] font-medium">past_results</code>)
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-[#e5e7eb] bg-[#f6f8fa] p-0.5 text-[11.5px] font-medium">
              {[["all", "All 100"], ["train", "Train 70"], ["holdout", "Holdout 30"]].map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSplitFilter(id)}
                  className="cursor-pointer rounded px-2.5 py-1 transition-colors"
                  style={{
                    background: splitFilter === id ? "#ffffff" : "transparent",
                    color: splitFilter === id ? "#111827" : "#6b7280",
                    border: splitFilter === id ? "1px solid #e5e7eb" : "1px solid transparent",
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-md border border-[#e5e7eb] bg-[#f6f8fa] p-0.5 text-[11.5px] font-medium">
              {["ALL", "TP", "FP", "FN", "TN"].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setOutcomeFilter(f)}
                  className="cursor-pointer rounded px-2.5 py-1 transition-colors"
                  style={{
                    background: outcomeFilter === f ? "#ffffff" : "transparent",
                    color: outcomeFilter === f ? "#111827" : "#6b7280",
                    border: outcomeFilter === f ? "1px solid #e5e7eb" : "1px solid transparent",
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="max-h-[420px] overflow-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="sticky top-0 border-b border-[#e5e7eb] bg-[#f6f8fa] text-[12px] font-medium text-[#6b7280]">
              <tr>
                <th className="px-5 py-2.5">PR</th>
                <th className="px-5 py-2.5">Split</th>
                <th className="px-5 py-2.5">Lang</th>
                <th className="px-5 py-2.5">Title</th>
                <th className="px-5 py-2.5">Score</th>
                <th className="px-5 py-2.5">Outcome</th>
                <th className="px-5 py-2.5 text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {visible.map((row) => (
                <tr key={row.pr_id} className="hover:bg-[#f9fafb]">
                  <td className="px-5 py-2.5 font-medium text-[#111827] whitespace-nowrap">{row.pr_id}</td>
                  <td className="px-5 py-2.5 text-[11.5px] text-[#6b7280] uppercase">{row.split}</td>
                  <td className="px-5 py-2.5 text-[12px] text-[#6b7280]">{row.language}</td>
                  <td className="px-5 py-2.5 text-[#374151]">{row.title}</td>
                  <td className="px-5 py-2.5 tabular-nums font-semibold" style={{ color: tierBar[row.tier] }}>{row.score}</td>
                  <td className="px-5 py-2.5 text-[#374151] whitespace-nowrap">{row.actual_outcome}</td>
                  <td className="px-5 py-2.5 text-right font-medium text-[#111827]">{row.outcome}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
