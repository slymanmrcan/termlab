import { useEffect, useMemo, useRef, useState } from "react";
import { commandReferences, TOPIC_RELATED_TAGS } from "../content";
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

  return <span>sure: {formatElapsed(elapsedSeconds)}</span>;
}

interface PracticeWorkspaceProps {
  level: QuizLevel;
  topic: QuizTopic;
  sessionSize: SessionSize;
  includeExpanded: boolean;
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
  onSubmit: () => void;
  onSkip: () => void;
  onHint: () => void;
  onToggleAnswer: () => void;
  onSaveForReview: () => void;
  isSavedForReview: boolean;
  onCycleTopic: () => void;
  onHistoryUp: () => void;
  onHistoryDown: () => void;
  hintMessage: string | null;
  hintStage: number;
  isAdvancing: boolean;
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
}

const SESSION_OPTIONS: Array<{ value: SessionSize; label: string }> = [
  { value: 10, label: "10 soru" },
  { value: 25, label: "25 soru" },
  { value: "all", label: "Tumu" },
];

export function PracticeWorkspace({
  level,
  topic,
  sessionSize,
  includeExpanded,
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
  onSubmit,
  onSkip,
  onHint,
  onToggleAnswer,
  onSaveForReview,
  isSavedForReview,
  onCycleTopic,
  onHistoryUp,
  onHistoryDown,
  hintMessage,
  hintStage,
  isAdvancing,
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
}: PracticeWorkspaceProps) {
  const outputRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [showCheatStrip, setShowCheatStrip] = useState(false);

  const shellLocation = `~/${topic}`;
  const isInteractive = !finished && !isEmpty && !isLoading && !loadError;
  const isDisabled = !isInteractive || isAdvancing;

  useEffect(() => {
    outputRef.current?.scrollTo({
      top: outputRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [transcript, hintMessage, finished, showAnswer]);

  useEffect(() => {
    if (isInteractive) {
      inputRef.current?.focus();
    }
  }, [isInteractive, currentQuestion, currentStep]);

  const relatedReferences = useMemo(() => {
    const tags = TOPIC_RELATED_TAGS[topic];
    if (!tags || tags.length === 0) return [];
    return commandReferences
      .filter((ref) => ref.tags.some((t) => tags.includes(t)))
      .slice(0, 6);
  }, [topic]);

  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col gap-3">
      {/* Compact control bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#0c1115]/90 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-semibold text-zinc-100">
            {TOPIC_LABELS[topic]}
          </span>
          <span className="text-zinc-700">/</span>
          <div className="flex items-center gap-1 rounded-lg bg-slate-950/60 p-0.5 font-mono text-[0.7rem]">
            {LEVELS.map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => onLevelChange(lv)}
                className={`rounded-md px-2 py-0.5 transition-colors ${
                  lv === level
                    ? "bg-emerald-400/15 text-emerald-200"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {lv}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[0.68rem]">
          <div className="flex items-center gap-0.5 rounded-lg border border-white/[0.06] bg-slate-950/40 p-0.5">
            {SESSION_OPTIONS.map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => onSessionSizeChange(opt.value)}
                className={`rounded px-2 py-0.5 transition-colors ${
                  sessionSize === opt.value
                    ? "bg-white/10 text-zinc-100"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleExpanded}
            title="Scriptle uretilmis ek varyasyon sorularini dahil et"
            className={`rounded-lg border px-2 py-1 transition-colors ${
              includeExpanded
                ? "border-sky-400/30 bg-sky-400/10 text-sky-200"
                : "border-white/[0.06] bg-slate-950/40 text-zinc-500 hover:text-zinc-300"
            }`}
          >
            {includeExpanded ? "+ varyasyonlar acik" : `havuz: ${totalAvailableQuestions}`}
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="rounded-lg border border-white/[0.06] bg-slate-950/40 px-2 py-1 text-zinc-400 hover:border-white/15 hover:text-zinc-200"
          >
            karistir
          </button>
        </div>
      </div>

      {/* Main Terminal Surface */}
      <section
        onClick={() => inputRef.current?.focus()}
        className="flex min-h-[26rem] flex-1 flex-col overflow-hidden rounded-2xl border border-emerald-400/15 bg-[#0b1014]/95 shadow-[0_16px_48px_rgba(0,0,0,0.35)]"
      >
        {/* Terminal title strip */}
        <div className="flex items-center justify-between border-b border-white/[0.06] bg-slate-950/50 px-4 py-2 font-mono text-[0.7rem]">
          <div className="flex items-center gap-2.5 text-zinc-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400/80" />
            <span className="text-zinc-300">{shellLocation}</span>
            {currentQuestion && currentQuestion.steps.length > 1 ? (
              <span className="rounded bg-sky-400/10 px-1.5 py-0.5 text-[0.64rem] text-sky-300">
                Adim {stepNumber}/{currentQuestion.steps.length}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-3 text-zinc-500">
            {isInteractive && currentQuestion ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSaveForReview();
                }}
                className={`rounded-md border px-2 py-0.5 text-[0.65rem] transition-colors ${
                  isSavedForReview
                    ? "border-amber-400/35 bg-amber-400/12 text-amber-200"
                    : "border-white/[0.08] text-zinc-400 hover:border-amber-400/25 hover:text-amber-200"
                }`}
              >
                {isSavedForReview ? "★ Tekrar listesinde" : "☆ Tekrar et"}
              </button>
            ) : null}
            <span>
              {progressCurrent}/{totalQuestions}
            </span>
          </div>
        </div>

        {/* Output / Scenario area */}
        <div ref={outputRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          {isLoading ? (
            <div className="space-y-1 font-mono text-sm text-zinc-400">
              <p className="text-xs uppercase tracking-widest text-zinc-500">yukleniyor</p>
              <p>Secili konu verisi hazirlaniyor...</p>
            </div>
          ) : loadError ? (
            <div className="space-y-1 font-mono text-sm">
              <p className="text-xs uppercase tracking-widest text-rose-400">hata</p>
              <p className="text-zinc-400">{loadError}</p>
            </div>
          ) : finished ? (
            <div className="space-y-4 py-2">
              <p className="font-mono text-xs uppercase tracking-widest text-emerald-400">
                Tur Tamamlandi
              </p>
              <div className="rounded-xl border border-emerald-400/15 bg-emerald-400/[0.04] p-4">
                <p className="text-lg font-medium text-zinc-100">
                  Skor:{" "}
                  <span className="font-mono text-emerald-300">
                    {score}/{totalQuestions}
                  </span>
                </p>
                <div className="mt-3 flex flex-wrap gap-2 font-mono text-xs">
                  <span className="rounded-md bg-emerald-400/10 px-2.5 py-1 text-emerald-300">
                    dogru: {score}
                  </span>
                  <span className="rounded-md bg-amber-400/10 px-2.5 py-1 text-amber-300">
                    gecilen: {skipped}
                  </span>
                  <span className="rounded-md bg-rose-400/10 px-2.5 py-1 text-rose-300">
                    yanlis deneme: {wrongAttempts}
                  </span>
                </div>
                <p className="mt-3 text-sm text-zinc-400">
                  Takildigin veya cevabina baktigin komutlar otomatik olarak{" "}
                  <span className="text-amber-200">Tekrar Et</span> listesine kaydedildi.
                </p>
              </div>
              <button
                type="button"
                onClick={onRestart}
                className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2 font-mono text-xs text-emerald-200 hover:bg-emerald-400/20"
              >
                Yeni Tur Baslat
              </button>
            </div>
          ) : isEmpty ? (
            <p className="font-mono text-sm text-zinc-400">Bu konu icin henuz soru yok.</p>
          ) : (
            <>
              {/* Question prompt */}
              <div className="space-y-3">
                <p className="text-base leading-relaxed font-medium text-zinc-100 sm:text-[1.08rem]">
                  {currentQuestion?.scenario}
                </p>

                {hintMessage ? (
                  <div className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3.5 py-2.5 text-sm text-amber-100/90">
                    <span className="mr-2 font-mono text-[0.65rem] uppercase tracking-wider text-amber-400">
                      ipucu {hintStage}/2
                    </span>
                    {hintMessage}
                  </div>
                ) : null}

                {showAnswer && currentStep?.answer ? (
                  <div className="rounded-lg border border-emerald-400/20 bg-emerald-400/[0.06] px-3.5 py-2.5 font-mono text-sm text-emerald-200">
                    <span className="mr-2 text-[0.65rem] uppercase tracking-wider text-emerald-400">
                      cevap
                    </span>
                    <code>{currentStep.answer}</code>
                  </div>
                ) : null}
              </div>

              {/* Transcript */}
              {transcript.length > 0 ? (
                <div className="space-y-1.5 border-t border-white/[0.05] pt-3 font-mono text-[0.84rem]" aria-live="polite">
                  {transcript.map((line) => {
                    if (line.kind === "command") {
                      return (
                        <p key={line.id} className="break-words text-zinc-200">
                          <span className="text-zinc-600">{shellLocation}</span>
                          <span className="mx-2 text-emerald-400">$</span>
                          {line.text}
                        </p>
                      );
                    }
                    if (line.kind === "sim") {
                      return (
                        <p key={line.id} className="break-words pl-4 text-xs text-slate-400">
                          {line.text}
                        </p>
                      );
                    }
                    if (line.kind === "hint") {
                      return (
                        <p key={line.id} className="break-words pl-4 text-xs text-amber-300/90">
                          ↳ {line.text}
                        </p>
                      );
                    }
                    return (
                      <p
                        key={line.id}
                        className={`break-words text-xs ${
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
            </>
          )}
        </div>

        {/* Input row */}
        {isInteractive ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
            className="border-t border-white/[0.06] bg-slate-950/40 px-5 py-3.5 sm:px-6"
          >
            <label className="flex items-center gap-2 font-mono text-sm">
              <span className="text-zinc-500">{shellLocation}</span>
              <span className="text-emerald-400">$</span>
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => onInputChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Tab") {
                    e.preventDefault();
                    onCycleTopic();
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
                disabled={isAdvancing}
                className="min-w-0 flex-1 bg-transparent text-zinc-100 caret-emerald-400 outline-none placeholder:text-zinc-600 disabled:cursor-wait"
                placeholder="Komutu yaz ve Enter'a bas... (ipucu: ,  |  cevap: .)"
              />
            </label>
          </form>
        ) : null}

        {/* Integrated bottom action/status strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] bg-[#080c0f] px-4 py-2.5 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onHint();
              }}
              disabled={isDisabled}
              className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-zinc-300 hover:border-amber-400/30 hover:text-amber-200 disabled:opacity-40"
            >
              Ipucu ({Math.min(hintStage, 2)}/2) <span className="text-zinc-600">,</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleAnswer();
              }}
              disabled={isDisabled}
              className={`rounded-md border px-2.5 py-1 transition-colors disabled:opacity-40 ${
                showAnswer
                  ? "border-emerald-400/35 bg-emerald-400/12 text-emerald-200"
                  : "border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-emerald-400/30"
              }`}
            >
              {showAnswer ? "Cevabi Gizle" : "Cevabi Gor"} <span className="text-zinc-600">.</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSkip();
              }}
              disabled={isDisabled}
              className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-zinc-400 hover:border-white/20 hover:text-zinc-200 disabled:opacity-40"
            >
              Gec
            </button>
          </div>

          <div className="flex items-center gap-3 text-[0.7rem] text-zinc-400">
            <span>
              dogru: <strong className="text-emerald-300">{score}</strong>
            </span>
            <QuestionTimer key={questionClockKey} running={isInteractive} />
            {relatedReferences.length > 0 ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowCheatStrip((prev) => !prev);
                }}
                className="rounded border border-white/[0.08] px-2 py-0.5 text-zinc-400 hover:text-zinc-200"
              >
                {showCheatStrip ? "Kopyayi Gizle" : `Kopya Kagidi (${relatedReferences.length})`}
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Optional collapsible quick cheat-sheet for current topic */}
      {showCheatStrip && relatedReferences.length > 0 ? (
        <div className="rounded-xl border border-white/[0.06] bg-[#0c1115]/90 p-3.5">
          <p className="mb-2.5 font-mono text-[0.68rem] uppercase tracking-wider text-zinc-500">
            {TOPIC_LABELS[topic]} icin Hizli Komut Kopyasi
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {relatedReferences.map((ref) => (
              <div
                key={ref.id}
                className="rounded-lg border border-white/[0.05] bg-slate-950/50 p-2.5"
              >
                <code className="block font-mono text-xs text-emerald-300">{ref.command}</code>
                <p className="mt-1 text-xs text-zinc-400">{ref.purpose}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
