import { useEffect, useState } from "react";
import { fetchHistory } from "../services/api";
import { pick } from "../i18n";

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

export default function History({ t, reports: externalReports, storage: externalStorage, onOpenReport, onOpenProof, onGoHome }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let active = true;
    fetchHistory(25).then((res) => active && setData(res)).catch(() => active && setData({ reports: [], storage: externalStorage || "local_json" }));
    return () => {
      active = false;
    };
  }, [externalStorage]);

  const apiReports = data?.reports || [];
  const mergedReports = [...apiReports];
  for (const r of externalReports || []) {
    if (!mergedReports.some((ar) => ar.report_id === r.report_id || ar.url === r.url)) {
      mergedReports.push(r);
    }
  }

  if (!data && (!externalReports || externalReports.length === 0)) {
    return (
      <main className="br-dark-stage min-h-[calc(100vh-56px)] px-5 py-20 text-center text-[14px] text-slate-400">
        Loading reports...
      </main>
    );
  }

  const reports = mergedReports;
  const storageMode = data?.storage || externalStorage || "local_json";
  const highCount = reports.filter((r) => r.tier === "high").length;
  const safeCount = reports.filter((r) => r.tier === "low").length;

  const tierStyle = {
    high: { bg: "rgba(239,68,68,0.14)", border: "rgba(239,68,68,0.34)", color: "#fca5a5" },
    medium: { bg: "rgba(245,158,11,0.14)", border: "rgba(245,158,11,0.34)", color: "#fcd34d" },
    low: { bg: "rgba(34,197,94,0.14)", border: "rgba(34,197,94,0.34)", color: "#86efac" },
  };

  return (
    <main className="br-dark-stage relative min-h-[calc(100vh-56px)] overflow-x-clip px-5 pb-20 pt-8 text-slate-100">
      <div className="br-aurora-orb -top-20 left-[14%] h-[340px] w-[340px] bg-blue-600/20" aria-hidden="true" />
      <div className="br-grid-lines pointer-events-none absolute inset-x-0 top-0 h-[520px]" aria-hidden="true" />

      <div className="relative mx-auto max-w-[980px]">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-5">
          <div>
            <h1 className="text-[26px] font-semibold tracking-tight text-white">{t.historyTitle}</h1>
            <p className="mt-1 text-[14px] text-slate-400">{t.historySub}</p>
          </div>
          <span className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[12px] font-medium text-slate-300">
            Storage: {storageMode === "mongodb" ? "MongoDB" : "Local JSON"}
          </span>
        </div>

        {reports.length > 0 && (
          <div className="mb-6 grid grid-cols-3 gap-4">
            <div className="br-glass rounded-[14px] p-5">
              <div className="tabular-nums text-[30px] font-semibold text-white">{reports.length}</div>
              <div className="text-[12.5px] text-slate-400">Total analyzed</div>
            </div>
            <div className="br-glass rounded-[14px] p-5">
              <div className="tabular-nums text-[30px] font-semibold text-rose-400">{highCount}</div>
              <div className="text-[12.5px] text-slate-400">High Risk</div>
            </div>
            <div className="br-glass rounded-[14px] p-5">
              <div className="tabular-nums text-[30px] font-semibold text-emerald-400">{safeCount}</div>
              <div className="text-[12.5px] text-slate-400">Low Risk</div>
            </div>
          </div>
        )}

        {reports.length === 0 ? (
          <div className="br-glass flex flex-col items-center gap-4 rounded-[14px] px-6 py-16 text-center">
            <p className="text-[15px] text-slate-300">No PRs analyzed yet — run your first risk check.</p>
            <button
              type="button"
              onClick={onGoHome}
              className="cursor-pointer rounded-lg bg-gradient-to-r from-blue-500 to-sky-500 px-4 py-2 text-[13.5px] font-semibold text-white hover:brightness-110"
            >
              Analyze first PR
            </button>
          </div>
        ) : (
          <div className="br-glass divide-y divide-white/10 overflow-hidden rounded-[14px]">
            {reports.map((r) => {
              const st = tierStyle[r.tier] || tierStyle.low;
              return (
                <div
                  key={r.cache_key || r.url}
                  onClick={() => onOpenReport(r.report_id, r.url)}
                  className="flex cursor-pointer flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-white/[0.03]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-slate-400">
                      <span>{r.repo} {r.prNumber}</span>
                      <span>·</span>
                      <span>{r.author}</span>
                      <span>·</span>
                      <span>{timeAgo(r.saved_at)}</span>
                    </div>
                    <div className="mt-0.5 text-[15px] font-semibold text-white">{pick(r.title)}</div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="tabular-nums rounded-full border px-2.5 py-0.5 text-[12.5px] font-semibold" style={{ background: st.bg, borderColor: st.border, color: st.color }}>
                      {r.score} / 100
                    </span>
                    <span className="text-[13px] font-medium text-sky-400">Open →</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-10 text-right">
          <button
            type="button"
            onClick={onOpenProof}
            className="cursor-pointer text-[12px] font-medium text-slate-400 underline decoration-white/20 underline-offset-4 hover:text-white"
          >
            Score validation proof (100 historical PRs) →
          </button>
        </div>
      </div>
    </main>
  );
}
