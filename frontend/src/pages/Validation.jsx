import { useEffect, useState } from "react";
import { fetchValidation } from "../services/api";
import { pick } from "../i18n";

export default function Validation({ t }) {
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
      <main className="br-dark-stage min-h-[calc(100vh-56px)] px-5 py-20 text-center text-[14px] text-slate-400">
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

  const tierBar = { low: "#22c55e", medium: "#f59e0b", high: "#ef4444" };

  return (
    <main className="br-dark-stage relative min-h-[calc(100vh-56px)] overflow-x-clip px-5 pb-20 pt-8 text-slate-100">
      <div className="br-aurora-orb -top-20 left-[14%] h-[360px] w-[360px] bg-blue-600/20" aria-hidden="true" />
      <div className="br-grid-lines pointer-events-none absolute inset-x-0 top-0 h-[560px]" aria-hidden="true" />

      <div className="relative mx-auto flex max-w-[1240px] flex-col gap-7">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="mb-1 text-[11px] font-semibold tracking-wider text-sky-400 uppercase">
              Benchmark Evaluation · 70 Train / 30 Holdout
            </p>
            <h1 className="text-[26px] font-semibold tracking-tight text-white">{t.proofTitle}</h1>
            <p className="mt-1 text-[14px] text-slate-400">
              {data.total_prs} closed JS/Python PRs — tuned on 70, evaluated on 30 unseen holdout PRs.
            </p>
          </div>

          <div className="br-glass flex items-center gap-3 rounded-lg px-3.5 py-2">
            <label htmlFor="val-threshold" className="text-[12.5px] font-medium text-slate-300">{t.thresholdLabel}</label>
            <input
              id="val-threshold"
              type="range"
              min="35"
              max="85"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-28 cursor-pointer accent-sky-400"
            />
            <span className="tabular-nums text-[13px] font-semibold text-white">≥ {threshold}</span>
          </div>
        </div>

        {/* The 3 Core Metrics */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="br-glass rounded-[14px] p-6">
            <div className="tabular-nums text-[40px] font-semibold tracking-tight text-white">
              {metrics.catch_rate_pct}%
            </div>
            <div className="mt-1 text-[14px] font-semibold text-slate-100">Danger catch rate (recall)</div>
            <p className="mt-1 text-[12.5px] text-slate-400">
              {cm.tp} / {data.total_actual_bugs} bad-outcome PRs flagged early
            </p>
            <div className="mt-3 border-t border-white/10 pt-2 text-[11.5px] text-slate-400">
              Train (70): <strong className="text-white">{splitEval.train.metrics.catch_rate_pct}%</strong> ·
              Holdout (30): <strong className="text-white">{splitEval.holdout.metrics.catch_rate_pct}%</strong>
            </div>
          </div>

          <div className="br-glass rounded-[14px] p-6">
            <div className="tabular-nums text-[40px] font-semibold tracking-tight text-sky-300">
              {metrics.false_alarm_rate_pct}%
            </div>
            <div className="mt-1 text-[14px] font-semibold text-slate-100">False alarm rate</div>
            <p className="mt-1 text-[12.5px] text-slate-400">
              {cm.fp} / {cm.fp + cm.tn} clean PRs flagged High Risk
            </p>
            <div className="mt-3 border-t border-white/10 pt-2 text-[11.5px] text-slate-400">
              Train (70): <strong className="text-white">{splitEval.train.metrics.false_alarm_rate_pct}%</strong> ·
              Holdout (30): <strong className="text-white">{splitEval.holdout.metrics.false_alarm_rate_pct}%</strong>
            </div>
          </div>

          <div className="br-glass rounded-[14px] p-6">
            <div className="tabular-nums text-[40px] font-semibold tracking-tight text-emerald-400">
              {metrics.safe_reliability_pct}%
            </div>
            <div className="mt-1 text-[14px] font-semibold text-slate-100">Safe prediction reliability</div>
            <p className="mt-1 text-[12.5px] text-slate-400">
              {splitEval.train.safe_clean + splitEval.holdout.safe_clean} / {splitEval.train.safe_total + splitEval.holdout.safe_total} Safe-scored PRs stayed clean
            </p>
            <div className="mt-3 border-t border-white/10 pt-2 text-[11.5px] text-slate-400">
              Train (70): <strong className="text-white">{splitEval.train.metrics.safe_reliability_pct}%</strong> ·
              Holdout (30): <strong className="text-white">{splitEval.holdout.metrics.safe_reliability_pct}%</strong>
            </div>
          </div>
        </div>

        {/* Wins vs Misses */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="br-glass overflow-hidden rounded-[14px]">
            <div className="border-b border-white/10 px-5 py-3.5">
              <h2 className="text-[15px] font-semibold text-white">Caught early (Predicted High Risk, broke post-merge)</h2>
            </div>
            <ul className="divide-y divide-white/10">
              {wins.map((w) => (
                <li key={w.pr_id} className="flex items-start justify-between gap-3 px-5 py-3 text-[13px]">
                  <div className="min-w-0">
                    <div className="font-medium text-white">{w.title}</div>
                    <div className="text-[11.5px] text-slate-400">
                      {w.pr_id} · {w.repo} · {w.actual_outcome === "reverted" ? "Reverted" : "Bug fix"}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 tabular-nums text-[12px] font-semibold text-emerald-300">
                    {w.score}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="br-glass overflow-hidden rounded-[14px]">
            <div className="border-b border-white/10 px-5 py-3.5">
              <h2 className="text-[15px] font-semibold text-white">Known misses (Where the heuristic was wrong)</h2>
            </div>
            <ul className="divide-y divide-white/10">
              {mistakes.missed_bugs.map((m) => (
                <li key={m.pr_id} className="flex items-start justify-between gap-3 px-5 py-3 text-[13px]">
                  <div className="min-w-0">
                    <div className="font-medium text-white">{m.title}</div>
                    <div className="text-[11.5px] text-rose-300">
                      Missed bug (FN) · {m.pr_id} · {m.repo}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 tabular-nums text-[12px] font-semibold text-rose-300">
                    {m.score}
                  </span>
                </li>
              ))}
              {mistakes.false_alarms.slice(0, 2).map((f) => (
                <li key={f.pr_id} className="flex items-start justify-between gap-3 px-5 py-3 text-[13px]">
                  <div className="min-w-0">
                    <div className="font-medium text-white">{f.title}</div>
                    <div className="text-[11.5px] text-amber-300">
                      False alarm (FP) · {f.pr_id} · {f.repo}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 tabular-nums text-[12px] font-semibold text-amber-300">
                    {f.score}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Tier Bug Rate + Calibration Log */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="br-glass flex flex-col rounded-[14px] p-5">
            <h2 className="mb-1 text-[15px] font-semibold text-white">Actual bug rate by risk tier</h2>
            <p className="mb-5 text-[12.5px] text-slate-400">Formula: 30 / 25 / 15 / 15 / 10 / 5 + 3 guardrails</p>
            <div className="flex flex-1 flex-col justify-center gap-5">
              {tiers.map((tier) => (
                <div key={tier.tier}>
                  <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                    <span className="font-medium text-slate-100">{pick(tier.label)}</span>
                    <span className="tabular-nums font-medium text-slate-300">
                      {tier.bug_rate_pct}% ({tier.bugs_found}/{tier.total_prs})
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full" style={{ width: `${tier.bug_rate_pct}%`, background: tierBar[tier.tier] }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="br-glass rounded-[14px] p-5">
            <h2 className="mb-3 text-[15px] font-semibold text-white">Weight calibration log</h2>
            <div className="space-y-3">
              {tuningLog.map((item) => (
                <div key={item.step} className="rounded-lg border border-white/10 bg-slate-950/55 p-3.5 text-[13px]">
                  <div className="font-semibold text-white">{item.step}</div>
                  <div className="mt-0.5 text-slate-300">{pick(item.change)}</div>
                </div>
              ))}
            </div>
            {limitNote && (
              <p className="mt-4 text-[12px] leading-relaxed text-slate-400">
                {pick(limitNote)}
              </p>
            )}
          </section>
        </div>

        {/* Full 100-PR Table */}
        <section className="br-glass overflow-hidden rounded-[14px]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
            <h2 className="text-[15px] font-semibold text-white">
              100 Historical PRs (<code className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[12px] font-medium">past_results</code>)
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-md border border-white/10 bg-slate-950/70 p-0.5 text-[11.5px] font-medium">
                {[["all", "All 100"], ["train", "Train 70"], ["holdout", "Holdout 30"]].map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSplitFilter(id)}
                    className="cursor-pointer rounded px-2.5 py-1 transition-colors"
                    style={{
                      background: splitFilter === id ? "rgba(255,255,255,0.1)" : "transparent",
                      color: splitFilter === id ? "#ffffff" : "#94a3b8",
                    }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="inline-flex rounded-md border border-white/10 bg-slate-950/70 p-0.5 text-[11.5px] font-medium">
                {["ALL", "TP", "FP", "FN", "TN"].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setOutcomeFilter(f)}
                    className="cursor-pointer rounded px-2.5 py-1 transition-colors"
                    style={{
                      background: outcomeFilter === f ? "rgba(255,255,255,0.1)" : "transparent",
                      color: outcomeFilter === f ? "#ffffff" : "#94a3b8",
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
              <thead className="sticky top-0 border-b border-white/10 bg-[#0b1120] text-[11.5px] font-semibold tracking-wider text-slate-400 uppercase">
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
              <tbody className="divide-y divide-white/10">
                {visible.map((row) => (
                  <tr key={row.pr_id} className="hover:bg-white/[0.03]">
                    <td className="px-5 py-2.5 font-medium text-white whitespace-nowrap">{row.pr_id}</td>
                    <td className="px-5 py-2.5 text-[11.5px] text-slate-400 uppercase">{row.split}</td>
                    <td className="px-5 py-2.5 text-[12px] text-slate-400">{row.language}</td>
                    <td className="px-5 py-2.5 text-slate-200">{row.title}</td>
                    <td className="px-5 py-2.5 tabular-nums font-semibold" style={{ color: tierBar[row.tier] }}>{row.score}</td>
                    <td className="px-5 py-2.5 text-slate-300 whitespace-nowrap">{row.actual_outcome}</td>
                    <td className="px-5 py-2.5 text-right font-medium text-white">{row.outcome}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
