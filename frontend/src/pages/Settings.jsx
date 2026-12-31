import { CheckCircle2, Database, Github, Lock, Server, Sparkles } from "lucide-react";

export default function Settings({
  health,
  authStatus,
  onOpenSignIn,
  onDisconnectGithub,
}) {
  const statusRows = [
    {
      icon: Server,
      label: "Backend Engine",
      value: health?.status === "ok" ? "Python FastAPI + NetworkX (Online)" : "Checking...",
      ok: health?.status === "ok",
    },
    {
      icon: Database,
      label: "Database & Report Cache",
      value: health?.storage === "mongodb" ? "MongoDB Connected" : "Local JSON Fallback (set MONGO_URI for persistent Atlas)",
      ok: health?.storage === "mongodb",
    },
    {
      icon: Sparkles,
      label: "AI Explainer (Optional)",
      value: health?.ai_mode === "ai" ? "Gemini API Active (8s timeout + validator)" : "Rule-based Fallback (set GEMINI_API_KEY to enable)",
      ok: health?.ai_mode === "ai",
    },
    {
      icon: Github,
      label: "GitHub API Token",
      value: health?.github_auth ? "Configured (5,000 req/hr)" : "Unauthenticated Public Mode (60 req/hr)",
      ok: Boolean(health?.github_auth),
    },
  ];

  const envVars = [
    { name: "MONGO_URI", desc: "Persistent MongoDB Atlas connection for reports, repo graphs, and past results" },
    { name: "GITHUB_TOKEN", desc: "Increases GitHub API rate limit from 60/hr to 5,000/hr" },
    { name: "GEMINI_API_KEY", desc: "Enables validated Gemini summaries alongside rule-based fallback" },
    { name: "GITHUB_CLIENT_ID / SECRET", desc: "Enables GitHub OAuth sign-in for private repositories" },
    { name: "GITHUB_WEBHOOK_SECRET", desc: "Enables HMAC-verified automatic PR comment updates" },
  ];

  return (
    <main className="br-dark-stage relative min-h-[calc(100vh-56px)] flex-1 overflow-x-clip px-5 pb-16 pt-7 text-slate-100">
      <div className="br-aurora-orb -top-20 left-[14%] h-[320px] w-[320px] bg-blue-600/20" aria-hidden="true" />
      <div className="br-grid-lines pointer-events-none absolute inset-x-0 top-0 h-[500px]" aria-hidden="true" />

      <div className="relative mx-auto max-w-[920px] space-y-6">
        <div className="border-b border-white/10 pb-5">
          <p className="text-[11px] font-semibold tracking-wider text-sky-400 uppercase">Configuration</p>
          <h1 className="mt-1 text-[26px] font-semibold tracking-tight text-white">Settings</h1>
          <p className="mt-1 text-[13.5px] text-slate-400">
            Live backend status, GitHub account connection, and environment setup reference.
          </p>
        </div>

        {/* GitHub Account Connection */}
        <section className="br-glass rounded-[14px] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-lg border border-white/15 bg-white/5 text-white">
                <Github className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-[15px] font-semibold text-white">GitHub Account</h2>
                <p className="text-[12.5px] text-slate-400">
                  {authStatus?.connected && authStatus?.user
                    ? `Signed in as @${authStatus.user.login}`
                    : "Public repositories work without signing in. Connect GitHub for private repos."}
                </p>
              </div>
            </div>

            {authStatus?.connected ? (
              <button
                type="button"
                onClick={onDisconnectGithub}
                className="cursor-pointer rounded-lg border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-[13px] font-semibold text-rose-300 transition-colors hover:bg-rose-500/25"
              >
                Disconnect GitHub
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenSignIn}
                className="cursor-pointer rounded-lg bg-white px-4 py-2 text-[13px] font-semibold text-slate-950 transition-colors hover:bg-slate-200"
              >
                Sign in with GitHub
              </button>
            )}
          </div>
        </section>

        {/* Live System Status */}
        <section className="br-glass overflow-hidden rounded-[14px]">
          <div className="border-b border-white/10 px-5 py-3.5">
            <h2 className="text-[15px] font-semibold text-white">Live System Status</h2>
          </div>
          <div className="divide-y divide-white/10">
            {statusRows.map((row) => {
              const Icon = row.icon;
              return (
                <div key={row.label} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <Icon className="h-4.5 w-4.5 text-slate-400" />
                    <span className="text-[13.5px] font-medium text-white">{row.label}</span>
                  </div>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium"
                    style={{
                      borderColor: row.ok ? "rgba(34,197,94,0.35)" : "rgba(148,163,184,0.25)",
                      background: row.ok ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.04)",
                      color: row.ok ? "#86efac" : "#cbd5e1",
                    }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {row.value}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Environment Reference (NO secrets shown) */}
        <section className="br-glass overflow-hidden rounded-[14px]">
          <div className="flex items-center gap-2 border-b border-white/10 px-5 py-3.5">
            <Lock className="h-4 w-4 text-sky-400" />
            <h2 className="text-[15px] font-semibold text-white">Environment Variables (Server-Side Only)</h2>
          </div>
          <div className="divide-y divide-white/10">
            {envVars.map((env) => (
              <div key={env.name} className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3 text-[13px]">
                <code className="rounded border border-white/15 bg-slate-950/70 px-2 py-0.5 font-mono text-[12px] text-sky-300">
                  {env.name}
                </code>
                <span className="text-slate-400">{env.desc}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
