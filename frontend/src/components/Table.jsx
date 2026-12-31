import { pick, renderBackticks } from "../i18n";

function InlineText({ text }) {
  return renderBackticks(text).map((p) =>
    p.code ? (
      <code key={p.key} className="rounded border border-white/15 bg-white/5 px-1 py-0.5 font-mono text-[0.88em] text-sky-200">
        {p.text}
      </code>
    ) : (
      <span key={p.key}>{p.text}</span>
    )
  );
}

const BADGE_STYLE = {
  high: { bg: "rgba(239,68,68,0.14)", border: "rgba(239,68,68,0.34)", text: "#fca5a5" },
  medium: { bg: "rgba(245,158,11,0.14)", border: "rgba(245,158,11,0.34)", text: "#fcd34d" },
  low: { bg: "rgba(34,197,94,0.14)", border: "rgba(34,197,94,0.34)", text: "#86efac" },
};

export default function Table({ breaks, t, onSelectNode }) {
  return (
    <section className="br-glass overflow-hidden rounded-[14px]">
      <div className="border-b border-white/10 px-5 py-3.5">
        <h2 className="text-[15px] font-semibold text-white">{t.tableHeading}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-white/10 bg-slate-950/60 text-[11.5px] font-semibold tracking-wider text-slate-400 uppercase">
              <th className="px-5 py-2.5">{t.colName}</th>
              <th className="px-5 py-2.5">{t.colWhy}</th>
              <th className="px-5 py-2.5 text-right">{t.colSeverity}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {breaks.map((b, i) => {
              const c = BADGE_STYLE[b.tier] || BADGE_STYLE.low;
              const label = b.tier === "high" ? t.sevHigh : b.tier === "medium" ? t.sevMedium : t.sevLow;
              return (
                <tr key={i} onClick={() => onSelectNode(b.nodeId)} className="cursor-pointer transition-colors hover:bg-white/[0.03]">
                  <td className="px-5 py-3 font-semibold text-white whitespace-nowrap">{pick(b.title)}</td>
                  <td className="px-5 py-3 text-slate-300"><InlineText text={pick(b.desc)} /></td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold" style={{ background: c.bg, borderColor: c.border, color: c.text }}>
                      {label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
