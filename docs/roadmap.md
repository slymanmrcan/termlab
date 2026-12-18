# TermLab İyileştirme Yol Haritası

Bu dosya, TermLab'in **öğreticilik** ve **veri çeşitliliği** iyileştirmelerini adım adım takip etmek için tek doğruluk kaynağıdır (single source of truth).

---

## Devam Et Protokolü (Her Oturum İçin)

Kullanıcı *"devam et"*, *"sıradakini yap"* veya *"iyileştirelim"* dediğinde:

1. Aşağıdaki **Sıradaki Adım (Next Up)** işaretçisine bak ve ilgili görevi oku.
2. **Tek seferde sadece 1 görevi** (küçük, odaklı parça) uygula; kapsam dışına taşma.
3. Doğrulama komutlarını çalıştır:
   ```bash
   npm test && npm run lint && npm run build
   ```
4. Görevi `[x]` olarak işaretle, **Sıradaki Adım** işaretçisini bir sonraki `[ ]` göreve güncelle ve **İlerleme Günlüğü** tablosuna 1 satır ekle.
5. Kullanıcıya yapılan değişikliği, güncellenen dosyaları ve bir sonraki adımı kısa ve net özetle.

---

## Sıradaki Adım (Next Up)

- **Aktif Görev:** Tüm planlanan görevler tamamlandı (`M1.1` – `M4.4`)
- **Durum:** Tamamlandı (`16 / 16` görev tamamlandı)

---

## Başlangıç Metrikleri (Baseline — 2026-12-18)

| Metrik | Mevcut Değer | Hedef |
| --- | --- | --- |
| Konu sayısı (`src/config/topics.ts`) | 26 | 26 (dengeli dağılım) |
| Base sorular / Expanded sorular | 1.998 / 4.316 (toplam 6.314) | Mid/Senior base dengesi + temiz expanded |
| `accepted_answers` içeren adım oranı | %2,1 (145 / 6.757) | Çekirdek konularda yaygın eşdeğer kabulü |
| Çok adımlı (`multi-step`) soru oranı | %5,8 (369 / 6.314) | Her ana konuda gerçekçi zincir akışlar |
| Ders sayısı (`src/content/lessons.ts`) | 11 (sadece Core Linux) | 20+ (Git, Docker, K8s, PG, SSH, Server, IaC dahil) |
| Komut rehberi / Kart / Senaryo | 60 / 58 / 16 | 110+ / 100+ / 26+ |
| `TOPIC_RELATED_TAGS` kapsama oranı | 12 / 26 konu | 26 / 26 konu |
| Expanded sentetik ID artıkları (`cache-202-202-202` vb.) | 356 soru | 0 |
| Expanded şablon giriş tekrarı (`Audit sirasinda` vb.) | 727 soru | Doğal, çeşitli bağlamlar |

---

## Faz 1 — Öğreticilik Çekirdeği (Yüksek Etki)

- [x] **`M1.1` — Komut değerlendiricisini güçlendir (`src/lib/quizUtils.ts`)**
  - **Amaç:** Geçerli alternatif yazımların haksız yere yanlış sayılmasını azalt ve yanlış cevapta daha öğretici yönlendirme ver.
  - **Kapsam:**
    - `docker-compose` ↔ `docker compose`, uzun/kısa yaygın flag eşdeğerlikleri (`--all` ↔ `-a`, `--verbose` ↔ `-v`, `--force` ↔ `-f`, `--quiet` ↔ `-q`, `--recursive` ↔ `-r` gibi güvenli kurallar).
    - `sudo` kullanımı olan/olmayan komutlarda akıllı geri bildirim ve opsiyonel eşleşme desteği.
    - Yeni syntax ipucu kuralları (`docker`, `kubectl`, `git`, `tar`, `find`, `ln -s`, `scp`, `psql`).
    - Yanlış cevapta eksik/fazla token'ı işaret eden daha net Türkçe geri bildirim.
  - **DoD:** `src/lib/quizUtils.test.ts` yeni testlerle genişletilir, tüm testler geçer.

- [x] **`M1.2` — Simüle terminali argümana duyarlı hale getir (`src/lib/terminalSimulator.ts`)**
  - **Amaç:** Kullanıcı `systemctl status postgres` veya `cat /etc/nginx/nginx.conf` yazdığında sabit `nginx` yerine yazdığı hedefle tutarlı, gerçekçi çıktı görsün.
  - **Kapsam:**
    - `systemctl`, `journalctl`, `cat`, `ls`, `tail`/`head`, `docker logs/inspect`, `kubectl get/describe/logs`, `git checkout/branch`, `ssh`, `ufw`/`fail2ban-client` komutlarında yazılan argümanı parse edip çıktıya yansıtma.
    - `help` çıktısı ve yaygın DevOps araçları için simülasyon boşluklarını kapatma.
  - **DoD:** Simülatör için birim testi eklenir, tüm testler ve build geçer.

- [x] **`M1.3` — Soru sonrası öğretici açıklama katmanı (`explanation` & flag özeti)**
  - **Amaç:** Kullanıcı doğru bildiğinde veya cevaba baktığında *"Neden bu komut / bu flag ne yapıyor?"* sorusunun cevabını anında görsün.
  - **Kapsam:**
    - `QuizStep` tipine opsiyonel `explanation?: string` ekle (`src/types/quiz.ts`, `src/lib/quizLoader.ts`).
    - Açıklama olmayan sorularda bile `hint_text` + komut/flag çözümlemesinden kısa öğretici not üret veya göster (`PracticeWorkspace.tsx`, `useQuiz.ts`).
    - İsteğe bağlı "Açıklamayı oku / Otomatik geç" dengesini bozmadan temiz UX sun.
  - **DoD:** Mevcut sorular kırılmadan çalışır, yeni `explanation` alanı testle doğrulanır.

- [x] **`M1.4` — Tekrar listesi (`ReviewWorkspace`) öğrenme akışını güçlendir**
  - **Amaç:** Tekrar kuyruğu sadece pasif liste olmasın, aktif pekiştirme sunsun.
  - **Kapsam:**
    - Konu ve sebep (`revealed` / `skipped` / `wrong` / `saved`) filtreleri.
    - Tekrar başarı sayacı / pekiştirme durumu (`src/lib/reviewStore.ts`) ve hızlı "Sıradaki Kart" / odak akışı.
  - **DoD:** `localStorage` eski verisiyle geriye dönük uyumlu kalır, testler ve lint geçer.

---

## Faz 2 — İçerik Köprüsü (Dersler, Rehber, Kartlar, Senaryolar)

- [x] **`M2.1` — Komut Rehberi ve `TOPIC_RELATED_TAGS` kapsamını 26/26 yap (Paket 1: Infra & DB & Server)**
  - **Amaç:** Pratik sırasında sağ panelde her konu için gerçekten ilgili komut rehberi çıksın.
  - **Kapsam:**
    - `git`, `git-flow`, `github-cli`, `postgres`, `ssh`, `server`, `package`, `shell`, `scripting` için yeni `CommandReference` kayıtları.
    - `src/content/index.ts` içinde ilgili tüm `TOPIC_RELATED_TAGS` eşleştirmeleri.
  - **DoD:** `dataIntegrity.test.ts` yeni rehberleri doğrular, eksik ID/format hatası yoktur.

- [x] **`M2.2` — Komut Rehberi ve `TOPIC_RELATED_TAGS` kapsamını 26/26 yap (Paket 2: Containers & IaC)**
  - **Amaç:** Kalan container ve IaC konularının rehberlerini tamamla.
  - **Kapsam:**
    - `docker`, `docker-compose`, `docker-swarm`, `kubernetes`, `helm`, `terraform`, `ansible` için `CommandReference` kayıtları.
    - `TOPIC_RELATED_TAGS` 26/26 eksiksiz bağlanır (bunu doğrulayan test eklenir).
  - **DoD:** Tüm 26 konuda sağ panelde en az 3 ilgili komut rehberi görünür.

- [x] **`M2.3` — Yeni Dersler Paket 1 (Git, SSH, Server Ops, PostgreSQL)**
  - **Amaç:** `LearnWorkspace` sadece temel Linux ile sınırlı kalmasın.
  - **Kapsam:**
    - `LearningTrack` tipini genişlet (ör. `git`, `server`, `database`, `containers`, `iac`).
    - 4–5 yeni yapılandırılmış ders (mental model, ne zaman kullanılır, sık hatalar, 3 aşamalı mini pratik) ekle.
  - **DoD:** `LearnWorkspace` filtreleri yeni track'lerle uyumlu çalışır, build/test geçer.

- [x] **`M2.4` — Yeni Dersler Paket 2 (Docker, Compose, Kubernetes, Terraform/Ansible)**
  - **Amaç:** Container ve IaC konularında kavramsal temel + pratik köprüsü kur.
  - **Kapsam:**
    - 4–5 yeni yapılandırılmış ders (`src/content/lessons.ts` veya modüler ders dosyaları).
  - **DoD:** Ders sayısı 20+ olur, tüm derslerin `guidedAnswer` komutları `evaluateCommand` ile doğrulanır.

- [x] **`M2.5` — Yeni Incident Senaryoları ve Flashcard Paketleri**
  - **Amaç:** Gerçek üretim vakalarını ve hızlı tekrar kartlarını Linux dışındaki DevOps konularına taşı.
  - **Kapsam:**
    - 8–10 yeni incident senaryosu (Docker disk/container crash, K8s CrashLoopBackOff, Git yanlış merge kurtarma, PostgreSQL lock/slow query, SSH permission/agent, Nginx 502/TLS).
    - 35–45 yeni flashcard (Git, Docker, K8s, PG, Server Ops, Terraform, Ansible).
  - **DoD:** Tüm yeni JSON'lar geçerli şemada, benzersiz ID'li ve senaryo komutları simülatörde anlamlı çıktı verir.

---

## Faz 3 — Soru Havuzu Temizliği (Sentetik Gürültüyü Giderme)

- [x] **`M3.1` — Expanded havuzdaki 356 sentetik ID artığını temizle**
  - **Amaç:** `cache-202-202-202`, `queue-203-203`, `site-201.yml` gibi yapay tekrar isimlerini gerçekçi isimlerle (ör. `redis-cache`, `worker-queue`, `site.yml`) düzelt.
  - **Kapsam:** İlgili `src/data/*/*-expanded.json` dosyalarını güvenli script ile temizle ve benzersizliği koru.
  - **DoD:** `-\d{2,3}-\d{2,3}` deseni 0'a iner, `src/lib/dataIntegrity.test.ts` içine regresyon testi eklenir.

- [x] **`M3.2` — Expanded havuzdaki 727 tekrarlı kalıp girişini doğallaştır**
  - **Amaç:** *"Gece vardiyasinda..."*, *"Audit sirasinda..."*, *"Bakim penceresinde..."* mekanik ön eklerini doğal, bağlama uygun senaryo cümlelerine çevir.
  - **Kapsam:** Ön ek temizliği + duplicate kontrolü (çakışma yaratmadan çeşitlendirme).
  - **DoD:** Mekanik ön ek tekrarı ortadan kalkar, tüm `dataIntegrity` testleri geçer.

- [x] **`M3.3` — Base soru havuzunda Türkçe karakter ve dil tutarlılığı**
  - **Amaç:** Kullanıcıya görünen senaryo ve ipuçlarında bozuk ASCII Türkçe (`sirasinda`, `kullanicisinin`, `goster`) yerine temiz Türkçe kullan.
  - **Kapsam:** Base JSON'lar (en sık kullanılan Core ve Infra konularından başlayarak kontrollü güncelleme; komut/argümanlara dokunulmaz).
  - **DoD:** Komut cevapları değişmeden tüm testler ve lint geçer.

---

## Faz 4 — Veri Çeşitliliği & Derinlik (Mid/Senior ve Multi-Step)

- [x] **`M4.1` — Zayıf Core/Ops base konularını güçlendir (Mid & Senior)**
  - **Amaç:** `scripting`, `security`, `shell`, `storage`, `packages`, `monitoring` konularında Mid/Senior base soru sayısını ve gerçekçiliğini artır (hedef: seviye başı min. 18–20 kaliteli soru + `accepted_answers`).
  - **DoD:** Her eklenen soruda doğal Türkçe, net `hint_text`, gerektiğinde `accepted_answers` ve `explanation` bulunur.

- [x] **`M4.2` — Zayıf DevOps/IaC base konularını güçlendir (Mid & Senior)**
  - **Amaç:** `git`, `docker`, `docker-compose`, `kubernetes`, `terraform`, `ansible`, `postgres`, `ssh` konularında Mid/Senior base soru çeşitliliğini artır (10'ar soruluk sığ havuzu 20+ gerçek senaryoya çıkar).
  - **DoD:** Duplicate yok, gerçek üretim senaryoları kapsanıyor, tüm testler geçer.

- [x] **`M4.3` — Çok adımlı (`multi-step`) iş akışları ve `accepted_answers` paketi**
  - **Amaç:** Özellikle 0 multi-step olan `ansible`, `packages`, `helm`, `ssh` ve düşük oranlı ana konulara gerçekçi 2–3 adımlı iş akışı soruları ekle; yaygın komutlarda `accepted_answers` kapsamını büyüt.
  - **DoD:** Multi-step olmayan ana konu kalmaz, tüm testler geçer.

- [x] **`M4.4` — Veri kalite denetim scripti ve dokümantasyon güncelliği**
  - **Amaç:** Veri çeşitliliğini ve kalite metriklerini tek komutla (`npm run audit:data`) ölçebilir hale getir, `README.md` içindeki eski sayıları (25 konu → 26 konu, güncel içerik sayıları) güncelle.
  - **DoD:** `npm run audit:data`, `npm test`, `npm run lint`, `npm run build` sorunsuz çalışır.

---

## İlerleme Günlüğü (Progress Log)

| Tarih | Görev | Özet | Durum |
| --- | --- | --- | --- |
| 2026-12-18 | `INIT` | Mevcut veri çeşitliliği ve öğreticilik analizi yapıldı, yol haritası oluşturuldu. | Tamamlandı |
| 2026-12-18 | `M1.1` | `quizUtils.ts` uzun/kısa flag eşdeğerleri, `docker-compose`/`sudo` toleransı, 9 yeni syntax ipucu ve hedefli hata geri bildirimleriyle güçlendirildi (51 test geçti). | Tamamlandı |
| 2026-12-18 | `M1.2` | `terminalSimulator.ts` argümana duyarlı dinamik çıktılar, pipe (`grep`/`wc`/`head`/`tail`/`sort`) desteği ve `ufw`/`fail2ban-client`/`certbot` simülasyonlarıyla güncellendi; `terminalSimulator.test.ts` eklendi (57 test geçti). | Tamamlandı |
| 2026-12-18 | `M1.3` | `QuizStep.explanation` alanı, `commandExplainer.ts` otomatik komut/flag kırılımı, "Ne Yaptı?" açıklama kartı ve `Otomatik geç / Açıklamada dur` kontrolü eklendi (62 test geçti). | Tamamlandı |
| 2026-12-18 | `M1.4` | `reviewStore.ts` geriye dönük uyumlu 2 aşamalı pekiştirme sayacı ve filtre/sıralama yardımcıları eklendi; `ReviewWorkspace.tsx` Odak Turu, konu/sebep filtreleri ve cevap kırılımıyla güncellendi (67 test geçti). Faz 1 tamamlandı. | Tamamlandı |
| 2026-12-18 | `M2.1` | `references/infra.json` ile 45 yeni komut rehberi (Git, GitFlow, GitHub CLI, PostgreSQL, SSH, Server Ops, Paket, Shell, Scripting) eklendi; `TOPIC_RELATED_TAGS` 19/26 konuya çıkarıldı ve rehber bütünlük testleri eklendi (69 test geçti). | Tamamlandı |
| 2026-12-18 | `M2.2` | `references/containers-iac.json` ile 35 yeni komut rehberi (Docker, Compose, Swarm, Kubernetes, Helm, Terraform, Ansible) eklendi; `TOPIC_RELATED_TAGS` `Record<QuizTopic, string[]>` ile **26/26** kapsama ulaştı (toplam 140 rehber, 69 test geçti). | Tamamlandı |
| 2026-12-18 | `M2.3` | `LearningTrack` genişletildi; `lessonsInfra.ts` ile 5 yeni ders (Git akışı, Git kurtarma/stash, SSH tünelleme, Sunucu güvenliği, PostgreSQL ops) eklendi (11 → 16 ders), `LearnWorkspace` alan filtresi ve ders bütünlük testi eklendi (70 test geçti). | Tamamlandı |
| 2026-12-18 | `M2.4` | `lessonsContainersIac.ts` ile 5 yeni ders (Docker, Docker Compose, Kubernetes triage/rollback, Terraform plan/apply, Ansible dry-run) eklendi (16 → 21 ders, tüm `LearningTrack` alanları dolu; 70 test geçti). | Tamamlandı |
| 2026-12-18 | `M2.5` | `scenarios/devops.json` ile 10 yeni DevOps incident senaryosu (16 → 26) ve `flashcards/infra.json` + `containers-iac.json` ile 42 yeni flashcard (58 → 100) eklendi; simülatör çıktıları ve bütünlük testleri genişletildi (73 test geçti). Faz 2 tamamlandı. | Tamamlandı |
| 2026-12-18 | `M3.1` | 40 veri dosyasında 711 üretilmiş sorudaki sentetik sayısal sonekler (`cache-223-13-13`, `site-201.yml`), bozuk `/etc/app/...` yolları ve bozuk `kubectl *-resources` komutları temizlendi; `dataIntegrity.test.ts` regresyon testi eklendi (74 test geçti). | Tamamlandı |
| 2026-12-19 | `M3.2` | 65 veri dosyasında 3.055 sorudaki 18 mekanik şablon ön eki (çift yığılmış olanlar dahil) temizlendi; belirsiz kalan expanded senaryolar hedef parametrelerle netleştirildi, `proc-exp-137` (`python33`) düzeltildi ve regresyon testi eklendi (75 test geçti). | Tamamlandı |
| 2026-12-19 | `M3.3` | 66 base veri dosyasında 1.310+ sorunun 2.571 `scenario`/`hint_text` alanında ASCII Türkçe kelimeler komut/argümanlara dokunulmadan temiz Türkçe karakterlerle güncellendi (75 test geçti). Faz 3 tamamlandı. | Tamamlandı |
| 2026-12-19 | `M4.1` | `scripting`, `security`, `shell`, `storage`, `packages`, `monitoring` konularında Mid (+55) ve Senior (+51) toplam **106** yeni base soru (`accepted_answers` + `explanation` + doğal Türkçe) eklendi; tüm 12 dosya 18+ base soruya ulaştı (75 test geçti). | Tamamlandı |
| 2026-12-19 | `M4.2` | `git`, `docker` (`containers`), `docker-compose`, `kubernetes`, `terraform`, `ansible`, `postgres`, `ssh` konularında Mid (+81) ve Senior (+80) toplam **161** yeni base soru (`accepted_answers` + `explanation` + doğal Türkçe) eklendi; tüm 16 dosya 20 base soruya ulaştı (75 test geçti). | Tamamlandı |
| 2026-12-19 | `M4.3` | 0 multi-step olan `ansible`, `helm`, `package`, `ssh` dahil 12 konuya **40** yeni 2–3 adımlı iş akışı eklendi (tüm 26 konuda min. 5 multi-step); 99 veri dosyasında **1.541** adıma semantik `accepted_answers` eklendi (%2,1 → %28,5) ve 26/26 kapsam regresyon testi eklendi (76 test geçti). | Tamamlandı |
| 2026-12-19 | `M4.4` | `scripts/audit-data.mjs` (`npm run audit:data` + `--json`) ile tek komutluk veri kalite/çeşitlilik denetimi eklendi (9 kalite kapısı PASS); `README.md` güncel 26 konu, 6.621 soru, 21 ders, 140 rehber, 100 flashcard ve 26 senaryo metrikleriyle yenilendi. Faz 4 ve tüm yol haritası tamamlandı. | Tamamlandı |
