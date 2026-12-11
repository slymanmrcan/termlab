export interface CommandEvaluation {
  correct: boolean;
  matchKind: "exact" | "equivalent" | "wrong";
  feedback: string;
  syntaxHint?: string;
}

export function hashSeed(value: string) {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }

  return hash || 1;
}

export function shuffle<T>(items: T[], seedSource: string) {
  const copy = [...items];
  let seed = hashSeed(seedSource);

  for (let index = copy.length - 1; index > 0; index -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const swapIndex = seed % (index + 1);
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }

  return copy;
}

// Komut adlari ve argumanlar harf duyarsiz karsilastirilir, ama flag'ler
// (`-I` / `-i`, `-L` / `-l`, `-R` / `-r`) farkli anlamlar tasidigi icin korunur.
function foldCaseExceptFlags(value: string) {
  return value
    .split(" ")
    .map((token) => (token.startsWith("-") ? token : token.toLowerCase()))
    .join(" ");
}

export function normalizeAnswer(value: string) {
  return foldCaseExceptFlags(value.trim().replace(/\s+/g, " "));
}

function tokenizeCommand(value: string): string[] {
  const matches = value.trim().match(/"[^"]*"|'[^']*'|[^\s]+/g);
  return matches ?? [];
}

function stripSimpleQuotes(token: string): string {
  if (
    token.length >= 2 &&
    ((token.startsWith('"') && token.endsWith('"')) || (token.startsWith("'") && token.endsWith("'")))
  ) {
    const inner = token.slice(1, -1);
    if (!/\s/.test(inner)) {
      return inner;
    }
  }
  return token;
}

function canonicalizeSegment(segment: string): string {
  const rawTokens = tokenizeCommand(foldCaseExceptFlags(segment)).map(stripSimpleQuotes);
  const expanded: string[] = [];

  for (const token of rawTokens) {
    // Normalize short combined flags like -la vs -al, -tln vs -ltn
    // Skip negative numbers like -5 and flags like -k3
    if (/^-[a-zA-Z]{2,}$/.test(token)) {
      const sorted = token
        .slice(1)
        .split("")
        .sort()
        .join("");
      expanded.push(`-${sorted}`);
    } else {
      expanded.push(token);
    }
  }

  // Merge adjacent single-letter short flags when followed by no value ambiguity (e.g. `ls -l -a` -> `ls -al`)
  const merged: string[] = [];
  let index = 0;
  while (index < expanded.length) {
    const current = expanded[index];
    if (/^-[a-zA-Z]+$/.test(current) && index + 1 < expanded.length && /^-[a-zA-Z]+$/.test(expanded[index + 1])) {
      let combined = current.slice(1);
      while (index + 1 < expanded.length && /^-[a-zA-Z]+$/.test(expanded[index + 1])) {
        index += 1;
        combined += expanded[index].slice(1);
      }
      const uniqueSorted = Array.from(new Set(combined.split("")))
        .sort()
        .join("");
      merged.push(`-${uniqueSorted}`);
    } else {
      merged.push(current);
    }
    index += 1;
  }

  return merged.join(" ");
}

export function canonicalizeCommand(value: string): string {
  // Split by pipe / && / ; preserving separators
  const parts = value
    .trim()
    .replace(/\s+/g, " ")
    .split(/(\s*(?:\|\||&&|\||;)\s*)/);

  return parts
    .map((part) => {
      const trimmed = part.trim();
      if (trimmed === "|" || trimmed === "&&" || trimmed === "||" || trimmed === ";") {
        return ` ${trimmed} `;
      }
      return canonicalizeSegment(trimmed);
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectSyntaxHint(submitted: string): string | undefined {
  const normalized = normalizeAnswer(submitted);

  if (/\bsystemctl\s+\S+\s+(status|start|stop|restart|reload|enable|disable)\b/.test(normalized)) {
    return "`systemctl` sirasi genelde `systemctl <aksiyon> <servis>` seklindedir.";
  }

  if (/\b(?:tail|journalctl|grep)\b[^\n]*-n\s+-f\s+\d+/.test(normalized)) {
    return "`-n` parametresi sayi alir. Ornek dogru sira: `-n 50 -f ...`";
  }

  if (/\bgrep\s+\/[\w./-]+\s+['"]?[\w.-]+['"]?/.test(normalized)) {
    return "`grep` kullaniminda genel sira `grep <aranan> <dosya>` seklindedir.";
  }

  if (/\bchmod\s+\/[\w./-]+\s+[0-7]{3,4}\b/.test(normalized)) {
    return "`chmod` kullaniminda once izin modu sonra dosya gelir: `chmod 600 <dosya>`";
  }

  return undefined;
}

export function isAnswerCorrect(submitted: string, step: { answer: string; accepted_answers?: string[] }) {
  const normalizedSubmitted = normalizeAnswer(submitted);
  const canonicalSubmitted = canonicalizeCommand(submitted);
  const candidates = step.accepted_answers?.length ? step.accepted_answers : [step.answer];

  return candidates.some((candidate) => {
    if (normalizeAnswer(candidate) === normalizedSubmitted) {
      return true;
    }
    return canonicalizeCommand(candidate) === canonicalSubmitted;
  });
}

export function evaluateCommand(
  submitted: string,
  step: { answer: string; accepted_answers?: string[] },
): CommandEvaluation {
  const normalizedSubmitted = normalizeAnswer(submitted);
  const canonicalSubmitted = canonicalizeCommand(submitted);
  const candidates = step.accepted_answers?.length ? step.accepted_answers : [step.answer];

  if (candidates.some((candidate) => normalizeAnswer(candidate) === normalizedSubmitted)) {
    return {
      correct: true,
      matchKind: "exact",
      feedback: "Dogru komut.",
    };
  }

  if (candidates.some((candidate) => canonicalizeCommand(candidate) === canonicalSubmitted)) {
    return {
      correct: true,
      matchKind: "equivalent",
      feedback: `Kabul edildi (esdeger yazim — standart: ${step.answer})`,
    };
  }

  const syntaxHint = detectSyntaxHint(submitted);
  const submittedTokens = tokenizeCommand(canonicalSubmitted);
  const expectedTokens = tokenizeCommand(canonicalizeCommand(step.answer));
  const submittedBin = submittedTokens[0] ?? "";
  const expectedBin = expectedTokens[0] ?? "";

  if (submittedBin && submittedBin === expectedBin) {
    // Check if same tokens in different order
    const subSorted = [...submittedTokens].sort().join(" ");
    const expSorted = [...expectedTokens].sort().join(" ");
    if (subSorted === expSorted) {
      return {
        correct: false,
        matchKind: "wrong",
        feedback: `Parcalar dogru ama siralama farkli. Tekrar dene veya ',' ile ipucu al.`,
        syntaxHint,
      };
    }

    const expectedHasFlags = expectedTokens.some((t) => t.startsWith("-"));
    const submittedHasFlags = submittedTokens.some((t) => t.startsWith("-"));

    if (expectedHasFlags && !submittedHasFlags) {
      return {
        correct: false,
        matchKind: "wrong",
        feedback: `Ana komut dogru (\`${expectedBin}\`), ama bu senaryo icin uygun flag/parametre eksik.`,
        syntaxHint,
      };
    }

    if (submittedTokens.length < expectedTokens.length) {
      return {
        correct: false,
        matchKind: "wrong",
        feedback: `Ana komut dogru (\`${expectedBin}\`), ama eksik arguman veya flag var.`,
        syntaxHint,
      };
    }

    return {
      correct: false,
      matchKind: "wrong",
      feedback: `Ana komut dogru (\`${expectedBin}\`), ancak secenekler veya hedef yol beklenenle uyusmuyor.`,
      syntaxHint,
    };
  }

  if (expectedBin === "sudo" && submittedBin === expectedTokens[1]) {
    return {
      correct: false,
      matchKind: "wrong",
      feedback: "Komut yakin gorunuyor — basina `sudo` gerekebilir.",
      syntaxHint,
    };
  }

  return {
    correct: false,
    matchKind: "wrong",
    feedback: `Bu senaryoda farkli bir komut bekleniyor. Ipucu icin ',' veya cevap icin '.' basabilirsin.`,
    syntaxHint,
  };
}

export function buildSuccessText(stepNumber: number, totalSteps: number) {
  if (totalSteps > 1 && stepNumber < totalSteps) {
    return `step ${stepNumber}/${totalSteps} complete`;
  }

  return "command accepted";
}
