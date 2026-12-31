import { useState } from "react";
import { Check } from "lucide-react";
import { pick } from "../i18n";

export default function TestList({ report, t, lang, onCopy }) {
  const [checked, setChecked] = useState({});
  const total = report.tests.length;
  const doneCount = report.tests.filter((tst) => checked[`${report.id || report.report_id}:${tst.id}`]).length;
  const allDone = total > 0 && doneCount === total;

  return (
    <section className="br-surface p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold text-[#111827]">{t.testsHeading}</h2>
        <span className="tabular-nums text-[12px] text-[#6b7280]">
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
              className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#e5e7eb] px-3 py-2.5 transition-colors hover:bg-[#f6f8fa]"
            >
              <input
                type="checkbox"
                checked={done}
                onChange={(e) => setChecked((prev) => ({ ...prev, [key]: e.target.checked }))}
                className="sr-only"
              />
              <span
                className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors"
                style={{ borderColor: done ? "#15803d" : "#d1d5db", background: done ? "#15803d" : "#ffffff", color: "#ffffff" }}
              >
                {done && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[13px] font-medium ${done ? "text-[#6b7280] line-through" : "text-[#111827]"}`}>
                  {pick(tst.name, lang)}
                </span>
                <span className="mt-0.5 block text-[11.5px] text-[#6b7280]">{tst.file}</span>
                {tst.missing && (
                  <div className="mt-1 space-y-1">
                    <span className="inline-block rounded border border-[#fecaca] bg-[#fef2f2] px-1.5 py-0.5 text-[10.5px] font-medium text-[#b91c1c]">
                      {lang === "hi" ? "Yahan test missing hai" : "Test missing here"}
                    </span>
                    {tst.manual_check && (
                      <p className="text-[11px] leading-snug text-[#6b7280]">
                        {pick(tst.manual_check, lang)}
                      </p>
                    )}
                  </div>
                )}
              </span>
            </label>
          );
        })}
      </div>

      {/* All-ticked ready message */}
      {allDone && (
        <div className="mt-3 rounded-md border border-[#bbf7d0] bg-[#f0fdf4] px-3 py-2 text-[12.5px] font-medium text-[#15803d]">
          {lang === "hi" ? "Ab merge ke liye tayyar ho ✓" : "Ready to merge ✓"}
        </div>
      )}

      <button
        type="button"
        onClick={() => onCopy(report.testCmd, lang === "hi" ? "Test command copy ho gaya" : "Test command copied")}
        className="mt-3.5 cursor-pointer text-[12.5px] font-medium text-[#1d4ed8] hover:text-[#1e40af]"
      >
        {t.copyCmd}
      </button>
    </section>
  );
}
