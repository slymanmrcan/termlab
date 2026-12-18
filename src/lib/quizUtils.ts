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

const PRIVILEGED_COMMANDS = new Set([
  "apt",
  "apt-get",
  "certbot",
  "chmod",
  "chown",
  "crontab",
  "dnf",
  "docker",
  "fail2ban-client",
  "fdisk",
  "groupadd",
  "groupdel",
  "iptables",
  "journalctl",
  "lsof",
  "lvcreate",
  "lvextend",
  "mkfs",
  "mount",
  "nft",
  "nginx",
  "passwd",
  "resize2fs",
  "ss",
  "sysctl",
  "systemctl",
  "tcpdump",
  "ufw",
  "umount",
  "useradd",
  "userdel",
  "usermod",
  "visudo",
  "xfs_growfs",
  "yum",
]);

const SUBCOMMAND_BINARIES = new Set([
  "docker",
  "gh",
  "git",
  "helm",
  "kubectl",
  "systemctl",
  "terraform",
  "ufw",
]);

// Komut / alt-komut bazli guvenli uzun-kisa flag esdegerlikleri
const COMMAND_FLAG_ALIASES: Record<string, Record<string, string>> = {
  ls: {
    "--all": "-a",
    "--human-readable": "-h",
    "--recursive": "-R",
    "--reverse": "-r",
  },
  grep: {
    "--count": "-c",
    "--extended-regexp": "-E",
    "--ignore-case": "-i",
    "--invert-match": "-v",
    "--line-number": "-n",
    "--only-matching": "-o",
    "--quiet": "-q",
    "--recursive": "-r",
  },
  rm: {
    "--force": "-f",
    "--interactive": "-i",
    "--recursive": "-r",
    "--verbose": "-v",
  },
  cp: {
    "--archive": "-a",
    "--force": "-f",
    "--interactive": "-i",
    "--recursive": "-r",
    "--verbose": "-v",
  },
  mv: {
    "--force": "-f",
    "--interactive": "-i",
    "--verbose": "-v",
  },
  mkdir: {
    "--parents": "-p",
    "--verbose": "-v",
  },
  chmod: {
    "--recursive": "-R",
    "--verbose": "-v",
  },
  chown: {
    "--recursive": "-R",
    "--verbose": "-v",
  },
  ln: {
    "--force": "-f",
    "--symbolic": "-s",
    "--verbose": "-v",
  },
  df: {
    "--human-readable": "-h",
    "--inodes": "-i",
    "--print-type": "-T",
  },
  du: {
    "--all": "-a",
    "--human-readable": "-h",
    "--summarize": "-s",
  },
  tail: {
    "--follow": "-f",
    "--lines": "-n",
  },
  head: {
    "--lines": "-n",
  },
  wc: {
    "--bytes": "-c",
    "--lines": "-l",
    "--words": "-w",
  },
  sort: {
    "--human-numeric-sort": "-h",
    "--numeric-sort": "-n",
    "--reverse": "-r",
    "--unique": "-u",
  },
  uniq: {
    "--count": "-c",
    "--repeated": "-d",
    "--unique": "-u",
  },
  curl: {
    "--data": "-d",
    "--head": "-I",
    "--header": "-H",
    "--include": "-i",
    "--insecure": "-k",
    "--location": "-L",
    "--output": "-o",
    "--request": "-X",
    "--silent": "-s",
    "--verbose": "-v",
  },
  "git add": {
    "--all": "-A",
  },
  "git branch": {
    "--all": "-a",
    "--delete": "-d",
    "--remotes": "-r",
  },
  "git commit": {
    "--all": "-a",
    "--message": "-m",
  },
  "git push": {
    "--force": "-f",
    "--set-upstream": "-u",
  },
  "git status": {
    "--short": "-s",
  },
  "git tag": {
    "--annotate": "-a",
    "--delete": "-d",
    "--message": "-m",
  },
  "docker ps": {
    "--all": "-a",
    "--filter": "-f",
    "--quiet": "-q",
  },
  "docker images": {
    "--all": "-a",
    "--quiet": "-q",
  },
  "docker run": {
    "--detach": "-d",
    "--env": "-e",
    "--interactive": "-i",
    "--publish": "-p",
    "--tty": "-t",
    "--volume": "-v",
  },
  "docker exec": {
    "--detach": "-d",
    "--interactive": "-i",
    "--tty": "-t",
    "--user": "-u",
    "--workdir": "-w",
  },
  "docker logs": {
    "--follow": "-f",
    "--timestamps": "-t",
  },
  "docker rm": {
    "--force": "-f",
    "--volumes": "-v",
  },
  "docker rmi": {
    "--force": "-f",
  },
  "docker build": {
    "--file": "-f",
    "--tag": "-t",
  },
  "docker compose": {
    "--file": "-f",
  },
  "docker compose up": {
    "--detach": "-d",
  },
  "docker compose logs": {
    "--follow": "-f",
  },
  "docker compose ps": {
    "--all": "-a",
    "--quiet": "-q",
  },
  "docker compose down": {
    "--volumes": "-v",
  },
  kubectl: {
    "--all-namespaces": "-A",
    "--filename": "-f",
    "--follow": "-f",
    "--namespace": "-n",
    "--output": "-o",
    "--selector": "-l",
    "--watch": "-w",
  },
  psql: {
    "--command": "-c",
    "--dbname": "-d",
    "--file": "-f",
    "--host": "-h",
    "--list": "-l",
    "--port": "-p",
    "--username": "-U",
  },
  journalctl: {
    "--boot": "-b",
    "--follow": "-f",
    "--lines": "-n",
    "--reverse": "-r",
    "--unit": "-u",
  },
  ss: {
    "--all": "-a",
    "--listening": "-l",
    "--numeric": "-n",
    "--processes": "-p",
    "--tcp": "-t",
    "--udp": "-u",
  },
  tar: {
    "--create": "-c",
    "--extract": "-x",
    "--file": "-f",
    "--gzip": "-z",
    "--list": "-t",
    "--verbose": "-v",
  },
  ansible: {
    "--become": "-b",
    "--inventory": "-i",
    "--user": "-u",
  },
  "ansible-playbook": {
    "--become": "-b",
    "--inventory": "-i",
    "--limit": "-l",
    "--tags": "-t",
    "--user": "-u",
  },
};

function expandLongFlagEquals(tokens: string[]): string[] {
  const result: string[] = [];
  for (const token of tokens) {
    const match = token.match(/^(--[a-zA-Z][a-zA-Z0-9-]*)=(.+)$/);
    if (match) {
      const value = stripSimpleQuotes(match[2]);
      result.push(match[1], value.startsWith("-") ? value : value.toLowerCase());
    } else {
      result.push(token);
    }
  }
  return result;
}

function normalizeCommandAliases(tokens: string[]): string[] {
  if (tokens.length === 0) return tokens;

  const hasLeadingSudo = tokens[0] === "sudo" && tokens.length > 1 && !tokens[1].startsWith("-");
  const offset = hasLeadingSudo ? 1 : 0;
  const cmd = tokens[offset];

  // docker-compose -> docker compose
  if (cmd === "docker-compose") {
    return [...tokens.slice(0, offset), "docker", "compose", ...tokens.slice(offset + 1)];
  }

  return tokens;
}

function resolveFlagAliases(tokens: string[]): Record<string, string> {
  if (tokens.length === 0) return {};

  const offset = tokens[0] === "sudo" && tokens.length > 1 && !tokens[1].startsWith("-") ? 1 : 0;
  const bin = tokens[offset];
  if (!bin) return {};

  const merged: Record<string, string> = {};
  if (COMMAND_FLAG_ALIASES[bin]) {
    Object.assign(merged, COMMAND_FLAG_ALIASES[bin]);
  }

  const sub1 = tokens[offset + 1];
  if (sub1 && !sub1.startsWith("-")) {
    const twoWord = `${bin} ${sub1}`;
    if (COMMAND_FLAG_ALIASES[twoWord]) {
      Object.assign(merged, COMMAND_FLAG_ALIASES[twoWord]);
    }

    const sub2 = tokens[offset + 2];
    if (sub2 && !sub2.startsWith("-")) {
      const threeWord = `${bin} ${sub1} ${sub2}`;
      if (COMMAND_FLAG_ALIASES[threeWord]) {
        Object.assign(merged, COMMAND_FLAG_ALIASES[threeWord]);
      }
    }
  }

  return merged;
}

function canonicalizeSegment(segment: string): string {
  const rawTokens = normalizeCommandAliases(
    expandLongFlagEquals(tokenizeCommand(foldCaseExceptFlags(segment)).map(stripSimpleQuotes)),
  );
  const flagAliases = resolveFlagAliases(rawTokens);
  const bin = rawTokens[0] === "sudo" && rawTokens.length > 1 && !rawTokens[1].startsWith("-") ? rawTokens[1] : rawTokens[0];
  const expanded: string[] = [];

  for (const token of rawTokens) {
    const aliased = flagAliases[token] ?? token;
    // Normalize short combined flags like -la vs -al, -tln vs -ltn
    // Skip negative numbers like -5 and flags like -k3
    if (/^-[a-zA-Z]{2,}$/.test(aliased)) {
      if (bin === "tar" && aliased.includes("f")) {
        // In tar, `-f` must immediately precede the archive filename
        if (aliased.endsWith("f")) {
          const prefixSorted = aliased
            .slice(1, -1)
            .split("")
            .sort()
            .join("");
          expanded.push(`-${prefixSorted}f`);
        } else {
          expanded.push(aliased);
        }
      } else {
        const sorted = aliased
          .slice(1)
          .split("")
          .sort()
          .join("");
        expanded.push(`-${sorted}`);
      }
    } else {
      expanded.push(aliased);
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
      if (bin === "tar" && combined.includes("f")) {
        if (combined.endsWith("f")) {
          const uniquePrefix = Array.from(new Set(combined.slice(0, -1).split("")))
            .sort()
            .join("");
          merged.push(`-${uniquePrefix}f`);
        } else {
          merged.push(`-${combined}`);
        }
      } else {
        const uniqueSorted = Array.from(new Set(combined.split("")))
          .sort()
          .join("");
        merged.push(`-${uniqueSorted}`);
      }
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

function stripOptionalLeadingSudo(canonical: string): string | null {
  const tokens = tokenizeCommand(canonical);
  if (tokens.length >= 2 && tokens[0] === "sudo" && PRIVILEGED_COMMANDS.has(tokens[1])) {
    return tokens.slice(1).join(" ");
  }
  return null;
}

export function detectSyntaxHint(submitted: string): string | undefined {
  const normalized = normalizeAnswer(submitted);

  if (/\bsystemctl\s+\S+\s+(status|start|stop|restart|reload|enable|disable|is-active|is-enabled)\b/.test(normalized)) {
    return "`systemctl` sırası genelde `systemctl <aksiyon> <servis>` şeklindedir.";
  }

  if (/\b(?:tail|journalctl|grep)\b[^\n]*-n\s+-f\s+\d+/.test(normalized)) {
    return "`-n` parametresi sayı alır. Örnek doğru sıra: `-n 50 -f ...`";
  }

  if (/\bgrep\s+\/[\w./-]+\s+['"]?[\w.-]+['"]?/.test(normalized)) {
    return "`grep` kullanımında genel sıra `grep <aranan> <dosya>` şeklindedir.";
  }

  if (/\bchmod\s+\/[\w./-]+\s+[0-7]{3,4}\b/.test(normalized)) {
    return "`chmod` kullanımında önce izin modu sonra dosya gelir: `chmod 600 <dosya>`";
  }

  if (/\bchown\s+\/[\w./-]+\s+[\w.-]+(?::[\w.-]+)?\b/.test(normalized)) {
    return "`chown` kullanımında önce sahip, sonra hedef yol gelir: `chown kullanıcı:grup <yol>`";
  }

  if (/\btar\s+-[a-zA-Z]*f[a-zA-Z]+\b/.test(normalized)) {
    return "`tar` komutunda `-f` flag'i arşiv dosya adından hemen önce gelmelidir (ör. `tar -czvf arsiv.tar.gz ...`).";
  }

  if (/^(?:sudo\s+)?find\s+-[a-z]+/.test(normalized)) {
    return "`find` komutunda aranacak dizini filtrelerden önce yazmalısın: `find /yol -name ...`";
  }

  if (/\bgit\s+commit\s+["'][^"']+["']/.test(normalized)) {
    return "`git commit` mesajı vermek için `-m` flag'ini eklemelisin: `git commit -m \"mesaj\"`";
  }

  if (/\bkubectl\s+(pods?|deployments?|services?|svc|nodes?|namespaces?|ns|configmaps?|secrets?)\s+(get|describe|delete|logs|edit)\b/.test(normalized)) {
    return "`kubectl` sırası `kubectl <aksiyon> <kaynak> [ad]` şeklindedir (ör. `kubectl get pods`).";
  }

  if (/\bscp\s+\S+\s+[\w.-]+@[\w.-]+\s+\/\S+/.test(normalized)) {
    return "`scp` ile uzak hedef verirken host ve yol arasına `:` koymalısın (ör. `user@host:/yol`).";
  }

  if (/\bpsql\b[^"\n]*\s+["']\s*(?:select|insert|update|delete|create|alter|drop|show)\b/i.test(submitted) && !/\s(?:-c|--command)\b/.test(submitted)) {
    return "`psql` ile tek satır SQL çalıştırmak için sorgudan önce `-c` flag'i gerekir.";
  }

  if (/\bln\s+-s\s+\S+\s*$/.test(normalized)) {
    return "`ln -s` iki argüman alır: `ln -s <hedef_kaynak> <yeni_link>`";
  }

  if (
    !/^(?:sudo\s+)?find\b/.test(normalized) &&
    /\s-(all|force|recursive|namespace|verbose|quiet|follow|detach|output|format|help|version)\b/.test(normalized)
  ) {
    return "Uzun flag'ler çift tire ile yazılır (ör. `--all`, `--force`, `--namespace`).";
  }

  return undefined;
}

function matchesWithOptionalSudo(canonicalSubmitted: string, canonicalCandidate: string): boolean {
  const withoutSudo = stripOptionalLeadingSudo(canonicalSubmitted);
  return withoutSudo !== null && withoutSudo === canonicalCandidate;
}

export function isAnswerCorrect(submitted: string, step: { answer: string; accepted_answers?: string[] }) {
  const normalizedSubmitted = normalizeAnswer(submitted);
  const canonicalSubmitted = canonicalizeCommand(submitted);
  const candidates = step.accepted_answers?.length ? step.accepted_answers : [step.answer];

  return candidates.some((candidate) => {
    if (normalizeAnswer(candidate) === normalizedSubmitted) {
      return true;
    }
    const canonicalCandidate = canonicalizeCommand(candidate);
    if (canonicalCandidate === canonicalSubmitted) {
      return true;
    }
    return matchesWithOptionalSudo(canonicalSubmitted, canonicalCandidate);
  });
}

function pickClosestCandidate(submittedTokens: string[], candidates: string[]): string[] {
  const submittedSet = new Set(submittedTokens);
  let bestTokens = tokenizeCommand(canonicalizeCommand(candidates[0] ?? ""));
  let bestScore = -1;

  for (const candidate of candidates) {
    const candidateTokens = tokenizeCommand(canonicalizeCommand(candidate));
    let score = 0;
    if (candidateTokens[0] && candidateTokens[0] === submittedTokens[0]) {
      score += 3;
    }
    for (const token of candidateTokens) {
      if (submittedSet.has(token)) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestTokens = candidateTokens;
    }
  }

  return bestTokens;
}

function hasFlagCaseOnlyMismatch(submittedTokens: string[], expectedTokens: string[]): boolean {
  if (submittedTokens.length !== expectedTokens.length) return false;

  let foundCaseDiff = false;
  for (let i = 0; i < submittedTokens.length; i += 1) {
    const sub = submittedTokens[i];
    const exp = expectedTokens[i];
    if (sub === exp) continue;

    if (sub.startsWith("-") && exp.startsWith("-") && sub.toLowerCase() === exp.toLowerCase()) {
      foundCaseDiff = true;
    } else {
      return false;
    }
  }

  return foundCaseDiff;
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
      feedback: "Doğru komut.",
    };
  }

  if (candidates.some((candidate) => canonicalizeCommand(candidate) === canonicalSubmitted)) {
    return {
      correct: true,
      matchKind: "equivalent",
      feedback: `Kabul edildi (eşdeğer yazım — standart: ${step.answer})`,
    };
  }

  if (candidates.some((candidate) => matchesWithOptionalSudo(canonicalSubmitted, canonicalizeCommand(candidate)))) {
    return {
      correct: true,
      matchKind: "equivalent",
      feedback: `Kabul edildi (sudo ile eşdeğer yazım — standart: ${step.answer})`,
    };
  }

  const syntaxHint = detectSyntaxHint(submitted);
  const submittedTokens = tokenizeCommand(canonicalSubmitted);
  const expectedTokens = pickClosestCandidate(submittedTokens, candidates);
  const submittedBin = submittedTokens[0] ?? "";
  const expectedBin = expectedTokens[0] ?? "";

  if (submittedBin && submittedBin === expectedBin) {
    if (hasFlagCaseOnlyMismatch(submittedTokens, expectedTokens)) {
      return {
        correct: false,
        matchKind: "wrong",
        feedback: "Flag büyük/küçük harfine dikkat — aynı harfin büyük ve küçük hali farklı anlama gelir.",
        syntaxHint,
      };
    }

    // Check if same tokens in different order
    const subSorted = [...submittedTokens].sort().join(" ");
    const expSorted = [...expectedTokens].sort().join(" ");
    if (subSorted === expSorted) {
      return {
        correct: false,
        matchKind: "wrong",
        feedback: "Parçalar doğru ama sıralama farklı. Tekrar dene veya ',' ile ipucu al.",
        syntaxHint,
      };
    }

    if (
      SUBCOMMAND_BINARIES.has(expectedBin) &&
      expectedTokens[1] &&
      !expectedTokens[1].startsWith("-") &&
      submittedTokens[1] &&
      !submittedTokens[1].startsWith("-") &&
      submittedTokens[1] !== expectedTokens[1]
    ) {
      return {
        correct: false,
        matchKind: "wrong",
        feedback: `Ana komut doğru (\`${expectedBin}\`), ama bu görev için \`${submittedTokens[1]}\` yerine farklı bir alt komut bekleniyor.`,
        syntaxHint,
      };
    }

    const expectedFlags = expectedTokens.filter((t) => t.startsWith("-"));
    const submittedFlags = submittedTokens.filter((t) => t.startsWith("-"));

    if (expectedFlags.length > 0 && submittedFlags.length === 0) {
      return {
        correct: false,
        matchKind: "wrong",
        feedback: `Ana komut doğru (\`${expectedBin}\`), ama bu senaryo için uygun flag/parametre eksik.`,
        syntaxHint,
      };
    }

    const expectedSet = new Set(expectedTokens);
    const unexpectedSubmitted = submittedTokens.filter((token, idx) => idx > 0 && !expectedSet.has(token));

    if (submittedTokens.length < expectedTokens.length) {
      return {
        correct: false,
        matchKind: "wrong",
        feedback: `Ana komut doğru (\`${expectedBin}\`), ama eksik argüman veya flag var.`,
        syntaxHint,
      };
    }

    if (submittedTokens.length > expectedTokens.length && unexpectedSubmitted.length > 0) {
      return {
        correct: false,
        matchKind: "wrong",
        feedback: `Ana komut doğru (\`${expectedBin}\`), ama fazladan parça var (\`${unexpectedSubmitted[0]}\`).`,
        syntaxHint,
      };
    }

    if (unexpectedSubmitted.length === 1) {
      return {
        correct: false,
        matchKind: "wrong",
        feedback: `Ana komut doğru (\`${expectedBin}\`), ancak \`${unexpectedSubmitted[0]}\` kısmı beklenenle uyuşmuyor.`,
        syntaxHint,
      };
    }

    return {
      correct: false,
      matchKind: "wrong",
      feedback: `Ana komut doğru (\`${expectedBin}\`), ancak seçenekler veya hedef yol beklenenle uyuşmuyor.`,
      syntaxHint,
    };
  }

  if (expectedBin === "sudo" && submittedBin === expectedTokens[1]) {
    return {
      correct: false,
      matchKind: "wrong",
      feedback: "Komut yakın görünüyor — başına `sudo` gerekebilir.",
      syntaxHint,
    };
  }

  return {
    correct: false,
    matchKind: "wrong",
    feedback: "Bu senaryoda farklı bir komut bekleniyor. İpucu için ',' veya cevap için '.' basabilirsin.",
    syntaxHint,
  };
}

export function buildSuccessText(stepNumber: number, totalSteps: number) {
  if (totalSteps > 1 && stepNumber < totalSteps) {
    return `step ${stepNumber}/${totalSteps} complete`;
  }

  return "command accepted";
}

/**
 * Gerçek terminal Tab tamamlama davranışı:
 * Kullanıcı bir kelimeyi/yolu yarım yazdıysa (boşlukla bitmiyorsa) yalnızca
 * o an yazdığı tek token'ı tamamlar; bir sonraki bilinmeyen kelimeyi sızdırmaz.
 */
export function completeCurrentToken(
  input: string,
  answer: string,
  acceptedAnswers?: string[],
): string | null {
  if (!input || /\s$/.test(input)) {
    return null;
  }

  const trimmedStart = input.trimStart();
  if (!trimmedStart) {
    return null;
  }

  const inputTokens = trimmedStart.split(/\s+/);
  const currentIndex = inputTokens.length - 1;
  const currentFragment = inputTokens[currentIndex];
  if (!currentFragment) {
    return null;
  }

  const candidates = [answer, ...(acceptedAnswers ?? [])];

  for (const candidate of candidates) {
    const expectedTokens = candidate.trim().split(/\s+/);
    if (currentIndex >= expectedTokens.length) {
      continue;
    }

    let prefixMatches = true;
    for (let i = 0; i < currentIndex; i += 1) {
      const expectedTok = expectedTokens[i];
      const submittedTok = inputTokens[i];
      const same = expectedTok.startsWith("-")
        ? expectedTok === submittedTok
        : expectedTok.toLowerCase() === submittedTok.toLowerCase();
      if (!same) {
        prefixMatches = false;
        break;
      }
    }

    if (!prefixMatches) {
      continue;
    }

    const targetToken = expectedTokens[currentIndex];
    const matchesStart = targetToken.startsWith("-")
      ? targetToken.startsWith(currentFragment)
      : targetToken.toLowerCase().startsWith(currentFragment.toLowerCase());

    if (matchesStart && targetToken.length > currentFragment.length) {
      const leadingPrefix = input.slice(0, input.length - currentFragment.length);
      const hasMoreTokens = currentIndex < expectedTokens.length - 1;
      return `${leadingPrefix}${targetToken}${hasMoreTokens ? " " : ""}`;
    }
  }

  return null;
}
