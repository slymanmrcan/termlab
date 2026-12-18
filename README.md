# TermLab

TermLab, Linux, DevOps ve terminal komutlarını pratik etmek ve hızlıca tekrar etmek için hazırlanmış tek ekranlı, statik bir React/Vite çalışma masasıdır.

Canlı adres: [https://termlab.is-app.com/](https://termlab.is-app.com/)

## Neler Var

- **Terminal Pratik:** 26 konu (`filesystem`, `networking`, `server`, `docker`, `kubernetes`, `helm`, `git`, `postgres`, `terraform`, `ansible`, `ssh` vb.) ve 3 seviye (`junior` / `mid` / `senior`) genelinde **6.621 soru** (`2.305` base + `4.316` expanded; `409` çok adımlı iş akışı). Varsayılan 10 soruluk mini turlar, esnek flag/komut değerlendirici (`ls -al` = `ls -la`, uzun/kısa flag ve `sudo` toleransı), syntax ipuçları, soru sonrası **"Ne Yaptı?"** açıklama/flag kırılımı ve argümana duyarlı simüle terminal çıktısı.
- **Öğren & Rehber:** Tüm alanları kapsayan **21 yapılandırılmış ders** (mental model, ne zaman kullanılır, sık hatalar + 3 aşamalı mini alıştırma), 26/26 konuyla eşleştirilmiş aranabilir **140 komut rehberi** ve **100 flashcard**.
- **Olay Senaryoları:** **26 incident/operasyon senaryosu** (Core Linux + Docker, Kubernetes, Git, PostgreSQL, SSH, Nginx) ve komutları deneyebileceğin canlı simüle sandbox terminal.
- **Tekrar Et (`localStorage`):** Cevabına baktığın, geçtiğin, zorlandığın veya yıldızladığın komutlar kişisel tekrar listende birikir; konu/sebep filtreleri, **Odak Turu** ve 2 aşamalı pekiştirme takibi sunar.

## Local Çalıştırma

Gereksinim: Node.js 22+ ve npm.

```bash
npm install
npm run dev
```

Kontrol, veri denetimi ve build:

```bash
npm run audit:data
npm test
npm run lint
npm run build
```

## Yapı

- `src/components/`: `Sidebar`, `PracticeWorkspace`, `LearnWorkspace`, `ScenariosWorkspace`, `ReviewWorkspace`, `TerminalQuizApp`.
- `src/config/topics.ts`: 26 konu tanımı ve kategori grupları (`core`, `infra`, `containers`, `iac`).
- `src/data/<level>/*.json`: Konu bazlı soru havuzu (`78` base + `71` `*-expanded.json` varyasyon dosyası).
- `src/content/`: 21 ders, 140 komut rehberi, 100 flashcard ve 26 incident senaryosu.
- `src/lib/`: `useQuiz`, `quizLoader`, `quizUtils` (esnek komut değerlendirici), `commandExplainer`, `terminalSimulator`, `reviewStore`.
- `scripts/audit-data.mjs`: Soru/içerik çeşitliliği ve kalite kapıları denetim betiği (`npm run audit:data`, JSON çıktı için `--json`).

## Lisans

MIT — ayrıntı için [LICENSE](./LICENSE).
