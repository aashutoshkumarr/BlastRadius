import { useRef, useState } from "react";
import { RotateCcw, X } from "lucide-react";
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

export default function Graph({ report, selectedNodeId, setSelectedNodeId, t, lang }) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef(null);

  const nodes = report.nodes || [];
  const edges = report.edges || [];
  const nodeById = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const selected = selectedNodeId ? nodeById[selectedNodeId] : null;

  const nodeStyle = (node) => {
    if (node.role === "core") return { stroke: "#111827", strokeWidth: 2, fill: "#f6f8fa", tagText: "#111827" };
    if (node.tier === "high") return { stroke: "#b91c1c", strokeWidth: 1.75, fill: "#ffffff", tagText: "#b91c1c" };
    if (node.tier === "medium") return { stroke: "#b45309", strokeWidth: 1.5, fill: "#ffffff", tagText: "#b45309" };
    return { stroke: "#d1d5db", strokeWidth: 1.25, fill: "#f9fafb", tagText: "#6b7280" };
  };

  const edgeColor = (tier) => (tier === "high" ? "#dc2626" : tier === "medium" ? "#d97706" : "#d1d5db");

  // Pointer drag-to-pan handlers
  const onPointerDown = (e) => {
    if (e.target.closest("[role='button']")) return;
    dragRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };
  const onPointerMove = (e) => {
    if (!dragRef.current) return;
    setPan({ x: e.clientX - dragRef.current.x, y: e.clientY - dragRef.current.y });
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div className="br-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] px-5 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold text-[#111827]">{t.mapHeading}</h2>
          <p className="text-[12.5px] text-[#6b7280]">
            {lang === "hi"
              ? "Click karke details dekho · Drag karke ghumao · Zoom +/-"
              : "Click a node for details · Drag to pan · Zoom +/-"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Minimal zoom & reset controls */}
          <div className="inline-flex items-center rounded-md border border-[#e5e7eb] bg-[#f6f8fa] p-0.5 text-[12px] text-[#374151]">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out"
              className="grid h-6.5 w-6.5 cursor-pointer place-items-center rounded hover:bg-white"
            >
              −
            </button>
            <span className="min-w-[42px] text-center tabular-nums text-[11px] font-medium text-[#6b7280]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in"
              className="grid h-6.5 w-6.5 cursor-pointer place-items-center rounded hover:bg-white"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Reset view"
              className="grid h-6.5 w-6.5 cursor-pointer place-items-center rounded hover:bg-white"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Legend bar */}
      <div className="flex flex-wrap items-center gap-4 border-b border-[#e5e7eb] bg-white px-5 py-2 text-[11.5px] text-[#6b7280]">
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm border-2 border-[#111827] bg-[#f6f8fa]" />{t.changedLegend}</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm border-[1.75px] border-[#b91c1c] bg-white" />{t.highLegend}</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm border-[1.5px] border-[#b45309] bg-white" />{t.warnLegend}</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm border border-[#d1d5db] bg-[#f9fafb]" />{t.safeLegend}</span>
      </div>

      <div className={`grid grid-cols-1 ${selected ? "xl:grid-cols-[1fr_270px]" : ""}`}>
        <div
          className="relative cursor-grab overflow-hidden bg-[#fafafa] active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
        >
          <svg viewBox="0 0 820 460" className="block h-auto min-h-[400px] w-full select-none" role="group" aria-label="Dependency impact map">
            <defs>
              <pattern id="clean-dots" width="22" height="22" patternUnits="userSpaceOnUse">
                <circle cx="1.2" cy="1.2" r="0.9" fill="#e5e7eb" />
              </pattern>
            </defs>
            <rect width="820" height="460" fill="url(#clean-dots)" />

            <g transform={`translate(${410 + pan.x} ${230 + pan.y}) scale(${zoom}) translate(-410 -230)`}>
              <circle cx="410" cy="230" r="145" fill="none" stroke="#e5e7eb" strokeDasharray="3 5" />
              <circle cx="410" cy="230" r="265" fill="none" stroke="#eceff3" strokeDasharray="3 5" />

              {edges.map((e, i) => {
                const a = nodeById[e.from];
                const b = nodeById[e.to];
                if (!a || !b) return null;
                const isFocused = selected && (e.from === selected.id || e.to === selected.id);
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const bend = Math.abs(dx) > Math.abs(dy) ? -12 : 12;
                const path = `M ${a.x} ${a.y} Q ${mx + (dy === 0 ? 0 : bend)} ${my + (dx === 0 ? 0 : bend)} ${b.x} ${b.y}`;
                return (
                  <path
                    key={i}
                    d={path}
                    fill="none"
                    stroke={edgeColor(e.tier)}
                    strokeWidth={isFocused ? 2.2 : 1.4}
                    strokeOpacity={selected && !isFocused ? 0.25 : 0.72}
                    strokeDasharray={e.tier === "high" ? "5 4" : undefined}
                  />
                );
              })}

              {nodes.map((node) => {
                const st = nodeStyle(node);
                const isSelected = selected?.id === node.id;
                const x = node.x - node.w / 2;
                const y = node.y - node.h / 2;
                const badgeText =
                  node.role === "core" ? t.changedLegend : node.tier === "high" ? t.highLegend : node.tier === "medium" ? t.warnLegend : t.safeLegend;

                return (
                  <g
                    key={node.id}
                    tabIndex={0}
                    role="button"
                    aria-label={`${node.label} — ${badgeText}`}
                    onClick={() => setSelectedNodeId(isSelected ? null : node.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedNodeId(isSelected ? null : node.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {isSelected && <rect x={x - 4} y={y - 4} width={node.w + 8} height={node.h + 8} rx="11" fill="none" stroke="#1d4ed8" strokeWidth="2" />}
                    <rect x={x} y={y} width={node.w} height={node.h} rx="8" fill={st.fill} stroke={st.stroke} strokeWidth={st.strokeWidth} />
                    <text x={node.x} y={node.y - 6} textAnchor="middle" fill={st.tagText} className="text-[9.5px] font-semibold tracking-wider uppercase">{badgeText}</text>
                    <text x={node.x} y={node.y + 10} textAnchor="middle" fill="#111827" className="text-[13px] font-semibold">{node.label}</text>
                    <text x={node.x} y={node.y + 24} textAnchor="middle" fill="#6b7280" className="text-[10px]">{node.sub}</text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {selected && (
          <aside className="flex flex-col gap-3 border-t border-[#e5e7eb] bg-white p-4 xl:border-l xl:border-t-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  className="text-[10.5px] font-semibold tracking-wider uppercase"
                  style={{ color: selected.role === "core" ? "#111827" : selected.tier === "high" ? "#b91c1c" : selected.tier === "medium" ? "#b45309" : "#6b7280" }}
                >
                  {selected.role === "core" ? t.changedLegend : selected.tier === "high" ? t.highLegend : selected.tier === "medium" ? t.warnLegend : t.safeLegend}
                </span>
                <h3 className="mt-0.5 text-[15px] font-semibold text-[#111827]">{selected.label}</h3>
              </div>
              <button type="button" onClick={() => setSelectedNodeId(null)} aria-label={t.closeLabel} className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#111827]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[13px] leading-relaxed text-[#374151]"><InlineText text={pick(selected.desc, lang)} /></p>
            <div className="space-y-2 border-t border-[#e5e7eb] pt-3 text-[12px]">
              <div>
                <span className="text-[#6b7280]">{t.inspectorFile}</span>
                <div className="mt-0.5 font-medium text-[#111827]" style={{ overflowWrap: "anywhere" }}>{selected.path}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[#6b7280]">{t.inspectorTeam}</span>
                  <div className="mt-0.5 font-medium text-[#111827]">{selected.team}</div>
                </div>
                <div>
                  <span className="text-[#6b7280]">{t.inspectorLoad}</span>
                  <div className="mt-0.5 tabular-nums font-medium text-[#111827]">{selected.traffic}</div>
                </div>
              </div>
              <div>
                <span className="text-[#6b7280]">{t.inspectorImpact}</span>
                <div className="mt-0.5 font-medium text-[#111827]">{pick(selected.impactLabel, lang)}</div>
              </div>
            </div>
            <div className="mt-auto pt-1">
              <span className="text-[11px] font-medium text-[#6b7280]">{t.inspectorCode}</span>
              <pre className="mt-1 rounded-md border border-[#e5e7eb] bg-[#f6f8fa] p-2.5 text-[11px] leading-relaxed text-[#374151] whitespace-pre-wrap" style={{ overflowWrap: "anywhere" }}>
                {selected.snippet}
              </pre>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
