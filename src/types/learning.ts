export type LearningLevel = "giris" | "orta" | "yuksek";

export type LearningTrack =
  | "files"
  | "users"
  | "logs"
  | "network"
  | "process"
  | "system"
  | "git"
  | "ssh"
  | "server"
  | "database"
  | "containers"
  | "iac";

export interface LessonPractice {
  recognizePrompt: string;
  recognizeOptions: string[];
  recognizeAnswer: string;
  guidedPrompt: string;
  guidedAnswer: string;
  guidedHint: string;
  recallPrompt: string;
}

export interface Lesson {
  id: string;
  title: string;
  level: LearningLevel;
  track: LearningTrack;
  summary: string;
  objective: string;
  mentalModel: string;
  whenToUse: string[];
  commandExamples: string[];
  commonMistakes: string[];
  takeaways: string[];
  practice: LessonPractice;
  resourceTags: string[];
  relatedQuestionIds: number[];
}

export interface ScenarioDrill {
  id: string;
  title: string;
  summary: string;
  commandFlow: string[];
  relatedTags: string[];
}

export interface CommandReference {
  id: string;
  command: string;
  category: string;
  purpose: string;
  params: string[];
  tags: string[];
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  tags: string[];
}
