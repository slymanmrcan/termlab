import { normalizeAnswer } from "./quizUtils";

export interface TerminalSimResponse {
  lines: string[];
  clear: boolean;
  recognized: boolean;
}

export const SANDBOX_WELCOME_LINES = [
  "[termlab] Simüle terminal hazır. Komut yazıp çıktısını anında görebilirsin.",
  "[termlab] Örnek: ls -lah /var/log, systemctl status postgres, docker logs api, kubectl get pods -n prod, ufw status",
];

function ok(lines: string[], clear = false): TerminalSimResponse {
  return { lines, clear, recognized: true };
}

function tokenizeRaw(command: string): string[] {
  return command.trim().match(/"[^"]*"|'[^']*'|[^\s]+/g) ?? [];
}

function unquote(token: string): string {
  if (
    token.length >= 2 &&
    ((token.startsWith('"') && token.endsWith('"')) || (token.startsWith("'") && token.endsWith("'")))
  ) {
    return token.slice(1, -1);
  }
  return token;
}

function stripLeadingSudo(tokens: string[]): string[] {
  if (tokens[0]?.toLowerCase() === "sudo" && tokens.length > 1 && !tokens[1].startsWith("-")) {
    return tokens.slice(1);
  }
  return tokens;
}

function getFlagValue(tokens: string[], flags: string[]): string | undefined {
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    for (const flag of flags) {
      if (tok === flag && i + 1 < tokens.length) {
        return unquote(tokens[i + 1]);
      }
      if (flag.startsWith("--") && tok.startsWith(`${flag}=`)) {
        return unquote(tok.slice(flag.length + 1));
      }
    }
  }
  return undefined;
}

function getPositionalArgs(tokens: string[], valueFlags: Set<string> = new Set()): string[] {
  const args: string[] = [];
  for (let i = 1; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (valueFlags.has(tok)) {
      i += 1;
      continue;
    }
    if (tok.startsWith("-")) {
      continue;
    }
    args.push(unquote(tok));
  }
  return args;
}

function applyPipeStage(lines: string[], stageRaw: string): string[] | null {
  const tokens = stripLeadingSudo(tokenizeRaw(stageRaw));
  const bin = tokens[0]?.toLowerCase() ?? "";

  if (bin === "grep" || bin === "rg") {
    const ignoreCase = tokens.some((t) => t === "-i" || t === "--ignore-case" || /^-[a-zA-Z]*i[a-zA-Z]*$/.test(t));
    const invert = tokens.some((t) => t === "-v" || t === "--invert-match");
    const countOnly = tokens.some((t) => t === "-c" || t === "--count");
    const args = getPositionalArgs(tokens, new Set(["-e", "-f", "-m", "-A", "-B", "-C"]));
    const pattern = args[0] ?? getFlagValue(tokens, ["-e"]) ?? "";
    if (!pattern) return lines;
    const needle = ignoreCase ? pattern.toLowerCase() : pattern;
    const matched = lines.filter((line) => {
      const hay = ignoreCase ? line.toLowerCase() : line;
      const found = hay.includes(needle);
      return invert ? !found : found;
    });
    if (countOnly) return [String(matched.length)];
    return matched.length > 0 ? matched : [`(eşleşme bulunamadı: ${pattern})`];
  }

  if (bin === "wc") {
    if (tokens.includes("-l") || tokens.includes("--lines")) {
      return [String(lines.length)];
    }
    const words = lines.join(" ").trim().split(/\s+/).filter(Boolean).length;
    const bytes = lines.join("\n").length;
    return [`  ${lines.length}  ${words}  ${bytes}`];
  }

  if (bin === "head") {
    const count = Number(getFlagValue(tokens, ["-n", "--lines"]) ?? "10");
    return lines.slice(0, Number.isFinite(count) && count > 0 ? count : 10);
  }

  if (bin === "tail") {
    const count = Number(getFlagValue(tokens, ["-n", "--lines"]) ?? "10");
    const n = Number.isFinite(count) && count > 0 ? count : 10;
    return lines.slice(-n);
  }

  if (bin === "sort") {
    const copy = [...lines].sort();
    return tokens.includes("-r") || tokens.includes("--reverse") ? copy.reverse() : copy;
  }

  if (bin === "uniq") {
    return Array.from(new Set(lines));
  }

  return null;
}

function splitOutsideQuotes(command: string, delimiterPattern: RegExp): string[] {
  const parts: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < command.length; i += 1) {
    const ch = command[i];
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      current += ch;
      continue;
    }

    const rest = command.slice(i);
    const match = rest.match(delimiterPattern);
    if (match && match.index === 0) {
      if (current.trim()) parts.push(current.trim());
      current = "";
      i += match[0].length - 1;
      continue;
    }
    current += ch;
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
}

function simulateSingleCommand(command: string): TerminalSimResponse {
  const normalized = normalizeAnswer(command);
  if (!normalized) return ok([]);

  if (normalized === "clear") return ok([], true);

  if (normalized === "help") {
    return ok([
      "Desteklenen komut aileleri:",
      "  Linux  : ls -lah [dizin] | cat <dosya> | tail -n 5 <log> | grep <desen> <dosya> | df -h | ps aux | free -h",
      "  Server : systemctl status <servis> | journalctl -u <servis> | ufw status | fail2ban-client status [jail] | nginx -t",
      "  Ağ/SSH : ss -tlnp | ip -br a | ping <host> | dig <domain> | curl -I <url> | ssh <user@host>",
      "  DevOps : git checkout -b <dal> | docker logs <konteyner> | kubectl get pods -n <ns> | helm list | terraform plan | ansible",
    ]);
  }

  const rawTokens = tokenizeRaw(command);
  const tokens = stripLeadingSudo(rawTokens);
  const bin = tokens[0]?.toLowerCase() ?? "";
  const sub = tokens[1]?.toLowerCase() ?? "";

  // Core Linux identity & system
  if (bin === "pwd") return ok(["/home/ops/workspace"]);
  if (bin === "whoami") return ok(["ops"]);
  if (bin === "id") {
    const user = getPositionalArgs(tokens)[0] ?? "ops";
    return ok([`uid=1000(${user}) gid=1000(${user}) groups=1000(${user}),27(sudo),998(docker)`]);
  }
  if (bin === "uname") return ok(["Linux prod-app-01 6.8.0-58-generic x86_64 GNU/Linux"]);
  if (bin === "uptime") return ok(["22:55:10 up 42 days, 6:14, 1 user, load average: 0.42, 0.38, 0.31"]);
  if (bin === "hostname") return ok(["prod-app-01 (10.0.14.25)"]);
  if (bin === "free") {
    return ok([
      "               total        used        free      shared  buff/cache   available",
      "Mem:           15Gi       6.4Gi       2.1Gi       312Mi       7.0Gi       8.5Gi",
      "Swap:         2.0Gi       128Mi       1.9Gi",
    ]);
  }

  // Filesystem
  if (bin === "ls") {
    const targetDir = getPositionalArgs(tokens)[0];
    if (targetDir?.includes("/var/log")) {
      return ok(["auth.log  dpkg.log  journal/  kern.log  nginx/  syslog  syslog.1"]);
    }
    if (targetDir?.includes("/etc/nginx")) {
      return ok(["conf.d/  mime.types  nginx.conf  sites-available/  sites-enabled/"]);
    }
    if (targetDir?.includes(".ssh")) {
      return ok([
        "drwx------ 2 ops ops 4.0K Dec 18 02:10 .",
        "-rw-r--r-- 1 ops ops  512 Dec 10 09:00 authorized_keys",
        "-rw------- 1 ops ops  419 Nov 18 14:22 id_ed25519",
        "-rw-r--r-- 1 ops ops   98 Nov 18 14:22 id_ed25519.pub",
        "-rw-r--r-- 1 ops ops 1.2K Dec 17 21:04 known_hosts",
      ]);
    }
    if (targetDir?.includes("/etc")) {
      return ok(["fstab  hosts  nginx/  os-release  passwd  resolv.conf  ssh/  systemd/"]);
    }
    if (targetDir) {
      return ok([
        `${targetDir}:`,
        "drwxr-xr-x 3 ops ops 4.0K Dec 18 02:10 .",
        "-rw-r--r-- 1 ops ops 1.4K Dec 18 01:45 config.yaml",
        "-rw-r--r-- 1 ops ops 8.2K Dec 18 02:05 service.log",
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
  if (bin === "cd") return ok([`cwd -> ${getPositionalArgs(tokens)[0] ?? "~"}`]);
  if (bin === "mkdir") {
    const target = getPositionalArgs(tokens).at(-1);
    return ok([target ? `directory created: ${target}` : "directory created"]);
  }
  if (bin === "touch") {
    const target = getPositionalArgs(tokens)[0];
    return ok([target ? `file updated / created: ${target}` : "file timestamp updated / created"]);
  }
  if (bin === "cp" || bin === "mv" || bin === "rm" || bin === "ln") {
    const args = getPositionalArgs(tokens);
    if (bin === "ln" && args.length >= 2) return ok([`symlink created: ${args[1]} -> ${args[0]}`]);
    if (args.length >= 2) return ok([`${bin}: ${args[0]} -> ${args[1]} completed`]);
    if (args.length === 1) return ok([`${bin}: ${args[0]} completed`]);
    return ok(["filesystem operation completed"]);
  }
  if (bin === "chmod" || bin === "chown") {
    const args = getPositionalArgs(tokens);
    if (args.length >= 2) return ok([`${bin}: ${args[1]} updated (${args[0]})`]);
    return ok(["permissions/ownership updated"]);
  }
  if (bin === "stat") {
    const target = getPositionalArgs(tokens)[0] ?? "/etc/passwd";
    return ok([
      `  File: ${target}`,
      "  Size: 2184      Blocks: 8          regular file",
      "Access: (0644/-rw-r--r--)  Uid: (    0/    root)   Gid: (    0/    root)",
    ]);
  }
  if (bin === "find") {
    const root = getPositionalArgs(tokens, new Set(["-name", "-iname", "-type", "-size", "-mtime", "-maxdepth", "-user", "-perm"]))[0] ?? "/var/log";
    const nameFilter = getFlagValue(tokens, ["-name", "-iname"]);
    if (nameFilter) {
      return ok([`${root.replace(/\/$/, "")}/${nameFilter.replace(/\*/g, "app")}`]);
    }
    return ok([`${root.replace(/\/$/, "")}/nginx/access.log (184M)`, `${root.replace(/\/$/, "")}/app/worker.log (142M)`]);
  }
  if (bin === "df") {
    return ok([
      "Filesystem      Size  Used Avail Use% Mounted on",
      "/dev/nvme0n1p2   80G   62G   14G  82% /",
      "/dev/nvme1n1    200G  118G   72G  63% /data",
    ]);
  }
  if (bin === "du") {
    const target = getPositionalArgs(tokens, new Set(["-d", "--max-depth"]))[0];
    if (target) {
      return ok([`1.8G\t${target}`]);
    }
    return ok(["18G\t/var", "9.4G\t/usr", "4.1G\t/opt", "1.2G\t/home"]);
  }
  if (bin === "lsblk") {
    return ok([
      "NAME        MAJ:MIN RM  SIZE RO TYPE MOUNTPOINTS",
      "nvme0n1     259:0    0   80G  0 disk",
      "└─nvme0n1p2 259:2    0   79G  0 part /",
      "nvme1n1     259:3    0  200G  0 disk /data",
    ]);
  }
  if (bin === "mount" || bin === "umount") {
    return ok([
      "/dev/nvme0n1p2 on / type ext4 (rw,relatime)",
      "/dev/nvme1n1 on /data type xfs (rw,noatime)",
    ]);
  }
  if (bin === "tar" || bin === "rsync") {
    const args = getPositionalArgs(tokens);
    const target = args[0] ?? "archive.tar.gz";
    return ok([`${bin}: processing ${target} (14 files)...`, "total size is 4.2M  completed cleanly"]);
  }

  // Logs & text processing
  if (bin === "tail" || bin === "head") {
    const lineCount = Number(getFlagValue(tokens, ["-n", "--lines"]) ?? "4");
    const args = getPositionalArgs(tokens, new Set(["-n", "--lines"]));
    const file = args[0] ?? "/var/log/syslog";
    const sample = [
      `Dec 18 02:48:11 prod-app-01 [${file}] [INFO] GET /health 200 3ms`,
      `Dec 18 02:48:14 prod-app-01 [${file}] [WARN] slow query 1420ms`,
      `Dec 18 02:48:15 prod-app-01 [${file}] [ERROR] redis connection timeout`,
      `Dec 18 02:48:17 prod-app-01 [${file}] [INFO] retry succeeded`,
    ];
    const limit = Number.isFinite(lineCount) && lineCount > 0 ? Math.min(lineCount, sample.length) : sample.length;
    return ok(bin === "head" ? sample.slice(0, limit) : sample.slice(-limit));
  }
  if (bin === "grep" || bin === "rg" || bin === "awk" || bin === "sed") {
    const args = getPositionalArgs(tokens, new Set(["-e", "-f", "-m", "-A", "-B", "-C"]));
    const pattern = args[0] ?? "ERROR";
    const file = args[1] ?? "app.log";
    if (bin === "grep" || bin === "rg") {
      return ok([
        `${file}:14: 2026-12-18 02:41:09 match -> ${pattern} (pool-2)`,
        `${file}:27: 2026-12-18 02:44:11 match -> ${pattern} (worker-1)`,
        `${file}:39: 2026-12-18 02:48:15 match -> ${pattern} (upstream)`,
      ]);
    }
    return ok([
      "14: 2026-12-18 02:41:09 [ERROR] redis timeout on pool-2",
      "27: 2026-12-18 02:44:11 [ERROR] auth token expired for worker",
      "39: 2026-12-18 02:48:15 [ERROR] upstream 502 bad gateway",
    ]);
  }
  if (bin === "cat" || bin === "less") {
    const file = getPositionalArgs(tokens)[0] ?? "app.env";
    const lowerFile = file.toLowerCase();
    if (lowerFile.includes("resolv.conf")) {
      return ok(["nameserver 1.1.1.1", "nameserver 8.8.8.8", "search prod.internal"]);
    }
    if (lowerFile.includes("os-release")) {
      return ok(['NAME="Ubuntu"', 'VERSION="24.04.1 LTS (Noble Numbat)"', "ID=ubuntu"]);
    }
    if (lowerFile.includes("hosts")) {
      return ok(["127.0.0.1 localhost", "10.0.14.25 prod-app-01 prod-app-01.internal"]);
    }
    if (lowerFile.includes("nginx.conf") || lowerFile.includes("sites-")) {
      return ok([
        `# ${file}`,
        "server {",
        "    listen 443 ssl http2;",
        "    server_name app.example.com;",
        "    location / { proxy_pass http://127.0.0.1:8080; }",
        "}",
      ]);
    }
    if (lowerFile.includes("fstab")) {
      return ok(["UUID=a1b2-c3d4 / ext4 errors=remount-ro 0 1", "UUID=e5f6-7890 /data xfs defaults,noatime 0 2"]);
    }
    if (lowerFile.includes("passwd")) {
      return ok(["root:x:0:0:root:/root:/bin/bash", "ops:x:1000:1000:Ops:/home/ops:/bin/bash", "www-data:x:33:33::/var/www:/usr/sbin/nologin"]);
    }
    return ok([`# ${file}`, "APP_ENV=production", "PORT=8080", "LOG_LEVEL=info"]);
  }
  if (bin === "wc") {
    const file = getPositionalArgs(tokens)[0] ?? "/var/log/nginx/access.log";
    return ok([`12843 ${file}`]);
  }

  // Processes & systemd
  if (bin === "ps") {
    return ok([
      "USER       PID %CPU %MEM    VSZ   RSS STAT START   COMMAND",
      "www-data  2152 68.4  4.2 842100 68200 R    21:10   node /app/server.js",
      "postgres  1408 11.2 12.1 912400 198400 S   Nov02   postgres: main cluster",
      "root       982  0.3  0.5  56200  8120 S    Nov02   nginx: master process",
    ]);
  }
  if (bin === "systemctl") {
    const args = getPositionalArgs(tokens);
    const action = args[0] ?? "status";
    const rawUnit = args[1] ?? "nginx";
    const unit = rawUnit.endsWith(".service") ? rawUnit : `${rawUnit}.service`;
    const shortName = rawUnit.replace(/\.service$/, "");

    if (action === "is-active") return ok(["active"]);
    if (action === "is-enabled") return ok(["enabled"]);
    if (action === "daemon-reload") return ok(["[systemd] daemon configuration reloaded"]);
    if (action === "list-units" || tokens.includes("--failed")) {
      return ok([
        "UNIT                LOAD   ACTIVE SUB     DESCRIPTION",
        "nginx.service       loaded active running A high performance web server",
        "postgresql.service  loaded active running PostgreSQL RDBMS",
        "ssh.service         loaded active running OpenBSD Secure Shell server",
      ]);
    }
    if (action === "start" || action === "restart" || action === "reload" || action === "stop") {
      return ok([`[systemd] ${unit}: ${action} completed cleanly`]);
    }
    if (action === "enable") {
      return ok([`Created symlink /etc/systemd/system/multi-user.target.wants/${unit} -> /usr/lib/systemd/system/${unit}.`]);
    }
    if (action === "disable") {
      return ok([`Removed "/etc/systemd/system/multi-user.target.wants/${unit}".`]);
    }
    return ok([
      `● ${unit} - Managed system service (${shortName})`,
      `     Loaded: loaded (/usr/lib/systemd/system/${unit}; enabled)`,
      "     Active: active (running) since Tue 2026-11-02 09:00:12 UTC",
      `   Main PID: 1408 (${shortName})`,
    ]);
  }
  if (bin === "journalctl") {
    const unit = getFlagValue(tokens, ["-u", "--unit"]) ?? "nginx";
    const lineCount = Number(getFlagValue(tokens, ["-n", "--lines"]) ?? "3");
    const logs = [
      `Dec 18 02:40:01 prod-app-01 ${unit}[1408]: Reloaded configuration.`,
      `Dec 18 02:45:12 prod-app-01 ${unit}[1408]: Health check passed (200 OK).`,
      `Dec 18 02:48:15 prod-app-01 ${unit}[1408]: upstream connection timeout warning`,
    ];
    const limit = Number.isFinite(lineCount) && lineCount > 0 ? Math.min(lineCount, logs.length) : logs.length;
    return ok(logs.slice(-limit));
  }
  if (bin === "nginx") {
    if (tokens.includes("-t")) {
      return ok([
        "nginx: the configuration file /etc/nginx/nginx.conf syntax is ok",
        "nginx: configuration file /etc/nginx/nginx.conf test is successful",
      ]);
    }
    return ok(["[nginx] command executed cleanly"]);
  }
  if (bin === "kill" || bin === "pkill" || bin === "killall") {
    const target = getPositionalArgs(tokens).at(-1) ?? "target";
    return ok([`signal delivered to ${target}`]);
  }
  if (bin === "crontab") {
    return ok(["*/5 * * * * /usr/local/bin/healthcheck.sh", "0 2 * * * /usr/local/bin/pg-backup.sh"]);
  }

  // Firewall & server security
  if (bin === "ufw") {
    const args = getPositionalArgs(tokens);
    const action = args[0] ?? "status";
    if (action === "status") {
      return ok([
        "Status: active",
        "",
        "To                         Action      From",
        "--                         ------      ----",
        "22/tcp                     ALLOW       Anywhere",
        "80/tcp                     ALLOW       Anywhere",
        "443/tcp                    ALLOW       Anywhere",
      ]);
    }
    if (action === "allow" || action === "deny" || action === "delete" || action === "limit") {
      const rule = args.slice(1).join(" ") || "rule";
      return ok([`Rule updated (${action}): ${rule}`]);
    }
    return ok([`Firewall ${action} completed`]);
  }
  if (bin === "fail2ban-client") {
    const args = getPositionalArgs(tokens);
    if (args[0] === "status" && args[1]) {
      const jail = args[1];
      return ok([
        `Status for the jail: ${jail}`,
        "|- Filter",
        "|  |- Currently failed: 3",
        "|  `- Total failed:     42",
        "`- Actions",
        "   |- Currently banned: 2",
        "   `- Banned IP list:   203.0.113.19 198.51.100.77",
      ]);
    }
    if (args[0] === "set" && args.length >= 3) {
      return ok([`[fail2ban] jail ${args[1]}: ${args.slice(2).join(" ")} applied`]);
    }
    return ok([
      "Status",
      "|- Number of jail:      2",
      "`- Jail list:   nginx-http-auth, sshd",
    ]);
  }
  if (bin === "iptables" || bin === "nft") {
    return ok([
      "Chain INPUT (policy DROP)",
      "ACCEPT     tcp  --  0.0.0.0/0   0.0.0.0/0   tcp dpt:22",
      "ACCEPT     tcp  --  0.0.0.0/0   0.0.0.0/0   tcp dpt:443",
    ]);
  }
  if (bin === "certbot") {
    return ok(["Certificate Name: app.example.com", "  Expiry Date: 2027-03-10 (VALID: 82 days)"]);
  }

  // Networking
  if (bin === "ss" || bin === "netstat") {
    return ok([
      "State   Recv-Q Send-Q Local Address:Port  Peer Address:Port Process",
      'LISTEN  0      511    0.0.0.0:80          0.0.0.0:*         users:(("nginx",pid=982,fd=6))',
      'LISTEN  0      511    0.0.0.0:443         0.0.0.0:*         users:(("nginx",pid=982,fd=7))',
      'LISTEN  0      128    127.0.0.1:8080      0.0.0.0:*         users:(("node",pid=2152,fd=18))',
      'LISTEN  0      128    127.0.0.1:5432      0.0.0.0:*         users:(("postgres",pid=1408,fd=5))',
    ]);
  }
  if (bin === "lsof") {
    return ok([
      "COMMAND  PID     USER   FD   TYPE DEVICE NODE NAME",
      "nginx    982     root    6u  IPv4  24102 TCP *:http (LISTEN)",
      "node    2152 www-data   18u  IPv4  31884 TCP 127.0.0.1:8080 (LISTEN)",
    ]);
  }
  if (bin === "ip") {
    if (normalized.includes("route") || sub === "r") {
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
  if (bin === "ping") {
    const host = getPositionalArgs(tokens, new Set(["-c", "-i", "-W", "-t"]))[0] ?? "8.8.8.8";
    return ok([
      `PING ${host} (${host}) 56(84) bytes of data.`,
      `64 bytes from ${host}: icmp_seq=1 ttl=117 time=11.4 ms`,
      "4 packets transmitted, 4 received, 0% packet loss",
    ]);
  }
  if (bin === "dig" || bin === "nslookup" || bin === "host") {
    const domain = getPositionalArgs(tokens).find((arg) => !arg.startsWith("+") && !arg.startsWith("@")) ?? "example.com";
    if (tokens.includes("+short")) return ok(["93.184.216.34"]);
    return ok([`${domain}.   300   IN   A   93.184.216.34`]);
  }
  if (bin === "getent") {
    const args = getPositionalArgs(tokens);
    if (args[0] === "passwd" && args[1]) return ok([`${args[1]}:x:1001:1001::/home/${args[1]}:/bin/bash`]);
    if (args[0] === "group" && args[1]) return ok([`${args[1]}:x:998:ops`]);
    return ok(["93.184.216.34   example.com"]);
  }
  if (bin === "curl") {
    const url = getPositionalArgs(tokens, new Set(["-X", "--request", "-H", "--header", "-d", "--data", "-o", "--output", "-u"]))[0] ?? "https://example.com";
    return ok([
      `# ${url}`,
      "HTTP/2 200",
      "content-type: application/json; charset=UTF-8",
      "cache-control: max-age=600",
    ]);
  }

  // Git & GitHub CLI
  if (bin === "git") {
    if (sub === "status") {
      return ok([
        "On branch main",
        "Your branch is up to date with 'origin/main'.",
        "Changes not staged for commit:",
        "  modified:   src/app.ts",
      ]);
    }
    if (sub === "log") {
      return ok([
        "a4f92c1 feat: add health check endpoint",
        "7b18e04 fix: handle redis reconnect timeout",
        "3c09d12 chore: update docker compose config",
      ]);
    }
    if (sub === "reflog") {
      return ok([
        "a4f92c1 HEAD@{0}: merge feat/experimental: Merge made by the 'ort' strategy.",
        "7b18e04 HEAD@{1}: checkout: moving from feat/experimental to main",
        "3c09d12 HEAD@{2}: commit: chore: update docker compose config",
      ]);
    }
    if (sub === "revert") {
      const target = getPositionalArgs(tokens, new Set(["-m", "--mainline"])).slice(1)[0] ?? "HEAD";
      return ok([`[main c82a10f] Revert "${target}"`, " 2 files changed, 4 insertions(+), 19 deletions(-)"]);
    }
    if (sub === "stash") {
      const action = tokens[2]?.toLowerCase() ?? "push";
      if (action === "list") return ok(["stash@{0}: WIP on main: a4f92c1 feat: add health check endpoint"]);
      return ok([`[git stash] ${action} completed cleanly`]);
    }
    if (sub === "checkout" || sub === "switch") {
      const isNew = tokens.includes("-b") || tokens.includes("-c");
      const branch = getPositionalArgs(tokens).slice(1)[0] ?? "main";
      return ok([isNew ? `Switched to a new branch '${branch}'` : `Switched to branch '${branch}'`]);
    }
    if (sub === "branch") {
      const args = getPositionalArgs(tokens).slice(1);
      if ((tokens.includes("-d") || tokens.includes("-D") || tokens.includes("--delete")) && args[0]) {
        return ok([`Deleted branch ${args[0]} (was a4f92c1).`]);
      }
      if (args[0]) {
        return ok([`Created branch '${args[0]}' at HEAD.`]);
      }
      return ok(["* main", "  feat/auth-refresh", "  hotfix/nginx-502"]);
    }
    if (sub === "commit") {
      const msg = getFlagValue(tokens, ["-m", "--message"]) ?? "update";
      return ok([`[main 8e31c4a] ${msg}`, " 1 file changed, 12 insertions(+), 3 deletions(-)"]);
    }
    if (sub === "push" || sub === "pull" || sub === "fetch") {
      const remote = getPositionalArgs(tokens).slice(1).join(" ") || "origin main";
      return ok([`[git] ${sub} ${remote} completed cleanly`]);
    }
    return ok([`[git] ${sub || "operation"} completed cleanly`]);
  }
  if (bin === "gh") {
    return ok(["#42  Fix connection pooling  OPEN  feat/pg-pool", "#39  Add metrics exporter   MERGED  feat/metrics"]);
  }

  // Docker, Compose, Swarm, K8s, Helm
  if (bin === "docker-compose" || (bin === "docker" && sub === "compose")) {
    const composeArgs = getPositionalArgs(tokens, new Set(["-f", "--file", "-p", "--project-name"]));
    const composeSub = bin === "docker-compose" ? composeArgs[0] : composeArgs[1];
    const svc = bin === "docker-compose" ? composeArgs[1] : composeArgs[2];

    if (composeSub === "logs") {
      const name = svc ?? "api";
      return ok([
        `${name}-1  | 2026-12-18T02:44:10Z INFO server listening on :8080`,
        `${name}-1  | 2026-12-18T02:45:02Z INFO connected to postgres`,
      ]);
    }
    if (composeSub === "config") {
      if (tokens.includes("--services")) {
        return ok(["api", "worker", "postgres", "redis"]);
      }
      return ok(["name: app-stack", "services: api, worker, postgres, redis (config valid)"]);
    }
    if (composeSub === "up" || composeSub === "down" || composeSub === "restart") {
      return ok([`[+] ${composeSub} ${svc ?? "stack"} completed cleanly`]);
    }
    return ok([
      "NAME          IMAGE            STATUS          PORTS",
      "app-api-1     myorg/api:1.4    Up 3 hours      0.0.0.0:8080->8080/tcp",
      "app-db-1      postgres:16      Up 3 hours      5432/tcp",
    ]);
  }
  if (bin === "docker") {
    if (sub === "system") {
      if (tokens[2]?.toLowerCase() === "df") {
        return ok([
          "TYPE            TOTAL     ACTIVE    SIZE      RECLAIMABLE",
          "Images          14        4         6.82GB    4.91GB (72%)",
          "Containers      9         3         1.45GB    1.12GB (77%)",
          "Local Volumes   6         4         3.20GB    640MB (20%)",
          "Build Cache     42        0         5.10GB    5.10GB (100%)",
        ]);
      }
      return ok(["Deleted unused Docker objects. Total reclaimed space: 6.03GB"]);
    }
    if (sub === "image" && tokens[2]?.toLowerCase() === "prune") {
      return ok([
        "Deleted Images:",
        "deleted: sha256:9f82c1d4a7e3...",
        "Total reclaimed space: 4.91GB",
      ]);
    }
    if (sub === "ps") {
      return ok([
        "CONTAINER ID   IMAGE          STATUS        PORTS                    NAMES",
        "c83f1a92d011   nginx:alpine   Up 5 days     0.0.0.0:80->80/tcp       edge-proxy",
        "91ab4c77e204   postgres:16    Up 5 days     127.0.0.1:5432->5432/tcp app-db",
      ]);
    }
    if (sub === "images") {
      return ok([
        "REPOSITORY   TAG       IMAGE ID       SIZE",
        "nginx        alpine    a1b2c3d4e5f6   42.8MB",
        "postgres     16        f6e5d4c3b2a1   431MB",
      ]);
    }
    if (sub === "logs") {
      const container = getPositionalArgs(tokens, new Set(["--tail", "--since", "-n"])).slice(1)[0] ?? "app";
      return ok([
        `[${container}] 2026-12-18T02:41:02Z INFO worker started`,
        `[${container}] 2026-12-18T02:42:19Z INFO healthcheck OK`,
      ]);
    }
    if (sub === "inspect") {
      const target = getPositionalArgs(tokens, new Set(["-f", "--format"])).slice(1)[0] ?? "edge-proxy";
      return ok([`[{ "Name": "/${target}", "State": { "Status": "running", "RestartCount": 0 } }]`]);
    }
    if (sub === "exec") {
      const args = getPositionalArgs(tokens, new Set(["-u", "--user", "-w", "--workdir", "-e", "--env"])).slice(1);
      const container = args[0] ?? "app";
      const innerCmd = args.slice(1).join(" ") || "sh";
      return ok([`[docker exec -> ${container}] ${innerCmd} completed cleanly`]);
    }
    if (sub === "start" || sub === "stop" || sub === "restart" || sub === "rm") {
      const target = getPositionalArgs(tokens).slice(1)[0] ?? "container";
      return ok([target]);
    }
    if (sub === "service") {
      return ok([
        "ID             NAME       MODE         REPLICAS   IMAGE",
        "k9a2m1x8p4q1   web-api    replicated   3/3        myorg/api:1.4",
      ]);
    }
    return ok([`[docker] ${sub || "command"} executed successfully`]);
  }
  if (bin === "kubectl") {
    const ns = getFlagValue(tokens, ["-n", "--namespace"]) ?? "default";
    const allNs = tokens.includes("-A") || tokens.includes("--all-namespaces");
    const args = getPositionalArgs(tokens, new Set(["-n", "--namespace", "-o", "--output", "-l", "--selector", "-f", "--filename", "-c", "--container", "--tail"]));
    const action = args[0] ?? "get";
    const resource = args[1] ?? "pods";
    const name = args[2];

    if (action === "get") {
      if (resource.startsWith("pod")) {
        const prefix = allNs ? "NAMESPACE   " : "";
        const nsCol = allNs ? `${ns.padEnd(12)}` : "";
        return ok([
          `# namespace: ${allNs ? "all" : ns}`,
          `${prefix}NAME                        READY   STATUS    RESTARTS   AGE`,
          `${nsCol}api-deploy-6b9f7c4d-x92lk   1/1     Running   0          4d`,
          `${nsCol}worker-5d7c89f9-k18mn       1/1     Running   1          2d`,
        ]);
      }
      if (resource.startsWith("deploy")) {
        return ok([
          `# namespace: ${ns}`,
          "NAME         READY   UP-TO-DATE   AVAILABLE   AGE",
          "api-deploy   2/2     2            2           12d",
        ]);
      }
      if (resource.startsWith("svc") || resource.startsWith("service")) {
        return ok([
          `# namespace: ${ns}`,
          "NAME      TYPE        CLUSTER-IP     PORT(S)    AGE",
          "api-svc   ClusterIP   10.96.14.22    8080/TCP   12d",
        ]);
      }
      if (resource.startsWith("node")) {
        return ok([
          "NAME          STATUS   ROLES           AGE   VERSION",
          "k8s-node-01   Ready    control-plane   45d   v1.31.2",
          "k8s-node-02   Ready    <none>          45d   v1.31.2",
        ]);
      }
      return ok([`[kubectl] listed ${resource} in namespace ${ns}`]);
    }
    if (action === "describe") {
      const targetName = name ?? resource;
      return ok([
        `Name:         ${targetName}`,
        `Namespace:    ${ns}`,
        "Status:       Running",
        "Events:       Normal  Started  2m ago  kubelet  Started container app",
      ]);
    }
    if (action === "logs") {
      const pod = resource;
      return ok([
        `[${ns}/${pod}] 2026-12-18T02:45:01Z INFO ready to accept traffic`,
        `[${ns}/${pod}] 2026-12-18T02:46:12Z INFO GET /healthz 200`,
      ]);
    }
    if (action === "rollout") {
      const target = name ?? "deployment/api";
      return ok([`[kubectl] rollout ${resource} for ${target} (ns: ${ns}) succeeded`]);
    }
    if (action === "apply" || action === "delete") {
      const manifest = getFlagValue(tokens, ["-f", "--filename"]) ?? name ?? resource;
      return ok([`[kubectl] ${action} applied for ${manifest} (ns: ${ns})`]);
    }
    return ok([`[kubectl] ${action} completed (ns: ${ns})`]);
  }
  if (bin === "helm") {
    const ns = getFlagValue(tokens, ["-n", "--namespace"]) ?? "default";
    const args = getPositionalArgs(tokens, new Set(["-n", "--namespace", "-f", "--values", "--set"]));
    const action = args[0] ?? "list";
    const release = args[1] ?? "api-gateway";
    const rev = args[2] ?? "3";

    if (action === "history") {
      return ok([
        "REVISION\tUPDATED                 \tSTATUS    \tCHART            \tDESCRIPTION",
        "2       \t2026-12-10 11:20:00 UTC \tsuperseded\tapi-gateway-1.4.0\tUpgrade complete",
        "3       \t2026-12-15 09:45:12 UTC \tsuperseded\tapi-gateway-1.4.2\tUpgrade complete",
        "4       \t2026-12-18 02:35:04 UTC \tdeployed  \tapi-gateway-1.5.0\tUpgrade complete",
      ]);
    }
    if (action === "status") {
      return ok([
        `NAME: ${release}`,
        `NAMESPACE: ${ns}`,
        "STATUS: deployed",
        "REVISION: 4",
      ]);
    }
    if (action === "rollback") {
      return ok([`Rollback was a success! Happy Helming! (${release} -> revision ${rev}, ns: ${ns})`]);
    }
    return ok([
      "NAME         NAMESPACE   REVISION  STATUS    CHART",
      `api-gateway  ${ns.padEnd(11)} 4         deployed  api-gateway-1.5.0`,
      "ingress      kube-sys    4         deployed  ingress-nginx-4.10.0",
    ]);
  }
  if (bin === "terraform") {
    if (sub === "apply") return ok(["Apply complete! Resources: 1 added, 1 changed, 0 destroyed."]);
    if (sub === "init") return ok(["Terraform has been successfully initialized!"]);
    if (sub === "validate") return ok(["Success! The configuration is valid."]);
    if (sub === "state") {
      return ok([
        "aws_instance.prod_app",
        "aws_security_group.app_sg",
        "aws_db_instance.postgres_main",
      ]);
    }
    if (sub === "plan" && tokens.includes("-refresh-only")) {
      return ok([
        "Note: Objects have changed outside of Terraform (aws_security_group.app_sg).",
        "No infrastructure changes will be applied; refresh-only plan complete.",
      ]);
    }
    return ok(["Plan: 1 to add, 1 to change, 0 to destroy."]);
  }
  if (bin === "ansible" || bin === "ansible-playbook") {
    const playbook = getPositionalArgs(tokens, new Set(["-i", "--inventory", "-u", "--user", "-l", "--limit", "-t", "--tags"]))[0] ?? "site.yml";
    return ok([`PLAY [${playbook}]`, "prod-app-01 : ok=4  changed=1  unreachable=0  failed=0"]);
  }
  if (bin === "psql" || bin.startsWith("pg_")) {
    if (bin === "pg_isready") {
      const host = getFlagValue(tokens, ["-h", "--host"]) ?? "127.0.0.1";
      const port = getFlagValue(tokens, ["-p", "--port"]) ?? "5432";
      return ok([`${host}:${port} - accepting connections`]);
    }
    const db = getFlagValue(tokens, ["-d", "--dbname"]) ?? "app_prod";
    const sql = getFlagValue(tokens, ["-c", "--command"]);
    if (sql) {
      const lowerSql = sql.toLowerCase();
      if (lowerSql.includes("pg_stat_activity")) {
        return ok([
          `# db: ${db}`,
          " pid  | state  | wait_event_type | query",
          "------+--------+-----------------+-----------------------------------------------",
          " 4182 | active | Lock            | UPDATE orders SET status='paid' WHERE id=9912",
          " 4209 | active | Client          | SELECT * FROM payments ORDER BY created_at DESC",
        ]);
      }
      if (lowerSql.includes("pg_terminate_backend") || lowerSql.includes("pg_cancel_backend")) {
        return ok([`# db: ${db}`, " pg_terminate_backend", "----------------------", " t", "(1 row)"]);
      }
      return ok([`# db: ${db}`, " query_result", "--------------", " ok (1 row)"]);
    }
    return ok([
      "   Name    |  Owner   | Encoding | Size",
      "-----------+----------+----------+-------",
      ` ${db.padEnd(9)} | postgres | UTF8     | 142 MB`,
    ]);
  }
  if (bin === "ssh-add") {
    return ok(["256 SHA256:kL9xQ2mV8pR1tY4wZ7bN0cD5fG6hJ3sA1eU8iO9qW0 ops@prod-workstation (ED25519)"]);
  }
  if (bin === "ssh" || bin === "scp" || bin === "ssh-keygen") {
    if (bin === "ssh-keygen") {
      return ok(["Generating public/private ed25519 key pair.", "Your identification has been saved in ~/.ssh/id_ed25519"]);
    }
    const args = getPositionalArgs(tokens, new Set(["-p", "-P", "-i", "-L", "-R", "-D", "-o", "-J"]));
    if (bin === "scp" && args.length >= 2) {
      return ok([`[scp] ${args[0]} -> ${args[1]} 100%  4.2MB/s  00:01`]);
    }
    const target = args[0] ?? "prod-app-01";
    return ok([`[ssh] connected to ${target} (authenticated with publickey ed25519)`]);
  }
  if (bin === "apt" || bin === "apt-get" || bin === "dnf" || bin === "yum") {
    const args = getPositionalArgs(tokens);
    const pkg = args[1];
    if (pkg) return ok([`Reading package lists... Done`, `${pkg}: ${args[0]} completed cleanly.`]);
    return ok(["Reading package lists... Done", "0 upgraded, 0 newly installed, 0 to remove."]);
  }
  if (bin === "useradd" || bin === "usermod" || bin === "userdel" || bin === "passwd" || bin === "groupadd") {
    const target = getPositionalArgs(tokens, new Set(["-G", "-g", "-s", "-d", "-m", "-c"])).at(-1);
    return ok([target ? `${bin}: account '${target}' updated` : "user account updated"]);
  }

  return {
    lines: [`bash: ${bin || "cmd"}: simülatörde tanımlı çıktı yok (yine de pratik modunda doğrulanır)`],
    clear: false,
    recognized: false,
  };
}

export function simulateTerminalCommand(command: string): TerminalSimResponse {
  const trimmed = command.trim();
  if (!trimmed) return ok([]);

  // Handle chained commands (&& or ;) outside quotes
  const chained = splitOutsideQuotes(trimmed, /\s*(?:&&|;)\s*/);
  if (chained.length > 1) {
    const results = chained.map((part) => simulateTerminalCommand(part));
    if (results.some((r) => r.recognized)) {
      return ok(results.flatMap((r, idx) => (r.recognized ? r.lines : [`ok: ${chained[idx]}`])));
    }
  }

  // Handle piped commands (|) outside quotes
  const piped = splitOutsideQuotes(trimmed, /\s*\|\s*/);
  if (piped.length > 1) {
    const first = simulateSingleCommand(piped[0]);
    if (first.recognized) {
      let currentLines = first.lines;
      for (const stage of piped.slice(1)) {
        const transformed = applyPipeStage(currentLines, stage);
        if (transformed !== null) {
          currentLines = transformed;
        }
      }
      return ok(currentLines, first.clear);
    }
  }

  return simulateSingleCommand(trimmed);
}
