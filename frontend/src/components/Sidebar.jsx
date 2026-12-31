import {
  Activity,
  AlertTriangle,
  BarChart3,
  FileWarning,
  GitPullRequest,
  History,
  LayoutGrid,
  Network,
  Settings,
  ShieldCheck,
  Sparkles,
  TestTube2,
  Users,
  X,
} from "lucide-react";

export default function Sidebar({
  activeView,
  activeSection,
  onSelect,
  onSelectSection,
  highCount,
  totalCount,
  report,
  openMobile,
  onCloseMobile,
  storageMode,
}) {
  const workspaceItems = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: LayoutGrid,
      badge: highCount > 0 ? { type: "high", text: `${highCount} high` } : null,
    },
    {
      id: "analyze",
      label: "Analyze PR",
      icon: GitPullRequest,
      badge: null,
    },
    {
      id: "reports",
      label: "History",
      icon: History,
      badge: totalCount > 0 ? { type: "count", text: `${totalCount}` } : null,
    },
    {
      id: "validation",
      label: "Validation",
      icon: ShieldCheck,
      badge: null,
    },
    {
      id: "settings",
      label: "Settings",
      icon: Settings,
      badge: null,
    },
  ];

  const hasContract = Boolean(report?.contract?.contract_break || report?.contract?.db_schema_change);
  const breaksCount = report?.breaks?.length || 0;
  const testsCount = report?.tests?.length || 0;
  const revCount = report?.reviewers?.length || 0;
  const depCount = report?.graphMetrics?.reachable_dependents ?? Math.max(0, (report?.nodes?.length || 1) - 1);

  const reportSections = [
    {
      id: "sec-verdict",
      label: "Risk Score & Verdict",
      icon: Activity,
      badge: report ? `${report.score}` : null,
      tone: report?.tier === "high" ? "high" : report?.tier === "medium" ? "medium" : "low",
    },
    {
      id: "sec-breakdown",
      label: "Score Breakdown",
      icon: BarChart3,
      badge: report ? "6" : null,
      tone: "neutral",
    },
    {
      id: "sec-contract",
      label: "Contract Breaks",
      icon: FileWarning,
      badge: report ? (hasContract ? "Break" : "Safe") : null,
      tone: hasContract ? "high" : "low",
    },
    {
      id: "sec-map",
      label: "Impact Map",
      icon: Network,
      badge: report ? `${depCount}` : null,
      tone: "neutral",
    },
    {
      id: "sec-breaks",
      label: "What Could Break",
      icon: AlertTriangle,
      badge: report && breaksCount > 0 ? `${breaksCount}` : null,
      tone: report && breaksCount > 0 ? "medium" : "neutral",
    },
    {
      id: "sec-tests",
      label: "Tests to Run",
      icon: TestTube2,
      badge: report && testsCount > 0 ? `${testsCount}` : null,
      tone: "neutral",
    },
    {
      id: "sec-reviewers",
      label: "Suggested Reviewers",
      icon: Users,
      badge: report && revCount > 0 ? `${revCount}` : null,
      tone: "neutral",
    },
    {
      id: "sec-summary",
      label: "AI Summary",
      icon: Sparkles,
      badge: report ? (report.ai_mode === "ai" ? "AI" : "Rule") : null,
      tone: "neutral",
    },
  ];

  const badgeStyles = {
    high: { bg: "rgba(239,68,68,0.14)", border: "rgba(239,68,68,0.34)", color: "#fca5a5" },
    medium: { bg: "rgba(245,158,11,0.14)", border: "rgba(245,158,11,0.34)", color: "#fcd34d" },
    low: { bg: "rgba(34,197,94,0.14)", border: "rgba(34,197,94,0.34)", color: "#86efac" },
    neutral: { bg: "rgba(255,255,255,0.06)", border: "transparent", color: "#cbd5e1" },
  };

  const renderNav = (
    <div className="flex h-full flex-col justify-between overflow-y-auto p-3.5">
      <div className="space-y-5">
        <div className="flex items-center justify-between px-2 lg:hidden">
          <span className="text-[13px] font-semibold text-white">Navigation</span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close menu"
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Group 1: Workspace */}
        <div>
          <p className="mb-2 px-2.5 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
            Workspace
          </p>
          <nav className="flex flex-col gap-0.5" aria-label="Workspace navigation">
            {workspaceItems.map((item) => {
              const Icon = item.icon;
              const active =
                activeView === item.id ||
                (item.id === "reports" && activeView === "history");
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item.id);
                    onCloseMobile?.();
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-[13px] font-medium transition-colors"
                  style={{
                    background: active ? "rgba(56, 189, 248, 0.12)" : "transparent",
                    borderColor: active ? "rgba(56, 189, 248, 0.28)" : "transparent",
                    color: active ? "#f8fafc" : "#94a3b8",
                  }}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className="h-4 w-4 shrink-0"
                      style={{ color: active ? "#38bdf8" : "#64748b" }}
                      strokeWidth={1.8}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {item.badge?.type === "high" && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/12 px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-rose-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                      {item.badge.text}
                    </span>
                  )}
                  {item.badge?.type === "count" && (
                    <span className="shrink-0 rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums text-slate-300">
                      {item.badge.text}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Group 2: Report Sections (All 8 core analysis modules right in the toolbar) */}
        <div className="border-t border-white/10 pt-4">
          <p className="mb-2 flex items-center justify-between px-2.5 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
            <span>Report Modules</span>
            {report && (
              <span className="tabular-nums text-[10px] font-medium text-sky-400 normal-case">
                {report.prNumber}
              </span>
            )}
          </p>
          <nav className="flex flex-col gap-0.5" aria-label="Report module navigation">
            {reportSections.map((sec) => {
              const Icon = sec.icon;
              const active = activeView === "report" && activeSection === sec.id;
              const bs = badgeStyles[sec.tone] || badgeStyles.neutral;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    onSelectSection(sec.id);
                    onCloseMobile?.();
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors"
                  style={{
                    background: active ? "rgba(255, 255, 255, 0.08)" : "transparent",
                    borderColor: active ? "rgba(255, 255, 255, 0.14)" : "transparent",
                    color: active ? "#ffffff" : "#94a3b8",
                  }}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Icon
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: active ? "#38bdf8" : "#64748b" }}
                      strokeWidth={1.8}
                    />
                    <span className="truncate">{sec.label}</span>
                  </span>

                  {sec.badge && (
                    <span
                      className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums"
                      style={{
                        background: bs.bg,
                        border: bs.border !== "transparent" ? `1px solid ${bs.border}` : "none",
                        color: bs.color,
                      }}
                    >
                      {sec.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Live engine status card */}
      <div className="mt-5 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-[11.5px]">
        <div className="flex items-center gap-2 font-medium text-slate-200">
          <span className="br-live-dot h-2 w-2 rounded-full bg-emerald-400" />
          <span>Engine Online</span>
        </div>
        <p className="mt-1 text-slate-400">
          Cache: <span className="text-slate-200">{storageMode === "mongodb" ? "MongoDB" : "Local JSON"}</span>
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-[252px] shrink-0 border-r border-white/10 bg-[#070b15]/85 backdrop-blur-md lg:block">
        <div className="sticky top-14 h-[calc(100vh-56px)]">{renderNav}</div>
      </aside>

      {openMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative z-10 h-full w-[264px] border-r border-white/10 bg-[#070b15]">
            {renderNav}
          </aside>
        </div>
      )}
    </>
  );
}
