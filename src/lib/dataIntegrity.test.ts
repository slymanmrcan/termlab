import { describe, expect, it } from "vitest";
import { commandReferences, flashcards, lessons, scenarios, TOPIC_RELATED_TAGS } from "../content";
import { evaluateCommand, normalizeAnswer } from "./quizUtils";
import { simulateTerminalCommand } from "./terminalSimulator";
import { TOPICS, type QuizQuestionFile } from "../types/quiz";

const quizFiles = import.meta.glob<QuizQuestionFile>("../data/**/*.json", {
  eager: true,
  import: "default",
});

const entries = Object.entries(quizFiles);
const allQuestions = entries.flatMap(([path, file]) =>
  file.questions.map((question) => ({ path, question })),
);
const allSteps = allQuestions.flatMap(({ path, question }) =>
  question.steps.map((step) => ({ path, id: question.id, step })),
);

function stripEllipsis(value: string) {
  return value.replace(/\s*\.{3}\s*$/, "").trim();
}

describe("quiz data integrity", () => {
  it("loads every level/topic file", () => {
    expect(entries.length).toBeGreaterThan(100);
  });

  it("stores each file under the folder of its level", () => {
    const mismatched = entries
      .filter(([path, file]) => !path.includes(`/data/${file.level}/`))
      .map(([path]) => path);
    expect(mismatched).toEqual([]);
  });

  it("uses globally unique question ids", () => {
    const seen = new Set<string>();
    const duplicates = allQuestions
      .map(({ question }) => question.id)
      .filter((id) => (seen.has(id) ? true : (seen.add(id), false)));
    expect(duplicates).toEqual([]);
  });

  it("matches question type to its step count", () => {
    const wrong = allQuestions
      .filter(({ question }) =>
        question.type === "single" ? question.steps.length !== 1 : question.steps.length < 2,
      )
      .map(({ question }) => question.id);
    expect(wrong).toEqual([]);
  });

  it("never gives the full answer away in hint_partial", () => {
    const leaks = allSteps
      .filter(({ step }) => step.answer.trim().length > 1)
      .filter(({ step }) => stripEllipsis(step.hint_partial) === step.answer.trim())
      .map(({ id }) => id);
    expect(leaks).toEqual([]);
  });

  it("keeps hint_partial a prefix of the answer so Tab completion works", () => {
    const broken = allSteps
      .filter(({ step }) => {
        const partial = stripEllipsis(step.hint_partial).toLowerCase();
        return !step.answer.trim().toLowerCase().startsWith(partial);
      })
      .map(({ id }) => id);
    expect(broken).toEqual([]);
  });

  it("does not quote the multi-word answer verbatim in hint_text", () => {
    const leaks = allSteps
      .filter(({ step }) => step.answer.trim().split(/\s+/).length > 1)
      .filter(({ step }) => step.hint_text.includes(`\`${step.answer.trim()}\``))
      .map(({ id }) => id);
    expect(leaks).toEqual([]);
  });

  it("accepts the canonical answer whenever accepted_answers is set", () => {
    const missing = allSteps
      .filter(({ step }) => step.accepted_answers?.length)
      .filter(
        ({ step }) =>
          !step.accepted_answers!.some(
            (candidate) => normalizeAnswer(candidate) === normalizeAnswer(step.answer),
          ),
      )
      .map(({ id }) => id);
    expect(missing).toEqual([]);
  });

  it("does not repeat the same command within a level/topic pool", () => {
    // Same rule as the dedupe pass: generated `-87` suffixes and plain numbers
    // (ports, PIDs, counts) are ignored, but command names and permission modes
    // keep their digits (sha1sum vs sha256sum, chmod 600 vs chmod 644).
    const generatedSuffix = /(?<=[A-Za-z])(?:-\d+)+(?![\d.])/g;
    const separators = new Set(["|", "&&", "||", ";", "sudo"]);
    const digitSensitive = new Set(["chmod", "umask", "-m", "--mode", "sudo"]);

    const keyOf = (answers: string[]) =>
      answers
        .map((answer) => {
          const tokens = normalizeAnswer(answer).replace(generatedSuffix, "").split(" ");
          let commandPosition = true;
          return tokens
            .map((token, index) => {
              const keep = commandPosition || digitSensitive.has(tokens[index - 1] ?? "");
              commandPosition = separators.has(token);
              return keep ? token : token.replace(/\d+/g, "#");
            })
            .join(" ");
        })
        .join("\n");

    const pools = new Map<string, Map<string, string>>();
    const repeats: string[] = [];
    for (const { path, question } of allQuestions) {
      const pool = path.replace(/-expanded\.json$/, ".json");
      const seen = pools.get(pool) ?? new Map<string, string>();
      pools.set(pool, seen);
      const key = keyOf(question.steps.map((step) => step.answer));
      const firstId = seen.get(key);
      if (firstId) {
        repeats.push(`${question.id} = ${firstId}`);
      } else {
        seen.set(key, question.id);
      }
    }
    expect(repeats).toEqual([]);
  });

  it("has no generator artifacts in commands or text", () => {
    const corruptedIp = /\d+:\d{3,}\.0\.0\.1(?<!127\.0\.0\.1)/;
    const numberedCommand = /^[a-z][\w.-]*-\d+$/;
    const casingGlitch = /\b[a-z][A-Z]{2,}/;

    const bad = allSteps
      .filter(
        ({ step }) =>
          corruptedIp.test(step.answer) ||
          numberedCommand.test(step.answer.trim().split(/\s+/)[0] ?? ""),
      )
      .map(({ id }) => id);
    const badText = allQuestions
      .filter(({ question }) => casingGlitch.test(question.scenario))
      .map(({ question }) => question.id);

    expect(bad).toEqual([]);
    expect(badText).toEqual([]);
  });

  it("keeps optional step explanations non-empty when present", () => {
    const invalid = allSteps
      .filter(({ step }) => step.explanation !== undefined && step.explanation.trim().length === 0)
      .map(({ id }) => id);
    expect(invalid).toEqual([]);
  });

  it("has no synthetic repeated numeric ID suffixes (e.g. cache-202-202-202)", () => {
    // Matches repeated numeric suffixes like -202-202, -13-13, -6-6 while allowing semver like -1.0.0
    const repeatedNumericSuffix = /(?<=[A-Za-z])(?:-(?!\d+\.\d)\d+){2,}(?!\d)/;
    const expandedThreeDigitArtifact =
      /(?<![A-Za-z0-9_-])(?:cache|queue|db|bastion|inventory|proxy|worker|web|redis|vault|app|site|prod|payments|postgres|traefik|haproxy|nginx|job|stage|dev|api|monitoring|ops|requirements|prometheus)-[23]\d{2}(?![\dA-Za-z_])/;

    const repeatedHits: string[] = [];
    const expandedHits: string[] = [];

    for (const { path, question } of allQuestions) {
      const fields = [
        question.scenario,
        ...question.steps.flatMap((step) => [
          step.answer,
          step.hint_text,
          step.hint_partial,
          step.explanation ?? "",
          ...(step.accepted_answers ?? []),
        ]),
      ];
      if (fields.some((value) => repeatedNumericSuffix.test(value))) {
        repeatedHits.push(question.id);
      }
      if (path.endsWith("-expanded.json") && fields.some((value) => expandedThreeDigitArtifact.test(value))) {
        expandedHits.push(question.id);
      }
    }

    expect(repeatedHits).toEqual([]);
    expect(expandedHits).toEqual([]);
  });

  it("has no mechanical template prefixes in quiz scenarios", () => {
    const mechanicalPrefix =
      /^(?:Incident sonras[ıi]nda|Troubleshooting s[ıi]ras[ıi]nda|Audit s[ıi]ras[ıi]nda|On-call g[öo]revinde|Release kontrol[üu]nde|Bak[ıi]m penceresinde|Ops handover'da|Deploy [öo]ncesi|Kesinti sonras[ıi]nda|Gece vardiyas[ıi]nda|Kesinti incelemesinde|Runbook ad[ıi]m[ıi]nda|Deploy sonras[ıi]|Yeni a[çc][ıi]lan hostta|Operasyon kontrol[üu]nde|Bak[ıi]m [öo]ncesi|Kesinti sonras[ıi]|Incident triaj[ıi]nda),?\s+/i;

    const hits = allQuestions
      .filter(({ question }) => mechanicalPrefix.test(question.scenario.trim()))
      .map(({ question }) => question.id);

    expect(hits).toEqual([]);
  });

  it("includes multi-step workflows and accepted_answers across all 26 topics", () => {
    const multiStepByTopic = new Map<string, number>();
    const acceptedByTopic = new Map<string, number>();

    for (const [, file] of entries) {
      for (const question of file.questions) {
        if (question.type === "multi-step") {
          multiStepByTopic.set(file.topic, (multiStepByTopic.get(file.topic) ?? 0) + 1);
        }
        for (const step of question.steps) {
          if (step.accepted_answers && step.accepted_answers.length > 0) {
            acceptedByTopic.set(file.topic, (acceptedByTopic.get(file.topic) ?? 0) + 1);
          }
        }
      }
    }

    const missingMultiStep = TOPICS.filter((topic) => (multiStepByTopic.get(topic) ?? 0) < 2);
    const missingAccepted = TOPICS.filter((topic) => (acceptedByTopic.get(topic) ?? 0) < 1);

    expect(missingMultiStep).toEqual([]);
    expect(missingAccepted).toEqual([]);
  });
});

describe("command references integrity", () => {
  it("uses unique IDs and valid non-empty fields for all command references", () => {
    const seen = new Set<string>();
    const duplicates: string[] = [];
    const malformed: string[] = [];

    for (const ref of commandReferences) {
      if (seen.has(ref.id)) {
        duplicates.push(ref.id);
      } else {
        seen.add(ref.id);
      }
      if (
        !ref.id.trim() ||
        !ref.command.trim() ||
        !ref.category.trim() ||
        !ref.purpose.trim() ||
        !Array.isArray(ref.params) ||
        ref.params.length === 0 ||
        !Array.isArray(ref.tags) ||
        ref.tags.length === 0
      ) {
        malformed.push(ref.id || "<missing-id>");
      }
    }

    expect(duplicates).toEqual([]);
    expect(malformed).toEqual([]);
  });

  it("covers all 26 topics in TOPIC_RELATED_TAGS with at least 3 matching references each", () => {
    const missingTopics: string[] = [];
    const underCovered: string[] = [];

    for (const topic of TOPICS) {
      const tags = TOPIC_RELATED_TAGS[topic];
      if (!tags || tags.length === 0) {
        missingTopics.push(topic);
        continue;
      }
      const matched = commandReferences.filter((ref) =>
        ref.tags.some((tag) => tags.includes(tag)),
      );
      if (matched.length < 3) {
        underCovered.push(`${topic} (${matched.length})`);
      }
    }

    expect(missingTopics).toEqual([]);
    expect(underCovered).toEqual([]);
  });
});

describe("lessons integrity", () => {
  it("uses unique lesson IDs and valid interactive practice fields", () => {
    const seen = new Set<string>();
    const duplicates: string[] = [];
    const invalid: string[] = [];

    for (const lesson of lessons) {
      if (seen.has(lesson.id)) {
        duplicates.push(lesson.id);
      } else {
        seen.add(lesson.id);
      }

      const recognizeValid = lesson.practice.recognizeOptions.includes(lesson.practice.recognizeAnswer);
      const guidedValid = evaluateCommand(lesson.practice.guidedAnswer, {
        answer: lesson.practice.guidedAnswer,
      }).correct;

      if (
        !lesson.title.trim() ||
        !lesson.mentalModel.trim() ||
        lesson.whenToUse.length === 0 ||
        lesson.commandExamples.length === 0 ||
        lesson.commonMistakes.length === 0 ||
        lesson.takeaways.length === 0 ||
        !recognizeValid ||
        !guidedValid
      ) {
        invalid.push(lesson.id);
      }
    }

    expect(duplicates).toEqual([]);
    expect(invalid).toEqual([]);
  });
});

describe("scenarios integrity", () => {
  it("uses unique scenario IDs, valid fields, and simulator-supported command flows", () => {
    const seen = new Set<string>();
    const duplicates: string[] = [];
    const malformed: string[] = [];
    const unrecognizedCommands: string[] = [];

    expect(scenarios.length).toBeGreaterThanOrEqual(26);

    for (const scenario of scenarios) {
      if (seen.has(scenario.id)) {
        duplicates.push(scenario.id);
      } else {
        seen.add(scenario.id);
      }

      if (
        !scenario.id.trim() ||
        !scenario.title.trim() ||
        !scenario.summary.trim() ||
        !Array.isArray(scenario.commandFlow) ||
        scenario.commandFlow.length === 0 ||
        !Array.isArray(scenario.relatedTags) ||
        scenario.relatedTags.length === 0
      ) {
        malformed.push(scenario.id || "<missing-id>");
      }

      for (const cmd of scenario.commandFlow) {
        const result = simulateTerminalCommand(cmd);
        if (!result.recognized || result.lines.length === 0) {
          unrecognizedCommands.push(`${scenario.id}: ${cmd}`);
        }
      }
    }

    expect(duplicates).toEqual([]);
    expect(malformed).toEqual([]);
    expect(unrecognizedCommands).toEqual([]);
  });
});

describe("flashcards integrity", () => {
  it("uses unique flashcard IDs and valid non-empty fields", () => {
    const seen = new Set<string>();
    const duplicates: string[] = [];
    const malformed: string[] = [];

    expect(flashcards.length).toBeGreaterThanOrEqual(100);

    for (const card of flashcards) {
      if (seen.has(card.id)) {
        duplicates.push(card.id);
      } else {
        seen.add(card.id);
      }

      if (
        !card.id.trim() ||
        !card.front.trim() ||
        !card.back.trim() ||
        !Array.isArray(card.tags) ||
        card.tags.length === 0
      ) {
        malformed.push(card.id || "<missing-id>");
      }
    }

    expect(duplicates).toEqual([]);
    expect(malformed).toEqual([]);
  });
});
