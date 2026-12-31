import { useEffect, useState } from "react";
import { ArrowRightLeft, CheckCircle2, ShieldAlert } from "lucide-react";
import { analyzePr } from "../services/api";
import { pick } from "../i18n";

const SAMPLE_OPTIONS = [
  { id: "sample-418", label: "#418 · Login API rename", url: "https://github.com/acme-pay/auth-service/pull/418" },
  { id: "sample-421", label: "#421 · Large refactor w/ tests", url: "https://github.com/acme-pay/payment-service/pull/421" },
  { id: "sample-425", label: "#425 · Small safe helper fix", url: "https://github.com/acme-pay/auth-service/pull/425" },
];

export default function Compare({ reports, onOpenReport }) {
  const [urlA, setUrlA] = useState(SAMPLE_OPTIONS[0].url);
  const [urlB, setUrlB] = useState(SAMPLE_OPTIONS[1].url);
  const [repA, setRepA] = useState(null);
  const [repB, setRepB] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const runCompare = async (a, b) => {
    setErr("");
    setLoading(true);
    try {
      const [resA, resB] = await Promise.all([analyzePr(a, false), analyzePr(b, false)]);
      setRepA(resA);
      setRepB(resB);
    } catch (e) {
      setErr(e.message || "Could not compare those PRs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runCompare(urlA, urlB);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const options = [
    ...SAMPLE_OPTIONS,
    ...(reports || [])
      .filter((r) => !SAMPLE_OPTIONS.some((s) => s.url === r.url))
      .map((r) => ({ id: r.report_id, label: `${r.prNumber} · ${pick(r.title)}`, url: r.url })),
  ];

  const tierColor = (tier) =>
    tier === "high" ? "#fca5a5" : tier === "medium" ? "#fcd34d" : "#86efac";
  const tierBar = (tier) =>
    tier === "high" ? "#ef4444" : tier === "medium" ? "#f59e0b" : "#22c55e";

  const safer = repA && repB ? (repA.score <= repB.score ? repA : repB) : null;
  const riskier = repA && repB ? (repA.score > repB.score ? repA : repB) : null;
  const scoreDiff = repA && repB ? Math.abs(repA.score - repB.score) : 0;

  return (
    <main className="br-dark-stage relative min-h-[calc(100vh-56px)] flex-1 overflow-x-clip px-6 pb-20 pt-8 text-slate-100">
      <div className="br-aurora-orb -top-20 left-[12%] h-[340px] w-[340px] bg-blue-600/18" aria-hidden="true" />
      <div className="br-aurora-orb br-aurora-orb-b top-[120px] right-[6%] h-[300px] w-[300px] bg-rose-600/14" aria-hidden="true" />

      <div className="relative mx-auto max-w-[1140px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-sky-400 uppercase">
              Side-by-Side Analysis
            </p>
            <h1 className="mt-1 text-[26px] font-semibold tracking-tight text-white">Compare PRs</h1>
            <p className="mt-1 text-[13.5px] text-slate-400">
              Compare any two Pull Requests factor-by-factor to decide merge order and review priority.
            </p>
          </div>
          <button
            type="button"
            onClick={() => runCompare(urlA, urlB)}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white px-4 py-2 text-[13px] font-semibold text-slate-950 transition-colors hover:bg-slate-200 disabled:opacity-50"
          >
            <ArrowRightLeft className="h-4 w-4" />
            <span>{loading ? "Comparing..." : "Compare Selected"}</span>
          </button>
        </div>

        {/* Selectors */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="br-glass rounded-xl p-4">
            <label htmlFor="cmp-a" className="mb-1.5 block text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Pull Request A
            </label>
            <select
              id="cmp-a"
              value={urlA}
              onChange={(e) => setUrlA(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#090e1a] px-3 py-2.5 text-[13.5px] text-white focus:border-sky-400 focus:outline-none"
            >
              {options.map((o) => (
                <option key={o.id} value={o.url}>{o.label}</option>
              ))}
            </select>
          </div>

          <div className="br-glass rounded-xl p-4">
            <label htmlFor="cmp-b" className="mb-1.5 block text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Pull Request B
            </label>
            <select
              id="cmp-b"
              value={urlB}
              onChange={(e) => setUrlB(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#090e1a] px-3 py-2.5 text-[13.5px] text-white focus:border-sky-400 focus:outline-none"
            >
              {options.map((o) => (
                <option key={o.id} value={o.url}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        {err && <p className="text-[13px] font-medium text-rose-400">{err}</p>}

        {repA && repB && (
          <>
            {/* Merge Priority Recommendation */}
            <div className="br-glass flex flex-wrap items-center justify-between gap-4 rounded-xl border-emerald-500/25 bg-emerald-500/[0.06] px-5 py-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                <div className="text-[13.5px] text-slate-200">
                  <strong className="text-white">{safer.prNumber}</strong> is safer to merge first (
                  <strong className="tabular-nums text-emerald-300">{scoreDiff} pts lower risk</strong> than{" "}
                  <strong className="text-white">{riskier.prNumber}</strong>).
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-rose-300">
                <ShieldAlert className="h-4 w-4" />
                Prioritize deep review on {riskier.prNumber}
              </span>
            </div>

            {/* Side-by-Side Summary Cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[repA, repB].map((r) => (
                <div key={r.url} className="br-glass flex flex-col justify-between rounded-2xl p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-slate-400">
                        {r.repo} {r.prNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenReport(r.report_id, r.url)}
                        className="cursor-pointer text-[12px] font-medium text-sky-400 hover:text-sky-300"
                      >
                        Open full report →
                      </button>
                    </div>
                    <h2 className="mt-1.5 text-[18px] font-semibold text-white">{pick(r.title)}</h2>
                  </div>

                  <div className="mt-5 flex items-end justify-between border-t border-white/10 pt-4">
                    <div>
                      <div className="tabular-nums text-[44px] font-semibold leading-none" style={{ color: tierColor(r.tier) }}>
                        {r.score}
                      </div>
                      <div className="mt-1 text-[12px] text-slate-400">out of 100 risk score</div>
                    </div>
                    <div className="space-y-1 text-right text-[12.5px] text-slate-300">
                      <div>
                        Contract:{" "}
                        <strong className={r.contract?.contract_break ? "text-rose-300" : "text-emerald-300"}>
                          {r.contract?.contract_break ? "Breaking" : "Safe"}
                        </strong>
                      </div>
                      <div>
                        Impacted: <strong className="text-white">{r.graphMetrics?.reachable_dependents ?? 0}</strong> services
                      </div>
                      <div>
                        Tests listed: <strong className="text-white">{r.tests?.length ?? 0}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Factor-by-Factor Head-to-Head Matrix */}
            <section className="br-glass overflow-hidden rounded-2xl">
              <div className="border-b border-white/10 px-6 py-4">
                <h3 className="text-[15px] font-semibold text-white">Factor-by-Factor Comparison</h3>
              </div>
              <div className="divide-y divide-white/10">
                {repA.factors.map((fA, idx) => {
                  const fB = repB.factors[idx] || { pts: 0, max: fA.max };
                  const pctA = Math.round((fA.pts / fA.max) * 100);
                  const pctB = Math.round((fB.pts / fB.max) * 100);
                  return (
                    <div key={fA.key} className="grid grid-cols-1 items-center gap-4 px-6 py-4 md:grid-cols-[1fr_180px_1fr]">
                      <div>
                        <div className="mb-1 flex items-center justify-between text-[12px]">
                          <span className="text-slate-400">{repA.prNumber}</span>
                          <span className="tabular-nums font-semibold text-white">{fA.pts} / {fA.max}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pctA}%`, background: tierBar(repA.tier) }} />
                        </div>
                      </div>

                      <div className="text-center text-[13px] font-semibold text-slate-200">
                        {pick(fA.name)}
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between text-[12px]">
                          <span className="tabular-nums font-semibold text-white">{fB.pts} / {fB.max}</span>
                          <span className="text-slate-400">{repB.prNumber}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pctB}%`, background: tierBar(repB.tier) }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
