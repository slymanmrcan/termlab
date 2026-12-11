import { normalizeAnswer } from "./quizUtils";

export interface TerminalSimResponse {
  lines: string[];
  clear: boolean;
  recognized: boolean;
}

export const SANDBOX_WELCOME_LINES = [
  "[termlab] Simule terminal hazir. Komut yazip ciktisini aninda gorebilirsin.",
  "[termlab] Ornek: ls -lah, ss -tlnp, df -h, systemctl status nginx, docker ps, git status",
];

function ok(lines: string[], clear = false): TerminalSimResponse {
  return { lines, clear, recognized: true };
}

export function simulateTerminalCommand(command: string): TerminalSimResponse {
  const normalized = normalizeAnswer(command);

  if (!normalized) {
    return ok([]);
  }

  if (normalized === "clear") {
    return ok([], true);
  }

  if (normalized === "help") {
    return ok([
      "Desteklenen ornek komutlar:",
      "  Linux : ls -lah | pwd | id | uname -r | df -h | du -sh /* | ps aux | free -h",
      "  Log   : tail -n 50 -f /var/log/syslog | grep -i error app.log | journalctl -u nginx",
      "  Net   : ss -tlnp | ip -br a | ip route | dig +short example.com | curl -I https://example.com",
      "  DevOps: git status | docker ps | kubectl get pods | psql -l | terraform plan",
    ]);
  }

  // Handle chained commands (&& or ;)
  const chained = command
    .split(/\s*(?:&&|;)\s*/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (chained.length > 1) {
    const results = chained.map((part) => simulateTerminalCommand(part));
    if (results.some((r) => r.recognized)) {
      return ok(results.flatMap((r) => (r.recognized ? r.lines : [`ok: ${chained[0]}`])));
    }
  }

  // Core Linux identity & system
  if (normalized === "pwd") return ok(["/home/ops/workspace"]);
  if (normalized === "whoami") return ok(["ops"]);
  if (normalized === "id" || normalized.startsWith("id ")) {
    return ok(["uid=1000(ops) gid=1000(ops) groups=1000(ops),27(sudo),998(docker)"]);
  }
  if (normalized.startsWith("uname")) return ok(["Linux prod-app-01 6.8.0-58-generic x86_64 GNU/Linux"]);
  if (normalized === "uptime") return ok(["22:55:10 up 42 days, 6:14, 1 user, load average: 0.42, 0.38, 0.31"]);
  if (normalized.startsWith("hostname")) return ok(["prod-app-01 (10.0.14.25)"]);
  if (normalized.startsWith("free")) {
    return ok([
      "               total        used        free      shared  buff/cache   available",
      "Mem:           15Gi       6.4Gi       2.1Gi       312Mi       7.0Gi       8.5Gi",
      "Swap:         2.0Gi       128Mi       1.9Gi",
    ]);
  }

  // Filesystem
  if (normalized.startsWith("ls")) {
    if (normalized.includes("/var/log")) {
      return ok([
        "auth.log  dpkg.log  journal/  kern.log  nginx/  syslog  syslog.1",
      ]);
    }
    return ok([
      "total 32K",
      "drwxr-xr-x 5 ops  ops  4.0K Dec 11 22:10 .",
      "drwxr-xr-x 3 root root 4.0K Nov 02 09:00 ..",
      "-rw-r--r-- 1 ops  ops   220 Nov 02 09:00 .bashrc",
      "-rw-r--r-- 1 ops  ops  1.8K Dec 11 21:40 app.log",
      "drwxr-xr-x 2 ops  ops  4.0K Dec 11 21:55 config",
      "-rwxr-xr-x 1 ops  ops   940 Dec 10 18:12 deploy.sh",
    ]);
  }
  if (normalized.startsWith("cd ")) return ok([`cwd -> ${command.trim().slice(3).trim()}`]);
  if (normalized.startsWith("mkdir")) return ok(["directory created"]);
  if (normalized.startsWith("touch")) return ok(["file timestamp updated / created"]);
  if (normalized.startsWith("cp ") || normalized.startsWith("mv ") || normalized.startsWith("rm ")) {
    return ok(["filesystem operation completed"]);
  }
  if (normalized.startsWith("chmod") || normalized.startsWith("chown")) {
    return ok(["permissions/ownership updated"]);
  }
  if (normalized.startsWith("stat ")) {
    return ok([
      "  File: /etc/passwd",
      "  Size: 2184      Blocks: 8          regular file",
      "Access: (0644/-rw-r--r--)  Uid: (    0/    root)   Gid: (    0/    root)",
    ]);
  }
  if (normalized.startsWith("find ")) {
    return ok([
      "/var/log/nginx/access.log (184M)",
      "/var/log/app/worker.log (142M)",
    ]);
  }
  if (normalized.startsWith("df")) {
    return ok([
      "Filesystem      Size  Used Avail Use% Mounted on",
      "/dev/nvme0n1p2   80G   62G   14G  82% /",
      "/dev/nvme1n1    200G  118G   72G  63% /data",
    ]);
  }
  if (normalized.startsWith("du")) {
    return ok([
      "18G\t/var",
      "9.4G\t/usr",
      "4.1G\t/opt",
      "1.2G\t/home",
    ]);
  }
  if (normalized.startsWith("lsblk")) {
    return ok([
      "NAME        MAJ:MIN RM  SIZE RO TYPE MOUNTPOINTS",
      "nvme0n1     259:0    0   80G  0 disk",
      "└─nvme0n1p2 259:2    0   79G  0 part /",
      "nvme1n1     259:3    0  200G  0 disk /data",
    ]);
  }
  if (normalized.startsWith("mount")) {
    return ok([
      "/dev/nvme0n1p2 on / type ext4 (rw,relatime)",
      "/dev/nvme1n1 on /data type xfs (rw,noatime)",
    ]);
  }
  if (normalized.startsWith("tar ") || normalized.startsWith("rsync ")) {
    return ok([
      "sending/archiving 14 files...",
      "total size is 4.2M  completed cleanly",
    ]);
  }

  // Logs & text processing
  if (normalized.startsWith("tail") || normalized.startsWith("head")) {
    return ok([
      "Dec 11 22:48:11 prod-app-01 api[2031]: [INFO] GET /health 200 3ms",
      "Dec 11 22:48:14 prod-app-01 api[2031]: [WARN] slow query 1420ms",
      "Dec 11 22:48:15 prod-app-01 api[2031]: [ERROR] redis connection timeout",
      "Dec 11 22:48:17 prod-app-01 api[2031]: [INFO] retry succeeded",
    ]);
  }
  if (normalized.startsWith("grep") || normalized.startsWith("rg ") || normalized.startsWith("awk") || normalized.startsWith("sed")) {
    return ok([
      "14: 2026-12-11 22:41:09 [ERROR] redis timeout on pool-2",
      "27: 2026-12-11 22:44:11 [ERROR] auth token expired for worker",
      "39: 2026-12-11 22:48:15 [ERROR] upstream 502 bad gateway",
    ]);
  }
  if (normalized.startsWith("cat ")) {
    if (normalized.includes("resolv.conf")) {
      return ok(["nameserver 1.1.1.1", "nameserver 8.8.8.8", "search prod.internal"]);
    }
    if (normalized.includes("os-release")) {
      return ok(['NAME="Ubuntu"', 'VERSION="24.04.1 LTS (Noble Numbat)"', 'ID=ubuntu']);
    }
    return ok(["# file content preview", "APP_ENV=production", "PORT=8080", "LOG_LEVEL=info"]);
  }
  if (normalized.startsWith("wc ")) {
    return ok(["12843 /var/log/nginx/access.log"]);
  }

  // Processes & systemd
  if (normalized.startsWith("ps ") || normalized === "ps") {
    return ok([
      "USER       PID %CPU %MEM    VSZ   RSS STAT START   COMMAND",
      "www-data  2152 68.4  4.2 842100 68200 R    21:10   node /app/server.js",
      "postgres  1408 11.2 12.1 912400 198400 S   Nov02   postgres: main cluster",
      "root       982  0.3  0.5  56200  8120 S    Nov02   nginx: master process",
    ]);
  }
  if (normalized.startsWith("systemctl") || normalized.startsWith("sudo systemctl")) {
    return ok([
      "● nginx.service - A high performance web server",
      "     Loaded: loaded (/usr/lib/systemd/system/nginx.service; enabled)",
      "     Active: active (running) since Tue 2026-11-02 09:00:12 UTC",
      "   Main PID: 982 (nginx)",
    ]);
  }
  if (normalized.startsWith("journalctl") || normalized.startsWith("sudo journalctl")) {
    return ok([
      "Dec 11 22:40:01 prod-app-01 nginx[982]: Reloaded configuration.",
      "Dec 11 22:48:15 prod-app-01 nginx[982]: upstream timed out (110: Connection timed out)",
    ]);
  }
  if (normalized.startsWith("nginx -t") || normalized.startsWith("sudo nginx -t")) {
    return ok([
      "nginx: the configuration file /etc/nginx/nginx.conf syntax is ok",
      "nginx: configuration file /etc/nginx/nginx.conf test is successful",
    ]);
  }
  if (normalized.startsWith("kill")) {
    return ok(["signal delivered to target process"]);
  }
  if (normalized.startsWith("crontab")) {
    return ok([
      "*/5 * * * * /usr/local/bin/healthcheck.sh",
      "0 2 * * * /usr/local/bin/pg-backup.sh",
    ]);
  }

  // Networking
  if (normalized.startsWith("ss ") || normalized === "ss" || normalized.startsWith("netstat")) {
    return ok([
      "State   Recv-Q Send-Q Local Address:Port  Peer Address:Port Process",
      "LISTEN  0      511    0.0.0.0:80          0.0.0.0:*         users:((\"nginx\",pid=982,fd=6))",
      "LISTEN  0      511    0.0.0.0:443         0.0.0.0:*         users:((\"nginx\",pid=982,fd=7))",
      "LISTEN  0      128    127.0.0.1:5432      0.0.0.0:*         users:((\"postgres\",pid=1408,fd=5))",
    ]);
  }
  if (normalized.startsWith("lsof")) {
    return ok([
      "COMMAND  PID     USER   FD   TYPE DEVICE NODE NAME",
      "nginx    982     root    6u  IPv4  24102 TCP *:http (LISTEN)",
      "node    2152 www-data   18u  IPv4  31884 TCP 127.0.0.1:8080 (LISTEN)",
    ]);
  }
  if (normalized.startsWith("ip ")) {
    if (normalized.includes("route") || normalized === "ip r" || normalized.startsWith("ip r ")) {
      return ok([
        "default via 10.0.14.1 dev eth0 proto dhcp metric 100",
        "10.0.14.0/24 dev eth0 proto kernel scope link src 10.0.14.25",
      ]);
    }
    return ok([
      "lo               UNKNOWN        127.0.0.1/8 ::1/128",
      "eth0             UP             10.0.14.25/24",
      "docker0          UP             172.17.0.1/16",
    ]);
  }
  if (normalized.startsWith("ping")) {
    return ok([
      "PING 8.8.8.8 (8.8.8.8) 56(84) bytes of data.",
      "64 bytes from 8.8.8.8: icmp_seq=1 ttl=117 time=11.4 ms",
      "4 packets transmitted, 4 received, 0% packet loss",
    ]);
  }
  if (normalized.startsWith("dig") || normalized.startsWith("nslookup") || normalized.startsWith("getent")) {
    return ok(["93.184.216.34"]);
  }
  if (normalized.startsWith("curl")) {
    return ok([
      "HTTP/2 200",
      "content-type: text/html; charset=UTF-8",
      "cache-control: max-age=600",
    ]);
  }

  // Git & GitHub CLI
  if (normalized.startsWith("git ")) {
    if (normalized.includes("status")) {
      return ok([
        "On branch main",
        "Your branch is up to date with 'origin/main'.",
        "Changes not staged for commit:",
        "  modified:   src/app.ts",
      ]);
    }
    if (normalized.includes("log")) {
      return ok([
        "a4f92c1 feat: add health check endpoint",
        "7b18e04 fix: handle redis reconnect timeout",
        "3c09d12 chore: update docker compose config",
      ]);
    }
    if (normalized.includes("branch")) {
      return ok(["* main", "  feat/auth-refresh", "  hotfix/nginx-502"]);
    }
    return ok(["[git] operation completed cleanly"]);
  }
  if (normalized.startsWith("gh ")) {
    return ok(["#42  Fix connection pooling  OPEN  feat/pg-pool", "#39  Add metrics exporter   MERGED  feat/metrics"]);
  }

  // Docker, Compose, Swarm, K8s, Helm
  if (normalized.startsWith("docker compose") || normalized.startsWith("docker-compose")) {
    return ok([
      "NAME          IMAGE            STATUS          PORTS",
      "app-api-1     myorg/api:1.4    Up 3 hours      0.0.0.0:8080->8080/tcp",
      "app-db-1      postgres:16      Up 3 hours      5432/tcp",
    ]);
  }
  if (normalized.startsWith("docker ")) {
    if (normalized.includes("ps")) {
      return ok([
        "CONTAINER ID   IMAGE          STATUS        PORTS                    NAMES",
        "c83f1a92d011   nginx:alpine   Up 5 days     0.0.0.0:80->80/tcp       edge-proxy",
        "91ab4c77e204   postgres:16    Up 5 days     127.0.0.1:5432->5432/tcp app-db",
      ]);
    }
    if (normalized.includes("images")) {
      return ok([
        "REPOSITORY   TAG       IMAGE ID       SIZE",
        "nginx        alpine    a1b2c3d4e5f6   42.8MB",
        "postgres     16        f6e5d4c3b2a1   431MB",
      ]);
    }
    return ok(["[docker] command executed successfully"]);
  }
  if (normalized.startsWith("kubectl ")) {
    if (normalized.includes("pod")) {
      return ok([
        "NAME                        READY   STATUS    RESTARTS   AGE",
        "api-deploy-6b9f7c4d-x92lk   1/1     Running   0          4d",
        "worker-5d7c89f9-k18mn       1/1     Running   1          2d",
      ]);
    }
    return ok(["[kubectl] cluster request completed"]);
  }
  if (normalized.startsWith("helm ")) {
    return ok(["NAME      NAMESPACE   REVISION  STATUS    CHART", "ingress   kube-sys    4         deployed  ingress-nginx-4.10.0"]);
  }
  if (normalized.startsWith("terraform ")) {
    return ok(["Plan: 1 to add, 1 to change, 0 to destroy."]);
  }
  if (normalized.startsWith("ansible")) {
    return ok(["prod-app-01 : ok=4  changed=1  unreachable=0  failed=0"]);
  }
  if (normalized.startsWith("psql") || normalized.startsWith("pg_")) {
    return ok([
      "   Name    |  Owner   | Encoding | Size",
      "-----------+----------+----------+-------",
      " app_prod  | postgres | UTF8     | 142 MB",
    ]);
  }
  if (normalized.startsWith("ssh") || normalized.startsWith("scp")) {
    return ok(["[ssh] authenticated with publickey (ed25519)"]);
  }
  if (normalized.startsWith("apt") || normalized.startsWith("sudo apt") || normalized.startsWith("dnf") || normalized.startsWith("yum")) {
    return ok(["Reading package lists... Done", "0 upgraded, 0 newly installed, 0 to remove."]);
  }
  if (normalized.startsWith("useradd") || normalized.startsWith("usermod") || normalized.startsWith("passwd") || normalized.startsWith("sudo user")) {
    return ok(["user account updated"]);
  }

  return {
    lines: [`bash: ${command.trim().split(/\s+/)[0] || "cmd"}: simulatorde tanimli cikti yok (yine de pratik modunda dogrulanir)`],
    clear: false,
    recognized: false,
  };
}
