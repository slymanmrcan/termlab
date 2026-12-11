import advancedFlashcards from "./flashcards/advanced.json";
import coreFlashcards from "./flashcards/core.json";
import drillFlashcards from "./flashcards/drills.json";
import foundationFlashcards from "./flashcards/foundations.json";
import advancedReferences from "./references/advanced.json";
import coreReferences from "./references/core.json";
import opsReferences from "./references/ops.json";
import advancedScenarios from "./scenarios/advanced.json";
import incidents from "./scenarios/incidents.json";
import operations from "./scenarios/operations.json";
import type { CommandReference, Flashcard, ScenarioDrill } from "../types/learning";
import type { QuizTopic } from "../types/quiz";

export {
  lessons,
  LEARNING_LEVEL_DESCRIPTIONS,
  LEARNING_LEVEL_LABELS,
  LEARNING_LEVEL_ORDER,
  LEARNING_TRACK_LABELS,
} from "./lessons";

export const scenarios: ScenarioDrill[] = [
  ...(incidents as ScenarioDrill[]),
  ...(operations as ScenarioDrill[]),
  ...(advancedScenarios as ScenarioDrill[]),
];

export const commandReferences: CommandReference[] = [
  ...(coreReferences as CommandReference[]),
  ...(opsReferences as CommandReference[]),
  ...(advancedReferences as CommandReference[]),
];

export const flashcards: Flashcard[] = [
  ...(foundationFlashcards as Flashcard[]),
  ...(coreFlashcards as Flashcard[]),
  ...(advancedFlashcards as Flashcard[]),
  ...(drillFlashcards as Flashcard[]),
];

export const TOPIC_RELATED_TAGS: Partial<Record<QuizTopic, string[]>> = {
  filesystem: ["files", "listing", "navigation", "disk", "mount", "archive", "basics"],
  networking: ["network", "ports", "dns", "http", "sockets", "route"],
  process: ["process", "systemd", "service", "cpu", "memory", "kill"],
  permissions: ["permissions", "chmod", "chown", "users", "ssh", "security"],
  text: ["logs", "grep", "awk", "sed", "text", "filter"],
  system: ["system", "systemd", "cron", "kernel", "boot", "uptime"],
  storage: ["disk", "mount", "lsblk", "df", "du", "files"],
  user: ["users", "groups", "sudo", "passwd", "permissions"],
  ssh: ["ssh", "permissions", "network", "security"],
  monitoring: ["process", "logs", "memory", "cpu", "disk", "systemd"],
  security: ["permissions", "ssh", "users", "security"],
  server: ["services", "systemctl", "systemd", "logs", "security", "cron", "maintenance", "nginx"],
};
