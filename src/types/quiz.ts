import { type QuizTopic } from "../config/topics";

export { TOPIC_LABELS, TOPIC_SECTIONS, TOPICS, type QuizTopic } from "../config/topics";

export const LEVELS = ["junior", "mid", "senior"] as const;

export type QuizLevel = (typeof LEVELS)[number];
export type QuizQuestionType = "single" | "multi-step";
export type SessionSize = 10 | 25 | "all";

export interface QuizStep {
  prompt: string;
  answer: string;
  accepted_answers?: string[];
  hint_text: string;
  hint_partial: string;
  explanation?: string;
}

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  scenario: string;
  steps: QuizStep[];
}

export interface QuizQuestionFile {
  level: QuizLevel;
  topic: QuizTopic;
  questions: QuizQuestion[];
}

export type QuizDataset = Record<QuizLevel, Record<QuizTopic, QuizQuestionFile>>;

export interface TerminalLine {
  id: number;
  kind: "command" | "output" | "sim" | "hint" | "error" | "skip";
  text: string;
  prompt?: string;
}
