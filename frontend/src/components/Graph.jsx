import { useRef, useState } from "react";
import { RotateCcw, X } from "lucide-react";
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

export default function Graph({ report, selectedNodeId, setSelectedNodeId, t }) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef(null);

  const nodes = report.nodes || [];
  const edges = report.edges || [];
  const nodeById = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const selected = selectedNodeId ? nodeById[selectedNodeId] : null;

  const nodeStyle = (node) => {
    if (node.role === "core") return { stroke: "#60a5fa", strokeWidth: 2, fill: "#0f172a", tagText: "#60a5fa" };
    if (node.tier === "high") return { stroke: "#ef4444", strokeWidth: 1.75, fill: "#0b1222", tagText: "#fca5a5" };
    if (node.tier === "medium") return { stroke: "#f59e0b", strokeWidth: 1.5, fill: "#0b1222", tagText: "#fcd34d" };
    return { stroke: "#475569", strokeWidth: 1.25, fill: "#0b1222", tagText: "#94a3b8" };
  };

  const edgeColor = (tier) => (tier === "high" ? "#ef4444" : tier === "medium" ? "#f59e0b" : "#475569");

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

  const coreNode = nodes.find((n) => n.role === "core");

  return (
    <div className="br-glass overflow-hidden rounded-[14px]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
        <div>
          <h2 className="text-[15px] font-semibold text-white">{t.mapHeading}</h2>
          <p className="text-[12.5px] text-slate-400">{t.mapHint}</p>
        </div>

        <div className="inline-flex items-center rounded-lg border border-white/10 bg-slate-950/70 p-0.5 text-[12px] text-slate-300">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            className="grid h-7 w-7 cursor-pointer place-items-center rounded hover:bg-white/10 hover:text-white"
          >
            −
          </button>
          <span className="min-w-[44px] text-center tabular-nums text-[11px] font-medium text-slate-400">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            className="grid h-7 w-7 cursor-pointer place-items-center rounded hover:bg-white/10 hover:text-white"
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
            className="grid h-7 w-7 cursor-pointer place-items-center rounded hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Legend bar */}
      <div className="flex flex-wrap items-center gap-4 border-b border-white/10 bg-slate-950/45 px-5 py-2 text-[11.5px] text-slate-400">
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm border-2 border-blue-400 bg-slate-900" />{t.changedLegend}</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm border-[1.75px] border-rose-500 bg-slate-950" />{t.highLegend}</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm border-[1.5px] border-amber-500 bg-slate-950" />{t.warnLegend}</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-sm border border-slate-500 bg-slate-950" />{t.safeLegend}</span>
      </div>

      <div className={`grid grid-cols-1 ${selected ? "xl:grid-cols-[1fr_280px]" : ""}`}>
        <div
          className="relative cursor-grab overflow-hidden bg-[#070b15] active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
        >
          <svg viewBox="0 0 820 460" className="block h-auto min-h-[410px] w-full select-none" role="group" aria-label="Dependency impact map">
            <defs>
              <pattern id="dark-map-dots" width="22" height="22" patternUnits="userSpaceOnUse">
                <circle cx="1.2" cy="1.2" r="0.9" fill="rgba(148,163,184,0.16)" />
              </pattern>
              <filter id="edge-dot-glow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="2.5" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <rect width="820" height="460" fill="url(#dark-map-dots)" />

            <g transform={`translate(${410 + pan.x} ${230 + pan.y}) scale(${zoom}) translate(-410 -230)`}>
              <circle cx="410" cy="230" r="145" fill="none" stroke="rgba(148,163,184,0.12)" strokeDasharray="3 5" />
              <circle cx="410" cy="230" r="265" fill="none" stroke="rgba(148,163,184,0.08)" strokeDasharray="3 5" />

              {coreNode && (
                <>
                  <circle cx={coreNode.x} cy={coreNode.y} r="58" fill="none" stroke="#3b82f6" strokeOpacity="0.28" strokeWidth="1" className="br-radar-ring" />
                  <circle cx={coreNode.x} cy={coreNode.y} r="58" fill="none" stroke="#3b82f6" strokeOpacity="0.22" strokeWidth="1" className="br-radar-ring br-radar-ring-delay" />
                </>
              )}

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
                  <g key={i}>
                    <path
                      d={path}
                      fill="none"
                      stroke={edgeColor(e.tier)}
                      strokeWidth={isFocused ? 2.4 : 1.5}
                      strokeOpacity={selected && !isFocused ? 0.2 : 0.72}
                      strokeDasharray={e.tier === "high" || e.tier === "medium" ? "5 4" : undefined}
                      className={e.tier === "high" || e.tier === "medium" ? "br-dash-flow" : undefined}
                    />
                    {e.tier === "high" && (
                      <circle r="3" fill="#ef4444" filter="url(#edge-dot-glow)">
                        <animateMotion dur={`${2 + (i % 3) * 0.35}s`} repeatCount="indefinite" path={path} />
                      </circle>
                    )}
                  </g>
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
                    {isSelected && <rect x={x - 4} y={y - 4} width={node.w + 8} height={node.h + 8} rx="11" fill="none" stroke="#38bdf8" strokeWidth="2" />}
                    <rect x={x} y={y} width={node.w} height={node.h} rx="8" fill={st.fill} stroke={st.stroke} strokeWidth={st.strokeWidth} />
                    <text x={node.x} y={node.y - 6} textAnchor="middle" fill={st.tagText} className="text-[9.5px] font-semibold tracking-wider uppercase">{badgeText}</text>
                    <text x={node.x} y={node.y + 10} textAnchor="middle" fill="#f8fafc" className="text-[13px] font-semibold">{node.label}</text>
                    <text x={node.x} y={node.y + 24} textAnchor="middle" fill="#94a3b8" className="text-[10px]">{node.sub}</text>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {selected && (
          <aside className="flex flex-col gap-3 border-t border-white/10 bg-slate-950/85 p-4 xl:border-l xl:border-t-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  className="text-[10.5px] font-semibold tracking-wider uppercase"
                  style={{
                    color:
                      selected.role === "core"
                        ? "#60a5fa"
                        : selected.tier === "high"
                          ? "#fca5a5"
                          : selected.tier === "medium"
                            ? "#fcd34d"
                            : "#94a3b8",
                  }}
                >
                  {selected.role === "core" ? t.changedLegend : selected.tier === "high" ? t.highLegend : selected.tier === "medium" ? t.warnLegend : t.safeLegend}
                </span>
                <h3 className="mt-0.5 text-[15px] font-semibold text-white">{selected.label}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                aria-label={t.closeLabel}
                className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[13px] leading-relaxed text-slate-300"><InlineText text={pick(selected.desc)} /></p>
            <div className="space-y-2 border-t border-white/10 pt-3 text-[12px]">
              <div>
                <span className="text-slate-400">{t.inspectorFile}</span>
                <div className="mt-0.5 font-mono font-medium text-slate-100" style={{ overflowWrap: "anywhere" }}>{selected.path}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400">{t.inspectorTeam}</span>
                  <div className="mt-0.5 font-medium text-white">{selected.team}</div>
                </div>
                <div>
                  <span className="text-slate-400">{t.inspectorLoad}</span>
                  <div className="mt-0.5 tabular-nums font-medium text-white">{selected.traffic}</div>
                </div>
              </div>
              <div>
                <span className="text-slate-400">{t.inspectorImpact}</span>
                <div className="mt-0.5 font-medium text-white">{pick(selected.impactLabel)}</div>
              </div>
            </div>
            <div className="mt-auto pt-1">
              <span className="text-[11px] font-medium text-slate-400">{t.inspectorCode}</span>
              <pre
                className="mt-1 rounded-md border border-white/10 bg-[#050810] p-2.5 font-mono text-[11px] leading-relaxed text-slate-200 whitespace-pre-wrap"
                style={{ overflowWrap: "anywhere" }}
              >
                {selected.snippet}
              </pre>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
