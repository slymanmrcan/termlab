import { useMemo, useState } from "react";
import { TOPIC_LABELS, TOPIC_SECTIONS, type QuizTopic } from "../types/quiz";

const TOTAL_TOPICS = TOPIC_SECTIONS.reduce((sum, section) => sum + section.topics.length, 0);

export type AppView = "practice" | "learn" | "scenarios" | "review";

interface SidebarProps {
  open: boolean;
  activeView: AppView;
  onViewChange: (view: AppView) => void;
  topic: QuizTopic;
  onTopicSelect: (topic: QuizTopic) => void;
  solvedCount: number;
  completedLessonsCount: number;
  totalLessonsCount: number;
  onClose: () => void;
}

export function Sidebar({
  open,
  activeView,
  onViewChange,
  topic,
  onTopicSelect,
  solvedCount,
  completedLessonsCount,
  totalLessonsCount,
  onClose,
}: SidebarProps) {
  const [query, setQuery] = useState("");

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOPIC_SECTIONS.map((section) => {
      const topics = q
        ? section.topics.filter(
            (id) => TOPIC_LABELS[id].toLowerCase().includes(q) || id.toLowerCase().includes(q),
          )
        : section.topics;
      return { ...section, topics };
    }).filter((section) => section.topics.length > 0);
  }, [query]);

  const panelContent = (
    <div className="flex h-full w-64 flex-col bg-[#080a10]/96">
      {/* Search + Close */}
      <div className="border-b border-white/[0.07] p-3">
        <div className="mb-2 flex items-center justify-between px-0.5">
          <span className="font-mono text-[0.65rem] uppercase tracking-[0.16em] text-zinc-500">
            Konular ({TOTAL_TOPICS})
          </span>
          <div className="flex items-center gap-2">
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="font-mono text-[0.65rem] text-zinc-500 hover:text-zinc-200"
              >
                temizle
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="rounded px-1.5 py-0.5 font-mono text-xs text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
              aria-label="Konular panelini kapat"
            >
              ×
            </button>
          </div>
        </div>

        <input
          id="sidebar-topic-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Konu filtrele (docker, git...)"
          className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 font-mono text-xs text-zinc-200 placeholder-zinc-600 outline-none focus:border-sky-400/45"
        />
      </div>

      {/* Grouped Topic List */}
      <div className="flex-1 space-y-3.5 overflow-y-auto px-3 py-3">
        {filteredSections.length === 0 ? (
          <p className="py-6 text-center font-mono text-xs text-zinc-600">Eşleşen konu yok</p>
        ) : (
          filteredSections.map((section) => (
            <div key={section.id}>
              <p className="mb-1.5 px-2 font-mono text-[0.62rem] uppercase tracking-[0.15em] text-zinc-600">
                {section.name}
              </p>
              <div className="space-y-0.5">
                {section.topics.map((currentTopic) => {
                  const isSelected = activeView === "practice" && currentTopic === topic;
                  return (
                    <button
                      key={currentTopic}
                      type="button"
                      onClick={() => {
                        onTopicSelect(currentTopic);
                        onViewChange("practice");
                      }}
                      className={`flex w-full items-center justify-between px-2.5 py-1.5 text-left font-mono text-xs transition-colors ${
                        isSelected
                          ? "border-l-2 border-sky-400 bg-sky-400/12 font-medium text-sky-200"
                          : "rounded-md text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                      }`}
                    >
                      <span className="truncate">{TOPIC_LABELS[currentTopic]}</span>
                      {isSelected ? (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Compact Footer Stats */}
      <div className="border-t border-white/[0.07] px-3.5 py-2.5 font-mono text-[0.68rem] text-zinc-500">
        <div className="flex items-center justify-between">
          <span>
            Çözülen: <strong className="text-zinc-300">{solvedCount}</strong>
          </span>
          <span>
            Ders: <strong className="text-zinc-300">{completedLessonsCount}/{totalLessonsCount}</strong>
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Rail (Smoothly expands from 0px -> 256px) */}
      <aside
        aria-label="Konu listesi"
        className={`cockpit-drawer-left hidden shrink-0 lg:block lg:h-[calc(100vh-3.5rem)] lg:sticky lg:top-14 ${
          open ? "is-open" : ""
        }`}
      >
        {panelContent}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {open ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-xs" onClick={onClose} />
          <div className="relative z-10 h-full border-r border-white/[0.08]">{panelContent}</div>
        </div>
      ) : null}
    </>
  );
}
