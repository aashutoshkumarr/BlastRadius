import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { pick } from "../i18n";

function buildMarkdown(report, lang) {
  const rows = report.factors
    .map((f) => `| ${pick(f.name, lang)} | **${Math.round((f.pts / f.max) * 100)}** | ${pick(f.note, lang)} |`)
    .join("\n");
  const breaks = report.breaks
    .map((b) => `- **${pick(b.title, lang)}** (${b.tier}): ${pick(b.desc, lang)}`)
    .join("\n");
  const tests = report.tests
    .map((tst) => `- [ ] \`${tst.file}\` — ${pick(tst.name, lang)}`)
    .join("\n");
  const mentions = report.reviewers.map((r) => r.handle).join(" ");

  return `## BlastRadius Report — **${report.score}/100**

**PR:** \`${report.repo}\` ${report.prNumber} — ${pick(report.title, lang)}

### Why
${pick(report.reasonLead, lang).replace(/<[^>]+>/g, "")}

| Factor | Score (0–100) | Detail |
| :--- | :---: | :--- |
${rows}

### What could break
${breaks}

### Run these tests first
${tests}

\`\`\`bash
${report.testCmd}
\`\`\`

**Suggested reviewers:** ${mentions}`;
}

export default function PrCommentModal({ open, onClose, report, t, lang, onCopy }) {
  const ref = useRef(null);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);

  if (!report) return null;
  const md = buildMarkdown(report, lang);

  return (
    <dialog
      ref={ref}
      className="br-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[#111827]">{t.dialogTitle}</h2>
            <p className="text-[12.5px] text-[#6b7280]">{t.dialogSub}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeLabel}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-md text-[#6b7280] hover:bg-[#f3f4f6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <pre className="max-h-[340px] overflow-auto rounded-md border border-[#e5e7eb] bg-[#f6f8fa] p-3.5 text-[12px] leading-relaxed text-[#374151] whitespace-pre-wrap">
          {md}
        </pre>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md border border-[#d1d5db] bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#111827] hover:bg-[#f6f8fa]"
          >
            {t.closeLabel}
          </button>
          <button
            type="button"
            onClick={() => onCopy(md, lang === "hi" ? "Markdown copy ho gaya" : "Markdown copied")}
            className="cursor-pointer rounded-md bg-[#1d4ed8] px-3.5 py-1.5 text-[13px] font-medium text-white hover:bg-[#1e40af]"
          >
            {t.copyMd}
          </button>
        </div>
      </div>
    </dialog>
  );
}
