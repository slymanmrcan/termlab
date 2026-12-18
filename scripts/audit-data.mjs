#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const LEVELS = ["junior", "mid", "senior"];
const AS_JSON = process.argv.includes("--json");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function normalizeAnswer(value) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((token) => (token.startsWith("-") ? token : token.toLowerCase()))
    .join(" ");
}

function stripEllipsis(value) {
  return value.replace(/\s*\.{3}\s*$/, "").trim();
}

function parseTopicsFromConfig() {
  const src = fs.readFileSync(path.join(ROOT, "src/config/topics.ts"), "utf8");
  const blockMatch = src.match(/const TOPIC_DEFINITIONS\s*=\s*\[([\s\S]*?)\]\s*as const;/);
  if (!blockMatch) return [];
  const ids = [];
  for (const match of blockMatch[1].matchAll(/id:\s*"([^"]+)"/g)) {
    ids.push(match[1]);
  }
  return ids;
}

function countJsonArrayEntries(dirRelPath) {
  const fullDir = path.join(ROOT, dirRelPath);
  if (!fs.existsSync(fullDir)) return 0;
  let total = 0;
  for (const file of fs.readdirSync(fullDir)) {
    if (!file.endsWith(".json")) continue;
    const data = readJson(path.join(fullDir, file));
    if (Array.isArray(data)) total += data.length;
  }
  return total;
}

function countLessons() {
  const contentDir = path.join(ROOT, "src/content");
  let total = 0;
  for (const file of fs.readdirSync(contentDir)) {
    if (!/^lessons.*\.ts$/.test(file)) continue;
    const src = fs.readFileSync(path.join(contentDir, file), "utf8");
    const matches = src.match(/^\s{2,4}id:\s*"[^"]+",/gm);
    total += matches ? matches.length : 0;
  }
  return total;
}

// Command dedupe key identical to src/lib/dataIntegrity.test.ts
const GENERATED_SUFFIX = /(?<=[A-Za-z])(?:-\d+)+(?![\d.])/g;
const SEPARATORS = new Set(["|", "&&", "||", ";", "sudo"]);
const DIGIT_SENSITIVE = new Set(["chmod", "umask", "-m", "--mode", "sudo"]);

function commandPoolKey(steps) {
  return steps
    .map((step) => {
      const tokens = normalizeAnswer(step.answer).replace(GENERATED_SUFFIX, "").split(" ");
      let commandPosition = true;
      return tokens
        .map((token, index) => {
          const keep = commandPosition || DIGIT_SENSITIVE.has(tokens[index - 1] ?? "");
          commandPosition = SEPARATORS.has(token);
          return keep ? token : token.replace(/\d+/g, "#");
        })
        .join(" ");
    })
    .join("\n");
}

const REPEATED_NUMERIC_SUFFIX = /(?<=[A-Za-z])(?:-(?!\d+\.\d)\d+){2,}(?!\d)/;
const MECHANICAL_PREFIX =
  /^(?:Incident sonras[ıi]nda|Troubleshooting s[ıi]ras[ıi]nda|Audit s[ıi]ras[ıi]nda|On-call g[öo]revinde|Release kontrol[üu]nde|Bak[ıi]m penceresinde|Ops handover'da|Deploy [öo]ncesi|Kesinti sonras[ıi]nda|Gece vardiyas[ıi]nda|Kesinti incelemesinde|Runbook ad[ıi]m[ıi]nda|Deploy sonras[ıi]|Yeni a[çc][ıi]lan hostta|Operasyon kontrol[üu]nde|Bak[ıi]m [öo]ncesi|Kesinti sonras[ıi]|Incident triaj[ıi]nda),?\s+/i;

const topics = parseTopicsFromConfig();
const topicStats = Object.fromEntries(
  topics.map((topic) => [
    topic,
    {
      baseByLevel: { junior: 0, mid: 0, senior: 0 },
      baseTotal: 0,
      expandedTotal: 0,
      total: 0,
      multiStep: 0,
      steps: 0,
      acceptedSteps: 0,
      explanationSteps: 0,
    },
  ]),
);

const summary = {
  topics: topics.length,
  files: { base: 0, expanded: 0, total: 0 },
  questions: { base: 0, expanded: 0, total: 0, multiStep: 0 },
  steps: { total: 0, acceptedAnswers: 0, explanation: 0 },
  content: {
    lessons: countLessons(),
    commandReferences: countJsonArrayEntries("src/content/references"),
    flashcards: countJsonArrayEntries("src/content/flashcards"),
    scenarios: countJsonArrayEntries("src/content/scenarios"),
  },
};

const issues = {
  duplicateIds: [],
  duplicateCommandsInPool: [],
  syntheticNumericSuffixes: [],
  mechanicalPrefixes: [],
  brokenHintPartials: [],
  hintTextLeaks: [],
  canonicalMissingInAccepted: [],
  zeroMultiStepTopics: [],
  zeroAcceptedTopics: [],
};

const seenIds = new Set();
const poolCommandMap = new Map();

for (const level of LEVELS) {
  const dir = path.join(ROOT, "src/data", level);
  for (const fileName of fs.readdirSync(dir).sort()) {
    if (!fileName.endsWith(".json")) continue;
    const isExpanded = fileName.endsWith("-expanded.json");
    const filePath = path.join(dir, fileName);
    const data = readJson(filePath);
    const topic = data.topic;

    summary.files.total += 1;
    if (isExpanded) summary.files.expanded += 1;
    else summary.files.base += 1;

    if (!topicStats[topic]) {
      topicStats[topic] = {
        baseByLevel: { junior: 0, mid: 0, senior: 0 },
        baseTotal: 0,
        expandedTotal: 0,
        total: 0,
        multiStep: 0,
        steps: 0,
        acceptedSteps: 0,
        explanationSteps: 0,
      };
    }

    const poolKey = `${level}/${fileName.replace(/-expanded\.json$/, ".json")}`;
    const poolSeen = poolCommandMap.get(poolKey) ?? new Map();
    poolCommandMap.set(poolKey, poolSeen);

    for (const q of data.questions) {
      if (seenIds.has(q.id)) issues.duplicateIds.push(q.id);
      else seenIds.add(q.id);

      const cmdKey = commandPoolKey(q.steps);
      if (poolSeen.has(cmdKey)) {
        issues.duplicateCommandsInPool.push(`${q.id} = ${poolSeen.get(cmdKey)}`);
      } else {
        poolSeen.set(cmdKey, q.id);
      }

      if (MECHANICAL_PREFIX.test(q.scenario.trim())) {
        issues.mechanicalPrefixes.push(q.id);
      }

      const fieldsToScan = [
        q.scenario,
        ...q.steps.flatMap((s) => [
          s.answer,
          s.hint_text,
          s.hint_partial,
          s.explanation ?? "",
          ...(s.accepted_answers ?? []),
        ]),
      ];
      if (fieldsToScan.some((val) => REPEATED_NUMERIC_SUFFIX.test(val))) {
        issues.syntheticNumericSuffixes.push(q.id);
      }

      summary.questions.total += 1;
      topicStats[topic].total += 1;
      if (isExpanded) {
        summary.questions.expanded += 1;
        topicStats[topic].expandedTotal += 1;
      } else {
        summary.questions.base += 1;
        topicStats[topic].baseTotal += 1;
        topicStats[topic].baseByLevel[level] += 1;
      }
      if (q.type === "multi-step") {
        summary.questions.multiStep += 1;
        topicStats[topic].multiStep += 1;
      }

      for (const s of q.steps) {
        summary.steps.total += 1;
        topicStats[topic].steps += 1;

        const partial = stripEllipsis(s.hint_partial);
        if (
          (s.answer.trim().length > 1 && partial === s.answer.trim()) ||
          !s.answer.trim().toLowerCase().startsWith(partial.toLowerCase())
        ) {
          issues.brokenHintPartials.push(q.id);
        }

        if (
          s.answer.trim().split(/\s+/).length > 1 &&
          s.hint_text.includes(`\`${s.answer.trim()}\``)
        ) {
          issues.hintTextLeaks.push(q.id);
        }

        if (Array.isArray(s.accepted_answers) && s.accepted_answers.length > 0) {
          summary.steps.acceptedAnswers += 1;
          topicStats[topic].acceptedSteps += 1;
          const hasCanonical = s.accepted_answers.some(
            (cand) => normalizeAnswer(cand) === normalizeAnswer(s.answer),
          );
          if (!hasCanonical) {
            issues.canonicalMissingInAccepted.push(q.id);
          }
        }

        if (typeof s.explanation === "string" && s.explanation.trim().length > 0) {
          summary.steps.explanation += 1;
          topicStats[topic].explanationSteps += 1;
        }
      }
    }
  }
}

for (const topic of topics) {
  const stats = topicStats[topic];
  if (!stats || stats.multiStep === 0) issues.zeroMultiStepTopics.push(topic);
  if (!stats || stats.acceptedSteps === 0) issues.zeroAcceptedTopics.push(topic);
}

const totalIssues = Object.values(issues).reduce((acc, list) => acc + list.length, 0);

if (AS_JSON) {
  console.log(JSON.stringify({ summary, topicStats, issues, ok: totalIssues === 0 }, null, 2));
  process.exit(totalIssues === 0 ? 0 : 1);
}

const pct = (part, whole) => (whole === 0 ? "0.0%" : `${((part / whole) * 100).toFixed(1)}%`);

console.log("\n=== TermLab Veri Kalite ve Çeşitlilik Denetimi ===\n");
console.log(`Konular                 : ${summary.topics}`);
console.log(`Veri dosyaları          : ${summary.files.total} (${summary.files.base} base + ${summary.files.expanded} expanded)`);
console.log(`Toplam soru             : ${summary.questions.total} (${summary.questions.base} base + ${summary.questions.expanded} expanded)`);
console.log(`Çok adımlı (multi-step) : ${summary.questions.multiStep} (${pct(summary.questions.multiStep, summary.questions.total)})`);
console.log(`accepted_answers oranı  : ${summary.steps.acceptedAnswers} / ${summary.steps.total} adım (${pct(summary.steps.acceptedAnswers, summary.steps.total)})`);
console.log(`explanation içeren adım : ${summary.steps.explanation} / ${summary.steps.total} adım (${pct(summary.steps.explanation, summary.steps.total)})`);
console.log(
  `Eğitim içeriği          : ${summary.content.lessons} ders | ${summary.content.commandReferences} rehber | ${summary.content.flashcards} flashcard | ${summary.content.scenarios} senaryo`,
);

console.log("\n--- Konu Bazlı Dağılım ---");
console.log(
  `${"Konu".padEnd(16)} ${"Base (J/M/S)".padEnd(15)} ${"Exp".padStart(5)} ${"Top".padStart(5)} ${"Multi".padStart(6)} ${"Acc%".padStart(7)} ${"Expl".padStart(5)}`,
);
console.log("-".repeat(65));

for (const topic of topics) {
  const s = topicStats[topic];
  const jms = `${s.baseByLevel.junior}/${s.baseByLevel.mid}/${s.baseByLevel.senior}`;
  console.log(
    `${topic.padEnd(16)} ${jms.padEnd(15)} ${String(s.expandedTotal).padStart(5)} ${String(s.total).padStart(5)} ${String(s.multiStep).padStart(6)} ${pct(s.acceptedSteps, s.steps).padStart(7)} ${String(s.explanationSteps).padStart(5)}`,
  );
}

console.log("\n--- Kalite Kapıları ---");
const gates = [
  ["Duplicate soru ID", issues.duplicateIds.length],
  ["Havuz içi tekrarlı komut", issues.duplicateCommandsInPool.length],
  ["Sentetik sayısal ID artığı", issues.syntheticNumericSuffixes.length],
  ["Mekanik şablon ön eki", issues.mechanicalPrefixes.length],
  ["Bozuk hint_partial", issues.brokenHintPartials.length],
  ["hint_text tam cevap sızıntısı", issues.hintTextLeaks.length],
  ["accepted_answers kanonik eksik", issues.canonicalMissingInAccepted.length],
  ["0 multi-step konu", issues.zeroMultiStepTopics.length],
  ["0 accepted_answers konu", issues.zeroAcceptedTopics.length],
];

for (const [label, count] of gates) {
  const status = count === 0 ? "PASS" : `FAIL (${count})`;
  console.log(`  [${status.padEnd(9)}] ${label}`);
}

console.log(`\nSonuç: ${totalIssues === 0 ? "TÜM DENETİMLER GEÇTİ ✓" : `${totalIssues} SORUN BULUNDU ✗`}\n`);
process.exit(totalIssues === 0 ? 0 : 1);
