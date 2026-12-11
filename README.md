# TermLab

TermLab, Linux, DevOps ve terminal komutlarini pratik etmek ve hizlica tekrar etmek icin hazirlanmis tek ekranli, statik bir React/Vite calisma masasidir.

Canli adres: [https://termlab.is-app.com/](https://termlab.is-app.com/)

## Neler Var

- **Terminal Pratik:** 25 konu (`filesystem`, `networking`, `docker`, `kubernetes`, `git`, `postgres`, `terraform`, `ansible` vb.) ve 3 seviye (`junior` / `mid` / `senior`). Varsayilan 10 soruluk mini turlar, esnek flag/komut kontrolu (`ls -al` = `ls -la`), syntax ipuclari ve simule terminal ciktisi.
- **Ogren & Rehber:** Dersler (mental model, ne zaman kullanilir, sik hatalar + mini alistirma), aranabilir 60 komut rehberi ve 58 flashcard.
- **Olay Senaryolari:** 16 incident/operasyon senaryosu ve komutlari deneyebilecegin canli simule sandbox terminal.
- **Tekrar Et (`localStorage`):** Cevabina baktigin, gectigin, zorlandigin veya yildizladigin komutlar otomatik olarak kişisel tekrar listende birikir.

## Local Calistirma

Gereksinim: Node.js 22+ ve npm.

```bash
npm install
npm run dev
```

Kontrol ve build:

```bash
npm test
npm run lint
npm run build
```

## Yapi

- `src/components/`: `Sidebar`, `PracticeWorkspace`, `LearnWorkspace`, `ScenariosWorkspace`, `ReviewWorkspace`, `TerminalQuizApp`.
- `src/config/topics.ts`: 25 konu tanimi ve kategori gruplari.
- `src/data/<level>/*.json`: Konu bazli soru havuzu (base + opsiyonel `*-expanded.json` varyasyonlari).
- `src/content/`: Dersler, 60 komut rehberi, 58 flashcard ve 16 incident senaryosu.
- `src/lib/`: `useQuiz`, `quizLoader`, `quizUtils` (esnek komut degerlendirici), `terminalSimulator`, `reviewStore`.

## Lisans

MIT — ayrinti icin [LICENSE](./LICENSE).
