import { Check, Loader2 } from "lucide-react";

const PIPELINE_STEPS = [
  "Sending PR link to FastAPI backend",
  "Checking MongoDB cache (PR URL + commit SHA)",
  "Fetching PR metadata, files & commits from GitHub",
  "Diff Parser reading code & Contract Detector checking breaks",
  "Graph Builder mapping impact & History Analyzer checking 60d bugs",
  "Risk Engine scoring & selecting tests + reviewers",
  "Generating plain-English summary & rollout path",
  "Saving report & rendering Meter, Graph & Table",
];

export default function Analyzing({ activeStep, targetUrl }) {
  const totalSteps = PIPELINE_STEPS.length;
  // Map incoming 0..4 progression cleanly across the 8 visible pipeline steps
  const mappedStep = Math.min(totalSteps, Math.round((activeStep / 4) * totalSteps));
  const pct = Math.min(100, Math.round((mappedStep / totalSteps) * 100));

  return (
    <main className="br-dark-stage relative flex min-h-[calc(100vh-56px)] flex-1 flex-col items-center justify-center overflow-hidden px-5 pb-20 text-slate-100">
      <div className="br-aurora-orb -top-20 left-[18%] h-[360px] w-[360px] bg-blue-600/25" aria-hidden="true" />
      <div className="br-aurora-orb br-aurora-orb-b bottom-0 right-[14%] h-[340px] w-[340px] bg-rose-600/18" aria-hidden="true" />
      <div className="br-grid-lines pointer-events-none absolute inset-0" aria-hidden="true" />

      <div className="br-glass relative w-full max-w-[560px] rounded-[16px] p-8 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.75)]">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-[11.5px] font-semibold tracking-wider text-sky-400 uppercase">
            <span className="br-live-dot h-2 w-2 rounded-full bg-sky-400" />
            BlastRadius Pipeline
          </span>
          <span className="tabular-nums text-[12px] font-semibold text-slate-300">{pct}%</span>
        </div>

        <h2 className="mt-2 truncate text-[16px] font-semibold text-white">
          {targetUrl.replace(/^https?:\/\/github\.com\//i, "")}
        </h2>

        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-sky-400 transition-all duration-300 ease-out"
            style={{ width: `${Math.max(6, pct)}%` }}
          />
        </div>

        <ul className="mt-6 flex flex-col gap-3">
          {PIPELINE_STEPS.map((label, idx) => {
            const done = idx < mappedStep;
            const current = idx === mappedStep;
            return (
              <li key={label} className="flex items-center gap-3 text-[13.5px]">
                <span
                  className="grid h-5.5 w-5.5 shrink-0 place-items-center rounded-full border transition-all duration-300"
                  style={{
                    borderColor: done
                      ? "rgba(34,197,94,0.55)"
                      : current
                        ? "rgba(56,189,248,0.65)"
                        : "rgba(148,163,184,0.22)",
                    background: done
                      ? "rgba(34,197,94,0.16)"
                      : current
                        ? "rgba(56,189,248,0.15)"
                        : "rgba(255,255,255,0.03)",
                    color: done ? "#4ade80" : current ? "#38bdf8" : "#64748b",
                  }}
                >
                  {done ? (
                    <Check className="h-3 w-3" strokeWidth={2.75} />
                  ) : current ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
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
