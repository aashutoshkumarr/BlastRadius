import { useEffect, useState } from "react";
import { fetchHistory } from "../services/api";
import { pick } from "../i18n";

function timeAgo(iso, lang) {
  if (!iso) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return lang === "hi" ? "Abhi-abhi" : "Just now";
  const m = Math.floor(diffSec / 60);
  if (m < 60) return lang === "hi" ? `${m} min pehle` : `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return lang === "hi" ? `${h} ghante pehle` : `${h}h ago`;
  const d = Math.floor(h / 24);
  return lang === "hi" ? `${d} din pehle` : `${d}d ago`;
}

export default function History({ t, lang, onOpenReport, onOpenProof, onGoHome }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let active = true;
    fetchHistory(25).then((res) => active && setData(res));
    return () => {
      active = false;
    };
  }, []);

  if (!data) {
    return (
      <main className="mx-auto max-w-[960px] px-5 py-16 text-center text-[14px] text-[#6b7280]">
        Loading reports...
      </main>
    );
  }

  const reports = data.reports || [];
  const highCount = reports.filter((r) => r.tier === "high").length;
  const safeCount = reports.filter((r) => r.tier === "low").length;

  const tierStyle = {
    high: { bg: "#fef2f2", border: "#fecaca", color: "#b91c1c" },
    medium: { bg: "#fffbeb", border: "#fde68a", color: "#b45309" },
    low: { bg: "#f0fdf4", border: "#bbf7d0", color: "#15803d" },
  };

  return (
    <main className="mx-auto max-w-[960px] px-5 pb-16 pt-7">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-[#e5e7eb] pb-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-[#111827]">{t.historyTitle}</h1>
          <p className="mt-1 text-[14px] text-[#6b7280]">{t.historySub}</p>
        </div>
        <span className="rounded-md border border-[#e5e7eb] bg-[#f6f8fa] px-2.5 py-1 text-[12px] font-medium text-[#374151]">
          Storage: {data.storage === "mongodb" ? "MongoDB" : "Local JSON"}
        </span>
      </div>

      {/* Summary counters */}
      {reports.length > 0 && (
        <div className="mb-6 grid grid-cols-3 gap-4">
          <div className="br-surface p-4">
            <div className="tabular-nums text-[28px] font-semibold text-[#111827]">{reports.length}</div>
            <div className="text-[12.5px] text-[#6b7280]">{lang === "hi" ? "Kul PR jaanche" : "Total analyzed"}</div>
          </div>
          <div className="br-surface p-4">
            <div className="tabular-nums text-[28px] font-semibold text-[#b91c1c]">{highCount}</div>
            <div className="text-[12.5px] text-[#6b7280]">High Risk</div>
          </div>
          <div className="br-surface p-4">
            <div className="tabular-nums text-[28px] font-semibold text-[#15803d]">{safeCount}</div>
            <div className="text-[12.5px] text-[#6b7280]">Safe</div>
          </div>
        </div>
      )}

      {reports.length === 0 ? (
        <div className="br-surface flex flex-col items-center gap-4 px-6 py-14 text-center">
          <p className="text-[15px] text-[#374151]">
            {lang === "hi" ? "Abhi koi PR nahi jaancha, pehla jaancho." : "No PRs analyzed yet — analyze your first one."}
          </p>
          <button
            type="button"
            onClick={onGoHome}
            className="cursor-pointer rounded-md bg-[#111827] px-4 py-2 text-[13.5px] font-medium text-white hover:bg-[#1f2937]"
          >
            {lang === "hi" ? "Pehla PR jaancho" : "Analyze first PR"}
          </button>
        </div>
      ) : (
        <div className="br-surface divide-y divide-[#e5e7eb] overflow-hidden">
          {reports.map((r) => {
            const st = tierStyle[r.tier] || tierStyle.low;
            return (
              <div
                key={r.cache_key || r.url}
                onClick={() => onOpenReport(r.report_id, r.url)}
                className="flex cursor-pointer flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#f9fafb]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#6b7280]">
                    <span>{r.repo} {r.prNumber}</span>
                    <span>·</span>
                    <span>{r.author}</span>
                    <span>·</span>
                    <span>{timeAgo(r.saved_at, lang)}</span>
                  </div>
                  <div className="mt-0.5 text-[15px] font-semibold text-[#111827]">{pick(r.title, lang)}</div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="tabular-nums rounded-full border px-2.5 py-0.5 text-[12.5px] font-semibold" style={{ background: st.bg, borderColor: st.border, color: st.color }}>
                    {r.score} / 100
                  </span>
                  <span className="text-[13px] font-medium text-[#1d4ed8]">Open →</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle internal demo-end link */}
      <div className="mt-10 text-right">
        <button
          type="button"
          onClick={onOpenProof}
          className="cursor-pointer text-[12px] font-medium text-[#6b7280] underline decoration-[#d1d5db] underline-offset-4 hover:text-[#111827]"
        >
          Score validation proof (100 historical PRs) →
        </button>
      </div>
    </main>
  );
}
