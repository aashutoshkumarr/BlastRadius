import { pick, renderBackticks } from "../i18n";

function InlineText({ text }) {
  return renderBackticks(text).map((p) =>
    p.code ? (
      <code key={p.key} className="rounded border border-[#e5e7eb] bg-[#f6f8fa] px-1 py-0.5 text-[0.92em] font-medium text-[#111827]">
        {p.text}
      </code>
    ) : (
      <span key={p.key}>{p.text}</span>
    )
  );
}

const BADGE_STYLE = {
  high: { bg: "#fef2f2", border: "#fecaca", text: "#b91c1c" },
  medium: { bg: "#fffbeb", border: "#fde68a", text: "#b45309" },
  low: { bg: "#f0fdf4", border: "#bbf7d0", text: "#15803d" },
};

export default function Table({ breaks, t, lang, onSelectNode }) {
  return (
    <section className="br-surface overflow-hidden">
      <div className="border-b border-[#e5e7eb] px-5 py-3.5">
        <h2 className="text-[15px] font-semibold text-[#111827]">{t.tableHeading}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-[#e5e7eb] bg-[#f6f8fa] text-[12px] font-medium text-[#6b7280]">
              <th className="px-5 py-2.5">{t.colName}</th>
              <th className="px-5 py-2.5">{t.colWhy}</th>
              <th className="px-5 py-2.5 text-right">{t.colSeverity}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e5e7eb]">
            {breaks.map((b, i) => {
              const c = BADGE_STYLE[b.tier] || BADGE_STYLE.low;
              const label = b.tier === "high" ? t.sevHigh : b.tier === "medium" ? t.sevMedium : t.sevLow;
              return (
                <tr key={i} onClick={() => onSelectNode(b.nodeId)} className="cursor-pointer transition-colors hover:bg-[#f9fafb]">
                  <td className="px-5 py-3 font-medium text-[#111827] whitespace-nowrap">{pick(b.title, lang)}</td>
                  <td className="px-5 py-3 text-[#374151]"><InlineText text={pick(b.desc, lang)} /></td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-medium" style={{ background: c.bg, borderColor: c.border, color: c.text }}>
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
