import { Check, Loader2 } from "lucide-react";

export default function Analyzing({ t, activeStep, targetUrl }) {
  const totalSteps = t.scanSteps.length;
  const pct = Math.min(100, Math.round((activeStep / totalSteps) * 100));

  return (
    <main className="br-dark-stage relative flex min-h-[calc(100vh-56px)] flex-col items-center justify-center overflow-hidden px-5 pb-20 text-slate-100">
      <div className="br-aurora-orb -top-20 left-[18%] h-[360px] w-[360px] bg-blue-600/25" aria-hidden="true" />
      <div className="br-aurora-orb br-aurora-orb-b bottom-0 right-[14%] h-[340px] w-[340px] bg-rose-600/18" aria-hidden="true" />
      <div className="br-grid-lines pointer-events-none absolute inset-0" aria-hidden="true" />

      <div className="br-glass relative w-full max-w-[500px] rounded-[16px] p-8 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.75)]">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
            <span className="br-live-dot h-2 w-2 rounded-full bg-sky-400" />
            Analyzing Pull Request
          </span>
          <span className="tabular-nums text-[12px] font-semibold text-slate-300">{pct}%</span>
        </div>

        <h2 className="mt-2 truncate text-[16px] font-semibold text-white">
          {targetUrl.replace(/^https?:\/\/github\.com\//i, "")}
        </h2>

        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-sky-400 transition-all duration-300 ease-out"
            style={{ width: `${Math.max(8, pct)}%` }}
          />
        </div>

        <ul className="mt-6 flex flex-col gap-3.5">
          {t.scanSteps.map((label, idx) => {
            const done = idx < activeStep;
            const current = idx === activeStep;
            return (
              <li key={idx} className="flex items-center gap-3 text-[14.5px]">
                <span
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-all duration-300"
                  style={{
                    borderColor: done ? "rgba(34,197,94,0.55)" : current ? "rgba(56,189,248,0.65)" : "rgba(148,163,184,0.25)",
                    background: done ? "rgba(34,197,94,0.16)" : current ? "rgba(56,189,248,0.15)" : "rgba(255,255,255,0.03)",
                    color: done ? "#4ade80" : current ? "#38bdf8" : "#64748b",
                  }}
                >
                  {done ? (
                    <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
                  ) : current ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : null}
                </span>
                <span
                  style={{
                    color: done ? "#e2e8f0" : current ? "#ffffff" : "#64748b",
                    fontWeight: current ? 600 : 400,
                  }}
                >
                  {label}
                  {current ? "..." : ""}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
