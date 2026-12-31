import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { pick } from "../i18n";

function buildMarkdown(report) {
  const rows = report.factors
    .map((f) => `| ${pick(f.name)} | **${f.pts} / ${f.max}** | ${pick(f.note)} |`)
    .join("\n");
  const breaks = (report.breaks || [])
    .map((b) => `- **${pick(b.title)}** (${b.tier}): ${pick(b.desc)}`)
    .join("\n");
  const tests = (report.tests || [])
    .map((tst) => `- [ ] \`${tst.file}\` — ${pick(tst.name)}`)
    .join("\n");
  const mentions = (report.reviewers || []).map((r) => r.handle).join(" ");

  return `## BlastRadius Report — **${report.score}/100**

**PR:** \`${report.repo}\` ${report.prNumber} — ${pick(report.title)}

### Summary
${pick(report.reasonLead).replace(/<[^>]+>/g, "")}

| Factor | Score | Detail |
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

export default function PrCommentModal({ open, onClose, report, t, onCopy }) {
  const ref = useRef(null);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);

  if (!report) return null;
  const md = buildMarkdown(report);

  return (
    <dialog
      ref={ref}
      className="br-dialog overflow-hidden"
      style={{
        background: "#0d1322",
        borderColor: "rgba(148, 163, 184, 0.22)",
        color: "#f8fafc",
      }}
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
            <h2 className="text-[16px] font-semibold text-white">{t.dialogTitle}</h2>
            <p className="text-[12.5px] text-slate-400">{t.dialogSub}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeLabel}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <pre className="max-h-[360px] overflow-auto rounded-lg border border-white/10 bg-[#050810] p-4 font-mono text-[12px] leading-relaxed text-slate-200 whitespace-pre-wrap">
          {md}
        </pre>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-3.5 py-1.5 text-[13px] font-medium text-slate-200 hover:bg-white/10"
          >
            {t.closeLabel}
          </button>
          <button
            type="button"
            onClick={() => onCopy(md, "Markdown copied")}
            className="cursor-pointer rounded-lg bg-gradient-to-r from-blue-500 to-sky-500 px-3.5 py-1.5 text-[13px] font-semibold text-white hover:brightness-110"
          >
            {t.copyMd}
          </button>
        </div>
      </div>
    </dialog>
  );
}
