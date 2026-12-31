import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

const SECTIONS = [
  { id: "hero", label: "Top" },
  { id: "inside-report", label: "Report" },
  { id: "why", label: "Why" },
  { id: "detects", label: "Detects" },
  { id: "scoring", label: "Risk Levels" },
  { id: "how-it-works", label: "How It Works" },
  { id: "architecture", label: "Architecture" },
  { id: "teams", label: "Teams" },
  { id: "trust", label: "Trust" },
  { id: "faq", label: "FAQ" },
];

export default function ScrollEffectsChrome({ scrollY }) {
  const [activeId, setActiveId] = useState("hero");

  useEffect(() => {
    let raf = 0;
    const computeActive = () => {
      const marker = window.innerHeight * 0.38;
      let current = "hero";
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= marker) {
          current = s.id;
        }
      }
      setActiveId(current);
      raf = 0;
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(computeActive);
    };
    computeActive();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  const showTopBtn = scrollY > 520;

  return (
    <>
      {/* Minimal vertical section progress rail (xl+ desktop only so zero clutter on laptops/mobile) */}
      <nav
        aria-label="Page sections"
        className="fixed right-5 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end gap-2.5 xl:flex"
      >
        {SECTIONS.map((s) => {
          const active = activeId === s.id;
          return (
            <a
              key={s.id}
              href={`#${s.id}`}
              aria-label={s.label}
              title={s.label}
              className="group flex items-center gap-2"
            >
              <span
                className="pointer-events-none text-[10.5px] font-medium tracking-wide transition-all duration-200"
                style={{
                  color: active ? "#e2e8f0" : "#94a3b8",
                  opacity: active ? 1 : 0,
                  transform: active ? "translateX(0)" : "translateX(4px)",
                }}
              >
                {s.label}
              </span>
              <span
                className="block rounded-full transition-all duration-300"
                style={{
                  width: active ? "20px" : "6px",
                  height: "6px",
                  background: active
                    ? "linear-gradient(90deg, #38bdf8, #818cf8)"
                    : "rgba(148, 163, 184, 0.35)",
                  boxShadow: active ? "0 0 10px rgba(56, 189, 248, 0.7)" : "none",
                }}
              />
            </a>
          );
        })}
      </nav>

      {/* Sleek floating Back-to-Top button */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label="Scroll to top"
        className="br-glass fixed bottom-6 right-6 z-40 grid h-10 w-10 cursor-pointer place-items-center rounded-full text-slate-200 transition-all duration-300 hover:border-sky-400/50 hover:text-white"
        style={{
          opacity: showTopBtn ? 1 : 0,
          pointerEvents: showTopBtn ? "auto" : "none",
          transform: showTopBtn ? "translateY(0) scale(1)" : "translateY(14px) scale(0.9)",
        }}
      >
        <ArrowUp className="h-4 w-4" />
      </button>
    </>
  );
}
