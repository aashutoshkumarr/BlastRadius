import { useEffect, useRef } from "react";
import { ArrowRight, Github, Lock, ShieldCheck, X } from "lucide-react";

export default function SignInModal({
  open,
  onClose,
  isDark,
  authStatus,
  onGithubOAuth,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);

  const oauthReady = Boolean(authStatus?.oauth_configured);

  return (
    <dialog
      ref={ref}
      className="br-dialog overflow-hidden"
      style={{
        width: "min(440px, calc(100vw - 32px))",
        background: isDark ? "#0d1322" : "#ffffff",
        borderColor: isDark ? "rgba(148, 163, 184, 0.22)" : "#d1d5db",
        color: isDark ? "#f8fafc" : "#111827",
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="grid h-9 w-9 place-items-center rounded-lg border"
              style={{
                borderColor: isDark ? "rgba(96, 165, 250, 0.35)" : "#e5e7eb",
                background: isDark ? "rgba(59, 130, 246, 0.12)" : "#f6f8fa",
              }}
            >
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  stroke={isDark ? "#60a5fa" : "#111827"}
                  strokeOpacity={isDark ? "0.8" : "0.35"}
                  strokeWidth="1.75"
                />
                <circle cx="12" cy="12" r="3.2" fill={isDark ? "#f8fafc" : "#111827"} />
              </svg>
            </div>
            <div>
              <h2 className="text-[16px] font-semibold tracking-tight">
                Sign in to BlastRadius
              </h2>
              <p className="text-[12.5px]" style={{ color: isDark ? "#94a3b8" : "#6b7280" }}>
                Connect your GitHub account safely via OAuth
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-md transition-colors"
            style={{ color: isDark ? "#94a3b8" : "#6b7280" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 space-y-3">
          <button
            type="button"
            onClick={onGithubOAuth}
            className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg px-4 py-2.5 text-[14px] font-semibold transition-opacity hover:opacity-90"
            style={{
              background: isDark ? "#f8fafc" : "#111827",
              color: isDark ? "#090d16" : "#ffffff",
            }}
          >
            <Github className="h-4.5 w-4.5" />
            <span>Continue with GitHub</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          {!oauthReady && (
            <div
              className="rounded-lg border px-3.5 py-2.5 text-[12px] leading-relaxed"
              style={{
                borderColor: isDark ? "rgba(245, 158, 11, 0.3)" : "#fde68a",
                background: isDark ? "rgba(245, 158, 11, 0.08)" : "#fffbeb",
                color: isDark ? "#fcd34d" : "#92400e",
              }}
            >
              GitHub OAuth keys (<code className="font-mono">GITHUB_CLIENT_ID</code> / <code className="font-mono">GITHUB_CLIENT_SECRET</code>) are not configured on this server yet. Public repositories work immediately without signing in.
            </div>
          )}

          <div className="flex items-center gap-3 py-1">
            <span className="h-px flex-1" style={{ background: isDark ? "rgba(255,255,255,0.1)" : "#e5e7eb" }} />
            <span className="text-[11px] font-medium uppercase" style={{ color: isDark ? "#64748b" : "#9ca3af" }}>
              or
            </span>
            <span className="h-px flex-1" style={{ background: isDark ? "rgba(255,255,255,0.1)" : "#e5e7eb" }} />
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex w-full cursor-pointer items-center justify-center rounded-lg border px-4 py-2 text-[13.5px] font-medium transition-colors"
            style={{
              borderColor: isDark ? "rgba(148, 163, 184, 0.22)" : "#d1d5db",
              background: isDark ? "rgba(255, 255, 255, 0.04)" : "#ffffff",
              color: isDark ? "#e2e8f0" : "#111827",
            }}
          >
            Continue without signing in (public repos)
          </button>
        </div>

        <div
          className="mt-5 space-y-2 border-t pt-4 text-[11.5px]"
          style={{
            borderColor: isDark ? "rgba(255,255,255,0.08)" : "#e5e7eb",
            color: isDark ? "#94a3b8" : "#6b7280",
          }}
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            <span>No password ever requested — official GitHub OAuth only.</span>
          </div>
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 shrink-0 text-sky-500" />
            <span>Session token stays encrypted server-side in an HttpOnly cookie.</span>
          </div>
        </div>
      </div>
    </dialog>
  );
}
