import { TOPIC_LABELS, type QuizTopic } from "../types/quiz";
import type { AppView } from "./Sidebar";

interface TopBarProps {
  activeView: AppView;
  onViewChange: (view: AppView) => void;
  topic: QuizTopic;
  reviewCount: number;
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
  onToggleBoth: () => void;
  onOpenPalette: () => void;
}

const NAV_TABS: Array<{ id: AppView; label: string }> = [
  { id: "practice", label: "Pratik" },
  { id: "learn", label: "Öğren" },
  { id: "scenarios", label: "Senaryolar" },
  { id: "review", label: "Tekrar" },
];

export function TopBar({
  activeView,
  onViewChange,
  topic,
  reviewCount,
  leftOpen,
  rightOpen,
  onToggleLeft,
  onToggleRight,
  onToggleBoth,
  onOpenPalette,
}: TopBarProps) {
  const showPracticeControls = activeView === "practice";
  const anyDrawerOpen = leftOpen || (showPracticeControls && rightOpen);

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0b0e15]/88 backdrop-blur-md">
      <div className="flex h-14 items-center justify-between gap-2 px-3.5 sm:px-5">
        {/* Left: Collapsible Topic Drawer Toggle + Brand */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleLeft}
            title="Konular panelini aç/kapat (⌘B)"
            className={`inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 font-mono text-xs transition-colors ${
              leftOpen
                ? "border-sky-400/45 bg-sky-400/15 text-sky-200"
                : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:border-white/15 hover:bg-white/[0.06] hover:text-zinc-100"
            }`}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
              <line x1="5.5" y1="2.5" x2="5.5" y2="13.5" />
            </svg>
            <span className="hidden sm:inline">Konular</span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange("practice")}
            className="flex items-center gap-2 pl-0.5 text-left"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-400/35 bg-gradient-to-br from-sky-400/20 to-indigo-500/20 font-mono text-xs font-bold text-sky-300">
              &gt;_
            </span>
            <span className="font-mono text-sm font-semibold tracking-tight text-zinc-100">
              Term<span className="text-sky-400">Lab</span>
            </span>
          </button>
        </div>

        {/* Center: Primary Mode Tabs */}
        <nav
          aria-label="Ana modlar"
          className="hidden items-center gap-1 rounded-xl border border-white/[0.07] bg-white/[0.03] p-1 text-xs md:flex"
        >
          {NAV_TABS.map((tab) => {
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onViewChange(tab.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1 transition-colors ${
                  active
                    ? "bg-sky-400/15 font-medium text-sky-200"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                }`}
              >
                <span>{tab.label}</span>
                {tab.id === "review" && reviewCount > 0 ? (
                  <span className="rounded-full bg-amber-400/15 px-1.5 py-0.2 font-mono text-[0.66rem] text-amber-300">
                    {reviewCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Right: Quick Palette + Right Inspector Toggle + Dual Cockpit Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenPalette}
            title="Hızlı konu ve ekran ara (⌘K)"
            className="inline-flex h-8 items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 font-mono text-xs text-zinc-300 transition-colors hover:border-white/15 hover:bg-white/[0.07] hover:text-white"
          >
            <span className="hidden max-w-[120px] truncate lg:inline">{TOPIC_LABELS[topic]}</span>
            <kbd className="rounded border border-white/10 bg-black/30 px-1.5 py-0.5 text-[0.65rem] text-zinc-400">
              ⌘K
            </kbd>
          </button>

          {showPracticeControls ? (
            <>
              <button
                type="button"
                onClick={onToggleRight}
                title="Rehber ve kopya kağıdı panelini aç/kapat (⌘I)"
                className={`inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 font-mono text-xs transition-colors ${
                  rightOpen
                    ? "border-sky-400/45 bg-sky-400/15 text-sky-200"
                    : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:border-white/15 hover:bg-white/[0.06] hover:text-zinc-100"
                }`}
              >
                <span className="hidden sm:inline">Rehber</span>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
                  <line x1="10.5" y1="2.5" x2="10.5" y2="13.5" />
                </svg>
              </button>

              <button
                type="button"
                onClick={onToggleBoth}
                title="Sade Mod ↔ Tam Cockpit (⌘\)"
                className={`hidden h-8 items-center rounded-lg border px-2.5 font-mono text-[0.7rem] transition-colors xl:inline-flex ${
                  leftOpen && rightOpen
                    ? "border-sky-400/40 bg-sky-400/12 text-sky-200"
                    : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:border-white/15 hover:text-zinc-100"
                }`}
              >
                {anyDrawerOpen ? "Sadeleştir" : "Cockpit Aç"}
              </button>
            </>
          ) : null}
        </div>
      </div>

      {/* Compact Mobile Mode Strip */}
      <nav
        aria-label="Mobil mod seçici"
        className="flex items-center gap-1 overflow-x-auto border-t border-white/[0.05] px-3 py-1.5 text-xs md:hidden"
      >
        {NAV_TABS.map((tab) => {
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onViewChange(tab.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono transition-colors ${
                active ? "bg-sky-400/15 text-sky-200" : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <span>{tab.label}</span>
              {tab.id === "review" && reviewCount > 0 ? (
                <span className="rounded-full bg-amber-400/15 px-1.5 text-[0.65rem] text-amber-300">
                  {reviewCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
