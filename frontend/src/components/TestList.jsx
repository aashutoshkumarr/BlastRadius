import { useState } from "react";
import { Check } from "lucide-react";
import { pick } from "../i18n";

export default function TestList({ report, t, onCopy }) {
  const [checked, setChecked] = useState({});
  const total = report.tests.length;
  const doneCount = report.tests.filter((tst) => checked[`${report.id || report.report_id}:${tst.id}`]).length;
  const allDone = total > 0 && doneCount === total;

  return (
    <section className="br-glass rounded-[14px] p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold text-white">{t.testsHeading}</h2>
        <span className="tabular-nums text-[12px] text-slate-400">
          {doneCount} / {total}
        </span>
      </div>

      <div className="flex flex-col gap-2.5">
        {report.tests.map((tst) => {
          const key = `${report.id || report.report_id}:${tst.id}`;
          const done = Boolean(checked[key]);
          return (
            <label
              key={tst.id}
              className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-white/10 bg-slate-950/45 px-3 py-2.5 transition-colors hover:border-white/20 hover:bg-white/[0.03]"
            >
              <input
                type="checkbox"
                checked={done}
                onChange={(e) => setChecked((prev) => ({ ...prev, [key]: e.target.checked }))}
                className="sr-only"
              />
              <span
                className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors"
                style={{
                  borderColor: done ? "#22c55e" : "rgba(148,163,184,0.35)",
                  background: done ? "#22c55e" : "transparent",
                  color: "#052e16",
                }}
              >
                {done && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[13px] font-medium ${done ? "text-slate-500 line-through" : "text-slate-100"}`}>
                  {pick(tst.name)}
                </span>
                <span className="mt-0.5 block font-mono text-[11px] text-slate-400">{tst.file}</span>
                {tst.missing && (
                  <div className="mt-1.5 space-y-1">
                    <span className="inline-block rounded border border-rose-500/35 bg-rose-500/15 px-1.5 py-0.5 text-[10.5px] font-medium text-rose-300">
                      {t.missingTestBadge}
                    </span>
                    {tst.manual_check && (
                      <p className="text-[11px] leading-snug text-slate-400">
                        {pick(tst.manual_check)}
                      </p>
                    )}
                  </div>
                )}
              </span>
            </label>
          );
        })}
      </div>

      {allDone && (
        <div className="mt-3 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-[12.5px] font-medium text-emerald-300">
          {t.allTestsDone}
        </div>
      )}

      <button
        type="button"
        onClick={() => onCopy(report.testCmd, "Test command copied")}
        className="mt-3.5 cursor-pointer text-[12.5px] font-medium text-sky-400 hover:text-sky-300"
      >
        {t.copyCmd}
      </button>
    </section>
  );
}
