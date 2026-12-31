import { useCallback, useEffect, useState } from "react";
import {
  apiUrl,
  analyzePr,
  fetchAuthStatus,
  fetchHealth,
  fetchHistory,
  fetchReportById,
  logoutGithub,
} from "./services/api";
import { COPY } from "./i18n";
import TopBar from "./components/TopBar";
import Sidebar from "./components/Sidebar";
import PrCommentModal from "./components/PrCommentModal";
import SignInModal from "./components/SignInModal";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import Analyzing from "./pages/Analyzing";
import Report from "./pages/Report";
import History from "./pages/History";
import Validation from "./pages/Validation";
import Settings from "./pages/Settings";

export default function App() {
  const [mode, setMode] = useState("home"); // "home" | "analyzing" | "workspace"
  const [view, setView] = useState("dashboard"); // "dashboard" | "report" | "history" | "validation" | "settings"
  const [report, setReport] = useState(null);
  const [historyData, setHistoryData] = useState({ reports: [], storage: "local_json" });
  const [health, setHealth] = useState(null);
  const [scanUrl, setScanUrl] = useState("");
  const [scanStep, setScanStep] = useState(0);
  const [error, setError] = useState("");
  const [mdOpen, setMdOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [authStatus, setAuthStatus] = useState({ connected: false, user: null, oauth_configured: false });

  const refreshHistory = useCallback(() => {
    fetchHistory(25)
      .then((res) => setHistoryData(res || { reports: [], storage: "local_json" }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchHealth().then(setHealth).catch(() => {});
    refreshHistory();
    fetchAuthStatus().then(setAuthStatus).catch(() => {});

    const params = new URLSearchParams(window.location.search);
    const sharedId = params.get("report");
    if (sharedId) {
      fetchReportById(sharedId)
        .then((data) => {
          setReport(data);
          setView("report");
          setMode("workspace");
        })
        .catch(() => {});
    }
  }, [refreshHistory]);

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(window.__brToast);
    window.__brToast = setTimeout(() => setToast(""), 2400);
  };

  const handleCopy = (text, msg) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(msg));
    } else {
      showToast(msg);
    }
  };

  const runAnalyze = async (url, forceRefresh = false) => {
    setError("");
    setScanUrl(url);
    setScanStep(0);
    setMode("analyzing");

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const req = analyzePr(url, forceRefresh);

    try {
      await wait(240);
      setScanStep(1);
      await wait(240);
      setScanStep(2);
      const [data] = await Promise.all([req, wait(280)]);
      setScanStep(3);
      await wait(220);
      setScanStep(4);
      await wait(120);

      setReport(data);
      setView("report");
      setMode("workspace");
      refreshHistory();
    } catch (err) {
      setError(err.message || "Could not analyze PR.");
      setMode("home");
    }
  };

  const openSavedReport = async (reportId, fallbackUrl) => {
    try {
      const data = await fetchReportById(reportId);
      setReport(data);
      setView("report");
      setMode("workspace");
    } catch {
      runAnalyze(fallbackUrl);
    }
  };

  const handleSidebarSelect = (id) => {
    if (id === "analyze") {
      setError("");
      setMode("home");
      window.scrollTo({ top: 0, behavior: "smooth" });
      window.setTimeout(() => document.getElementById("home-pr-input")?.focus(), 180);
      return;
    }
    if (id === "reports") {
      setView("history");
      setMode("workspace");
      refreshHistory();
      return;
    }
    setView(id);
    setMode("workspace");
  };

  const reports = historyData?.reports || [];
  const highCount = reports.filter((r) => r.tier === "high").length;

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100">
      <TopBar
        t={COPY}
        mode={mode}
        view={view}
        setView={handleSidebarSelect}
        onGoHome={() => {
          setError("");
          setMode("home");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenDashboard={() => {
          setView("dashboard");
          setMode("workspace");
          refreshHistory();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        authStatus={authStatus}
        onOpenSignIn={() => setSignInOpen(true)}
        onDisconnectGithub={async () => {
          await logoutGithub();
          setAuthStatus((prev) => ({ ...prev, connected: false, user: null }));
          showToast("GitHub disconnected.");
        }}
      />

      {mode === "home" && (
        <Home t={COPY} onAnalyze={(u) => runAnalyze(u, false)} error={error} />
      )}

      {mode === "analyzing" && (
        <div className="flex">
          <Sidebar
            activeView="analyze"
            onSelect={handleSidebarSelect}
            highCount={highCount}
            totalCount={reports.length}
            hasReport={Boolean(report)}
            openMobile={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            storageMode={historyData?.storage}
          />
          <Analyzing activeStep={scanStep} targetUrl={scanUrl} />
        </div>
      )}

      {mode === "workspace" && (
        <div className="flex">
          <Sidebar
            activeView={view}
            onSelect={handleSidebarSelect}
            highCount={highCount}
            totalCount={reports.length}
            hasReport={Boolean(report)}
            openMobile={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            storageMode={historyData?.storage}
          />

          <div className="min-w-0 flex-1">
            {view === "dashboard" && (
              <Dashboard
                reports={reports}
                health={health}
                onAnalyze={(u) => runAnalyze(u, false)}
                onOpenReport={openSavedReport}
                onNavigate={handleSidebarSelect}
              />
            )}

            {view === "report" && report && (
              <Report
                report={report}
                t={COPY}
                onOpenComment={() => setMdOpen(true)}
                onCopy={handleCopy}
                onReanalyze={(u) => runAnalyze(u, true)}
              />
            )}

            {view === "history" && (
              <History
                t={COPY}
                onOpenReport={openSavedReport}
                onOpenProof={() => setView("validation")}
                onGoHome={() => handleSidebarSelect("analyze")}
              />
            )}

            {view === "validation" && <Validation t={COPY} />}

            {view === "settings" && (
              <Settings
                health={health}
                authStatus={authStatus}
                onOpenSignIn={() => setSignInOpen(true)}
                onDisconnectGithub={async () => {
                  await logoutGithub();
                  setAuthStatus((prev) => ({ ...prev, connected: false, user: null }));
                  showToast("GitHub disconnected.");
                }}
              />
            )}
          </div>
        </div>
      )}

      <PrCommentModal open={mdOpen} onClose={() => setMdOpen(false)} report={report} t={COPY} onCopy={handleCopy} />

      <SignInModal
        open={signInOpen}
        onClose={() => setSignInOpen(false)}
        isDark={true}
        authStatus={authStatus}
        onGithubOAuth={() => {
          if (authStatus.oauth_configured) {
            window.location.href = apiUrl("/auth/github/login");
          } else {
            setSignInOpen(false);
            showToast("Public repos work without sign-in. Configure GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET to enable GitHub OAuth.");
          }
        }}
      />

      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-white/15 bg-slate-900 px-4 py-2 text-[13px] font-medium text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
