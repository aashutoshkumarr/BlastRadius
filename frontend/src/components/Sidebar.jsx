import {
  Columns2,
  GitPullRequest,
  History,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { pick } from "../i18n";

export default function Sidebar({
  activeView,
  onSelect,
  onOpenReport,
  reports,
  highCount,
  totalCount,
  collapsed,
  onToggleCollapse,
  openMobile,
  onCloseMobile,
  storageMode,
}) {
  const items = [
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
    },
    {
      id: "compare",
      label: "Compare PRs",
      icon: Columns2,
      badge: { type: "new", text: "New" },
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
    },
    {
      id: "settings",
      label: "Settings",
      icon: Settings,
    },
  ];

  const tierDot = { high: "#ef4444", medium: "#f59e0b", low: "#22c55e" };

  const renderNav = (isCompact) => (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="space-y-5">
        <div className="flex items-center justify-between px-1.5 lg:hidden">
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

        <nav className="flex flex-col gap-1" aria-label="Workspace toolbar">
          {items.map((item) => {
            const Icon = item.icon;
            const active =
              activeView === item.id ||
              (item.id === "reports" && (activeView === "history" || activeView === "report"));
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                onClick={() => {
                  onSelect(item.id);
                  onCloseMobile?.();
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2.5 text-[13.5px] font-medium transition-colors"
                style={{
                  justifyContent: isCompact ? "center" : "space-between",
                  background: active ? "rgba(56, 189, 248, 0.14)" : "transparent",
                  color: active ? "#ffffff" : "#94a3b8",
                }}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className="h-4 w-4 shrink-0"
                    style={{ color: active ? "#38bdf8" : "#64748b" }}
                    strokeWidth={1.85}
                  />
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </span>

                {!isCompact && item.badge?.type === "high" && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-rose-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                    {item.badge.text}
                  </span>
                )}
                {!isCompact && item.badge?.type === "new" && (
                  <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                    {item.badge.text}
                  </span>
                )}
                {!isCompact && item.badge?.type === "count" && (
                  <span className="shrink-0 text-[11.5px] font-medium tabular-nums text-slate-500">
                    {item.badge.text}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Pinned Quick PR Switcher (expanded mode only) */}
        {!isCompact && Array.isArray(reports) && reports.length > 0 && (
          <div className="border-t border-white/[0.08] pt-4">
            <p className="mb-2 px-2.5 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
              Recent PRs
            </p>
            <div className="flex flex-col gap-0.5">
              {reports.slice(0, 4).map((r) => (
                <button
                  key={r.cache_key || r.url}
                  type="button"
                  onClick={() => {
                    onOpenReport?.(r.report_id, r.url);
                    onCloseMobile?.();
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-slate-300 transition-colors hover:bg-white/[0.05] hover:text-white"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: tierDot[r.tier] || "#94a3b8" }} />
                    <span className="truncate">{r.prNumber} · {pick(r.title)}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-[11px] font-semibold text-slate-400">
                    {r.score}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Collapse Control + Online indicator */}
      <div className="space-y-2 border-t border-white/[0.08] pt-3">
        {!isCompact && (
          <div className="flex items-center gap-2 px-2 text-[11.5px] text-slate-400">
            <span className="br-live-dot h-2 w-2 rounded-full bg-emerald-400" />
            <span>Online · {storageMode === "mongodb" ? "MongoDB" : "Local JSON"}</span>
          </div>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={isCompact ? "Expand toolbar" : "Collapse toolbar"}
          className="hidden w-full cursor-pointer items-center justify-center gap-2 rounded-lg py-1.5 text-[12px] font-medium text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-white lg:flex"
        >
          {isCompact ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          {!isCompact && <span>Collapse</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className="hidden shrink-0 border-r border-white/[0.08] bg-[#060a14]/85 backdrop-blur-md transition-[width] duration-200 lg:block"
        style={{ width: collapsed ? "68px" : "244px" }}
      >
        <div className="sticky top-14 h-[calc(100vh-56px)]">{renderNav(collapsed)}</div>
      </aside>

      {openMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative z-10 h-full w-[256px] border-r border-white/10 bg-[#070b15]">
            {renderNav(false)}
          </aside>
        </div>
      )}
    </>
  );
}
