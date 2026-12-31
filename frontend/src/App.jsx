import { useEffect, useState } from "react";
import { apiUrl, analyzePr, fetchAuthStatus, fetchDemos, fetchHealth, fetchReportById, logoutGithub } from "./services/api";
import { COPY } from "./i18n";
import TopBar from "./components/TopBar";
import PrCommentModal from "./components/PrCommentModal";
import SignInModal from "./components/SignInModal";
import Home from "./pages/Home";
import Analyzing from "./pages/Analyzing";
import Report from "./pages/Report";
import History from "./pages/History";
import Validation from "./pages/Validation";

export default function App() {
  const [mode, setMode] = useState("home"); // "home" | "analyzing" | "workspace"
  const [view, setView] = useState("report"); // "report" | "history" | "validation"
  const [demos, setDemos] = useState([]);
  const [report, setReport] = useState(null);
  const [scanUrl, setScanUrl] = useState("");
  const [scanStep, setScanStep] = useState(0);
  const [error, setError] = useState("");
  const [mdOpen, setMdOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [authStatus, setAuthStatus] = useState({ connected: false, user: null, oauth_configured: false });

  useEffect(() => {
    fetchHealth().catch(() => {});
    fetchDemos()
      .then((res) => setDemos(res.demos || []))
      .catch(() => {});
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
  }, []);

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
      await wait(280);
      setScanStep(1);
      await wait(300);
      setScanStep(2);
      const [data] = await Promise.all([req, wait(320)]);
      setScanStep(3);
      await wait(240);
      setScanStep(4);
      await wait(120);

      setReport(data);
      setView("report");
      setMode("workspace");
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

  return (
    <div
      className="min-h-screen transition-colors duration-300"
      style={{
        background: mode === "home" ? "#060913" : "#f4f6fa",
        color: mode === "home" ? "#f8fafc" : "#111827",
      }}
    >
      <TopBar
        t={COPY}
        mode={mode}
        view={view}
        setView={setView}
        authStatus={authStatus}
        onGoHome={() => {
          setError("");
          setMode("home");
        }}
        onOpenSignIn={() => setSignInOpen(true)}
        onConnectGithub={() => setSignInOpen(true)}
        onDisconnectGithub={async () => {
          await logoutGithub();
          setAuthStatus((prev) => ({ ...prev, connected: false, user: null }));
          showToast("GitHub disconnected.");
        }}
      />

      {mode === "home" && <Home t={COPY} demos={demos} onAnalyze={(u) => runAnalyze(u, false)} error={error} />}
      {mode === "analyzing" && <Analyzing t={COPY} activeStep={scanStep} targetUrl={scanUrl} />}
      {mode === "workspace" && view === "report" && report && (
        <Report
          report={report}
          t={COPY}
          onOpenComment={() => setMdOpen(true)}
          onCopy={handleCopy}
          onReanalyze={(u) => runAnalyze(u, true)}
        />
      )}
      {mode === "workspace" && view === "history" && (
        <History
          t={COPY}
          onOpenReport={openSavedReport}
          onOpenProof={() => setView("validation")}
          onGoHome={() => setMode("home")}
        />
      )}
      {mode === "workspace" && view === "validation" && <Validation t={COPY} />}

      <PrCommentModal open={mdOpen} onClose={() => setMdOpen(false)} report={report} t={COPY} onCopy={handleCopy} />

      <SignInModal
        open={signInOpen}
        onClose={() => setSignInOpen(false)}
        isDark={mode === "home"}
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
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md bg-[#111827] px-4 py-2 text-[13px] font-medium text-white">
          {toast}
        </div>
      )}
    </div>
  );
}
