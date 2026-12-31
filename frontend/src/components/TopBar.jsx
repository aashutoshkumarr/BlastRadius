import { Github } from "lucide-react";

export default function TopBar({
  t,
  mode,
  view,
  setView,
  onGoHome,
  authStatus,
  onOpenSignIn,
  onConnectGithub,
  onDisconnectGithub,
}) {
  const isDark = mode === "home";

  return (
    <header
      className="sticky top-0 z-40 h-14 border-b transition-colors duration-300"
      style={{
        background: isDark ? "rgba(6, 9, 19, 0.72)" : "rgba(255, 255, 255, 0.88)",
        borderColor: isDark ? "rgba(148, 163, 184, 0.14)" : "#e5e7eb",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
      }}
    >
      <div className="mx-auto flex h-full max-w-[1240px] items-center justify-between gap-4 px-5">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={onGoHome}
            className="flex cursor-pointer items-center gap-2 text-[15px] font-semibold tracking-tight transition-colors"
            style={{ color: isDark ? "#f8fafc" : "#111827" }}
          >
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
              <circle
                cx="12"
                cy="12"
                r="9"
                stroke={isDark ? "#60a5fa" : "currentColor"}
                strokeOpacity={isDark ? "0.65" : "0.28"}
                strokeWidth="1.75"
              />
              <circle cx="12" cy="12" r="3.2" fill={isDark ? "#f8fafc" : "currentColor"} />
            </svg>
            <span>BlastRadius</span>
          </button>

          {mode !== "home" && (
            <nav className="hidden items-center gap-1 sm:flex" aria-label="Workspace navigation">
              {[
                { id: "report", label: t.navReport },
                { id: "history", label: t.navHistory },
              ].map((item) => {
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id)}
                    className="cursor-pointer rounded-md px-2.5 py-1 text-[13px] font-medium transition-colors"
                    style={{ color: active ? "#111827" : "#6b7280", background: active ? "#f3f4f6" : "transparent" }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3">
          {mode === "home" && (
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById("home-pr-input");
                window.scrollTo({ top: 0, behavior: "smooth" });
                window.setTimeout(() => el?.focus(), 420);
              }}
              className="hidden cursor-pointer rounded-md border border-sky-400/35 bg-sky-500/15 px-3 py-1.5 text-[12.5px] font-semibold text-sky-300 transition-colors hover:border-sky-400/60 hover:bg-sky-500/25 hover:text-white md:inline-flex"
            >
              Try BlastRadius
            </button>
          )}

          {mode !== "home" && (
            <button type="button" onClick={onGoHome} className="hidden cursor-pointer text-[13px] font-medium text-[#1d4ed8] hover:text-[#1e40af] sm:inline">
              {t.backHome}
            </button>
          )}

          {authStatus?.connected && authStatus?.user ? (
            <div
              className="inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-[12.5px]"
              style={{
                borderColor: isDark ? "rgba(148, 163, 184, 0.24)" : "#d1d5db",
                background: isDark ? "rgba(15, 23, 42, 0.72)" : "#ffffff",
                color: isDark ? "#f8fafc" : "#111827",
              }}
            >
              {authStatus.user.avatar_url && (
                <img src={authStatus.user.avatar_url} alt="" className="h-5 w-5 rounded-full" />
              )}
              <span className="font-medium">@{authStatus.user.login}</span>
              <button
                type="button"
                onClick={onDisconnectGithub}
                className="cursor-pointer text-[11.5px] font-medium text-[#ef4444] hover:underline"
              >
                {t.disconnectGithub}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenSignIn}
                className="cursor-pointer rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors"
                style={{
                  color: isDark ? "#cbd5e1" : "#374151",
                }}
              >
                Log in
              </button>
              <button
                type="button"
                onClick={onOpenSignIn}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-[13px] font-semibold transition-colors"
                style={{
                  borderColor: isDark ? "rgba(255, 255, 255, 0.22)" : "#111827",
                  background: isDark ? "#f8fafc" : "#111827",
                  color: isDark ? "#090d16" : "#ffffff",
                }}
              >
                <Github className="h-3.5 w-3.5" />
                <span>Sign in</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
