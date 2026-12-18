import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createEmptyQuizDataset } from "./quizData";
import { loadQuizTopicData } from "./quizLoader";
import { buildSuccessText, evaluateCommand, shuffle } from "./quizUtils";
import { loadPreference, savePreference } from "./storage";
import { simulateTerminalCommand } from "./terminalSimulator";
import {
  LEVELS,
  TOPICS,
  type QuizDataset,
  type QuizLevel,
  type QuizQuestion,
  type QuizTopic,
  type SessionSize,
  type TerminalLine,
} from "../types/quiz";

const ADVANCE_DELAY = 3500;

interface UseQuizOptions {
  onQuestionSolved?: (question: QuizQuestion, level: QuizLevel, topic: QuizTopic) => void;
  onFlagForReview?: (
    question: QuizQuestion,
    level: QuizLevel,
    topic: QuizTopic,
    reason: "revealed" | "skipped" | "wrong" | "saved",
  ) => void;
}

export function useQuiz(options: UseQuizOptions = {}) {
  const { onQuestionSolved, onFlagForReview } = options;

  const [dataset, setDataset] = useState<QuizDataset>(createEmptyQuizDataset);
  const [level, setLevel] = useState<QuizLevel>(() => {
    const saved = loadPreference<QuizLevel>("level", "junior");
    return LEVELS.includes(saved) ? saved : "junior";
  });
  const [topic, setTopic] = useState<QuizTopic>(() => {
    const saved = loadPreference<QuizTopic>("topic", "filesystem");
    return TOPICS.includes(saved) ? saved : "filesystem";
  });
  const [sessionSize, setSessionSizeState] = useState<SessionSize>(() => {
    const saved = loadPreference<SessionSize>("sessionSize", 10);
    return saved === 10 || saved === 25 || saved === "all" ? saved : 10;
  });
  const [includeExpanded, setIncludeExpandedState] = useState<boolean>(() =>
    loadPreference<boolean>("includeExpanded", false),
  );
  const [autoAdvance, setAutoAdvanceState] = useState<boolean>(() =>
    loadPreference<boolean>("autoAdvanceV2", false),
  );
  const [sessionSeed, setSessionSeed] = useState(() => Date.now());
  const [questionIndex, setQuestionIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [questionWrongCount, setQuestionWrongCount] = useState(0);
  const [input, setInput] = useState("");
  const [hintStage, setHintStage] = useState(0);
  const [transcript, setTranscript] = useState<TerminalLine[]>([]);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [pendingAdvance, setPendingAdvance] = useState<"step" | "question" | null>(null);
  const [isAdvancePaused, setIsAdvancePaused] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const lineIdRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedTopicKeysRef = useRef(new Set<string>());
  const historyRef = useRef<string[]>([]);
  const historyCursorRef = useRef(-1);

  const clearPendingAdvance = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => clearPendingAdvance, [clearPendingAdvance]);

  useEffect(() => {
    savePreference("level", level);
  }, [level]);

  useEffect(() => {
    savePreference("topic", topic);
  }, [topic]);

  useEffect(() => {
    savePreference("sessionSize", sessionSize);
  }, [sessionSize]);

  useEffect(() => {
    savePreference("includeExpanded", includeExpanded);
  }, [includeExpanded]);

  useEffect(() => {
    savePreference("autoAdvanceV2", autoAdvance);
  }, [autoAdvance]);

  const selectionKey = `${level}:${topic}:${includeExpanded ? "expanded" : "base"}`;

  useEffect(() => {
    let cancelled = false;

    if (loadedTopicKeysRef.current.has(selectionKey)) {
      setIsLoading(false);
      setLoadError(null);
      return;
    }

    async function hydrateQuizSelection() {
      try {
        setIsLoading(true);
        setLoadError(null);

        const nextQuestionFile = await loadQuizTopicData(level, topic, includeExpanded);

        if (!cancelled) {
          loadedTopicKeysRef.current.add(selectionKey);
          setDataset((currentDataset) => ({
            ...currentDataset,
            [level]: {
              ...currentDataset[level],
              [topic]: nextQuestionFile,
            },
          }));
        }
      } catch (error) {
        if (cancelled) {
          return;
        }

        setLoadError(error instanceof Error ? error.message : "Quiz verisi yuklenemedi.");
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void hydrateQuizSelection();

    return () => {
      cancelled = true;
    };
  }, [level, topic, includeExpanded, selectionKey]);

  const resetRunState = useCallback(() => {
    clearPendingAdvance();
    lineIdRef.current = 0;
    setQuestionIndex(0);
    setStepIndex(0);
    setScore(0);
    setSkipped(0);
    setWrongAttempts(0);
    setQuestionWrongCount(0);
    setInput("");
    setHintStage(0);
    setTranscript([]);
    setIsAdvancing(false);
    setPendingAdvance(null);
    setIsAdvancePaused(false);
  }, [clearPendingAdvance]);

  const allTopicQuestions = useMemo(
    () => shuffle(dataset[level][topic].questions, `${level}:${topic}:${sessionSeed}`),
    [dataset, level, topic, sessionSeed],
  );

  const questionSet = useMemo(() => {
    if (sessionSize === "all") {
      return allTopicQuestions;
    }
    return allTopicQuestions.slice(0, sessionSize);
  }, [allTopicQuestions, sessionSize]);

  const totalAvailableQuestions = allTopicQuestions.length;
  const totalQuestions = questionSet.length;
  const finished = totalQuestions > 0 && questionIndex >= totalQuestions;
  const currentQuestion = finished ? null : questionSet[questionIndex] ?? null;
  const currentStep = currentQuestion?.steps[stepIndex] ?? null;
  const sessionClockKey = `${level}:${topic}:${sessionSeed}`;
  const questionClockKey = `${level}:${topic}:${sessionSeed}:${questionIndex}`;
  const questionCursorKey =
    currentQuestion && currentStep
      ? `${level}:${topic}:${sessionSeed}:${questionIndex}:${stepIndex}:${currentStep.answer}`
      : null;

  const hintMessage =
    hintStage === 1
      ? currentStep?.hint_text ?? null
      : hintStage >= 2
        ? currentStep?.hint_partial ?? null
        : null;

  const executeAdvance = useCallback(
    (mode: "step" | "question") => {
      clearPendingAdvance();
      setPendingAdvance(null);
      setIsAdvancePaused(false);

      if (mode === "step") {
        setStepIndex((value) => value + 1);
        setHintStage(0);
        setQuestionWrongCount(0);
        setInput("");
        setIsAdvancing(false);
        return;
      }

      setQuestionIndex((value) => value + 1);
      setStepIndex(0);
      setHintStage(0);
      setQuestionWrongCount(0);
      setInput("");
      setTranscript([]);
      setIsAdvancing(false);
    },
    [clearPendingAdvance],
  );

  const scheduleAdvance = useCallback(
    (mode: "step" | "question") => {
      setIsAdvancing(true);
      setPendingAdvance(mode);
      clearPendingAdvance();

      if (!autoAdvance) {
        setIsAdvancePaused(true);
        return;
      }

      setIsAdvancePaused(false);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        executeAdvance(mode);
      }, ADVANCE_DELAY);
    },
    [autoAdvance, clearPendingAdvance, executeAdvance],
  );

  const advanceNow = useCallback(() => {
    if (!pendingAdvance) {
      return;
    }
    executeAdvance(pendingAdvance);
  }, [executeAdvance, pendingAdvance]);

  const pauseAdvance = useCallback(() => {
    if (!pendingAdvance) {
      return;
    }
    clearPendingAdvance();
    setIsAdvancePaused(true);
  }, [clearPendingAdvance, pendingAdvance]);

  const toggleAutoAdvance = useCallback(() => {
    setAutoAdvanceState((prev) => {
      const next = !prev;
      if (!next && pendingAdvance) {
        clearPendingAdvance();
        setIsAdvancePaused(true);
      }
      return next;
    });
  }, [clearPendingAdvance, pendingAdvance]);

  const submitAnswer = useCallback(() => {
    if (!currentQuestion || !currentStep || isAdvancing) {
      return;
    }

    const submittedValue = input.trim();

    if (!submittedValue) {
      return;
    }

    historyRef.current.push(submittedValue);
    historyCursorRef.current = -1;

    const evaluation = evaluateCommand(submittedValue, currentStep);
    const nextLines: TerminalLine[] = [];
    const pushLine = (kind: TerminalLine["kind"], text: string, prompt?: string) => {
      lineIdRef.current += 1;
      nextLines.push({ id: lineIdRef.current, kind, text, prompt });
    };

    pushLine("command", submittedValue, currentStep.prompt);

    if (evaluation.correct) {
      const isQuestionComplete = stepIndex === currentQuestion.steps.length - 1;
      const sim = simulateTerminalCommand(submittedValue);

      if (sim.recognized && sim.lines.length > 0) {
        for (const simLine of sim.lines.slice(0, 4)) {
          pushLine("sim", simLine);
        }
      }

      const successNote =
        evaluation.matchKind === "equivalent"
          ? evaluation.feedback
          : buildSuccessText(stepIndex + 1, currentQuestion.steps.length);
      pushLine("output", successNote);

      setTranscript((currentTranscript) => [...currentTranscript, ...nextLines]);
      setInput("");

      if (isQuestionComplete) {
        setScore((currentScore) => currentScore + 1);
        onQuestionSolved?.(currentQuestion, level, topic);
      }

      scheduleAdvance(isQuestionComplete ? "question" : "step");
      return;
    }

    pushLine("error", evaluation.feedback);
    if (evaluation.syntaxHint) {
      pushLine("hint", evaluation.syntaxHint);
    }

    setTranscript((currentTranscript) => [...currentTranscript, ...nextLines]);
    setInput("");
    setWrongAttempts((current) => current + 1);

    const nextWrong = questionWrongCount + 1;
    setQuestionWrongCount(nextWrong);
    if (nextWrong === 2) {
      onFlagForReview?.(currentQuestion, level, topic, "wrong");
    }
  }, [
    currentQuestion,
    currentStep,
    input,
    isAdvancing,
    level,
    onFlagForReview,
    onQuestionSolved,
    questionWrongCount,
    scheduleAdvance,
    stepIndex,
    topic,
  ]);

  const historyUp = useCallback(() => {
    const history = historyRef.current;

    if (history.length === 0) {
      return;
    }

    const nextCursor =
      historyCursorRef.current === -1 ? history.length - 1 : Math.max(0, historyCursorRef.current - 1);
    historyCursorRef.current = nextCursor;
    setInput(history[nextCursor]);
  }, []);

  const historyDown = useCallback(() => {
    if (historyCursorRef.current === -1) {
      return;
    }

    const nextCursor = historyCursorRef.current + 1;

    if (nextCursor >= historyRef.current.length) {
      historyCursorRef.current = -1;
      setInput("");
      return;
    }

    historyCursorRef.current = nextCursor;
    setInput(historyRef.current[nextCursor]);
  }, []);

  const skipQuestion = useCallback(() => {
    if (!currentQuestion || !currentStep || isAdvancing) {
      return;
    }

    lineIdRef.current += 1;
    const lineId = lineIdRef.current;

    setTranscript((currentTranscript) => [
      ...currentTranscript,
      {
        id: lineId,
        kind: "skip",
        text: `cevap: ${currentStep.answer}`,
      },
    ]);

    onFlagForReview?.(currentQuestion, level, topic, "skipped");
    scheduleAdvance("question");
    setSkipped((current) => current + 1);
  }, [currentQuestion, currentStep, isAdvancing, level, onFlagForReview, scheduleAdvance, topic]);

  const revealHint = useCallback(() => {
    if (!currentStep) {
      return;
    }

    setHintStage((currentStage) => Math.min(currentStage + 1, 2));
  }, [currentStep]);

  const cycleTopic = useCallback(() => {
    resetRunState();
    setTopic((currentTopic) => {
      const currentIndex = TOPICS.indexOf(currentTopic);
      return TOPICS[(currentIndex + 1) % TOPICS.length];
    });
  }, [resetRunState]);

  const changeLevel = useCallback(
    (nextLevel: QuizLevel) => {
      resetRunState();
      setLevel(nextLevel);
    },
    [resetRunState],
  );

  const changeTopic = useCallback(
    (nextTopic: QuizTopic) => {
      resetRunState();
      setTopic(nextTopic);
    },
    [resetRunState],
  );

  const changeSessionSize = useCallback(
    (nextSize: SessionSize) => {
      resetRunState();
      setSessionSizeState(nextSize);
    },
    [resetRunState],
  );

  const toggleIncludeExpanded = useCallback(() => {
    resetRunState();
    setIncludeExpandedState((prev) => !prev);
  }, [resetRunState]);

  const restartSession = useCallback(() => {
    resetRunState();
    setSessionSeed((currentSeed) => currentSeed + 1);
  }, [resetRunState]);

  const selectionLoaded = loadedTopicKeysRef.current.has(selectionKey);
  const displayLoading = isLoading || (!selectionLoaded && !loadError);

  return {
    level,
    topic,
    sessionSize,
    includeExpanded,
    autoAdvance,
    setLevel: changeLevel,
    setTopic: changeTopic,
    setSessionSize: changeSessionSize,
    toggleIncludeExpanded,
    toggleAutoAdvance,
    cycleTopic,
    restartSession,
    input,
    setInput,
    submitAnswer,
    skipQuestion,
    advanceNow,
    pauseAdvance,
    revealHint,
    historyUp,
    historyDown,
    transcript,
    currentQuestion,
    currentStep,
    hintMessage,
    hintStage,
    isAdvancing,
    awaitingNext: pendingAdvance !== null,
    isAdvancePaused,
    isLoading: displayLoading,
    loadError,
    finished,
    isEmpty: !displayLoading && !loadError && totalQuestions === 0,
    score,
    skipped,
    wrongAttempts,
    totalQuestions,
    totalAvailableQuestions,
    progressCurrent: totalQuestions === 0 ? 0 : finished ? totalQuestions : questionIndex + 1,
    questionNumber: questionIndex + 1,
    stepNumber: stepIndex + 1,
    sessionClockKey,
    questionClockKey,
    questionCursorKey,
  };
}
