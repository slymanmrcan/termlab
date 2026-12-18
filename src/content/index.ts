import advancedFlashcards from "./flashcards/advanced.json";
import containersIacFlashcards from "./flashcards/containers-iac.json";
import coreFlashcards from "./flashcards/core.json";
import drillFlashcards from "./flashcards/drills.json";
import foundationFlashcards from "./flashcards/foundations.json";
import infraFlashcards from "./flashcards/infra.json";
import advancedReferences from "./references/advanced.json";
import containersIacReferences from "./references/containers-iac.json";
import coreReferences from "./references/core.json";
import infraReferences from "./references/infra.json";
import opsReferences from "./references/ops.json";
import advancedScenarios from "./scenarios/advanced.json";
import devopsScenarios from "./scenarios/devops.json";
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
  ...(devopsScenarios as ScenarioDrill[]),
];

export const commandReferences: CommandReference[] = [
  ...(coreReferences as CommandReference[]),
  ...(opsReferences as CommandReference[]),
  ...(advancedReferences as CommandReference[]),
  ...(infraReferences as CommandReference[]),
  ...(containersIacReferences as CommandReference[]),
];

export const flashcards: Flashcard[] = [
  ...(foundationFlashcards as Flashcard[]),
  ...(coreFlashcards as Flashcard[]),
  ...(advancedFlashcards as Flashcard[]),
  ...(drillFlashcards as Flashcard[]),
  ...(infraFlashcards as Flashcard[]),
  ...(containersIacFlashcards as Flashcard[]),
];

export const TOPIC_RELATED_TAGS: Record<QuizTopic, string[]> = {
  filesystem: ["files", "listing", "navigation", "disk", "mount", "archive", "basics"],
  networking: ["network", "ports", "dns", "http", "sockets", "route"],
  process: ["process", "systemd", "service", "cpu", "memory", "kill"],
  permissions: ["permissions", "chmod", "chown", "users", "ssh", "security"],
  text: ["logs", "grep", "awk", "sed", "text", "filter"],
  system: ["system", "systemd", "cron", "kernel", "boot", "uptime"],
  storage: ["disk", "mount", "lsblk", "df", "du", "files"],
  user: ["users", "groups", "sudo", "passwd", "permissions"],
  ssh: ["ssh", "tunnel", "permissions", "security"],
  monitoring: ["process", "logs", "memory", "cpu", "disk", "systemd"],
  security: ["security", "firewall", "permissions", "ssh", "users"],
  server: ["server", "firewall", "services", "systemctl", "systemd", "logs", "security", "cron", "maintenance", "nginx"],
  git: ["git", "branch", "history", "stash", "recovery"],
  "git-flow": ["git-flow", "release", "hotfix", "git"],
  "github-cli": ["github-cli", "pr", "ci", "issue"],
  postgres: ["postgres", "database", "backup"],
  package: ["packages", "maintenance"],
  shell: ["shell", "env", "redirection", "pipes"],
  scripting: ["scripting", "shell", "pipes"],
  docker: ["docker", "containers"],
  "docker-compose": ["docker-compose"],
  "docker-swarm": ["docker-swarm"],
  kubernetes: ["kubernetes", "k8s"],
  helm: ["helm"],
  terraform: ["terraform"],
  ansible: ["ansible"],
};
