import { loadPreference, savePreference } from "./storage";
import type { QuizLevel, QuizTopic } from "../types/quiz";

export interface ReviewItem {
  id: string;
  topic: QuizTopic;
  level: QuizLevel;
  scenario: string;
  answer: string;
  hint: string;
  addedAt: number;
  reason: "revealed" | "skipped" | "wrong" | "saved";
}

export interface LearningProgress {
  reviewItems: ReviewItem[];
  completedLessonIds: string[];
  masteredFlashcardIds: string[];
  completedScenarioIds: string[];
  solvedQuestionIds: string[];
}

const PROGRESS_KEY = "learning-progress-v1";

const DEFAULT_PROGRESS: LearningProgress = {
  reviewItems: [],
  completedLessonIds: [],
  masteredFlashcardIds: [],
  completedScenarioIds: [],
  solvedQuestionIds: [],
};

export function loadLearningProgress(): LearningProgress {
  const raw = loadPreference<Partial<LearningProgress>>(PROGRESS_KEY, DEFAULT_PROGRESS);
  return {
    reviewItems: Array.isArray(raw.reviewItems) ? raw.reviewItems : [],
    completedLessonIds: Array.isArray(raw.completedLessonIds) ? raw.completedLessonIds : [],
    masteredFlashcardIds: Array.isArray(raw.masteredFlashcardIds) ? raw.masteredFlashcardIds : [],
    completedScenarioIds: Array.isArray(raw.completedScenarioIds) ? raw.completedScenarioIds : [],
    solvedQuestionIds: Array.isArray(raw.solvedQuestionIds) ? raw.solvedQuestionIds : [],
  };
}

export function saveLearningProgress(progress: LearningProgress): void {
  savePreference(PROGRESS_KEY, progress);
}
