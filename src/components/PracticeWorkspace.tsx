import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { commandReferences, TOPIC_RELATED_TAGS } from "../content";
import { buildCommandBreakdown, type CommandBreakdown } from "../lib/commandExplainer";
import { completeCurrentToken } from "../lib/quizUtils";
import {
  LEVELS,
  TOPIC_LABELS,
  type QuizLevel,
  type QuizQuestion,
  type QuizStep,
  type QuizTopic,
  type SessionSize,
  type TerminalLine,
} from "../types/quiz";

function formatElapsed(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function QuestionTimer({ running }: { running: boolean }) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setElapsedSeconds((v) => v + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  return <span className="tabular-nums">{formatElapsed(elapsedSeconds)}</span>;
}

function CommandBreakdownView({ breakdown }: { breakdown: CommandBreakdown }) {
  return (
    <div className="space-y-1.5 text-xs">
      {breakdown.summary ? (
        <p className="leading-relaxed text-zinc-300">{breakdown.summary}</p>
      ) : null}
      {breakdown.commandSummary ? (
        <p className="font-mono text-[0.68rem] text-zinc-400">
          Komut: <span className="text-zinc-300">{breakdown.commandSummary}</span>
        </p>
      ) : null}
      {breakdown.parts.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {breakdown.parts.map((part) => (
            <span
              key={part.token}
              className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[0.68rem]"
            >
              <code className="font-mono font-medium text-sky-300">{part.token}</code>
              <span className="text-zinc-400">{part.meaning}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

interface PracticeWorkspaceProps {
  level: QuizLevel;
  topic: QuizTopic;
  sessionSize: SessionSize;
  includeExpanded: boolean;
  autoAdvance: boolean;
  totalQuestions: number;
  totalAvailableQuestions: number;
  progressCurrent: number;
  stepNumber: number;
  currentQuestion: QuizQuestion | null;
  currentStep: QuizStep | null;
  transcript: TerminalLine[];
  input: string;
  onInputChange: (value: string) => void;
  onLevelChange: (level: QuizLevel) => void;
  onSessionSizeChange: (size: SessionSize) => void;
  onToggleExpanded: () => void;
  onToggleAutoAdvance: () => void;
  onSubmit: () => void;
  onSkip: () => void;
  onAdvanceNow: () => void;
  onPauseAdvance: () => void;
  onHint: () => void;
  onToggleAnswer: () => void;
  onSaveForReview: () => void;
  isSavedForReview: boolean;
  onHistoryUp: () => void;
  onHistoryDown: () => void;
  hintMessage: string | null;
  hintStage: number;
  isAdvancing: boolean;
  awaitingNext: boolean;
  isAdvancePaused: boolean;
  isLoading: boolean;
  loadError: string | null;
  finished: boolean;
  isEmpty: boolean;
  score: number;
  skipped: number;
  wrongAttempts: number;
  onRestart: () => void;
  showAnswer: boolean;
  questionClockKey: string;
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleRight: () => void;
  onOpenPalette: () => void;
  paletteOpen: boolean;
  focusSignal: number;
}

const SESSION_OPTIONS: Array<{ value: SessionSize; label: string }> = [
  { value: 10, label: "10" },
  { value: 25, label: "25" },
  { value: "all", label: "Tümü" },
];

export function PracticeWorkspace({
  level,
  topic,
  sessionSize,
  includeExpanded,
  autoAdvance,
  totalQuestions,
  totalAvailableQuestions,
  progressCurrent,
  stepNumber,
  currentQuestion,
  currentStep,
  transcript,
  input,
  onInputChange,
  onLevelChange,
  onSessionSizeChange,
  onToggleExpanded,
  onToggleAutoAdvance,
  onSubmit,
  onSkip,
  onAdvanceNow,
  onPauseAdvance,
  onHint,
  onToggleAnswer,
  onSaveForReview,
  isSavedForReview,
  onHistoryUp,
  onHistoryDown,
  hintMessage,
  hintStage,
  isAdvancing,
  awaitingNext,
  isAdvancePaused,
  isLoading,
  loadError,
  finished,
  isEmpty,
  score,
  skipped,
  wrongAttempts,
  onRestart,
  showAnswer,
  questionClockKey,
  leftOpen,
  rightOpen,
  onToggleRight,
  onOpenPalette,
  paletteOpen,
  focusSignal,
}: PracticeWorkspaceProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [inputFocused, setInputFocused] = useState(true);
  const [shaking, setShaking] = useState(false);
  const prevWrongRef = useRef(wrongAttempts);

  const shellLocation = `~/${topic}`;
  const isInteractive = !finished && !isEmpty && !isLoading && !loadError;
  const isDisabled = !isInteractive || isAdvancing;
  const isZenMode = !leftOpen && !rightOpen;

  const focusInput = useCallback(() => {
    if (!isInteractive || paletteOpen) return;
    window.requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      const len = el.value.length;
      try {
        el.setSelectionRange(len, len);
      } catch {
        // Ignore selection errors on unsupported input types
      }
    });
  }, [isInteractive, paletteOpen]);

  // Auto-focus on load, question/step transitions, advance end, and shell signals
  useEffect(() => {
    if (isInteractive && !isAdvancing && !paletteOpen) {
      focusInput();
    }
  }, [isInteractive, isAdvancing, paletteOpen, currentQuestion, currentStep, focusSignal, focusInput]);

  // Subtle horizontal shake when wrongAttempts increments
  useEffect(() => {
    if (wrongAttempts > prevWrongRef.current) {
      const startId = window.setTimeout(() => setShaking(true), 0);
      const stopId = window.setTimeout(() => setShaking(false), 360);
      prevWrongRef.current = wrongAttempts;
      return () => {
        window.clearTimeout(startId);
        window.clearTimeout(stopId);
      };
    }
    prevWrongRef.current = wrongAttempts;
  }, [wrongAttempts]);

  // Global "type anywhere to capture focus" listener
  useEffect(() => {
    if (!isInteractive || isAdvancing || paletteOpen) return;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      if (e.key.length !== 1) return;

      const active = document.activeElement;
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLElement && active.isContentEditable)
      ) {
        return;
      }

      // Preserve empty-input hint/answer shortcuts handled by TerminalQuizApp
      if (input.length === 0 && (e.key === "," || e.key === ".")) {
        return;
      }

      inputRef.current?.focus();
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [isInteractive, isAdvancing, paletteOpen, input.length]);

  // Allow Enter to advance immediately when reviewing post-answer output/explanation
  // Kısa 150ms koruma, cevabı gönderen ilk Enter tuşunun açıklamayı kazara atlamasını önler.
  useEffect(() => {
    if (!awaitingNext || paletteOpen) return;

    let armed = false;
    const armTimer = window.setTimeout(() => {
      armed = true;
    }, 150);

    const handleAdvanceKey = (e: KeyboardEvent) => {
      if (!armed) return;
      if (e.key === "Enter" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        onAdvanceNow();
      }
    };

    window.addEventListener("keydown", handleAdvanceKey);
    return () => {
      window.clearTimeout(armTimer);
      window.removeEventListener("keydown", handleAdvanceKey);
    };
  }, [awaitingNext, paletteOpen, onAdvanceNow]);

  const currentBreakdown = useMemo(
    () => (currentStep ? buildCommandBreakdown(currentStep) : null),
    [currentStep],
  );

  const relatedReferences = useMemo(() => {
    const tags = TOPIC_RELATED_TAGS[topic];
    if (!tags || tags.length === 0) return [];
    return commandReferences
      .filter((ref) => ref.tags.some((t) => tags.includes(t)))
      .slice(0, 8);
  }, [topic]);

  // Fish-shell style inline ghost preview when hint is active
  // Sadece 2. ipucu aşamasında (kısmi cevap) görünür; tam cevabı sızdırmaz.
  const ghostSuggestion = useMemo(() => {
    if (!currentStep || hintStage < 2) return "";
    const partial = currentStep.hint_partial.replace(/\s*\.{3}\s*$/, "").trimEnd();
    if (!partial) return "";
    if (!input) return partial;
    if (partial.toLowerCase().startsWith(input.toLowerCase())) {
      return partial.slice(input.length);
    }
    return "";
  }, [currentStep, hintStage, input]);

  const progressPct =
    totalQuestions > 0 ? Math.min(100, Math.round((progressCurrent / totalQuestions) * 100)) : 0;

  const inspectorBody = (
    <div className="flex h-full w-[316px] flex-col overflow-y-auto bg-[#080a10]/95 p-4 space-y-5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[0.66rem] uppercase tracking-[0.15em] text-zinc-500">
          {TOPIC_LABELS[topic]} · Rehber
        </span>
        <button
          type="button"
          onClick={onToggleRight}
          className="rounded px-1.5 py-0.5 font-mono text-xs text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
          aria-label="Rehber panelini kapat"
        >
          ×
        </button>
      </div>

      {/* Quick Cheat-Sheet Commands */}
      <div className="space-y-2">
        {relatedReferences.length === 0 ? (
          <p className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 font-mono text-xs text-zinc-500">
            Bu konu için eşleşen kopya kağıdı yok.
          </p>
        ) : (
          relatedReferences.map((ref) => (
            <button
              key={ref.id}
              type="button"
              onClick={() => {
                onInputChange(ref.command);
                focusInput();
              }}
              title="Tıkla: komut satırına yapıştır"
              className="group w-full rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-left transition-colors hover:border-sky-400/35 hover:bg-sky-400/[0.06]"
            >
              <div className="flex items-center justify-between gap-2">
                <code className="truncate font-mono text-xs font-medium text-sky-300">
                  {ref.command}
                </code>
                <span className="shrink-0 font-mono text-[0.62rem] text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100">
                  yaz ↵
                </span>
              </div>
              <p className="mt-1 text-xs leading-snug text-zinc-400">{ref.purpose}</p>
            </button>
          ))
        )}
      </div>

      {/* Session Settings inside Inspector */}
      <div className="space-y-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 font-mono text-xs">
        <div className="text-[0.65rem] uppercase tracking-wider text-zinc-500">Tur Ayarları</div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-zinc-400">Soru sayısı</span>
          <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.07] bg-black/30 p-0.5">
            {SESSION_OPTIONS.map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => {
                  onSessionSizeChange(opt.value);
                  focusInput();
                }}
                className={`rounded-md px-2 py-0.5 text-[0.68rem] transition-colors ${
                  sessionSize === opt.value
                    ? "bg-sky-400/20 text-sky-200"
                    : "text-zinc-500 hover:text-zinc-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-zinc-400">Ek varyasyonlar</span>
          <button
            type="button"
            onClick={() => {
              onToggleExpanded();
              focusInput();
            }}
            className={`rounded-md border px-2 py-0.5 text-[0.68rem] transition-colors ${
              includeExpanded
                ? "border-sky-400/35 bg-sky-400/15 text-sky-200"
                : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {includeExpanded ? "Açık" : `Kapalı (${totalAvailableQuestions})`}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-zinc-400">Otomatik geç</span>
          <button
            type="button"
            onClick={() => {
              onToggleAutoAdvance();
              focusInput();
            }}
            className={`rounded-md border px-2 py-0.5 text-[0.68rem] transition-colors ${
              autoAdvance
                ? "border-sky-400/35 bg-sky-400/15 text-sky-200"
                : "border-amber-400/35 bg-amber-400/15 text-amber-200"
            }`}
          >
            {autoAdvance ? "Açık (3.5sn)" : "Enter ile geç"}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onRestart();
            focusInput();
          }}
          className="w-full rounded-lg border border-white/10 bg-white/[0.03] py-1.5 text-center text-xs text-zinc-300 transition-colors hover:border-sky-400/35 hover:text-sky-200"
        >
          ↻ Soruları Karıştır
        </button>
      </div>

      {/* Live Session Stats */}
      <div className="space-y-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 font-mono text-xs">
        <div className="text-[0.65rem] uppercase tracking-wider text-zinc-500">Oturum Özeti</div>
        <div className="flex justify-between">
          <span className="text-zinc-400">Doğru</span>
          <strong className="text-emerald-300">{score}</strong>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-400">Geçilen</span>
          <strong className="text-amber-300">{skipped}</strong>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-400">Yanlış deneme</span>
          <strong className="text-rose-300">{wrongAttempts}</strong>
        </div>
        <div className="flex justify-between">
          <span className="text-zinc-400">Soru havuzu</span>
          <strong className="text-zinc-200">{totalAvailableQuestions}</strong>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] w-full flex-1">
      {/* Main Centered Practice Canvas */}
      <div
        className={`flex min-w-0 flex-1 flex-col items-center px-4 py-6 transition-all duration-300 sm:px-8 ${
          isZenMode ? "justify-center pb-16" : "justify-start pt-7 lg:pt-12"
        }`}
      >
        <div className="w-full max-w-3xl space-y-5">
          {/* Quiet Telemetry & Controls Row */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenPalette}
                  title="Konu değiştir (⌘K)"
                  className="inline-flex items-center gap-2 rounded-lg border border-sky-400/35 bg-sky-400/12 px-2.5 py-1 text-sky-200 transition-colors hover:bg-sky-400/20"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-pulse-soft" />
                  <span>{shellLocation}</span>
                  <span className="text-sky-400/70">▾</span>
                </button>

                {/* Level Switcher */}
                <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/[0.07] bg-white/[0.03] p-0.5">
                  {LEVELS.map((lv) => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => {
                        onLevelChange(lv);
                        focusInput();
                      }}
                      className={`rounded-md px-2 py-0.5 text-[0.7rem] transition-colors ${
                        lv === level
                          ? "bg-sky-400/20 font-medium text-sky-200"
                          : "text-zinc-500 hover:text-zinc-200"
                      }`}
                    >
                      {lv}
                    </button>
                  ))}
                </div>

                {currentQuestion && currentQuestion.steps.length > 1 ? (
                  <span className="rounded-md border border-indigo-400/30 bg-indigo-400/15 px-2 py-0.5 text-[0.68rem] font-medium text-indigo-200">
                    Adım {stepNumber}/{currentQuestion.steps.length}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-3 text-zinc-400 tabular-nums">
                {isInteractive ? (
                  <span className="hidden items-center gap-1.5 text-[0.68rem] text-zinc-500 sm:inline-flex">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        inputFocused ? "bg-sky-400 animate-pulse-soft" : "bg-zinc-600"
                      }`}
                    />
                    {inputFocused ? "HAZIR" : "YAZ"}
                  </span>
                ) : null}
                <span>
                  <strong className="text-zinc-200">{progressCurrent}</strong>/{totalQuestions}
                </span>
                <QuestionTimer key={questionClockKey} running={isInteractive} />
                {isInteractive && currentQuestion ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveForReview();
                      focusInput();
                    }}
                    title={isSavedForReview ? "Tekrar listesinde" : "Tekrar listesine kaydet"}
                    className={`text-sm transition-transform hover:scale-110 ${
                      isSavedForReview ? "text-amber-300" : "text-zinc-500 hover:text-amber-300"
                    }`}
                  >
                    {isSavedForReview ? "★" : "☆"}
                  </button>
                ) : null}
              </div>
            </div>

            {/* Sleek Hairline Progress Bar */}
            <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full bg-gradient-to-r from-sky-400 to-indigo-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* HERO FOCAL BLOCK: Prompt + Elevated Command Input Fused Together */}
          <section
            onClick={focusInput}
            className={`sky-focal-card overflow-hidden rounded-2xl ${
              inputFocused && isInteractive ? "is-focused" : ""
            } ${shaking ? "animate-shake" : ""}`}
          >
            {isLoading ? (
              <div className="space-y-1.5 px-6 py-8 font-mono text-sm text-zinc-400">
                <p className="text-xs uppercase tracking-widest text-sky-400">yükleniyor</p>
                <p>Seçili konu verisi hazırlanıyor...</p>
              </div>
            ) : loadError ? (
              <div className="space-y-1.5 px-6 py-8 font-mono text-sm">
                <p className="text-xs uppercase tracking-widest text-rose-400">hata</p>
                <p className="text-zinc-300">{loadError}</p>
              </div>
            ) : finished ? (
              <div className="space-y-5 p-6 sm:p-8">
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-sky-400">
                  Tur Tamamlandı
                </p>
                <div>
                  <p className="text-2xl font-semibold text-zinc-50">
                    Skor:{" "}
                    <span className="font-mono text-sky-300">
                      {score}/{totalQuestions}
                    </span>
                  </p>
                  <p className="mt-1.5 text-sm text-zinc-400">
                    Takıldığın veya cevabına baktığın komutlar otomatik olarak{" "}
                    <span className="text-amber-300">Tekrar</span> kuyruğuna eklendi.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 font-mono text-xs">
                  <span className="rounded-lg border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-emerald-300">
                    doğru: {score}
                  </span>
                  <span className="rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-1 text-amber-300">
                    geçilen: {skipped}
                  </span>
                  <span className="rounded-lg border border-rose-400/25 bg-rose-400/10 px-3 py-1 text-rose-300">
                    yanlış: {wrongAttempts}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onRestart();
                    focusInput();
                  }}
                  className="rounded-xl bg-sky-400 px-4 py-2 font-mono text-xs font-semibold text-slate-950 transition-opacity hover:opacity-90"
                >
                  Yeni Tur Başlat ↵
                </button>
              </div>
            ) : isEmpty ? (
              <div className="px-6 py-8 font-mono text-sm text-zinc-400">
                Bu konu için henüz soru yok.
              </div>
            ) : (
              <>
                {/* Scenario Prompt */}
                <div className="border-b border-white/[0.07] px-5 pt-6 pb-5 sm:px-7">
                  <h1 className="text-xl leading-snug font-medium tracking-[-0.02em] text-zinc-50 sm:text-[1.6rem]">
                    {currentQuestion?.scenario}
                  </h1>
                </div>

                {/* Elevated Instant-Focus Command Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSubmit();
                  }}
                  className="flex items-center gap-3 bg-[#0a0d15] px-5 py-4 sm:gap-3.5 sm:px-7 sm:py-5"
                >
                  <span className="h-7 w-1.5 shrink-0 rounded-full bg-sky-400" />
                  <span className="font-mono text-lg font-bold text-sky-400 select-none sm:text-xl">
                    $
                  </span>
                  <div className="relative min-w-0 flex-1 font-mono text-base leading-normal sm:text-[1.22rem]">
                    {ghostSuggestion ? (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre"
                      >
                        <span className="invisible">{input}</span>
                        <span className="text-zinc-600">{ghostSuggestion}</span>
                      </div>
                    ) : null}
                    <input
                      id="practice-cmd-input"
                      ref={inputRef}
                      value={input}
                      onChange={(e) => onInputChange(e.target.value)}
                      onFocus={() => setInputFocused(true)}
                      onBlur={() => setInputFocused(false)}
                      onKeyDown={(e) => {
                        if (e.key === "Tab") {
                          e.preventDefault();
                          if (ghostSuggestion) {
                            onInputChange(input + ghostSuggestion);
                          } else if (currentStep) {
                            const completed = completeCurrentToken(
                              input,
                              currentStep.answer,
                              currentStep.accepted_answers,
                            );
                            if (completed) {
                              onInputChange(completed);
                            }
                          }
                        } else if (e.key === "ArrowUp") {
                          e.preventDefault();
                          onHistoryUp();
                        } else if (e.key === "ArrowDown") {
                          e.preventDefault();
                          onHistoryDown();
                        }
                      }}
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      autoComplete="off"
                      disabled={isAdvancing}
                      placeholder="Komutu yaz ve Enter'a bas..."
                      className="relative z-10 w-full bg-transparent text-sky-50 caret-sky-400 outline-none placeholder:text-zinc-600 disabled:cursor-wait"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isDisabled}
                    className="shrink-0 rounded-lg bg-sky-400 px-3.5 py-2 font-mono text-xs font-semibold text-slate-950 transition-opacity hover:opacity-90 disabled:opacity-40"
                  >
                    Çalıştır ↵
                  </button>
                </form>

                {/* Inline Hints / Answer / Post-Answer Explanation Drawer */}
                {hintMessage || (showAnswer && currentStep?.answer) || (awaitingNext && currentBreakdown) ? (
                  <div className="animate-enter space-y-2.5 border-t border-white/[0.06] bg-black/25 px-5 py-3 text-xs sm:px-7">
                    {hintMessage && !awaitingNext ? (
                      <div className="flex items-start gap-2.5 text-amber-200/95">
                        <span className="shrink-0 rounded bg-amber-400/15 px-2 py-0.5 font-mono text-[0.66rem] uppercase tracking-wider text-amber-300">
                          İpucu {Math.min(hintStage, 2)}/2
                        </span>
                        <span className="pt-0.5 text-sm">
                          {hintMessage}
                          {ghostSuggestion ? (
                            <span className="ml-2 font-mono text-xs text-zinc-500">
                              (Tab ile tamamla)
                            </span>
                          ) : null}
                        </span>
                      </div>
                    ) : null}

                    {showAnswer && currentStep?.answer && !awaitingNext ? (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2.5 font-mono text-sm text-emerald-200">
                          <span className="shrink-0 rounded bg-emerald-400/15 px-2 py-0.5 text-[0.66rem] uppercase tracking-wider text-emerald-300">
                            Cevap
                          </span>
                          <code>{currentStep.answer}</code>
                        </div>
                        {currentBreakdown ? (
                          <div className="pl-1">
                            <CommandBreakdownView breakdown={currentBreakdown} />
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {awaitingNext && currentBreakdown ? (
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-sky-400/15 px-2 py-0.5 font-mono text-[0.66rem] uppercase tracking-wider text-sky-300">
                              Ne Yaptı?
                            </span>
                            {currentStep?.answer ? (
                              <code className="truncate font-mono text-xs text-emerald-200">
                                {currentStep.answer}
                              </code>
                            ) : null}
                            {isAdvancePaused ? (
                              <span className="font-mono text-[0.68rem] text-zinc-400">
                                · devam için Enter&apos;a bas
                              </span>
                            ) : null}
                          </div>
                          <CommandBreakdownView breakdown={currentBreakdown} />
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 font-mono text-xs">
                          {!isAdvancePaused ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPauseAdvance();
                              }}
                              className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-zinc-300 transition-colors hover:border-amber-400/40 hover:text-amber-200"
                            >
                              Duraklat
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAdvanceNow();
                            }}
                            className="rounded-lg bg-sky-400 px-3 py-1.5 font-semibold text-slate-950 transition-opacity hover:opacity-90"
                          >
                            Sonraki ↵
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {/* Calm Bottom Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] bg-[#0b0e16] px-5 py-2.5 font-mono text-xs sm:px-7">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onHint();
                        focusInput();
                      }}
                      disabled={isDisabled}
                      className="rounded-md px-2.5 py-1 text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-amber-200 disabled:opacity-40"
                    >
                      <span className="mr-1 text-zinc-600">,</span>
                      İpucu ({Math.min(hintStage, 2)}/2)
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleAnswer();
                        focusInput();
                      }}
                      disabled={isDisabled}
                      className={`rounded-md px-2.5 py-1 transition-colors disabled:opacity-40 ${
                        showAnswer
                          ? "bg-emerald-400/15 text-emerald-200"
                          : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
                      }`}
                    >
                      <span className="mr-1 text-zinc-600">.</span>
                      {showAnswer ? "Gizle" : "Cevap"}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSkip();
                        focusInput();
                      }}
                      disabled={isDisabled}
                      className="rounded-md px-2.5 py-1 text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-zinc-200 disabled:opacity-40"
                    >
                      Geç →
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5 text-[0.7rem] text-zinc-400">
                    <span>
                      doğru: <strong className="text-sky-300">{score}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleRight();
                        focusInput();
                      }}
                      className={`rounded-md border px-2 py-0.5 transition-colors ${
                        rightOpen
                          ? "border-sky-400/40 bg-sky-400/12 text-sky-200"
                          : "border-white/[0.08] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                      }`}
                    >
                      {rightOpen ? "Rehberi Kapat" : `Kopya Kağıdı (${relatedReferences.length})`}
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Compact Session Controls (Always quietly reachable even in Zen mode) */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[0.7rem] text-zinc-500">
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center gap-0.5 rounded-lg border border-white/[0.06] bg-white/[0.02] p-0.5">
                {SESSION_OPTIONS.map((opt) => (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => {
                      onSessionSizeChange(opt.value);
                      focusInput();
                    }}
                    className={`rounded px-2 py-0.5 transition-colors ${
                      sessionSize === opt.value
                        ? "bg-white/10 text-zinc-100"
                        : "text-zinc-500 hover:text-zinc-300"
                    }`}
                  >
                    {opt.value === "all" ? opt.label : `${opt.label} soru`}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  onToggleExpanded();
                  focusInput();
                }}
                title="Scriptle üretilmiş ek varyasyon sorularını dahil et"
                className={`rounded-lg border px-2 py-0.5 transition-colors ${
                  includeExpanded
                    ? "border-sky-400/35 bg-sky-400/12 text-sky-200"
                    : "border-white/[0.06] bg-white/[0.02] text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {includeExpanded ? "+ varyasyonlar açık" : `havuz: ${totalAvailableQuestions}`}
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleAutoAdvance();
                  focusInput();
                }}
                title="Doğru cevap sonrası otomatik geçişi aç/kapat (açıklamayı rahat okumak için duraklat)"
                className={`rounded-lg border px-2 py-0.5 transition-colors ${
                  autoAdvance
                    ? "border-white/[0.06] bg-white/[0.02] text-zinc-500 hover:text-zinc-300"
                    : "border-amber-400/35 bg-amber-400/12 text-amber-200"
                }`}
              >
                {autoAdvance ? "oto-geçiş: 3.5sn" : "enter ile geç"}
              </button>

              <button
                type="button"
                onClick={() => {
                  onRestart();
                  focusInput();
                }}
                className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-0.5 text-zinc-500 transition-colors hover:border-white/15 hover:text-zinc-200"
              >
                karıştır
              </button>
            </div>

            <span className="hidden sm:inline text-zinc-600">
              ⌘B Konular · ⌘I Rehber · ⌘K Hızlı Geçiş
            </span>
          </div>

          {/* Simulated Terminal Output (Flows cleanly BELOW the focal card) */}
          {transcript.length > 0 ? (
            <div
              aria-live="polite"
              className="animate-enter space-y-1.5 rounded-xl border border-white/[0.07] bg-[#0c1018]/90 px-4 py-3.5 font-mono text-xs sm:px-5"
            >
              {transcript.map((line) => {
                if (line.kind === "command") {
                  return (
                    <p key={line.id} className="break-words text-zinc-200">
                      <span className="text-zinc-600">{shellLocation}</span>
                      <span className="mx-2 text-sky-400">$</span>
                      {line.text}
                    </p>
                  );
                }
                if (line.kind === "sim") {
                  return (
                    <p key={line.id} className="break-words pl-4 text-zinc-400">
                      {line.text}
                    </p>
                  );
                }
                if (line.kind === "hint") {
                  return (
                    <p key={line.id} className="break-words pl-4 text-amber-300/90">
                      ↳ {line.text}
                    </p>
                  );
                }
                return (
                  <p
                    key={line.id}
                    className={`break-words ${
                      line.kind === "output"
                        ? "text-emerald-300"
                        : line.kind === "skip"
                          ? "text-amber-300"
                          : "text-rose-300"
                    }`}
                  >
                    {line.text}
                  </p>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>

      {/* Desktop Collapsible Right Inspector (Closed by default -> opens with ⌘I or Rehber button) */}
      <aside
        aria-label="Hızlı rehber ve oturum özeti"
        className={`cockpit-drawer-right hidden shrink-0 xl:block xl:h-[calc(100vh-3.5rem)] xl:sticky xl:top-14 ${
          rightOpen ? "is-open" : ""
        }`}
      >
        {inspectorBody}
      </aside>

      {/* Mobile / Laptop Slide-Over Right Inspector */}
      {rightOpen ? (
        <div className="fixed inset-0 z-40 flex justify-end xl:hidden">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-xs" onClick={onToggleRight} />
          <div className="relative z-10 h-full border-l border-white/[0.08]">{inspectorBody}</div>
        </div>
      ) : null}
    </div>
  );
}
