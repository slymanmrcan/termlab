import { useMemo, useState } from "react";
import { TOPIC_LABELS, TOPIC_SECTIONS, type QuizTopic } from "../types/quiz";

export type AppView = "practice" | "learn" | "scenarios" | "review";

interface SidebarProps {
  activeView: AppView;
  onViewChange: (view: AppView) => void;
  topic: QuizTopic;
  onTopicSelect: (topic: QuizTopic) => void;
  reviewCount: number;
  solvedCount: number;
  completedLessonsCount: number;
  totalLessonsCount: number;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; desc: string; icon: string }> = [
  { id: "practice", label: "Terminal Pratik", desc: "Kisa komut turlari", icon: ">_" },
  { id: "learn", label: "Ogren & Rehber", desc: "Ders, rehber, kartlar", icon: "[]" },
  { id: "scenarios", label: "Olay Senaryolari", desc: "Incident + sandbox", icon: "!!" },
  { id: "review", label: "Tekrar Et", desc: "Takildigin komutlar", icon: "*" },
];

export function Sidebar({
  activeView,
  onViewChange,
  topic,
  onTopicSelect,
  reviewCount,
  solvedCount,
  completedLessonsCount,
  totalLessonsCount,
  mobileOpen,
  onMobileClose,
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

  const sidebarBody = (
    <aside className="flex h-full w-64 flex-col border-r border-white/[0.06] bg-[#0a0e11]/95 backdrop-blur-md">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-400/10 font-mono text-xs font-semibold text-emerald-300">
            &gt;_
          </div>
          <div>
            <h1 className="font-mono text-sm font-semibold tracking-tight text-zinc-100">
              Term<span className="text-emerald-400">Lab</span>
            </h1>
            <p className="text-[0.68rem] text-zinc-500">Kisisel CLI Calisma Masasi</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onMobileClose}
          className="rounded-md px-2 py-1 font-mono text-xs text-zinc-400 hover:bg-white/5 hover:text-zinc-200 lg:hidden"
          aria-label="Menuyu kapat"
        >
          ×
        </button>
      </div>

      {/* Primary Modes */}
      <nav className="space-y-1 border-b border-white/[0.06] p-2.5">
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onViewChange(item.id);
                onMobileClose();
              }}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition-colors ${
                active
                  ? "border border-emerald-400/25 bg-emerald-400/10 text-emerald-100"
                  : "border border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded font-mono text-[0.65rem] ${
                    active ? "bg-emerald-400/15 text-emerald-300" : "bg-white/[0.04] text-zinc-500"
                  }`}
                >
                  {item.icon}
                </span>
                <div>
                  <div className="text-xs font-medium leading-tight">{item.label}</div>
                  <div className="text-[0.65rem] text-zinc-500">{item.desc}</div>
                </div>
              </div>
              {item.id === "review" && reviewCount > 0 ? (
                <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 font-mono text-[0.65rem] font-medium text-amber-300">
                  {reviewCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Topic Search + List */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="px-3 pt-3 pb-2">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-zinc-500">
              Konular (25)
            </span>
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="font-mono text-[0.62rem] text-zinc-500 hover:text-zinc-300"
              >
                temizle
              </button>
            ) : null}
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Konu ara (docker, git...)"
            className="w-full rounded-lg border border-white/[0.08] bg-slate-950/60 px-2.5 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 outline-none focus:border-emerald-400/40"
          />
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-3 pb-3">
          {filteredSections.length === 0 ? (
            <p className="py-4 text-center text-xs text-zinc-600">Eslesen konu yok</p>
          ) : (
            filteredSections.map((section) => (
              <div key={section.id}>
                <p className="mb-1 px-1.5 font-mono text-[0.6rem] uppercase tracking-[0.15em] text-zinc-600">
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
                          onMobileClose();
                        }}
                        className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left font-mono text-xs transition-colors ${
                          isSelected
                            ? "bg-emerald-400/12 text-emerald-200 font-medium"
                            : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                        }`}
                      >
                        <span className="truncate">{TOPIC_LABELS[currentTopic]}</span>
                        {isSelected ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Footer stats */}
      <div className="border-t border-white/[0.06] px-3.5 py-2.5 font-mono text-[0.65rem] text-zinc-500">
        <div className="flex items-center justify-between">
          <span>Cozulen: {solvedCount}</span>
          <span>
            Ders: {completedLessonsCount}/{totalLessonsCount}
          </span>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <div className="hidden lg:block lg:h-screen lg:shrink-0">{sidebarBody}</div>

      {/* Mobile slide-over */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onMobileClose} />
          <div className="relative z-10 h-full">{sidebarBody}</div>
        </div>
      ) : null}
    </>
  );
}
