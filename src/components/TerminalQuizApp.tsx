import { useCallback, useEffect, useMemo, useState } from "react";
import { CommandPalette } from "./CommandPalette";
import { LearnWorkspace } from "./LearnWorkspace";
import { PracticeWorkspace } from "./PracticeWorkspace";
import { ReviewWorkspace } from "./ReviewWorkspace";
import { ScenariosWorkspace } from "./ScenariosWorkspace";
import { Sidebar, type AppView } from "./Sidebar";
import { TopBar } from "./TopBar";
import { lessons } from "../content";
import {
  loadLearningProgress,
  recordReviewAttempt,
  saveLearningProgress,
  type LearningProgress,
  type ReviewItem,
} from "../lib/reviewStore";
import { useQuiz } from "../lib/useQuiz";
import { type QuizLevel, type QuizQuestion, type QuizTopic } from "../types/quiz";

export function TerminalQuizApp() {
  const [activeView, setActiveView] = useState<AppView>("practice");
  // Progressive Cockpit: both side panels start closed for a distraction-free launch
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [focusSignal, setFocusSignal] = useState(0);
  const [progress, setProgress] = useState<LearningProgress>(loadLearningProgress);

  useEffect(() => {
    saveLearningProgress(progress);
  }, [progress]);

  const bumpFocus = useCallback(() => {
    setFocusSignal((v) => v + 1);
  }, []);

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
  }, [
    flagForReview,
    quiz.currentQuestion,
    quiz.level,
    quiz.questionCursorKey,
    quiz.topic,
    revealedCursorKey,
  ]);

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

  const toggleLeft = useCallback(() => {
    setLeftOpen((prev) => !prev);
    bumpFocus();
  }, [bumpFocus]);

  const toggleRight = useCallback(() => {
    setRightOpen((prev) => !prev);
    bumpFocus();
  }, [bumpFocus]);

  const toggleBoth = useCallback(() => {
    const anyOpen = leftOpen || rightOpen;
    setLeftOpen(!anyOpen);
    setRightOpen(!anyOpen);
    bumpFocus();
  }, [leftOpen, rightOpen, bumpFocus]);

  const isPracticeDisabled = useMemo(
    () =>
      activeView !== "practice" ||
      paletteOpen ||
      quiz.finished ||
      quiz.isEmpty ||
      quiz.isAdvancing ||
      quiz.isLoading ||
      Boolean(quiz.loadError),
    [
      activeView,
      paletteOpen,
      quiz.finished,
      quiz.isEmpty,
      quiz.isAdvancing,
      quiz.isLoading,
      quiz.loadError,
    ],
  );

  // Global App Hotkeys: ⌘K (palette), ⌘B (left rail), ⌘I (right inspector), ⌘\ (both), , (hint), . (answer)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (mod && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleLeft();
        return;
      }

      if (mod && e.key.toLowerCase() === "i" && activeView === "practice") {
        e.preventDefault();
        toggleRight();
        return;
      }

      if (mod && e.key === "\\" && activeView === "practice") {
        e.preventDefault();
        toggleBoth();
        return;
      }

      if (isPracticeDisabled) return;

      const activeEl = document.activeElement;
      const isOtherInput =
        activeEl instanceof HTMLInputElement && activeEl.id !== "practice-cmd-input";
      if (isOtherInput) return;

      const isPlainShortcut = !e.ctrlKey && !e.metaKey && !e.altKey;

      if (!isPlainShortcut || ![".", ","].includes(e.key)) {
        return;
      }

      // Yazılmış bir komut varken , ve . normal karakter olarak yazılsın
      if (quiz.input.length > 0) {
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
  }, [activeView, isPracticeDisabled, quiz, toggleAnswer, toggleBoth, toggleLeft, toggleRight]);

  const toggleIdInList = (list: string[], id: string) =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <TopBar
        activeView={activeView}
        onViewChange={(view) => {
          setActiveView(view);
          if (view === "practice") bumpFocus();
        }}
        topic={quiz.topic}
        reviewCount={progress.reviewItems.length}
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        onToggleLeft={toggleLeft}
        onToggleRight={toggleRight}
        onToggleBoth={toggleBoth}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      <div className="flex min-w-0 flex-1">
        <Sidebar
          open={leftOpen}
          activeView={activeView}
          onViewChange={setActiveView}
          topic={quiz.topic}
          onTopicSelect={(nextTopic) => {
            quiz.setTopic(nextTopic);
            // Close mobile overlay smoothly, keep desktop rail if user opened it
            if (window.innerWidth < 1024) {
              setLeftOpen(false);
            }
            bumpFocus();
          }}
          solvedCount={progress.solvedQuestionIds.length}
          completedLessonsCount={progress.completedLessonIds.length}
          totalLessonsCount={lessons.length}
          onClose={() => {
            setLeftOpen(false);
            bumpFocus();
          }}
        />

        <main className="flex min-w-0 flex-1 flex-col">
          {activeView === "practice" ? (
            <PracticeWorkspace
              level={quiz.level}
              topic={quiz.topic}
              sessionSize={quiz.sessionSize}
              includeExpanded={quiz.includeExpanded}
              autoAdvance={quiz.autoAdvance}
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
              onToggleAutoAdvance={quiz.toggleAutoAdvance}
              onSubmit={quiz.submitAnswer}
              onSkip={quiz.skipQuestion}
              onAdvanceNow={quiz.advanceNow}
              onPauseAdvance={quiz.pauseAdvance}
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
              awaitingNext={quiz.awaitingNext}
              isAdvancePaused={quiz.isAdvancePaused}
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
              leftOpen={leftOpen}
              rightOpen={rightOpen}
              onToggleRight={toggleRight}
              onOpenPalette={() => setPaletteOpen(true)}
              paletteOpen={paletteOpen}
              focusSignal={focusSignal}
            />
          ) : null}

          {activeView === "learn" ? (
            <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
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
            </div>
          ) : null}

          {activeView === "scenarios" ? (
            <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
              <ScenariosWorkspace
                completedScenarioIds={progress.completedScenarioIds}
                onToggleScenarioComplete={(id) =>
                  setProgress((prev) => ({
                    ...prev,
                    completedScenarioIds: toggleIdInList(prev.completedScenarioIds, id),
                  }))
                }
              />
            </div>
          ) : null}

          {activeView === "review" ? (
            <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
              <ReviewWorkspace
                items={progress.reviewItems}
                onRecordAttempt={(id, correct) => {
                  const result = recordReviewAttempt(progress.reviewItems, id, correct);
                  setProgress((prev) => ({
                    ...prev,
                    reviewItems: recordReviewAttempt(prev.reviewItems, id, correct).items,
                  }));
                  return { mastered: result.mastered, nextCount: result.nextCount };
                }}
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
                onGoToPractice={() => {
                  setActiveView("practice");
                  bumpFocus();
                }}
              />
            </div>
          ) : null}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        activeTopic={quiz.topic}
        onClose={() => {
          setPaletteOpen(false);
          bumpFocus();
        }}
        onSelectTopic={(nextTopic) => {
          quiz.setTopic(nextTopic);
          bumpFocus();
        }}
        onSwitchView={(view) => {
          setActiveView(view);
          if (view === "practice") bumpFocus();
        }}
      />
    </div>
  );
}
