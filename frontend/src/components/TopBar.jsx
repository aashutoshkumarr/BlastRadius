import { Github, Menu, Search } from "lucide-react";

export default function TopBar({
  t,
  mode,
  onGoHome,
  onOpenDashboard,
  onOpenPalette,
  onToggleMobileMenu,
  authStatus,
  onOpenSignIn,
  onDisconnectGithub,
}) {
  return (
    <header
      className="sticky top-0 z-40 h-14 border-b transition-colors duration-300"
      style={{
        background: "rgba(6, 9, 19, 0.84)",
        borderColor: "rgba(255, 255, 255, 0.08)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
      }}
    >
      <div className="mx-auto flex h-full max-w-[1480px] items-center justify-between gap-4 px-4 sm:px-5">
        <div className="flex items-center gap-3.5">
          {mode === "workspace" && (
            <button
              type="button"
              onClick={onToggleMobileMenu}
              aria-label="Open workspace menu"
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onGoHome}
            className="flex cursor-pointer items-center gap-2 text-[15px] font-semibold tracking-tight text-slate-50"
          >
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="9" stroke="#60a5fa" strokeOpacity="0.65" strokeWidth="1.75" />
              <circle cx="12" cy="12" r="3.2" fill="#f8fafc" />
            </svg>
            <span>BlastRadius</span>
          </button>

          {mode === "home" && (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="hidden cursor-pointer rounded-md px-2.5 py-1 text-[13px] font-medium text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white sm:inline-flex"
            >
              Dashboard
            </button>
          )}
        </div>

        {/* Center Command Palette Trigger (`Ctrl+K`) */}
        <button
          type="button"
          onClick={onOpenPalette}
          className="hidden h-8.5 w-full max-w-[340px] cursor-pointer items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-[12.5px] text-slate-400 transition-colors hover:border-white/20 hover:bg-white/[0.06] hover:text-slate-200 md:flex"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            <span>Search or jump to...</span>
          </span>
          <kbd className="rounded border border-white/15 bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
            Ctrl K
          </kbd>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenPalette}
            aria-label="Open command palette"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white md:hidden"
          >
            <Search className="h-4 w-4" />
          </button>

          {mode === "home" && (
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById("home-pr-input");
                window.scrollTo({ top: 0, behavior: "smooth" });
                window.setTimeout(() => el?.focus(), 420);
              }}
              className="hidden cursor-pointer rounded-md border border-sky-400/35 bg-sky-500/15 px-3 py-1.5 text-[12.5px] font-semibold text-sky-300 transition-colors hover:border-sky-400/60 hover:bg-sky-500/25 hover:text-white sm:inline-flex"
            >
              Try BlastRadius
            </button>
          )}

          {authStatus?.connected && authStatus?.user ? (
            <div className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-slate-900/80 px-2.5 py-1 text-[12.5px] text-white">
              {authStatus.user.avatar_url && (
                <img src={authStatus.user.avatar_url} alt="" className="h-5 w-5 rounded-full" />
              )}
              <span className="font-medium">@{authStatus.user.login}</span>
              <button
                type="button"
                onClick={onDisconnectGithub}
                className="cursor-pointer text-[11.5px] font-medium text-rose-400 hover:underline"
              >
                {t.disconnectGithub}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenSignIn}
                className="cursor-pointer rounded-md px-3 py-1.5 text-[13px] font-medium text-slate-300 transition-colors hover:text-white"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={onOpenSignIn}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/20 bg-white px-3 py-1.5 text-[13px] font-semibold text-slate-950 transition-colors hover:bg-slate-200"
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
