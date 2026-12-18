import { describe, expect, it } from "vitest";
import { buildCommandBreakdown } from "./commandExplainer";

describe("buildCommandBreakdown", () => {
  it("prefers explicit step.explanation over hint_text", () => {
    const result = buildCommandBreakdown({
      answer: "ss -tlnp",
      hint_text: "Dinleyen TCP portlarini listele.",
      explanation: "ss -tlnp tüm dinleyen TCP portlarını sayısal olarak ve bağlı süreçlerle listeler.",
    });

    expect(result.summary).toBe(
      "ss -tlnp tüm dinleyen TCP portlarını sayısal olarak ve bağlı süreçlerle listeler.",
    );
    expect(result.commandSummary).toContain("soket");
    expect(result.parts.map((p) => p.token)).toEqual(["-t", "-l", "-n", "-p"]);
  });

  it("falls back to hint_text when explanation is omitted", () => {
    const result = buildCommandBreakdown({
      answer: "ls -lah /var/log",
      hint_text: "Gizli dosyalar dahil okunabilir detaylı liste al.",
    });

    expect(result.summary).toBe("Gizli dosyalar dahil okunabilir detaylı liste al.");
    expect(result.parts.map((p) => p.token)).toEqual(["-l", "-a", "-h"]);
  });

  it("handles sudo prefixes, long flags with '=', docker compose, and shell operators", () => {
    const k8s = buildCommandBreakdown({
      answer: "kubectl get pods --namespace=prod -o wide | grep Running",
      hint_text: "Prod podlarını geniş biçimde filtrele.",
    });

    expect(k8s.commandSummary).toContain("Kubernetes");
    expect(k8s.parts.map((p) => p.token)).toEqual(["--namespace", "-o", "|"]);

    const compose = buildCommandBreakdown({
      answer: "sudo docker compose up -d --build",
      hint_text: "Compose servislerini arka planda derleyip başlat.",
    });

    expect(compose.commandSummary).toContain("konteyner");
    expect(compose.parts.map((p) => p.token)).toEqual(["-d", "--build"]);
  });

  it("caps extracted flag chips at 5 and avoids duplicates", () => {
    const result = buildCommandBreakdown({
      answer: "tar -czvf backup.tar.gz /etc && ls -lah",
      hint_text: "Arşiv oluşturup doğrula.",
    });

    expect(result.parts.length).toBeLessThanOrEqual(5);
    expect(new Set(result.parts.map((p) => p.token)).size).toBe(result.parts.length);
  });
});
