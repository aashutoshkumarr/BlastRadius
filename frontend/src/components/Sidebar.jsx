import {
  FileText,
  GitPullRequest,
  LayoutGrid,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";

export default function Sidebar({
  activeView,
  onSelect,
  highCount,
  totalCount,
  hasReport,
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
      badge: null,
    },
    {
      id: "reports",
      label: hasReport ? "Reports" : "Reports",
      icon: FileText,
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

  const renderNav = (
    <div className="flex h-full flex-col justify-between p-3.5">
      <div>
        <div className="mb-4 flex items-center justify-between px-2 lg:hidden">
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

        <p className="mb-2 px-2.5 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
          Workspace
        </p>

        <nav className="flex flex-col gap-1" aria-label="Sidebar navigation">
          {items.map((item) => {
            const Icon = item.icon;
            const active =
              activeView === item.id ||
              (item.id === "reports" && (activeView === "history" || activeView === "report"));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item.id);
                  onCloseMobile?.();
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg border px-3 py-2.5 text-[13.5px] font-medium transition-colors"
                style={{
                  background: active ? "rgba(56, 189, 248, 0.12)" : "transparent",
                  borderColor: active ? "rgba(56, 189, 248, 0.28)" : "transparent",
                  color: active ? "#f8fafc" : "#94a3b8",
                }}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className="h-4 w-4 shrink-0"
                    style={{ color: active ? "#38bdf8" : "#64748b" }}
                    strokeWidth={1.8}
                  />
                  <span>{item.label}</span>
                </span>

                {item.badge?.type === "high" && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/12 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-rose-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                    {item.badge.text}
                  </span>
                )}
                {item.badge?.type === "count" && (
                  <span className="rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-300">
                    {item.badge.text}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Subtle live engine status card at bottom of sidebar */}
      <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3 text-[11.5px]">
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
      {/* Desktop persistent left sidebar */}
      <aside className="hidden w-[238px] shrink-0 border-r border-white/10 bg-[#070b15]/80 backdrop-blur-md lg:block">
        <div className="sticky top-14 h-[calc(100vh-56px)]">{renderNav}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {openMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative z-10 h-full w-[256px] border-r border-white/10 bg-[#070b15]">
            {renderNav}
          </aside>
        </div>
      )}
    </>
  );
}
