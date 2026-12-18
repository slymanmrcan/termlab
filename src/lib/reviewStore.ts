import { loadPreference, savePreference } from "./storage";
import type { QuizLevel, QuizTopic } from "../types/quiz";

export const REVIEW_MASTERY_TARGET = 2;

export type ReviewReason = "revealed" | "skipped" | "wrong" | "saved";

export interface ReviewItem {
  id: string;
  topic: QuizTopic;
  level: QuizLevel;
  scenario: string;
  answer: string;
  hint: string;
  addedAt: number;
  reason: ReviewReason;
  successCount?: number;
  lastReviewedAt?: number;
}

export interface LearningProgress {
  reviewItems: ReviewItem[];
  completedLessonIds: string[];
  masteredFlashcardIds: string[];
  completedScenarioIds: string[];
  solvedQuestionIds: string[];
}

export interface ReviewFilter {
  topic?: QuizTopic | "all";
  reason?: ReviewReason | "all";
}

export interface ReviewAttemptResult {
  items: ReviewItem[];
  mastered: boolean;
  nextCount: number;
}

const PROGRESS_KEY = "learning-progress-v1";

const DEFAULT_PROGRESS: LearningProgress = {
  reviewItems: [],
  completedLessonIds: [],
  masteredFlashcardIds: [],
  completedScenarioIds: [],
  solvedQuestionIds: [],
};

function normalizeReviewItem(item: ReviewItem): ReviewItem {
  const successCount =
    typeof item.successCount === "number" && Number.isFinite(item.successCount) && item.successCount > 0
      ? Math.floor(item.successCount)
      : 0;
  const lastReviewedAt =
    typeof item.lastReviewedAt === "number" && Number.isFinite(item.lastReviewedAt)
      ? item.lastReviewedAt
      : undefined;

  return {
    ...item,
    successCount,
    ...(lastReviewedAt !== undefined ? { lastReviewedAt } : {}),
  };
}

export function getReviewSuccessCount(item: Pick<ReviewItem, "successCount">): number {
  return typeof item.successCount === "number" && item.successCount > 0
    ? Math.floor(item.successCount)
    : 0;
}

export function recordReviewAttempt(
  items: ReviewItem[],
  id: string,
  correct: boolean,
  now = Date.now(),
): ReviewAttemptResult {
  const target = items.find((item) => item.id === id);
  if (!target) {
    return { items, mastered: false, nextCount: 0 };
  }

  const nextCount = correct ? getReviewSuccessCount(target) + 1 : 0;
  const mastered = correct && nextCount >= REVIEW_MASTERY_TARGET;

  if (mastered) {
    return {
      items: items.filter((item) => item.id !== id),
      mastered: true,
      nextCount,
    };
  }

  return {
    items: items.map((item) =>
      item.id === id
        ? {
            ...item,
            successCount: nextCount,
            lastReviewedAt: now,
          }
        : item,
    ),
    mastered: false,
    nextCount,
  };
}

export function filterReviewItems(items: ReviewItem[], filter: ReviewFilter): ReviewItem[] {
  const topicFilter = filter.topic ?? "all";
  const reasonFilter = filter.reason ?? "all";

  return items.filter((item) => {
    if (topicFilter !== "all" && item.topic !== topicFilter) return false;
    if (reasonFilter !== "all" && item.reason !== reasonFilter) return false;
    return true;
  });
}

export function sortReviewItemsForDrill(items: ReviewItem[]): ReviewItem[] {
  return [...items].sort((left, right) => {
    const leftCount = getReviewSuccessCount(left);
    const rightCount = getReviewSuccessCount(right);
    if (leftCount !== rightCount) return leftCount - rightCount;

    const leftReviewed = left.lastReviewedAt ?? 0;
    const rightReviewed = right.lastReviewedAt ?? 0;
    if (leftReviewed !== rightReviewed) return leftReviewed - rightReviewed;

    return right.addedAt - left.addedAt;
  });
}

export function loadLearningProgress(): LearningProgress {
  const raw = loadPreference<Partial<LearningProgress>>(PROGRESS_KEY, DEFAULT_PROGRESS);
  return {
    reviewItems: Array.isArray(raw.reviewItems) ? raw.reviewItems.map(normalizeReviewItem) : [],
    completedLessonIds: Array.isArray(raw.completedLessonIds) ? raw.completedLessonIds : [],
    masteredFlashcardIds: Array.isArray(raw.masteredFlashcardIds) ? raw.masteredFlashcardIds : [],
    completedScenarioIds: Array.isArray(raw.completedScenarioIds) ? raw.completedScenarioIds : [],
    solvedQuestionIds: Array.isArray(raw.solvedQuestionIds) ? raw.solvedQuestionIds : [],
  };
}

export function saveLearningProgress(progress: LearningProgress): void {
  savePreference(PROGRESS_KEY, progress);
}
