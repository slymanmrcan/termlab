import { describe, expect, it } from "vitest";
import {
  buildSuccessText,
  canonicalizeCommand,
  completeCurrentToken,
  detectSyntaxHint,
  evaluateCommand,
  hashSeed,
  isAnswerCorrect,
  normalizeAnswer,
  shuffle,
} from "./quizUtils";

describe("hashSeed", () => {
  it("returns a positive integer for any string", () => {
    expect(hashSeed("hello")).toBeGreaterThan(0);
    expect(hashSeed("")).toBe(1);
    expect(hashSeed("a")).toBeGreaterThan(0);
  });

  it("is deterministic", () => {
    expect(hashSeed("junior:filesystem:123")).toBe(hashSeed("junior:filesystem:123"));
  });

  it("produces different seeds for different inputs", () => {
    expect(hashSeed("seed-a")).not.toBe(hashSeed("seed-b"));
  });
});

describe("shuffle", () => {
  const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  it("returns an array of the same length", () => {
    expect(shuffle(items, "seed")).toHaveLength(items.length);
  });

  it("contains all original elements", () => {
    const result = shuffle(items, "seed");
    expect(result.sort((a, b) => a - b)).toEqual(items);
  });

  it("is deterministic for the same seed", () => {
    expect(shuffle(items, "fixed-seed")).toEqual(shuffle(items, "fixed-seed"));
  });

  it("produces different order for different seeds", () => {
    const resultA = shuffle(items, "seed-a");
    const resultB = shuffle(items, "seed-b");
    expect(resultA).not.toEqual(resultB);
  });

  it("does not mutate the original array", () => {
    const original = [...items];
    shuffle(items, "seed");
    expect(items).toEqual(original);
  });
});

describe("normalizeAnswer", () => {
  it("trims leading and trailing whitespace", () => {
    expect(normalizeAnswer("  docker ps  ")).toBe("docker ps");
  });

  it("collapses multiple internal spaces", () => {
    expect(normalizeAnswer("docker   ps   -a")).toBe("docker ps -a");
  });

  it("lowercases the input", () => {
    expect(normalizeAnswer("Docker PS")).toBe("docker ps");
  });

  it("handles tabs and mixed whitespace", () => {
    expect(normalizeAnswer("git\t add\t.")).toBe("git add .");
  });
});

describe("isAnswerCorrect", () => {
  it("matches exact answer", () => {
    expect(isAnswerCorrect("docker ps", { answer: "docker ps" })).toBe(true);
  });

  it("matches case-insensitively", () => {
    expect(isAnswerCorrect("Docker PS", { answer: "docker ps" })).toBe(true);
  });

  it("matches with extra whitespace", () => {
    expect(isAnswerCorrect("  docker   ps  ", { answer: "docker ps" })).toBe(true);
  });

  it("rejects wrong answer", () => {
    expect(isAnswerCorrect("docker images", { answer: "docker ps" })).toBe(false);
  });

  it("matches against accepted_answers when provided", () => {
    const step = { answer: "docker ps", accepted_answers: ["docker ps", "docker container ls"] };
    expect(isAnswerCorrect("docker container ls", step)).toBe(true);
  });

  it("falls back to answer field when accepted_answers is empty", () => {
    const step = { answer: "docker ps", accepted_answers: [] as string[] };
    expect(isAnswerCorrect("docker ps", step)).toBe(true);
    expect(isAnswerCorrect("docker container ls", step)).toBe(false);
  });

  it("normalizes accepted_answers too", () => {
    const step = { answer: "git add .", accepted_answers: ["git add .", "git add -A"] };
    expect(isAnswerCorrect("GIT ADD -A", step)).toBe(true);
    expect(isAnswerCorrect("git add -a", step)).toBe(false);
  });
});

describe("buildSuccessText", () => {
  it("returns step progress for multi-step questions mid-flow", () => {
    expect(buildSuccessText(1, 3)).toBe("step 1/3 complete");
    expect(buildSuccessText(2, 3)).toBe("step 2/3 complete");
  });

  it("returns 'command accepted' for the final step", () => {
    expect(buildSuccessText(3, 3)).toBe("command accepted");
  });

  it("returns 'command accepted' for single-step questions", () => {
    expect(buildSuccessText(1, 1)).toBe("command accepted");
  });
});


describe("canonicalizeCommand & flexible matching", () => {
  it("treats reordered short combined flags as equivalent", () => {
    expect(isAnswerCorrect("ls -al", { answer: "ls -la" })).toBe(true);
    expect(isAnswerCorrect("ss -tln", { answer: "ss -ltn" })).toBe(true);
    expect(isAnswerCorrect("ls -l -a", { answer: "ls -la" })).toBe(true);
  });

  it("strips unnecessary quotes around single-word arguments", () => {
    expect(isAnswerCorrect('grep "error" app.log', { answer: "grep error app.log" })).toBe(true);
  });

  it("canonicalizes piped commands cleanly", () => {
    expect(canonicalizeCommand("ps aux | sort -nr -k3")).toBe(canonicalizeCommand("ps aux | sort -rn -k3"));
  });

  it("provides educational feedback and syntax hints on wrong commands", () => {
    const sysRes = evaluateCommand("systemctl nginx status", { answer: "systemctl status nginx" });
    expect(sysRes.correct).toBe(false);
    expect(sysRes.syntaxHint).toContain("systemctl");

    const flagRes = evaluateCommand("ls", { answer: "ls -la" });
    expect(flagRes.correct).toBe(false);
    expect(flagRes.feedback).toContain("flag");

    const eqRes = evaluateCommand("ls -al", { answer: "ls -la" });
    expect(eqRes.correct).toBe(true);
    expect(eqRes.matchKind).toBe("equivalent");
  });
});

describe("flag case sensitivity", () => {
  it("keeps flag case while folding the rest", () => {
    expect(normalizeAnswer("Dpkg -I MyApp.deb")).toBe("dpkg -I myapp.deb");
  });

  it("does not accept a flag with a different meaning in another case", () => {
    expect(isAnswerCorrect("dpkg -i myapp.deb", { answer: "dpkg -I myapp.deb" })).toBe(false);
    expect(isAnswerCorrect("ssh -l 8080:127.0.0.1:80 user@host", { answer: "ssh -L 8080:127.0.0.1:80 user@host" })).toBe(false);
  });

  it("still accepts reordered combined flags with mixed case", () => {
    expect(isAnswerCorrect("usermod -Ga docker deploy", { answer: "usermod -aG docker deploy" })).toBe(true);
    expect(isAnswerCorrect("ssh -NfM -L 5433:127.0.0.1:5432 db-gw", { answer: "ssh -MNf -L 5433:127.0.0.1:5432 db-gw" })).toBe(true);
  });
});

describe("command aliases, long flags, and sudo tolerance", () => {
  it("treats docker-compose and docker compose as equivalent", () => {
    expect(isAnswerCorrect("docker-compose up -d", { answer: "docker compose up -d" })).toBe(true);
    expect(isAnswerCorrect("docker compose down -v", { answer: "docker-compose down -v" })).toBe(true);
    expect(isAnswerCorrect("docker-compose up --detach", { answer: "docker compose up -d" })).toBe(true);
  });

  it("normalizes --flag=value to --flag value and resolves command-aware long flags", () => {
    expect(isAnswerCorrect("kubectl get pods --namespace=Prod", { answer: "kubectl get pods -n prod" })).toBe(true);
    expect(isAnswerCorrect("kubectl get pods --all-namespaces", { answer: "kubectl get pods -A" })).toBe(true);
    expect(isAnswerCorrect("ls --all --human-readable -l", { answer: "ls -lah" })).toBe(true);
    expect(isAnswerCorrect("docker ps --all --quiet", { answer: "docker ps -aq" })).toBe(true);
    expect(isAnswerCorrect("grep --ignore-case --recursive error /var/log", { answer: "grep -ri error /var/log" })).toBe(true);
    expect(isAnswerCorrect("git add --all", { answer: "git add -A" })).toBe(true);
    expect(isAnswerCorrect('git commit --message "init"', { answer: 'git commit -m "init"' })).toBe(true);
    expect(isAnswerCorrect("curl --head --location https://example.com", { answer: "curl -IL https://example.com" })).toBe(true);
    expect(isAnswerCorrect("psql --username=postgres --dbname=app -l", { answer: "psql -U postgres -d app -l" })).toBe(true);
  });

  it("preserves tar -f placement semantics", () => {
    expect(isAnswerCorrect("tar -zcf backup.tar.gz /etc", { answer: "tar -czf backup.tar.gz /etc" })).toBe(true);
    expect(isAnswerCorrect("tar -fcz backup.tar.gz /etc", { answer: "tar -czf backup.tar.gz /etc" })).toBe(false);
  });

  it("accepts optional leading sudo for privileged commands as equivalent", () => {
    const res = evaluateCommand("sudo systemctl restart nginx", { answer: "systemctl restart nginx" });
    expect(res.correct).toBe(true);
    expect(res.matchKind).toBe("equivalent");
    expect(res.feedback).toContain("sudo");

    // Non-privileged commands should not silently accept sudo
    expect(isAnswerCorrect("sudo git status", { answer: "git status" })).toBe(false);

    // Missing required sudo still guides user instead of accepting
    const missingSudo = evaluateCommand("systemctl restart nginx", { answer: "sudo systemctl restart nginx" });
    expect(missingSudo.correct).toBe(false);
    expect(missingSudo.feedback).toContain("sudo");
  });
});

describe("expanded syntax hints and diagnostic feedback", () => {
  it("detects common CLI syntax mistakes", () => {
    expect(detectSyntaxHint("chown /var/www www-data:www-data")).toContain("chown");
    expect(detectSyntaxHint("tar -fcz app.tar.gz ./app")).toContain("-f");
    expect(detectSyntaxHint("find -name '*.log'")).toContain("find");
    expect(detectSyntaxHint('git commit "fix bug"')).toContain("-m");
    expect(detectSyntaxHint("kubectl pods get")).toContain("kubectl");
    expect(detectSyntaxHint("scp app.tar.gz deploy@10.0.0.5 /tmp")).toContain(":");
    expect(detectSyntaxHint('psql -U postgres "SELECT 1;"')).toContain("-c");
    expect(detectSyntaxHint("ln -s /etc/nginx/sites-available/app")).toContain("ln -s");
    expect(detectSyntaxHint("docker ps -all")).toContain("çift tire");
    // find predicates like -name or -type should not trigger GNU double-dash warning
    expect(detectSyntaxHint("find /var/log -name '*.log'")).toBeUndefined();
  });

  it("gives targeted feedback for flag case mismatch, wrong subcommand, and extra/wrong tokens", () => {
    const caseRes = evaluateCommand("dpkg -i app.deb", { answer: "dpkg -I app.deb" });
    expect(caseRes.correct).toBe(false);
    expect(caseRes.feedback).toContain("büyük/küçük harfine");

    const subCmdRes = evaluateCommand("git pull origin main", { answer: "git push origin main" });
    expect(subCmdRes.correct).toBe(false);
    expect(subCmdRes.feedback).toContain("alt komut");

    const extraRes = evaluateCommand("ls -la /tmp /var", { answer: "ls -la /tmp" });
    expect(extraRes.correct).toBe(false);
    expect(extraRes.feedback).toContain("fazladan");

    const singleDiffRes = evaluateCommand("systemctl status apache2", { answer: "systemctl status nginx" });
    expect(singleDiffRes.correct).toBe(false);
    expect(singleDiffRes.feedback).toContain("apache2");
  });
});

describe("completeCurrentToken", () => {
  it("completes only the currently typed partial token like a real terminal", () => {
    expect(completeCurrentToken("sys", "systemctl restart nginx")).toBe("systemctl ");
    expect(completeCurrentToken("systemctl res", "systemctl restart nginx")).toBe("systemctl restart ");
    expect(completeCurrentToken("systemctl restart ng", "systemctl restart nginx")).toBe(
      "systemctl restart nginx",
    );
  });

  it("never leaks the next token when input is empty or ends with whitespace", () => {
    expect(completeCurrentToken("", "systemctl restart nginx")).toBeNull();
    expect(completeCurrentToken("systemctl ", "systemctl restart nginx")).toBeNull();
    expect(completeCurrentToken("systemctl restart ", "systemctl restart nginx")).toBeNull();
  });

  it("supports accepted_answers and returns null for non-matching tokens", () => {
    expect(
      completeCurrentToken("git ch", "git switch -c feat", ["git switch -c feat", "git checkout -b feat"]),
    ).toBe("git checkout ");
    expect(completeCurrentToken("docker", "systemctl status nginx")).toBeNull();
  });
});
