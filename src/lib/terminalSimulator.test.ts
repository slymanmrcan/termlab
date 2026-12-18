import { describe, expect, it } from "vitest";
import { simulateTerminalCommand } from "./terminalSimulator";

describe("simulateTerminalCommand", () => {
  it("handles empty, clear, help, and unknown commands", () => {
    expect(simulateTerminalCommand("   ")).toEqual({ lines: [], clear: false, recognized: true });
    expect(simulateTerminalCommand("clear")).toEqual({ lines: [], clear: true, recognized: true });

    const help = simulateTerminalCommand("help");
    expect(help.recognized).toBe(true);
    expect(help.lines.join("\n")).toContain("systemctl");

    const unknown = simulateTerminalCommand("nonexistent-cli --foo");
    expect(unknown.recognized).toBe(false);
    expect(unknown.lines[0]).toContain("nonexistent-cli");
  });

  it("reflects target service in systemctl and journalctl (with or without sudo)", () => {
    const status = simulateTerminalCommand("sudo systemctl status postgresql");
    expect(status.recognized).toBe(true);
    expect(status.lines.join("\n")).toContain("postgresql.service");

    const restart = simulateTerminalCommand("systemctl restart redis");
    expect(restart.lines[0]).toContain("redis.service");
    expect(restart.lines[0]).toContain("restart");

    const active = simulateTerminalCommand("systemctl is-active fail2ban");
    expect(active.lines).toEqual(["active"]);

    const logs = simulateTerminalCommand("sudo journalctl -u redis -n 2");
    expect(logs.lines).toHaveLength(2);
    expect(logs.lines[0]).toContain("redis");
  });

  it("reflects paths and limits in cat, ls, tail, and head", () => {
    const nginxConf = simulateTerminalCommand("cat /etc/nginx/nginx.conf");
    expect(nginxConf.lines.join("\n")).toContain("proxy_pass");
    expect(nginxConf.lines[0]).toContain("/etc/nginx/nginx.conf");

    const customCat = simulateTerminalCommand("cat /opt/app/.env");
    expect(customCat.lines[0]).toContain("/opt/app/.env");

    const lsDir = simulateTerminalCommand("ls -la /opt/releases");
    expect(lsDir.lines[0]).toContain("/opt/releases");

    const tail = simulateTerminalCommand("tail -n 2 /var/log/api.log");
    expect(tail.lines).toHaveLength(2);
    expect(tail.lines[0]).toContain("/var/log/api.log");
  });

  it("reflects container, pod, namespace, and branch names in DevOps commands", () => {
    const dLogs = simulateTerminalCommand("docker logs -f billing-api");
    expect(dLogs.lines[0]).toContain("[billing-api]");

    const dInspect = simulateTerminalCommand("docker inspect redis-cache");
    expect(dInspect.lines[0]).toContain("/redis-cache");

    const composeLogs = simulateTerminalCommand("docker compose logs worker");
    expect(composeLogs.lines[0]).toContain("worker-1");

    const kGet = simulateTerminalCommand("kubectl get pods -n production");
    expect(kGet.lines[0]).toContain("production");

    const kDesc = simulateTerminalCommand("kubectl describe pod api-0 -n staging");
    expect(kDesc.lines.join("\n")).toContain("Name:         api-0");
    expect(kDesc.lines.join("\n")).toContain("Namespace:    staging");

    const kLogs = simulateTerminalCommand("kubectl logs worker-123 --namespace=payments");
    expect(kLogs.lines[0]).toContain("[payments/worker-123]");

    const gitSw = simulateTerminalCommand("git checkout -b feat/metrics");
    expect(gitSw.lines[0]).toContain("feat/metrics");
  });

  it("simulates ufw, fail2ban-client, ssh, scp, and psql dynamically", () => {
    const ufwStatus = simulateTerminalCommand("sudo ufw status");
    expect(ufwStatus.lines.join("\n")).toContain("Status: active");

    const ufwAllow = simulateTerminalCommand("sudo ufw allow 8080/tcp");
    expect(ufwAllow.lines[0]).toContain("8080/tcp");

    const f2bJail = simulateTerminalCommand("sudo fail2ban-client status sshd");
    expect(f2bJail.lines[0]).toContain("sshd");

    const sshRes = simulateTerminalCommand("ssh -p 2222 deploy@10.0.0.8");
    expect(sshRes.lines[0]).toContain("deploy@10.0.0.8");

    const scpRes = simulateTerminalCommand("scp backup.sql deploy@10.0.0.8:/tmp");
    expect(scpRes.lines[0]).toContain("backup.sql");
    expect(scpRes.lines[0]).toContain("deploy@10.0.0.8:/tmp");

    const psqlRes = simulateTerminalCommand('psql -U postgres -d billing -c "SELECT 1;"');
    expect(psqlRes.lines[0]).toContain("billing");
  });

  it("supports pipes and chained commands", () => {
    const pipedGrep = simulateTerminalCommand("ss -tlnp | grep 5432");
    expect(pipedGrep.recognized).toBe(true);
    expect(pipedGrep.lines).toHaveLength(1);
    expect(pipedGrep.lines[0]).toContain("5432");

    const pipedWc = simulateTerminalCommand("ps aux | wc -l");
    expect(pipedWc.lines).toEqual(["4"]);

    const chained = simulateTerminalCommand("apt update && apt install fail2ban");
    expect(chained.recognized).toBe(true);
    expect(chained.lines.join("\n")).toContain("fail2ban");
  });

  it("simulates DevOps incident commands with meaningful output", () => {
    expect(simulateTerminalCommand("docker system df").lines.join("\n")).toContain("RECLAIMABLE");
    expect(simulateTerminalCommand("docker image prune -f").lines.join("\n")).toContain("reclaimed space");
    expect(simulateTerminalCommand("docker compose config --services").lines).toContain("api");
    expect(simulateTerminalCommand("helm rollback api-gateway 3 -n prod").lines[0]).toContain("api-gateway");
    expect(simulateTerminalCommand("git reflog -n 10").lines[0]).toContain("HEAD@{0}");
    expect(simulateTerminalCommand("ssh-add -l").lines[0]).toContain("ED25519");
    expect(simulateTerminalCommand("pg_isready -h 127.0.0.1 -p 5432").lines[0]).toContain("accepting connections");
    expect(simulateTerminalCommand("terraform state list").lines.length).toBeGreaterThan(1);
    expect(simulateTerminalCommand("ss -tlnp | grep 8080").lines[0]).toContain("8080");
  });
});
