import { useMemo, useState } from "react";
import {
  commandReferences,
  flashcards,
  LEARNING_LEVEL_LABELS,
  LEARNING_LEVEL_ORDER,
  LEARNING_TRACK_LABELS,
  lessons,
} from "../content";
import { evaluateCommand } from "../lib/quizUtils";
import type { LearningLevel, LearningTrack } from "../types/learning";

type LearnTab = "lessons" | "references" | "flashcards";

interface LearnWorkspaceProps {
  completedLessonIds: string[];
  onToggleLessonComplete: (lessonId: string) => void;
  masteredFlashcardIds: string[];
  onToggleFlashcardMastered: (cardId: string) => void;
}

export function LearnWorkspace({
  completedLessonIds,
  onToggleLessonComplete,
  masteredFlashcardIds,
  onToggleFlashcardMastered,
}: LearnWorkspaceProps) {
  const [subTab, setSubTab] = useState<LearnTab>("lessons");

  // Lessons state
  const [lessonLevel, setLessonLevel] = useState<LearningLevel | "all">("all");
  const [lessonTrack, setLessonTrack] = useState<LearningTrack | "all">("all");
  const [selectedLessonId, setSelectedLessonId] = useState(lessons[0]?.id ?? "");
  const [recognizeChoice, setRecognizeChoice] = useState<string | null>(null);
  const [guidedInput, setGuidedInput] = useState("");
  const [guidedResult, setGuidedResult] = useState<{ ok: boolean; msg: string } | null>(null);

  // References state
  const [refQuery, setRefQuery] = useState("");
  const [refCategory, setRefCategory] = useState("Tumu");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Flashcards state
  const [onlyUnmastered, setOnlyUnmastered] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const availableTracks = useMemo(
    () => Array.from(new Set(lessons.map((l) => l.track))),
    [],
  );

  const filteredLessons = useMemo(
    () =>
      lessons.filter((l) => {
        if (lessonLevel !== "all" && l.level !== lessonLevel) return false;
        if (lessonTrack !== "all" && l.track !== lessonTrack) return false;
        return true;
      }),
    [lessonLevel, lessonTrack],
  );

  const activeLesson = useMemo(
    () => filteredLessons.find((l) => l.id === selectedLessonId) ?? filteredLessons[0] ?? lessons[0],
    [filteredLessons, selectedLessonId],
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(commandReferences.map((r) => r.category)));
    return ["Tumu", ...unique];
  }, []);

  const filteredRefs = useMemo(() => {
    const q = refQuery.trim().toLowerCase();
    return commandReferences.filter((ref) => {
      if (refCategory !== "Tumu" && ref.category !== refCategory) return false;
      if (!q) return true;
      return (
        ref.command.toLowerCase().includes(q) ||
        ref.purpose.toLowerCase().includes(q) ||
        ref.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [refQuery, refCategory]);

  const activeDeck = useMemo(() => {
    if (!onlyUnmastered) return flashcards;
    return flashcards.filter((c) => !masteredFlashcardIds.includes(c.id));
  }, [onlyUnmastered, masteredFlashcardIds]);

  const safeCardIndex = activeDeck.length > 0 ? Math.min(cardIndex, activeDeck.length - 1) : 0;
  const currentCard = activeDeck[safeCardIndex] ?? null;

  const selectLesson = (id: string) => {
    setSelectedLessonId(id);
    setRecognizeChoice(null);
    setGuidedInput("");
    setGuidedResult(null);
  };

  const handleCopy = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1400);
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0e121b]/95 px-3.5 py-2.5">
        <div className="flex items-center gap-1 font-mono text-xs">
          {(
            [
              { id: "lessons", label: `Dersler (${lessons.length})` },
              { id: "references", label: `Komut Rehberi (${commandReferences.length})` },
              { id: "flashcards", label: `Kartlar (${flashcards.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                subTab === tab.id
                  ? "bg-sky-400/15 font-medium text-sky-200"
                  : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="font-mono text-[0.7rem] text-zinc-500">
          Tamamlanan ders: {completedLessonIds.length}/{lessons.length} · Ogrenilen kart:{" "}
          {masteredFlashcardIds.length}/{flashcards.length}
        </span>
      </div>

      {/* TAB 1: LESSONS */}
      {subTab === "lessons" && activeLesson ? (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          {/* Lesson list */}
          <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#0e121b]/95 p-3">
            <div className="flex flex-wrap gap-1 font-mono text-[0.68rem]">
              <button
                type="button"
                onClick={() => setLessonLevel("all")}
                className={`rounded-md px-2 py-1 ${
                  lessonLevel === "all" ? "bg-white/10 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                Tümü
              </button>
              {LEARNING_LEVEL_ORDER.map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setLessonLevel(lv)}
                  className={`rounded-md px-2 py-1 ${
                    lessonLevel === lv ? "bg-sky-400/15 text-sky-200" : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {LEARNING_LEVEL_LABELS[lv]}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1 border-t border-white/[0.06] pt-2 font-mono text-[0.64rem]">
              <button
                type="button"
                onClick={() => setLessonTrack("all")}
                className={`rounded-md px-2 py-0.5 ${
                  lessonTrack === "all" ? "bg-white/10 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                Tüm Alanlar
              </button>
              {availableTracks.map((tr) => (
                <button
                  key={tr}
                  type="button"
                  onClick={() => setLessonTrack(tr)}
                  className={`rounded-md px-2 py-0.5 ${
                    lessonTrack === tr ? "bg-sky-400/15 text-sky-200" : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {LEARNING_TRACK_LABELS[tr]}
                </button>
              ))}
            </div>

            <div className="max-h-[34rem] space-y-1 overflow-y-auto pr-1">
              {filteredLessons.length === 0 ? (
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-center font-mono text-[0.68rem] text-zinc-500">
                  <p>Bu filtreye uyan ders yok.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setLessonLevel("all");
                      setLessonTrack("all");
                    }}
                    className="mt-1.5 text-sky-300 underline"
                  >
                    Filtreleri sıfırla
                  </button>
                </div>
              ) : null}
              {filteredLessons.map((lesson) => {
                const isSelected = lesson.id === activeLesson.id;
                const done = completedLessonIds.includes(lesson.id);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => selectLesson(lesson.id)}
                    className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      isSelected
                        ? "border-sky-400/35 bg-sky-400/12 text-zinc-100"
                        : "border-transparent bg-white/[0.02] text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium leading-snug">{lesson.title}</span>
                      {done ? <span className="font-mono text-[0.65rem] text-emerald-400">✓</span> : null}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 font-mono text-[0.62rem] text-zinc-500">
                      <span>{LEARNING_LEVEL_LABELS[lesson.level]}</span>
                      <span>·</span>
                      <span>{LEARNING_TRACK_LABELS[lesson.track]}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Lesson detail */}
          <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0e121b]/95 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.07] pb-4">
              <div>
                <div className="mb-1.5 flex items-center gap-2 font-mono text-[0.68rem] text-zinc-500">
                  <span className="rounded bg-sky-400/12 px-2 py-0.5 text-sky-300">
                    {LEARNING_LEVEL_LABELS[activeLesson.level]}
                  </span>
                  <span>{LEARNING_TRACK_LABELS[activeLesson.track]}</span>
                </div>
                <h2 className="text-lg font-semibold text-zinc-100">{activeLesson.title}</h2>
                <p className="mt-1 text-sm text-zinc-400">{activeLesson.summary}</p>
              </div>

              <button
                type="button"
                onClick={() => onToggleLessonComplete(activeLesson.id)}
                className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
                  completedLessonIds.includes(activeLesson.id)
                    ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-200"
                    : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-sky-400/35"
                }`}
              >
                {completedLessonIds.includes(activeLesson.id) ? "✓ Tamamlandi" : "Tamamladim"}
              </button>
            </div>

            {/* Mental model */}
            <div className="rounded-xl border border-sky-400/20 bg-sky-400/[0.06] p-3.5">
              <p className="font-mono text-[0.65rem] uppercase tracking-wider text-sky-300">
                Mental Model
              </p>
              <p className="mt-1 text-sm leading-relaxed text-sky-50">{activeLesson.mentalModel}</p>
            </div>

            {/* Command examples */}
            <div>
              <p className="mb-2 font-mono text-[0.68rem] uppercase tracking-wider text-zinc-500">
                Temel Komutlar
              </p>
              <div className="flex flex-wrap gap-2">
                {activeLesson.commandExamples.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => handleCopy(cmd, cmd)}
                    title="Kopyalamak icin tikla"
                    className="group flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0a0d15] px-3 py-1.5 font-mono text-xs text-sky-300 hover:border-sky-400/40"
                  >
                    <code>{cmd}</code>
                    <span className="text-[0.6rem] text-zinc-500 group-hover:text-zinc-300">
                      {copiedId === cmd ? "kopyalandi" : "kopyala"}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* When to use & common mistakes */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/[0.06] bg-[#0a0d15] p-3.5">
                <p className="mb-2 font-mono text-[0.68rem] uppercase tracking-wider text-zinc-400">
                  Ne Zaman Kullanilir?
                </p>
                <ul className="space-y-1.5 text-sm text-zinc-300">
                  {activeLesson.whenToUse.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="text-sky-400">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-white/[0.06] bg-[#0a0d15] p-3.5">
                <p className="mb-2 font-mono text-[0.68rem] uppercase tracking-wider text-rose-300/80">
                  Sik Yapilan Hatalar
                </p>
                <ul className="space-y-1.5 text-sm text-zinc-300">
                  {activeLesson.commonMistakes.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span className="text-rose-400">!</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Mini Interactive Check */}
            <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0a0d15] p-4">
              <p className="font-mono text-[0.68rem] uppercase tracking-wider text-sky-300">
                Hizli Pekiştirme
              </p>

              {/* Step 1: Recognize */}
              <div>
                <p className="text-sm text-zinc-200">{activeLesson.practice.recognizePrompt}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {activeLesson.practice.recognizeOptions.map((opt) => {
                    const picked = recognizeChoice === opt;
                    const isRight = opt === activeLesson.practice.recognizeAnswer;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setRecognizeChoice(opt)}
                        className={`rounded-lg border px-2.5 py-1 font-mono text-xs transition-colors ${
                          picked
                            ? isRight
                              ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-200"
                              : "border-rose-400/50 bg-rose-400/15 text-rose-200"
                            : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/20"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {recognizeChoice ? (
                  <p
                    className={`mt-1.5 font-mono text-xs ${
                      recognizeChoice === activeLesson.practice.recognizeAnswer
                        ? "text-emerald-300"
                        : "text-rose-300"
                    }`}
                  >
                    {recognizeChoice === activeLesson.practice.recognizeAnswer
                      ? "Dogru!"
                      : `Dogru secenek: ${activeLesson.practice.recognizeAnswer}`}
                  </p>
                ) : null}
              </div>

              {/* Step 2: Guided typing */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const ev = evaluateCommand(guidedInput, { answer: activeLesson.practice.guidedAnswer });
                  setGuidedResult({ ok: ev.correct, msg: ev.feedback });
                }}
                className="border-t border-white/[0.06] pt-3"
              >
                <p className="text-sm text-zinc-200">{activeLesson.practice.guidedPrompt}</p>
                <p className="mt-0.5 font-mono text-[0.7rem] text-zinc-500">
                  Ipucu: {activeLesson.practice.guidedHint}
                </p>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={guidedInput}
                    onChange={(e) => setGuidedInput(e.target.value)}
                    placeholder="Komutu yaz..."
                    spellCheck={false}
                    className="flex-1 rounded-lg border border-white/10 bg-[#0a0d15] px-3 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-sky-400/50"
                  />
                  <button
                    type="submit"
                    className="rounded-lg border border-sky-400/35 bg-sky-400/15 px-3 py-1.5 font-mono text-xs text-sky-200 hover:bg-sky-400/25"
                  >
                    Kontrol Et
                  </button>
                </div>
                {guidedResult ? (
                  <p
                    className={`mt-1.5 font-mono text-xs ${
                      guidedResult.ok ? "text-emerald-300" : "text-amber-300"
                    }`}
                  >
                    {guidedResult.msg}
                  </p>
                ) : null}
              </form>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 2: COMMAND REFERENCES */}
      {subTab === "references" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0e121b]/95 p-3">
            <div className="flex flex-wrap gap-1 font-mono text-xs">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setRefCategory(cat)}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    refCategory === cat
                      ? "bg-sky-400/15 text-sky-200"
                      : "text-zinc-500 hover:text-zinc-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={refQuery}
              onChange={(e) => setRefQuery(e.target.value)}
              placeholder="Komut veya aciklama ara..."
              className="w-full rounded-lg border border-white/10 bg-[#0a0d15] px-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 outline-none focus:border-sky-400/45 sm:w-64"
            />
          </div>

          <div className="grid gap-2.5 md:grid-cols-2">
            {filteredRefs.map((ref) => (
              <div
                key={ref.id}
                className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0e121b]/95 p-3.5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <code className="font-mono text-sm font-medium text-sky-300">{ref.command}</code>
                    <button
                      type="button"
                      onClick={() => handleCopy(ref.id, ref.command)}
                      className="shrink-0 rounded border border-white/10 px-2 py-0.5 font-mono text-[0.64rem] text-zinc-400 hover:text-zinc-200"
                    >
                      {copiedId === ref.id ? "kopyalandi" : "kopyala"}
                    </button>
                  </div>
                  <p className="mt-1.5 text-sm text-zinc-300">{ref.purpose}</p>
                </div>

                {ref.params.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {ref.params.map((p) => (
                      <span
                        key={p}
                        className="rounded bg-white/[0.04] px-2 py-0.5 font-mono text-[0.65rem] text-zinc-400"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* TAB 3: FLASHCARDS */}
      {subTab === "flashcards" ? (
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
          <div className="flex items-center justify-between font-mono text-xs text-zinc-400">
            <span>
              Kart {activeDeck.length === 0 ? 0 : safeCardIndex + 1} / {activeDeck.length}
            </span>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={onlyUnmastered}
                onChange={(e) => {
                  setOnlyUnmastered(e.target.checked);
                  setCardIndex(0);
                  setFlipped(false);
                }}
                className="accent-sky-400"
              />
              <span>Sadece bilmediklerim</span>
            </label>
          </div>

          {currentCard ? (
            <>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="sky-focal-card flex min-h-[15rem] w-full flex-col items-center justify-center rounded-2xl p-8 text-center transition-colors hover:border-sky-400/40"
              >
                <span className="mb-3 font-mono text-[0.65rem] uppercase tracking-widest text-zinc-500">
                  {flipped ? "Cevap (cevirmek icin tikla)" : "Soru (cevabi gormek icin tikla)"}
                </span>
                {flipped ? (
                  <code className="font-mono text-lg text-sky-300">{currentCard.back}</code>
                ) : (
                  <p className="text-lg font-medium leading-relaxed text-zinc-100">{currentCard.front}</p>
                )}
              </button>

              <div className="flex items-center justify-between gap-2 font-mono text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setCardIndex((i) => (i - 1 + activeDeck.length) % activeDeck.length);
                    setFlipped(false);
                  }}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-2 text-zinc-300 hover:bg-white/[0.07]"
                >
                  ← Onceki
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFlashcardMastered(currentCard.id)}
                  className={`rounded-lg border px-3.5 py-2 transition-colors ${
                    masteredFlashcardIds.includes(currentCard.id)
                      ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-200"
                      : "border-white/10 bg-white/[0.03] text-zinc-300 hover:border-sky-400/35"
                  }`}
                >
                  {masteredFlashcardIds.includes(currentCard.id) ? "✓ Biliyorum" : "Biliyorum olarak isaretle"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCardIndex((i) => (i + 1) % activeDeck.length);
                    setFlipped(false);
                  }}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-2 text-zinc-300 hover:bg-white/[0.07]"
                >
                  Sonraki →
                </button>
              </div>
            </>
          ) : (
            <div className="sky-focal-card rounded-2xl p-8 text-center">
              <p className="text-base text-emerald-200">Tum kartlari biliyorum olarak isaretledin!</p>
              <button
                type="button"
                onClick={() => setOnlyUnmastered(false)}
                className="mt-3 rounded-lg border border-white/10 px-3 py-1.5 font-mono text-xs text-zinc-300"
              >
                Tum kartlari goster
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
