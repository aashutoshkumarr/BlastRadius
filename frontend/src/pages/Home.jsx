import { useState } from "react";
import { pick } from "../i18n";

const PR_URL_RE = /^https?:\/\/(www\.)?github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+\/?$/i;

export default function Home({ t, lang, demos, onAnalyze, error }) {
  const [url, setUrl] = useState("https://github.com/acme-pay/auth-service/pull/418");
  const [localError, setLocalError] = useState("");

  const fallbackDemos = [
    { id: "login-api", url: "https://github.com/acme-pay/auth-service/pull/418", prNumber: "#418", tier: "high", title: { hi: "Login API rename", en: "Login API rename" } },
    { id: "large-refactor", url: "https://github.com/acme-pay/payment-service/pull/421", prNumber: "#421", tier: "medium", title: { hi: "Bada refactor (with tests)", en: "Large refactor (with tests)" } },
    { id: "safe-change", url: "https://github.com/acme-pay/auth-service/pull/425", prNumber: "#425", tier: "low", title: { hi: "Chhota safe change", en: "Small safe change" } },
  ];

  const examples = demos.length > 0 ? demos : fallbackDemos;
  const tierDot = { high: "#b91c1c", medium: "#b45309", low: "#15803d" };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = url.trim();
    if (!cleaned) {
      setLocalError(
        lang === "hi"
          ? "Pehle GitHub PR ka link dalo."
          : "Paste a GitHub Pull Request link first."
      );
      return;
    }
    if (!PR_URL_RE.test(cleaned)) {
      setLocalError(
        lang === "hi"
          ? "Ye sahi GitHub PR link nahi lag raha. Aisa hona chahiye: https://github.com/org/repo/pull/123"
          : "That doesn't look like a valid GitHub PR URL. Expected: https://github.com/org/repo/pull/123"
      );
      return;
    }
    setLocalError("");
    onAnalyze(cleaned);
  };

  const shownError = localError || error;

  return (
    <main className="mx-auto flex min-h-[calc(100vh-56px)] max-w-[760px] flex-col items-center justify-center px-5 pb-20 pt-10 text-center">
      <h1 className="max-w-[640px] text-[36px] font-semibold leading-[1.14] tracking-[-0.03em] text-[#111827] sm:text-[46px]">
        {t.homeTitle}
      </h1>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-10 flex w-full max-w-[620px] flex-col gap-2.5 sm:flex-row sm:items-center sm:rounded-[10px] sm:border sm:border-[#d1d5db] sm:bg-white sm:p-1.5 sm:focus-within:border-[#1d4ed8]"
      >
        <label htmlFor="home-pr-input" className="sr-only">
          GitHub Pull Request URL
        </label>
        <input
          id="home-pr-input"
          type="text"
          inputMode="url"
          spellCheck={false}
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            if (localError) setLocalError("");
          }}
          placeholder={t.homePlaceholder}
          className="h-12 w-full min-w-0 flex-1 rounded-[10px] border border-[#d1d5db] bg-white px-4 text-[14.5px] text-[#111827] placeholder-[#6b7280] focus:border-[#1d4ed8] focus:outline-none sm:h-11 sm:rounded-none sm:border-0 sm:px-3"
        />
        <button
          type="submit"
          className="h-12 shrink-0 cursor-pointer rounded-[8px] bg-[#111827] px-6 text-[14px] font-medium text-white transition-colors hover:bg-[#1f2937] sm:h-11"
        >
          {t.analyzeCta}
        </button>
      </form>

      {shownError && (
        <p role="alert" className="mt-3 max-w-[600px] text-[13px] font-medium text-[#b91c1c]">
          {shownError}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <span className="mr-1 text-[13px] text-[#6b7280]">{t.tryExample}</span>
        {examples.map((ex) => (
          <button
            key={ex.id}
            type="button"
            onClick={() => {
              setLocalError("");
              onAnalyze(ex.url);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#e5e7eb] bg-[#f6f8fa] px-3 py-1.5 text-[12.5px] font-medium text-[#374151] transition-colors hover:border-[#d1d5db] hover:bg-white hover:text-[#111827]"
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: tierDot[ex.tier] || "#6b7280" }} />
            <span>{ex.prNumber}</span>
            <span className="text-[#6b7280]">·</span>
            <span>{pick(ex.title, lang)}</span>
          </button>
        ))}
      </div>
    </main>
  );
}
