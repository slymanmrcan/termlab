import { useEffect, useMemo, useRef, useState } from "react";
import { commandReferences, flashcards, lessons, scenarios } from "../content";
import { TOPIC_LABELS, TOPIC_SECTIONS, type QuizTopic } from "../types/quiz";
import type { AppView } from "./Sidebar";

interface CommandPaletteProps {
  open: boolean;
  activeTopic: QuizTopic;
  onClose: () => void;
  onSelectTopic: (topic: QuizTopic) => void;
  onSwitchView: (view: AppView) => void;
}

interface PaletteEntry {
  kind: "topic" | "view";
  id: string;
  label: string;
  subtitle: string;
  group: string;
}

const VIEW_ENTRIES: PaletteEntry[] = [
  { kind: "view", id: "practice", label: "Terminal Pratik", subtitle: "Odaklı komut turları", group: "Görünümler" },
  {
    kind: "view",
    id: "learn",
    label: "Öğren & Rehber",
    subtitle: `${lessons.length} ders, ${commandReferences.length} komut rehberi, ${flashcards.length} kart`,
    group: "Görünümler",
  },
  {
    kind: "view",
    id: "scenarios",
    label: "Olay Senaryoları",
    subtitle: `${scenarios.length} incident drill + canlı sandbox`,
    group: "Görünümler",
  },
  { kind: "view", id: "review", label: "Tekrar Kuyruğu", subtitle: "Takıldığın ve yıldızladığın komutlar", group: "Görünümler" },
];

export function CommandPalette({
  open,
  activeTopic,
  onClose,
  onSelectTopic,
  onSwitchView,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const allEntries = useMemo<PaletteEntry[]>(() => {
    const topicEntries: PaletteEntry[] = TOPIC_SECTIONS.flatMap((section) =>
      section.topics.map((topicId) => ({
        kind: "topic" as const,
        id: topicId,
        label: TOPIC_LABELS[topicId],
        subtitle: `~/${topicId}`,
        group: section.name,
      })),
    );
    return [...topicEntries, ...VIEW_ENTRIES];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allEntries;
    return allEntries.filter(
      (entry) =>
        entry.label.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q) ||
        entry.group.toLowerCase().includes(q),
    );
  }, [allEntries, query]);

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  if (!open) return null;

  const safeIndex = filtered.length === 0 ? 0 : Math.min(selectedIndex, filtered.length - 1);

  const handleClose = () => {
    setQuery("");
    setSelectedIndex(0);
    onClose();
  };

  const activateEntry = (entry: PaletteEntry) => {
    setQuery("");
    setSelectedIndex(0);
    if (entry.kind === "topic") {
      onSelectTopic(entry.id as QuizTopic);
      onSwitchView("practice");
    } else {
      onSwitchView(entry.id as AppView);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[13vh] backdrop-blur-sm"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Hızlı konu ve görünüm seçici"
    >
      <div
        className="animate-enter w-full max-w-lg overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0e121b] text-zinc-100 shadow-[0_30px_90px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-4 py-3.5">
          <span className="font-mono text-xs font-semibold text-sky-400">⌘K</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                handleClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                if (filtered.length > 0) {
                  setSelectedIndex((idx) => (idx + 1) % filtered.length);
                }
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                if (filtered.length > 0) {
                  setSelectedIndex((idx) => (idx - 1 + filtered.length) % filtered.length);
                }
              } else if (e.key === "Enter" && filtered[safeIndex]) {
                e.preventDefault();
                activateEntry(filtered[safeIndex]);
              }
            }}
            placeholder="Konu veya ekran ara (docker, git, k8s, senaryo...)"
            className="flex-1 bg-transparent font-mono text-sm text-zinc-100 placeholder-zinc-500 outline-none"
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            onClick={handleClose}
            className="rounded border border-white/10 px-1.5 py-0.5 font-mono text-[0.68rem] text-zinc-500 hover:text-zinc-200"
          >
            ESC
          </button>
        </div>

        <div className="max-h-80 space-y-1 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center font-mono text-xs text-zinc-500">
              Eşleşen konu bulunamadı
            </p>
          ) : (
            filtered.map((entry, idx) => {
              const isHighlighted = idx === safeIndex;
              const isCurrentTopic = entry.kind === "topic" && entry.id === activeTopic;
              return (
                <button
                  key={`${entry.kind}-${entry.id}`}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => activateEntry(entry)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    isHighlighted
                      ? "border-sky-400/35 bg-sky-400/12 text-sky-50"
                      : "border-transparent text-zinc-300 hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`shrink-0 font-mono text-xs ${
                        isCurrentTopic || isHighlighted ? "text-sky-400" : "text-zinc-500"
                      }`}
                    >
                      {entry.kind === "topic" ? entry.subtitle : "↗"}
                    </span>
                    <span className="truncate text-sm font-medium">{entry.label}</span>
                    {isCurrentTopic ? (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                    ) : null}
                  </div>
                  <span className="ml-2 shrink-0 font-mono text-[0.68rem] text-zinc-500">
                    {entry.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.08] bg-black/30 px-4 py-2 font-mono text-[0.68rem] text-zinc-500">
          <span>Seçince focus otomatik komut satırına döner</span>
          <span>↑↓ gezin · ↵ seç</span>
        </div>
      </div>
    </div>
  );
}
