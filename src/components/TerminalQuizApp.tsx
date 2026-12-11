import { useCallback, useEffect, useMemo, useState } from "react";
import { LearnWorkspace } from "./LearnWorkspace";
import { PracticeWorkspace } from "./PracticeWorkspace";
import { ReviewWorkspace } from "./ReviewWorkspace";
import { ScenariosWorkspace } from "./ScenariosWorkspace";
import { Sidebar, type AppView } from "./Sidebar";
import { lessons } from "../content";
import {
  loadLearningProgress,
  saveLearningProgress,
  type LearningProgress,
  type ReviewItem,
} from "../lib/reviewStore";
import { useQuiz } from "../lib/useQuiz";
import { TOPIC_LABELS, type QuizLevel, type QuizQuestion, type QuizTopic } from "../types/quiz";

export function TerminalQuizApp() {
  const [activeView, setActiveView] = useState<AppView>("practice");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [progress, setProgress] = useState<LearningProgress>(loadLearningProgress);

  useEffect(() => {
    saveLearningProgress(progress);
  }, [progress]);

  const flagForReview = useCallback(
    (
      question: QuizQuestion,
      level: QuizLevel,
      topic: QuizTopic,
      reason: ReviewItem["reason"],
    ) => {
      const firstStep = question.steps[0];
      if (!firstStep) return;

      setProgress((prev) => {
        const exists = prev.reviewItems.some((item) => item.id === question.id);
        if (exists) {
          return prev;
        }
        const nextItem: ReviewItem = {
          id: question.id,
          topic,
          level,
          scenario: question.scenario,
          answer: question.steps.map((s) => s.answer).join(" && "),
          hint: firstStep.hint_text,
          addedAt: Date.now(),
          reason,
        };
        return {
          ...prev,
          reviewItems: [nextItem, ...prev.reviewItems].slice(0, 120),
        };
      });
    },
    [],
  );

  const handleQuestionSolved = useCallback((question: QuizQuestion) => {
    setProgress((prev) => {
      if (prev.solvedQuestionIds.includes(question.id)) {
        return prev;
      }
      return {
        ...prev,
        solvedQuestionIds: [...prev.solvedQuestionIds, question.id],
      };
    });
  }, []);

  const quiz = useQuiz({
    onQuestionSolved: handleQuestionSolved,
    onFlagForReview: flagForReview,
  });

  const [revealedCursorKey, setRevealedCursorKey] = useState<string | null>(null);
  const showAnswer =
    quiz.questionCursorKey !== null && revealedCursorKey === quiz.questionCursorKey;

  const toggleAnswer = useCallback(() => {
    const nextShowing = revealedCursorKey !== quiz.questionCursorKey;
    setRevealedCursorKey(nextShowing ? quiz.questionCursorKey : null);
    if (nextShowing && quiz.currentQuestion) {
      flagForReview(quiz.currentQuestion, quiz.level, quiz.topic, "revealed");
    }
  }, [flagForReview, quiz.currentQuestion, quiz.level, quiz.questionCursorKey, quiz.topic, revealedCursorKey]);

  const isSavedForReview = useMemo(
    () =>
      quiz.currentQuestion !== null &&
      progress.reviewItems.some((item) => item.id === quiz.currentQuestion?.id),
    [progress.reviewItems, quiz.currentQuestion],
  );

  const toggleSaveCurrentForReview = useCallback(() => {
    if (!quiz.currentQuestion) return;
    const currentId = quiz.currentQuestion.id;

    if (progress.reviewItems.some((item) => item.id === currentId)) {
      setProgress((prev) => ({
        ...prev,
        reviewItems: prev.reviewItems.filter((item) => item.id !== currentId),
      }));
    } else {
      flagForReview(quiz.currentQuestion, quiz.level, quiz.topic, "saved");
    }
  }, [flagForReview, progress.reviewItems, quiz.currentQuestion, quiz.level, quiz.topic]);

  const isPracticeDisabled = useMemo(
    () =>
      activeView !== "practice" ||
      quiz.finished ||
      quiz.isEmpty ||
      quiz.isAdvancing ||
      quiz.isLoading ||
      Boolean(quiz.loadError),
    [activeView, quiz.finished, quiz.isEmpty, quiz.isAdvancing, quiz.isLoading, quiz.loadError],
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isPracticeDisabled) return;

      const inputFocused = document.activeElement?.tagName === "INPUT";
      const isPlainShortcut = !e.ctrlKey && !e.metaKey && !e.altKey;

      if (!isPlainShortcut || ![".", ","].includes(e.key)) {
        return;
      }

      if (inputFocused && quiz.input.length > 0) {
        return;
      }

      e.preventDefault();

      if (e.key === ".") {
        toggleAnswer();
        return;
      }

      if (e.key === ",") {
        quiz.revealHint();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPracticeDisabled, quiz, toggleAnswer]);

  const toggleIdInList = (list: string[], id: string) =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar
        activeView={activeView}
        onViewChange={setActiveView}
        topic={quiz.topic}
        onTopicSelect={quiz.setTopic}
        reviewCount={progress.reviewItems.length}
        solvedCount={progress.solvedQuestionIds.length}
        completedLessonsCount={progress.completedLessonIds.length}
        totalLessonsCount={lessons.length}
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact mobile top bar */}
        <header className="flex items-center justify-between border-b border-white/[0.06] bg-[#0a0e11]/90 px-4 py-2.5 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-lg border border-white/10 px-2.5 py-1 font-mono text-xs text-zinc-200"
          >
            ☰ Menu
          </button>
          <span className="font-mono text-xs text-emerald-300">
            TermLab · {TOPIC_LABELS[quiz.topic]}
          </span>
          <button
            type="button"
            onClick={() => setActiveView("review")}
            className="rounded-lg border border-white/10 px-2 py-1 font-mono text-xs text-amber-300"
          >
            ★ {progress.reviewItems.length}
          </button>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
          {activeView === "practice" ? (
            <PracticeWorkspace
              level={quiz.level}
              topic={quiz.topic}
              sessionSize={quiz.sessionSize}
              includeExpanded={quiz.includeExpanded}
              totalQuestions={quiz.totalQuestions}
              totalAvailableQuestions={quiz.totalAvailableQuestions}
              progressCurrent={quiz.progressCurrent}
              stepNumber={quiz.stepNumber}
              currentQuestion={quiz.currentQuestion}
              currentStep={quiz.currentStep}
              transcript={quiz.transcript}
              input={quiz.input}
              onInputChange={quiz.setInput}
              onLevelChange={quiz.setLevel}
              onSessionSizeChange={quiz.setSessionSize}
              onToggleExpanded={quiz.toggleIncludeExpanded}
              onSubmit={quiz.submitAnswer}
              onSkip={quiz.skipQuestion}
              onHint={quiz.revealHint}
              onToggleAnswer={toggleAnswer}
              onSaveForReview={toggleSaveCurrentForReview}
              isSavedForReview={isSavedForReview}
              onCycleTopic={quiz.cycleTopic}
              onHistoryUp={quiz.historyUp}
              onHistoryDown={quiz.historyDown}
              hintMessage={quiz.hintMessage}
              hintStage={quiz.hintStage}
              isAdvancing={quiz.isAdvancing}
              isLoading={quiz.isLoading}
              loadError={quiz.loadError}
              finished={quiz.finished}
              isEmpty={quiz.isEmpty}
              score={quiz.score}
              skipped={quiz.skipped}
              wrongAttempts={quiz.wrongAttempts}
              onRestart={quiz.restartSession}
              showAnswer={showAnswer}
              questionClockKey={quiz.questionClockKey}
            />
          ) : null}

          {activeView === "learn" ? (
            <LearnWorkspace
              completedLessonIds={progress.completedLessonIds}
              onToggleLessonComplete={(id) =>
                setProgress((prev) => ({
                  ...prev,
                  completedLessonIds: toggleIdInList(prev.completedLessonIds, id),
                }))
              }
              masteredFlashcardIds={progress.masteredFlashcardIds}
              onToggleFlashcardMastered={(id) =>
                setProgress((prev) => ({
                  ...prev,
                  masteredFlashcardIds: toggleIdInList(prev.masteredFlashcardIds, id),
                }))
              }
            />
          ) : null}

          {activeView === "scenarios" ? (
            <ScenariosWorkspace
              completedScenarioIds={progress.completedScenarioIds}
              onToggleScenarioComplete={(id) =>
                setProgress((prev) => ({
                  ...prev,
                  completedScenarioIds: toggleIdInList(prev.completedScenarioIds, id),
                }))
              }
            />
          ) : null}

          {activeView === "review" ? (
            <ReviewWorkspace
              items={progress.reviewItems}
              onRemoveItem={(id) =>
                setProgress((prev) => ({
                  ...prev,
                  reviewItems: prev.reviewItems.filter((item) => item.id !== id),
                }))
              }
              onClearAll={() =>
                setProgress((prev) => ({
                  ...prev,
                  reviewItems: [],
                }))
              }
              onGoToPractice={() => setActiveView("practice")}
            />
          ) : null}
        </main>
      </div>
    </div>
  );
}
