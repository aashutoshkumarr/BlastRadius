import { useEffect, useState } from "react";

const CX = 130;
const CY = 126;
const R = 98;

function polar(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function semiArc(startDeg, endDeg) {
  const s = polar(CX, CY, R, startDeg);
  const e = polar(CX, CY, R, endDeg);
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${R} ${R} 0 0 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

export default function RiskMeter({ score, tier, label, previousScore }) {
  const [shown, setShown] = useState(score);

  useEffect(() => {
    const startVal = shown;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(score);
      return;
    }
    const start = performance.now();
    const duration = 560;
    let raf;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(startVal + (score - startVal) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score]);

  const strokeColor =
    tier === "high" ? "#ef4444" : tier === "medium" ? "#f59e0b" : "#22c55e";
  const badgeText =
    tier === "high" ? "High Risk" : tier === "medium" ? "Caution" : "Safe to Merge";
  const badgeColor =
    tier === "high" ? "#fca5a5" : tier === "medium" ? "#fcd34d" : "#86efac";
  const badgeBg =
    tier === "high"
      ? "rgba(239,68,68,0.14)"
      : tier === "medium"
        ? "rgba(245,158,11,0.14)"
        : "rgba(34,197,94,0.14)";
  const badgeBorder =
    tier === "high"
      ? "rgba(239,68,68,0.34)"
      : tier === "medium"
        ? "rgba(245,158,11,0.34)"
        : "rgba(34,197,94,0.34)";

  const arcLen = Math.PI * R;
  const clamped = Math.max(0, Math.min(100, shown));
  const arcOffset = arcLen * (1 - clamped / 100);

  const hasDelta =
    previousScore !== null &&
    previousScore !== undefined &&
    Number(previousScore) !== Number(score);
  const delta = hasDelta ? Number(score) - Number(previousScore) : 0;

  return (
    <div className="br-glass flex flex-col items-center rounded-[14px] px-6 pb-6 pt-7 text-center">
      <svg viewBox="0 0 260 148" className="w-full max-w-[260px]" role="img" aria-label={`Risk Score ${score} out of 100`}>
        <path d={semiArc(180, 360)} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="16" strokeLinecap="round" />
        <path
          d={semiArc(180, 360)}
          fill="none"
          stroke={strokeColor}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={arcLen.toFixed(2)}
          strokeDashoffset={arcOffset.toFixed(2)}
          style={{ filter: `drop-shadow(0 0 12px ${strokeColor}66)` }}
        />
        <text x={CX} y="108" textAnchor="middle" fill="#ffffff" className="tabular-nums text-[58px] font-semibold tracking-[-0.04em]">
          {Math.round(clamped)}
        </text>
        <text x={CX} y="132" textAnchor="middle" fill="#94a3b8" className="tabular-nums text-[15px] font-medium">
          / 100
        </text>
      </svg>

      <div className="mt-2 flex items-center gap-2">
        <span className="text-[12.5px] font-medium text-slate-400">{label}</span>
        <span
          className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
          style={{ color: badgeColor, background: badgeBg, borderColor: badgeBorder }}
        >
          {badgeText}
        </span>
      </div>

      {hasDelta && (
        <div
          className="mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold tabular-nums"
          style={{
            borderColor: delta < 0 ? "rgba(34,197,94,0.35)" : "rgba(239,68,68,0.35)",
            background: delta < 0 ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.12)",
            color: delta < 0 ? "#86efac" : "#fca5a5",
          }}
        >
          <span>Score delta:</span>
          <span>
            {previousScore} → {score} ({delta > 0 ? `+${delta} riskier` : `${delta} safer`})
          </span>
        </div>
      )}
    </div>
  );
}
