import { useEffect, useState } from "react";
import { apiUrl, analyzePr, fetchAuthStatus, fetchDemos, fetchHealth, fetchReportById, logoutGithub } from "./services/api";
import { I18N } from "./i18n";
import TopBar from "./components/TopBar";
import PrCommentModal from "./components/PrCommentModal";
import Home from "./pages/Home";
import Analyzing from "./pages/Analyzing";
import Report from "./pages/Report";
import History from "./pages/History";
import Validation from "./pages/Validation";

export default function App() {
  const [lang, setLang] = useState("hi");
  const [mode, setMode] = useState("home"); // "home" | "analyzing" | "workspace"
  const [view, setView] = useState("report"); // "report" | "history" | "validation"
  const [demos, setDemos] = useState([]);
  const [report, setReport] = useState(null);
  const [scanUrl, setScanUrl] = useState("");
  const [scanStep, setScanStep] = useState(0);
  const [error, setError] = useState("");
  const [mdOpen, setMdOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [authStatus, setAuthStatus] = useState({ connected: false, user: null, oauth_configured: false });

  const t = I18N[lang];

  useEffect(() => {
    // Quietly wake sleeping free-tier backend as soon as Home loads
    fetchHealth().catch(() => {});
    fetchDemos()
      .then((res) => setDemos(res.demos || []))
      .catch(() => {});
    fetchAuthStatus().then(setAuthStatus).catch(() => {});

    // Auto-open shared report link (?report=<id>)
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
      setError(err.message || "Could not analyze PR");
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
    <div className="min-h-screen bg-white text-[#111827]">
      <TopBar
        t={t}
        lang={lang}
        setLang={setLang}
        mode={mode}
        view={view}
        setView={setView}
        authStatus={authStatus}
        onGoHome={() => {
          setError("");
          setMode("home");
        }}
        onConnectGithub={() => {
          if (authStatus.oauth_configured) {
            window.location.href = apiUrl("/auth/github/login");
          } else {
            showToast(
              lang === "hi"
                ? "Public repos bina login ke chalte hain — private repos ke liye backend/.env me GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET dalo."
                : "Public repos work without sign-in — add GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET in backend/.env for private repos."
            );
          }
        }}
        onDisconnectGithub={async () => {
          await logoutGithub();
          setAuthStatus((prev) => ({ ...prev, connected: false, user: null }));
          showToast(lang === "hi" ? "GitHub connection hata diya gaya." : "GitHub disconnected.");
        }}
      />

      {mode === "home" && <Home t={t} lang={lang} demos={demos} onAnalyze={(u) => runAnalyze(u, false)} error={error} />}
      {mode === "analyzing" && <Analyzing t={t} activeStep={scanStep} targetUrl={scanUrl} />}
      {mode === "workspace" && view === "report" && report && (
        <Report
          report={report}
          t={t}
          lang={lang}
          onOpenComment={() => setMdOpen(true)}
          onCopy={handleCopy}
          onReanalyze={(u) => runAnalyze(u, true)}
        />
      )}
      {mode === "workspace" && view === "history" && (
        <History
          t={t}
          lang={lang}
          onOpenReport={openSavedReport}
          onOpenProof={() => setView("validation")}
          onGoHome={() => setMode("home")}
        />
      )}
      {mode === "workspace" && view === "validation" && <Validation t={t} lang={lang} />}

      <PrCommentModal open={mdOpen} onClose={() => setMdOpen(false)} report={report} t={t} lang={lang} onCopy={handleCopy} />

      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md bg-[#111827] px-4 py-2 text-[13px] font-medium text-white">
          {toast}
        </div>
      )}
    </div>
  );
}
