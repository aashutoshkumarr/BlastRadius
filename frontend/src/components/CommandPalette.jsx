import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Columns2,
  Download,
  FileText,
  GitPullRequest,
  History,
  LayoutGrid,
  MessageSquare,
  RefreshCw,
  Search,
  Settings,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { pick } from "../i18n";

export default function CommandPalette({
  open,
  onClose,
  reports,
  activeReport,
  onNavigate,
  onAnalyze,
  onOpenReport,
  onCopyShare,
  onExportJson,
  onOpenComment,
  onReanalyze,
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && open) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const commands = useMemo(() => {
    const list = [
      { id: "nav-dash", group: "Navigate", label: "Dashboard", icon: LayoutGrid, run: () => onNavigate("dashboard") },
      { id: "nav-analyze", group: "Navigate", label: "Analyze a Pull Request", icon: GitPullRequest, run: () => onNavigate("analyze") },
      { id: "nav-compare", group: "Navigate", label: "Compare Two PRs", icon: Columns2, run: () => onNavigate("compare") },
      { id: "nav-history", group: "Navigate", label: "History & Saved Reports", icon: History, run: () => onNavigate("reports") },
      { id: "nav-val", group: "Navigate", label: "100-PR Validation Proof", icon: ShieldCheck, run: () => onNavigate("validation") },
      { id: "nav-set", group: "Navigate", label: "Settings & System Status", icon: Settings, run: () => onNavigate("settings") },
    ];

    if (activeReport) {
      list.push(
        { id: "act-share", group: "Current Report", label: `Copy Share Link (${activeReport.prNumber})`, icon: Share2, run: onCopyShare },
        { id: "act-comment", group: "Current Report", label: "Open GitHub PR Comment Markdown", icon: MessageSquare, run: onOpenComment },
        { id: "act-export", group: "Current Report", label: "Export Report as JSON", icon: Download, run: onExportJson },
        { id: "act-re", group: "Current Report", label: `Re-analyze ${activeReport.prNumber}`, icon: RefreshCw, run: onReanalyze }
      );
    }

    const demoUrls = [
      { id: "demo-418", label: "Sample #418 — Login API rename (84 / 100)", url: "https://github.com/acme-pay/auth-service/pull/418" },
      { id: "demo-421", label: "Sample #421 — Large refactor w/ tests (35 / 100)", url: "https://github.com/acme-pay/payment-service/pull/421" },
      { id: "demo-425", label: "Sample #425 — Small safe helper fix (12 / 100)", url: "https://github.com/acme-pay/auth-service/pull/425" },
    ];
    for (const d of demoUrls) {
      list.push({ id: d.id, group: "Sample PRs", label: d.label, icon: GitPullRequest, run: () => onAnalyze(d.url) });
    }

    for (const r of (reports || []).slice(0, 6)) {
      list.push({
        id: `rep-${r.report_id}`,
        group: "Recent Reports",
        label: `${r.prNumber} · ${pick(r.title)} (${r.score})`,
        icon: FileText,
        run: () => onOpenReport(r.report_id, r.url),
      });
    }

    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)
    );
  }, [query, reports, activeReport, onNavigate, onAnalyze, onOpenReport, onCopyShare, onExportJson, onOpenComment, onReanalyze]);

  if (!open) return null;

  const grouped = commands.reduce((acc, item) => {
    (acc[item.group] ||= []).push(item);
    return acc;
  }, {});

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[12vh] backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-[580px] overflow-hidden rounded-2xl border border-white/15 bg-[#0b1120] shadow-[0_32px_90px_-16px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
          <Search className="h-4.5 w-4.5 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, PR reports, or actions..."
            className="w-full bg-transparent text-[14.5px] text-white placeholder-slate-500 focus:outline-none"
          />
          <kbd className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {Object.keys(grouped).length === 0 ? (
            <p className="px-4 py-8 text-center text-[13px] text-slate-500">
              No matching commands or reports.
            </p>
          ) : (
            Object.entries(grouped).map(([group, items]) => (
              <div key={group} className="mb-2 last:mb-0">
                <p className="px-3 py-1.5 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
                  {group}
                </p>
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        item.run();
                      }}
                      className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-[13.5px] text-slate-200 transition-colors hover:bg-sky-500/15 hover:text-white"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-sky-300" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-600 opacity-0 transition-opacity group-hover:text-sky-300 group-hover:opacity-100" />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
