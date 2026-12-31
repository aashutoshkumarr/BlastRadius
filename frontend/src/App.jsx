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
import CommandPalette from "./components/CommandPalette";
import PrCommentModal from "./components/PrCommentModal";
import SignInModal from "./components/SignInModal";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import Compare from "./pages/Compare";
import Analyzing from "./pages/Analyzing";
import Report from "./pages/Report";
import History from "./pages/History";
import Validation from "./pages/Validation";
import Settings from "./pages/Settings";

const VALID_PAGES = new Set(["dashboard", "compare", "reports", "history", "validation", "settings"]);
const LAST_REPORT_KEY = "blastradius:last_report";
const LAST_HISTORY_KEY = "blastradius:last_history";
const SIDEBAR_COLLAPSED_KEY = "blastradius:sidebar_collapsed";

function readRouteFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const reportId = params.get("report");
  if (reportId) {
    return { mode: "workspace", view: "report", reportId };
  }
  const page = (params.get("page") || "").toLowerCase();
  if (VALID_PAGES.has(page)) {
    return {
      mode: "workspace",
      view: page === "reports" ? "history" : page,
      reportId: null,
    };
  }
  return { mode: "home", view: "dashboard", reportId: null };
}

function writeRouteToUrl({ mode, view, reportId }, replace = false) {
  const params = new URLSearchParams();
  if (mode === "workspace") {
    if (view === "report" && reportId) {
      params.set("report", reportId);
    } else if (view === "history") {
      params.set("page", "reports");
    } else if (VALID_PAGES.has(view)) {
      params.set("page", view);
    }
  }
  const qs = params.toString();
  const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
  if (nextUrl === `${window.location.pathname}${window.location.search}`) return;
  if (replace) {
    window.history.replaceState({}, "", nextUrl);
  } else {
    window.history.pushState({}, "", nextUrl);
  }
}

function saveLastReport(doc) {
  try {
    if (doc?.report_id) sessionStorage.setItem(LAST_REPORT_KEY, JSON.stringify(doc));
  } catch {
    // ignore
  }
}

function readLastReport(expectedId) {
  try {
    const raw = sessionStorage.getItem(LAST_REPORT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!expectedId || parsed?.report_id === expectedId) return parsed;
    return null;
  } catch {
    return null;
  }
}

function saveLocalHistory(doc) {
  try {
    if (!doc?.report_id) return;
    const raw = sessionStorage.getItem(LAST_HISTORY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const summary = {
      report_id: doc.report_id,
      cache_key: `${doc.url}::${doc.head_sha || ""}`,
      url: doc.url,
      head_sha: doc.head_sha,
      repo: doc.repo,
      prNumber: doc.prNumber,
      title: doc.title,
      author: doc.author,
      score: doc.score,
      tier: doc.tier,
      saved_at: new Date().toISOString(),
    };
    const next = [summary, ...list.filter((r) => r.url !== doc.url)].slice(0, 25);
    sessionStorage.setItem(LAST_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

function readLocalHistory() {
  try {
    const raw = sessionStorage.getItem(LAST_HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const initial = readRouteFromUrl();
  const [mode, setMode] = useState(initial.mode);
  const [view, setView] = useState(initial.view);
  const [report, setReport] = useState(() =>
    initial.reportId ? readLastReport(initial.reportId) : null
  );
  const [historyData, setHistoryData] = useState(() => ({
    reports: readLocalHistory(),
    storage: "local_json",
  }));
  const [health, setHealth] = useState(null);
  const [scanUrl, setScanUrl] = useState("");
  const [scanStep, setScanStep] = useState(0);
  const [error, setError] = useState("");
  const [mdOpen, setMdOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [authStatus, setAuthStatus] = useState({ connected: false, user: null, oauth_configured: false });

  const refreshHistory = useCallback(() => {
    fetchHistory(25)
      .then((res) => {
        const apiReports = res?.reports || [];
        const localReports = readLocalHistory();
        const merged = [...apiReports];
        for (const lr of localReports) {
          if (!merged.some((ar) => ar.report_id === lr.report_id || ar.url === lr.url)) {
            merged.push(lr);
          }
        }
        setHistoryData({
          storage: res?.storage || "local_json",
          reports: merged,
        });
      })
      .catch(() => {});
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    fetchHealth().then(setHealth).catch(() => {});
    refreshHistory();
    fetchAuthStatus().then(setAuthStatus).catch(() => {});

    const route = readRouteFromUrl();
    if (route.reportId) {
      const cachedDoc = readLastReport(route.reportId);
      if (cachedDoc) {
        setReport(cachedDoc);
        setView("report");
        setMode("workspace");
      }
      fetchReportById(route.reportId)
        .then((data) => {
          saveLastReport(data);
          saveLocalHistory(data);
          setReport(data);
          setView("report");
          setMode("workspace");
        })
        .catch(() => {
          if (!cachedDoc) {
            setView("history");
            setMode("workspace");
            writeRouteToUrl({ mode: "workspace", view: "history" }, true);
          }
        });
    }
  }, [refreshHistory]);

  useEffect(() => {
    const onPopState = () => {
      const route = readRouteFromUrl();
      setMode(route.mode);
      setView(route.view);
      if (route.reportId) {
        const cachedDoc = readLastReport(route.reportId);
        if (cachedDoc) setReport(cachedDoc);
        fetchReportById(route.reportId)
          .then((data) => {
            saveLastReport(data);
            setReport(data);
          })
          .catch(() => {});
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = useCallback((nextMode, nextView = "dashboard", nextReportId = null, replace = false) => {
    setMode(nextMode);
    setView(nextView);
    writeRouteToUrl({ mode: nextMode, view: nextView, reportId: nextReportId }, replace);
  }, []);

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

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

  const handleExportJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = dlUrl;
    a.download = `blastradius-${(report.prNumber || "report").replace("#", "pr-")}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(dlUrl);
    showToast("Report exported as JSON");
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

      saveLastReport(data);
      saveLocalHistory(data);
      setReport(data);
      navigate("workspace", "report", data.report_id, false);
      refreshHistory();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.message || "Could not analyze PR.");
      navigate("home", "dashboard", null, true);
    }
  };

  const openSavedReport = async (reportId, fallbackUrl) => {
    const cachedDoc = readLastReport(reportId);
    if (cachedDoc) {
      setReport(cachedDoc);
      navigate("workspace", "report", reportId, false);
    }
    try {
      const data = await fetchReportById(reportId);
      saveLastReport(data);
      saveLocalHistory(data);
      setReport(data);
      navigate("workspace", "report", data.report_id, false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      if (!cachedDoc && fallbackUrl) {
        runAnalyze(fallbackUrl);
      }
    }
  };

  const handleSidebarSelect = (id) => {
    if (id === "analyze") {
      setError("");
      navigate("workspace", "dashboard", null, false);
      refreshHistory();
      window.scrollTo({ top: 0, behavior: "smooth" });
      window.setTimeout(() => document.getElementById("dashboard-pr-input")?.focus(), 180);
      return;
    }
    if (id === "reports" || id === "history") {
      navigate("workspace", "history", null, false);
      refreshHistory();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    navigate("workspace", id, null, false);
    if (id === "dashboard") refreshHistory();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const reports = historyData?.reports || [];
  const highCount = reports.filter((r) => r.tier === "high").length;

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100">
      <TopBar
        t={COPY}
        mode={mode}
        onGoHome={() => {
          setError("");
          navigate("home", "dashboard", null, false);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenDashboard={() => {
          navigate("workspace", "dashboard", null, false);
          refreshHistory();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenPalette={() => setPaletteOpen(true)}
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
            onOpenReport={openSavedReport}
            reports={reports}
            highCount={highCount}
            totalCount={reports.length}
            collapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebarCollapse}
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
            onOpenReport={openSavedReport}
            reports={reports}
            highCount={highCount}
            totalCount={reports.length}
            collapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebarCollapse}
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

            {view === "compare" && (
              <Compare reports={reports} onOpenReport={openSavedReport} />
            )}

            {view === "report" && report && (
              <Report
                report={report}
                t={COPY}
                onOpenComment={() => setMdOpen(true)}
                onCopy={handleCopy}
                onReanalyze={(u) => runAnalyze(u, true)}
                onExportJson={handleExportJson}
              />
            )}

            {view === "report" && !report && (
              <main className="br-dark-stage flex min-h-[calc(100vh-56px)] items-center justify-center px-5 text-[14px] text-slate-400">
                Loading report...
              </main>
            )}

            {view === "history" && (
              <History
                t={COPY}
                reports={reports}
                storage={historyData?.storage}
                onOpenReport={openSavedReport}
                onOpenProof={() => handleSidebarSelect("validation")}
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

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        reports={reports}
        activeReport={report}
        onNavigate={handleSidebarSelect}
        onAnalyze={(u) => runAnalyze(u, false)}
        onOpenReport={openSavedReport}
        onCopyShare={() => {
          if (!report) return;
          const shareUrl = `${window.location.origin}${window.location.pathname}?report=${report.report_id}`;
          handleCopy(shareUrl, "Report link copied");
        }}
        onExportJson={handleExportJson}
        onOpenComment={() => setMdOpen(true)}
        onReanalyze={() => report && runAnalyze(report.url, true)}
      />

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
