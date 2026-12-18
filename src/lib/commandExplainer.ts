import type { QuizStep } from "../types/quiz";

export interface CommandFlagPart {
  token: string;
  meaning: string;
}

export interface CommandBreakdown {
  summary: string;
  commandSummary?: string;
  parts: CommandFlagPart[];
}

const COMMAND_DESCRIPTIONS: Record<string, string> = {
  ansible: "Uzak sunucularda tek seferlik ad-hoc görev çalıştırır",
  "ansible-playbook": "YAML playbook tanımlarını hedef envanterde uygular",
  apt: "Debian/Ubuntu paketlerini kurar, günceller veya kaldırır",
  "apt-get": "APT paket yöneticisiyle paket işlemlerini yürütür",
  awk: "Metni sütun ve desen bazlı işler",
  cat: "Dosya içeriğini ekrana yazdırır",
  certbot: "Let's Encrypt TLS/SSL sertifikalarını yönetir",
  chmod: "Dosya veya dizin izin bitlerini değiştirir",
  chown: "Dosya veya dizin sahipliğini değiştirir",
  cp: "Dosya veya dizin kopyalar",
  crontab: "Zamanlanmış görev (cron) tablosunu yönetir",
  curl: "HTTP/HTTPS istekleri gönderip yanıtı inceler",
  df: "Bağlı dosya sistemlerinin disk doluluğunu gösterir",
  dig: "DNS kayıtlarını sorgular",
  dnf: "RPM tabanlı sistemlerde paket yönetir",
  docker: "Konteyner, imaj, ağ ve volume kaynaklarını yönetir",
  "docker compose": "Çoklu konteyner yığınlarını tek manifestle yönetir",
  "docker-compose": "Çoklu konteyner yığınlarını tek manifestle yönetir",
  du: "Dizin ve dosyaların disk kullanımını hesaplar",
  "fail2ban-client": "Fail2ban jail durumlarını ve IP yasaklarını yönetir",
  find: "Dizin ağacında kriterlere göre dosya arar",
  free: "RAM ve swap kullanımını gösterir",
  getent: "Sistem veritabanlarından (passwd, group, hosts) kayıt okur",
  gh: "GitHub PR, issue ve repo işlemlerini terminalden yürütür",
  git: "Sürüm kontrolü, dal ve geçmiş işlemlerini yönetir",
  grep: "Metin veya dosyalarda desen eşleşen satırları filtreler",
  head: "Dosyanın ilk satırlarını gösterir",
  helm: "Kubernetes chart ve release paketlerini yönetir",
  ip: "Ağ arayüzlerini, IP adreslerini ve yönlendirme tablosunu yönetir",
  iptables: "Linux çekirdek güvenlik duvarı kurallarını yönetir",
  journalctl: "systemd servis ve sistem günlüklerini sorgular",
  kill: "Belirtilen PID'ye sinyal gönderir",
  kubectl: "Kubernetes küme kaynaklarını sorgular ve yönetir",
  ln: "Sabit veya sembolik bağlantı (symlink) oluşturur",
  ls: "Dizin içeriğini listeler",
  lsblk: "Blok disk ve bölüm hiyerarşisini gösterir",
  lsof: "Açık dosya ve portları kullanan süreçleri listeler",
  mkdir: "Yeni dizin oluşturur",
  mount: "Dosya sistemini bir bağlama noktasına bağlar",
  mv: "Dosya/dizin taşır veya yeniden adlandırır",
  nginx: "Nginx web sunucusu yapılandırma ve kontrol işlemlerini yapar",
  passwd: "Kullanıcı parolasını veya parola durumunu günceller",
  pg_dump: "PostgreSQL veritabanı yedeği alır",
  ping: "ICMP ile ağ erişilebilirliği ve gecikme ölçer",
  ps: "Çalışan süreçlerin anlık listesini gösterir",
  psql: "PostgreSQL istemcisi ile veritabanı ve SQL sorguları çalıştırır",
  rm: "Dosya veya dizin siler",
  rsync: "Dosyaları fark bazlı hızlı ve güvenli senkronize eder",
  scp: "SSH üzerinden uzak sunucu ile dosya kopyalar",
  sed: "Akış metni üzerinde satır bazlı düzenleme yapar",
  sort: "Satırları alfabetik veya sayısal sıralar",
  ss: "Açık ağ soketlerini ve dinleyen portları listeler",
  ssh: "Uzak sunucuya şifreli kabuk bağlantısı kurar",
  "ssh-keygen": "SSH anahtar çifti üretir veya yönetir",
  stat: "Dosyanın boyut, izin ve zaman damgası detaylarını gösterir",
  sudo: "Komutu yükseltilmiş (root) yetkiyle çalıştırır",
  systemctl: "systemd servislerini başlatır, durdurur ve durumunu gösterir",
  tail: "Dosyanın son satırlarını gösterir veya canlı takip eder",
  tar: "Dosyaları arşivler veya arşivden çıkarır",
  terraform: "Altyapıyı kod olarak (IaC) planlar ve uygular",
  ufw: "Basitleştirilmiş güvenlik duvarı kurallarını yönetir",
  uniq: "Ardışık tekrarlayan satırları eler veya sayar",
  useradd: "Yeni sistem kullanıcısı oluşturur",
  usermod: "Mevcut kullanıcının grup, kabuk veya hesap ayarlarını değiştirir",
  wc: "Satır, kelime ve bayt sayısını hesaplar",
};

const COMMAND_FLAG_MEANINGS: Record<string, Record<string, string>> = {
  ls: {
    "-l": "uzun detay görünümü (izin, sahip, boyut)",
    "-a": "gizli (.) dosyaları dahil et",
    "--all": "gizli (.) dosyaları dahil et",
    "-h": "okunabilir boyut (KB/MB/GB)",
    "--human-readable": "okunabilir boyut",
    "-t": "değiştirilme zamanına göre sırala",
    "-r": "sıralamayı ters çevir",
    "-R": "alt dizinleri özyinelemeli listele",
    "-S": "dosya boyutuna göre sırala",
  },
  grep: {
    "-i": "büyük/küçük harf duyarsız ara",
    "--ignore-case": "büyük/küçük harf duyarsız ara",
    "-r": "dizin içinde özyinelemeli ara",
    "-R": "symlink dahil özyinelemeli ara",
    "-n": "satır numaralarını göster",
    "-v": "eşleşmeyen satırları ters filtrele",
    "-c": "eşleşen satır sayısını yazdır",
    "-E": "genişletilmiş regex (ERE) kullan",
    "-o": "yalnızca eşleşen kısmı yazdır",
    "-l": "yalnızca eşleşen dosya adlarını listele",
    "-q": "sessiz mod (sadece çıkış kodu)",
  },
  ss: {
    "-t": "TCP soketleri",
    "-u": "UDP soketleri",
    "-l": "yalnızca dinleyen (LISTEN) portlar",
    "-n": "servis adı yerine sayısal IP/port",
    "-p": "portu dinleyen süreç (PID/ad)",
    "-a": "tüm soketler (dinleyen + bağlı)",
  },
  tar: {
    "-c": "yeni arşiv oluştur",
    "-x": "arşivden çıkar",
    "-t": "arşiv içeriğini listele",
    "-z": "gzip sıkıştırma kullan",
    "-j": "bzip2 sıkıştırma kullan",
    "-v": "işlenen dosyaları ekrana yaz",
    "-f": "hedef arşiv dosya adını belirt",
    "-C": "işlem yapılacak hedef dizini seç",
  },
  tail: {
    "-n": "gösterilecek son satır sayısı",
    "-f": "dosyaya eklenen yeni satırları canlı izle",
    "-F": "log rotate olsa bile canlı izlemeye devam et",
  },
  head: {
    "-n": "gösterilecek ilk satır sayısı",
  },
  chmod: {
    "-R": "alt dosya ve dizinlere özyinelemeli uygula",
    "-v": "değişen izinleri listele",
  },
  chown: {
    "-R": "alt dosya ve dizinlere özyinelemeli uygula",
  },
  rm: {
    "-r": "dizinleri özyinelemeli sil",
    "-f": "onay sormadan zorla sil",
    "-i": "silmeden önce onay iste",
  },
  cp: {
    "-r": "dizinleri özyinelemeli kopyala",
    "-a": "izin ve zaman damgalarıyla arşiv kopyası",
    "-p": "izin ve zaman bilgilerini koru",
    "-v": "kopyalanan dosyaları göster",
  },
  mkdir: {
    "-p": "eksik üst dizinleri otomatik oluştur",
  },
  ln: {
    "-s": "sembolik bağlantı (symlink) oluştur",
    "-f": "mevcut bağlantının üzerine yaz",
  },
  df: {
    "-h": "boyutları okunabilir birimde göster",
    "-i": "inode kullanımını göster",
    "-T": "dosya sistemi tipini ekle",
  },
  du: {
    "-s": "sadece toplam özeti göster",
    "-h": "boyutları okunabilir birimde göster",
    "-d": "alt dizin derinliğini sınırla",
    "--max-depth": "alt dizin derinliğini sınırla",
  },
  curl: {
    "-I": "yalnızca HTTP yanıt başlıklarını (HEAD) al",
    "-i": "yanıt başlıklarını gövdeyle birlikte göster",
    "-L": "HTTP yönlendirmelerini (3xx) takip et",
    "-s": "ilerleme çubuğunu gizle (sessiz mod)",
    "-S": "sessiz modda hata mesajlarını göster",
    "-X": "HTTP metodunu belirt (GET/POST/DELETE)",
    "-H": "özel HTTP başlığı ekle",
    "-d": "istek gövdesinde veri gönder",
    "-k": "TLS sertifika doğrulamasını atla",
    "-o": "çıktıyı dosyaya kaydet",
    "-v": "detaylı bağlantı ve başlık dökümü",
  },
  journalctl: {
    "-u": "belirli systemd servisini filtrele",
    "--unit": "belirli systemd servisini filtrele",
    "-f": "yeni logları canlı takip et",
    "-n": "son N satırı getir",
    "-b": "mevcut açılış (boot) kayıtlarını göster",
    "-p": "öncelik seviyesine göre filtrele (ör. err)",
    "--since": "belirli zamandan sonraki kayıtlar",
    "--no-pager": "sayfalayıcı olmadan doğrudan yazdır",
  },
  systemctl: {
    "--now": "etkinleştirme/devre dışı bırakmayı anında uygula",
    "--failed": "başarısız olmuş servisleri filtrele",
    "--no-pager": "çıktıyı sayfalayıcı olmadan yazdır",
  },
  find: {
    "-name": "dosya adı deseniyle eşleştir",
    "-iname": "büyük/küçük harf duyarsız ad araması",
    "-type": "türe göre filtrele (f: dosya, d: dizin)",
    "-size": "dosya boyutuna göre filtrele",
    "-mtime": "değiştirilme gün sayısına göre filtrele",
    "-maxdepth": "arama derinliğini sınırla",
    "-exec": "bulunan her sonuçta komut çalıştır",
    "-delete": "eşleşen kayıtları sil",
  },
  git: {
    "-m": "commit veya etiket mesajı",
    "-b": "yeni dal oluşturup ona geç",
    "-a": "takip edilen değişiklikleri veya tüm dalları dahil et",
    "-A": "tüm yeni, değişen ve silinen dosyaları sahnele",
    "-d": "birleştirilmiş dalı sil",
    "-D": "dalı zorla sil",
    "-f": "işlemi zorla uygula",
    "-u": "uzak takip dalını (upstream) bağla",
    "-s": "kısa özet çıktısı",
    "--oneline": "her commit'i tek satırda göster",
    "--graph": "dal geçmişini ASCII grafiğiyle çiz",
    "--stat": "değişen dosya istatistiklerini ekle",
    "--hard": "çalışma dizini dahil sert sıfırla",
    "--soft": "değişiklikleri stage alanında tut",
    "--amend": "son commit'i güncelle",
    "--rebase": "merge yerine commit'leri yeniden konumlandır",
  },
  docker: {
    "-d": "arka planda (detached) çalıştır",
    "-i": "standart girdiyi (stdin) açık tut",
    "-t": "etkileşimli sahte terminal (TTY) bağla",
    "-p": "host:konteyner port eşlemesi",
    "-v": "volume / dizin bağla",
    "-e": "ortam değişkeni (env) tanımla",
    "-a": "durdurulmuş konteyner/imajları da göster",
    "-q": "yalnızca ID değerlerini listele",
    "-f": "canlı takip veya zorla silme / dosya seçimi",
    "--rm": "çıkışta konteyneri otomatik temizle",
    "--name": "konteynere özel isim ver",
    "--tail": "son N log satırıyla sınırla",
    "--no-cache": "imajı önbellek kullanmadan derle",
  },
  "docker compose": {
    "-d": "servisleri arka planda başlat",
    "-f": "özel compose dosyasını seç",
    "-v": "bağlı volume'ları da kaldır",
    "--build": "başlatmadan önce imajları yeniden derle",
  },
  kubectl: {
    "-n": "hedef namespace'i seç",
    "--namespace": "hedef namespace'i seç",
    "-A": "tüm namespace'lerde listele",
    "--all-namespaces": "tüm namespace'lerde listele",
    "-o": "çıktı biçimi (wide, yaml, json)",
    "-f": "manifest dosyası veya canlı log takibi",
    "-l": "label selector ile filtrele",
    "-w": "değişiklikleri canlı izle",
    "-c": "pod içindeki belirli konteyneri seç",
    "--previous": "çöken önceki konteyner örneğinin logları",
  },
  psql: {
    "-U": "bağlanılacak veritabanı kullanıcısı",
    "-d": "hedef veritabanı adı",
    "-h": "veritabanı sunucu adresi",
    "-p": "veritabanı portu",
    "-c": "tek satır SQL komutu çalıştır",
    "-f": "SQL betik dosyasını yürüt",
    "-l": "veritabanlarını listele",
  },
  ssh: {
    "-p": "özel SSH port numarası",
    "-i": "özel kimlik anahtarı (private key) dosyası",
    "-L": "yerel port yönlendirme (local forwarding)",
    "-R": "uzak port yönlendirme (remote forwarding)",
    "-N": "uzak komut çalıştırmadan sadece tünel aç",
    "-f": "kimlik doğrulama sonrası arka plana al",
    "-J": "bastion / jump host üzerinden atla",
    "-v": "bağlantı hata ayıklama çıktısını aç",
  },
  usermod: {
    "-a": "mevcut grupları koruyarak ekle (append)",
    "-G": "ek (ikincil) grupları belirt",
    "-s": "giriş kabuğunu (shell) değiştir",
    "-L": "hesabı kilitle",
    "-U": "hesap kilidini aç",
  },
  "ansible-playbook": {
    "-i": "envanter (inventory) dosyası",
    "--check": "değişiklik yapmadan kuru çalıştırma (dry-run)",
    "--diff": "dosya farklarını göster",
    "--syntax-check": "playbook YAML sözdizimini doğrula",
    "-l": "hedef sunucu/grup kapsamını sınırla",
    "--limit": "hedef sunucu/grup kapsamını sınırla",
    "-t": "yalnızca belirli tag görevlerini çalıştır",
    "--tags": "yalnızca belirli tag görevlerini çalıştır",
    "-b": "yetki yükseltme (become/sudo) kullan",
  },
  ufw: {
    "numbered": "kuralları sıra numarasıyla listele",
    "verbose": "varsayılan politikalar dahil detaylı durum",
  },
  apt: {
    "-y": "kurulum onaylarını otomatik kabul et",
  },
  "apt-get": {
    "-y": "kurulum onaylarını otomatik kabul et",
  },
};

const OPERATOR_MEANINGS: Record<string, string> = {
  "|": "çıktıyı sonraki komuta aktarır (pipe)",
  "&&": "önceki komut başarılı olursa devam eder",
  "||": "önceki komut başarısız olursa çalışır",
  ">": "çıktıyı dosyaya yazar (üzerine yazar)",
  ">>": "çıktıyı dosyanın sonuna ekler",
};

function tokenize(command: string): string[] {
  return command.trim().match(/"[^"]*"|'[^']*'|[^\s]+/g) ?? [];
}

function getCommandKey(tokens: string[]): { bin: string; lookupKey: string } {
  if (tokens.length === 0) return { bin: "", lookupKey: "" };
  const offset = tokens[0] === "sudo" && tokens.length > 1 && !tokens[1].startsWith("-") ? 1 : 0;
  const bin = (tokens[offset] ?? "").toLowerCase();
  const next = (tokens[offset + 1] ?? "").toLowerCase();

  if (bin === "docker" && next === "compose") {
    return { bin: "docker compose", lookupKey: "docker compose" };
  }
  if (bin === "docker-compose") {
    return { bin: "docker-compose", lookupKey: "docker compose" };
  }
  return { bin, lookupKey: bin };
}

export function buildCommandBreakdown(step: Pick<QuizStep, "answer" | "hint_text" | "explanation">): CommandBreakdown {
  const summary = step.explanation?.trim() || step.hint_text.trim();
  const tokens = tokenize(step.answer);
  const { bin, lookupKey } = getCommandKey(tokens);
  const commandSummary = COMMAND_DESCRIPTIONS[bin] ?? COMMAND_DESCRIPTIONS[lookupKey];

  const flagDict = COMMAND_FLAG_MEANINGS[lookupKey] ?? COMMAND_FLAG_MEANINGS[bin] ?? {};
  const parts: CommandFlagPart[] = [];
  const seen = new Set<string>();

  const pushPart = (token: string, meaning: string) => {
    if (seen.has(token) || parts.length >= 5) return;
    seen.add(token);
    parts.push({ token, meaning });
  };

  for (const rawToken of tokens) {
    if (parts.length >= 5) break;

    if (OPERATOR_MEANINGS[rawToken]) {
      pushPart(rawToken, OPERATOR_MEANINGS[rawToken]);
      continue;
    }

    // Handle --flag=value
    const eqIdx = rawToken.startsWith("--") ? rawToken.indexOf("=") : -1;
    const flagToken = eqIdx > 0 ? rawToken.slice(0, eqIdx) : rawToken;

    if (flagDict[flagToken]) {
      pushPart(flagToken, flagDict[flagToken]);
      continue;
    }

    // Expand combined short flags (e.g. -lah -> -l, -a, -h)
    if (/^-[a-zA-Z]{2,}$/.test(rawToken)) {
      for (const ch of rawToken.slice(1)) {
        const single = `-${ch}`;
        if (flagDict[single]) {
          pushPart(single, flagDict[single]);
        }
      }
    }
  }

  return {
    summary,
    commandSummary,
    parts,
  };
}
