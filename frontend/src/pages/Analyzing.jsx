import { Check } from "lucide-react";

export default function Analyzing({ t, activeStep, targetUrl }) {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-56px)] max-w-[460px] flex-col justify-center px-5 pb-20">
      <div className="rounded-[12px] border border-[#e5e7eb] bg-white p-8">
        <p className="mb-1 text-[12px] font-medium tracking-wide text-[#6b7280] uppercase">BlastRadius</p>
        <h2 className="mb-6 truncate text-[15px] font-medium text-[#111827]">
          {targetUrl.replace(/^https?:\/\/github\.com\//i, "")}
        </h2>

        <ul className="flex flex-col gap-4">
          {t.scanSteps.map((label, idx) => {
            const done = idx < activeStep;
            const current = idx === activeStep;
            return (
              <li key={idx} className="flex items-center gap-3 text-[15px]">
                <span
                  className="grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors"
                  style={{
                    borderColor: done ? "#15803d" : current ? "#111827" : "#d1d5db",
                    background: done ? "#f0fdf4" : current ? "#111827" : "#ffffff",
                    color: done ? "#15803d" : "#ffffff",
                  }}
                >
                  {done ? <Check className="h-3 w-3" strokeWidth={2.75} /> : current ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                </span>
                <span style={{ color: done || current ? "#111827" : "#9ca3af", fontWeight: current ? 600 : 400 }}>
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
