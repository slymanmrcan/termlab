# TermLab — Çalışma Kuralları ve Devam Et Akışı

Bu repo statik bir React/Vite + TypeScript uygulamasıdır (backend yok; tüm veri `src/data/` ve `src/content/` altındadır).

## Kullanıcı "devam et" / "iyileştirelim" dediğinde

1. Önce `docs/roadmap.md` dosyasını oku.
2. **Sıradaki Adım (Next Up)** bölümündeki aktif görevi belirle (kullanıcı başka bir görev ID'si belirtmediyse oradan devam et).
3. Tek seferde yalnızca **1 görev** (küçük ve yönetilebilir parça) yap; kullanıcı istemedikçe sonraki göreve kendiliğinden atlama.
4. İş bitince doğrulama çalıştır:
   - `npm test`
   - `npm run lint`
   - `npm run build`
5. `docs/roadmap.md` içinde:
   - Tamamlanan görevi `[x]` yap.
   - **Sıradaki Adım (Next Up)** işaretçisini bir sonraki `[ ]` göreve güncelle.
   - **İlerleme Günlüğü** tablosuna kısa bir satır ekle.

## İçerik ve Kod Standartları

- **Veri şeması:** Quiz soruları `src/types/quiz.ts` ve `src/lib/quizLoader.ts` şemasına uymalıdır.
- **Veri bütünlüğü:** `src/lib/dataIntegrity.test.ts` tüm JSON havuzunu denetler; duplicate ID/senaryo veya bozuk alan bırakma.
- **Dil:** Kullanıcıya görünen senaryo, ipucu, ders ve rehber metinleri temiz, doğal Türkçe karakterlerle yazılmalıdır (komut ve argümanlar orijinal haliyle kalır).
- **Geriye dönük uyumluluk:** `localStorage` yapısı (`reviewStore`, `storage`) mevcut kayıtları bozmamalıdır.
