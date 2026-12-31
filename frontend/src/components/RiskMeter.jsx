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

export default function RiskMeter({ score, tier, label }) {
  const [shown, setShown] = useState(score);

  useEffect(() => {
    const startVal = shown;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(score);
      return;
    }
    const start = performance.now();
    const duration = 480;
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
    tier === "high" ? "#b91c1c" : tier === "medium" ? "#b45309" : "#15803d";
  const clamped = Math.max(0, Math.min(100, shown));
  const activeEnd = 180 + Math.max(1, (clamped / 100) * 180);

  return (
    <div className="br-surface flex flex-col items-center px-6 pb-6 pt-7 text-center">
      <svg viewBox="0 0 260 148" className="w-full max-w-[260px]" role="img" aria-label={`Risk Score ${score} out of 100`}>
        <path d={semiArc(180, 360)} fill="none" stroke="#e5e7eb" strokeWidth="16" strokeLinecap="round" />
        <path d={semiArc(180, activeEnd)} fill="none" stroke={strokeColor} strokeWidth="16" strokeLinecap="round" />
        <text x={CX} y="108" textAnchor="middle" fill="#111827" className="tabular-nums text-[58px] font-semibold tracking-[-0.04em]">
          {Math.round(clamped)}
        </text>
        <text x={CX} y="132" textAnchor="middle" fill="#6b7280" className="tabular-nums text-[15px] font-medium">
          / 100
        </text>
      </svg>
      <p className="mt-1 text-[13px] font-medium text-[#6b7280]">{label}</p>
    </div>
  );
}
