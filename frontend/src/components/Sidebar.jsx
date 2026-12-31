import {
  GitPullRequest,
  History,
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

  const renderNav = (
    <div className="flex h-full flex-col justify-between p-4">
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

        <nav className="flex flex-col gap-1" aria-label="Workspace navigation">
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
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-colors"
                style={{
                  background: active ? "rgba(255, 255, 255, 0.08)" : "transparent",
                  color: active ? "#ffffff" : "#94a3b8",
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
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-rose-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                    {item.badge.text}
                  </span>
                )}
                {item.badge?.type === "count" && (
                  <span className="shrink-0 text-[11.5px] font-medium tabular-nums text-slate-500">
                    {item.badge.text}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-2 border-t border-white/10 px-2 pt-4 text-[12px] text-slate-400">
        <span className="br-live-dot h-2 w-2 rounded-full bg-emerald-400" />
        <span>Online · {storageMode === "mongodb" ? "MongoDB" : "Local JSON"}</span>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-[224px] shrink-0 border-r border-white/10 bg-[#060a14]/75 backdrop-blur-md lg:block">
        <div className="sticky top-14 h-[calc(100vh-56px)]">{renderNav}</div>
      </aside>

      {openMobile && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative z-10 h-full w-[248px] border-r border-white/10 bg-[#070b15]">
            {renderNav}
          </aside>
        </div>
      )}
    </>
  );
}
