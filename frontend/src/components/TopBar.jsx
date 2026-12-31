import { Github } from "lucide-react";

export default function TopBar({
  t,
  lang,
  setLang,
  mode,
  view,
  setView,
  onGoHome,
  authStatus,
  onConnectGithub,
  onDisconnectGithub,
}) {
  return (
    <header className="sticky top-0 z-40 h-14 border-b border-[#e5e7eb] bg-white">
      <div className="mx-auto flex h-full max-w-[1240px] items-center justify-between gap-4 px-5">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={onGoHome}
            className="flex cursor-pointer items-center gap-2 text-[15px] font-semibold tracking-tight text-[#111827]"
          >
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 text-[#111827]" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.75" />
              <circle cx="12" cy="12" r="3.2" fill="currentColor" />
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
          {mode !== "home" && (
            <button type="button" onClick={onGoHome} className="hidden cursor-pointer text-[13px] font-medium text-[#1d4ed8] hover:text-[#1e40af] sm:inline">
              {t.backHome}
            </button>
          )}

          <div className="inline-flex rounded-md border border-[#e5e7eb] bg-[#f6f8fa] p-0.5 text-[11.5px] font-medium">
            {["hi", "en"].map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className="cursor-pointer rounded px-2 py-0.5 uppercase transition-colors"
                style={{
                  background: lang === code ? "#ffffff" : "transparent",
                  color: lang === code ? "#111827" : "#6b7280",
                  border: lang === code ? "1px solid #e5e7eb" : "1px solid transparent",
                }}
              >
                {code}
              </button>
            ))}
          </div>

          {authStatus?.connected && authStatus?.user ? (
            <div className="inline-flex items-center gap-2 rounded-md border border-[#d1d5db] bg-white px-2.5 py-1 text-[12.5px]">
              {authStatus.user.avatar_url && (
                <img src={authStatus.user.avatar_url} alt="" className="h-5 w-5 rounded-full" />
              )}
              <span className="font-medium text-[#111827]">@{authStatus.user.login}</span>
              <button
                type="button"
                onClick={onDisconnectGithub}
                className="cursor-pointer text-[11.5px] font-medium text-[#b91c1c] hover:underline"
              >
                {lang === "hi" ? "Hatao" : "Disconnect"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onConnectGithub}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#d1d5db] bg-white px-3 py-1.5 text-[13px] font-medium text-[#111827] transition-colors hover:bg-[#f6f8fa]"
            >
              <Github className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.connectGithub}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
