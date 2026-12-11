import { describe, expect, it } from "vitest";
import { normalizeAnswer } from "./quizUtils";
import type { QuizQuestionFile } from "../types/quiz";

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
});
