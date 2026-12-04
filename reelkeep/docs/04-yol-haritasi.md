# 04 · Proje Planı ve Yol Haritası

## Teknoloji önerisi

| Konu | Öneri | Neden |
|------|-------|-------|
| Motor | **TypeScript + Canvas 2D** (Vite, Vitest); Steam için Electron/Tauri | Burada test edilip doğrulanabiliyor; detay: `06-mimari.md`. (İlk öneri Godot 4'tü; ortamda çalıştırılamadığı için değişti) |
| Çözünürlük | 480×270 iç çözünürlük, tam sayı ölçekleme | Keskin piksel, 1080p/4K/Deck'te temiz |
| Sanat | Aseprite, 16×16 / 32×32 sprite, sınırlı palet (moodboard'daki 16 renk) | Tutarlılık, hızlı üretim |
| Ses | sfxr/jsfxr prototip, sonra lisanslı/ısmarlama | Çan, dişli, zincir sesleri kimliğin parçası |
| Veri | Birimler / semboller / rölikler `src/core/data/content.ts` | Dengeyi koda dokunmadan ayarlamak |
| Steam | steamworks.js (Electron) | Başarımlar, liderlik tablosu, bulut kayıt |
| Repo | Git + GitHub, `main` korumalı, özellik dalları | |

## Fazlar

| Faz | Süre | Çıktı | Başarı ölçütü |
|-----|------|-------|----------------|
| **0 · Konsept** (şimdi) | 1 hafta | Pazar araştırması, Slotbound analizi, konsept, moodboard, plan | Konsepte "okey" |
| **1 · Kâğıt + gri kutu prototip** | 2–3 hafta | Çark + 3 birim + 1 sur + 5 gece, kare sprite'larla | 10 kişiden 7'si "bir tur daha" diyor |
| **2 · Dikey kesit** | 4–6 hafta | 1 Perde tam: 6 sınıf, Demirci, 10 rölik, 1 Lord, nihai sanat stili | Kapsül + GIF'ler hazır, ekran görüntüleri paylaşılabilir |
| **3 · Steam sayfası + demo** | 2–3 hafta | Steam sayfası, fragman, ücretsiz demo (Perde 1) | 7.000+ wishlist hedefi (demo sonrası 3 ay) |
| **4 · Alfa** | 8–10 hafta | 3 Perde, Hanedan, 5 Lord, Sonsuz mod | Discord'da kapalı test, denge verisi |
| **5 · Beta + yerelleştirme** | 4–6 hafta | EN, TR, ZH-CN, JA, KO, DE; Steam Deck doğrulama | Steam Next Fest benzeri festival vitrini |
| **6 · Çıkış 1.0** | — | 9,99 $ (çıkış indirimi %10) | İlk hafta 10K+ kopya |
| **7 · Çıkış sonrası** | sürekli | Haftalık seeded run, içerik güncellemeleri, DLC "Yeni Hanedan" | Ayda ≥10K $ uzun kuyruk |

Toplam: çıkışa yaklaşık **6–8 ay** (Slotbound: ilk kod → demo 8 ay, demo → çıkış 4 ay).

## Pazarlama planı (erken başlar)

1. **Faz 1'den itibaren** haftalık kısa GIF/klip (X, TikTok, Reddit r/roguelites, r/IndieGaming).
2. Steam sayfası mümkün olan en erken anda açılır (wishlist birikimi).
3. Demo: Steam festivallerine ve yayıncılara (Splattercat, Retromation, Wanderbots gibi roguelike yayıncıları; Çin'de Bilibili).
4. Basın hikâyesi: "El yapımı piksel ortaçağ, Slotbound türüne yeni yorum."
5. Çin, Japonya, Kore için yerel topluluk kanalları.

## Riskler

| Risk | Etki | Önlem |
|------|------|-------|
| "Slotbound klonu" algısı | Yüksek | Kale/konum savunması, Sembol Dövme, Hanedan ile net fark; tanıtımda bu üçünü öne çıkar |
| Türe hızla çok rakip girmesi (Kasım 2026'da Steam'e çıkan oyun sayısı ~2,7×) | Yüksek | Hızlı prototip, erken Steam sayfası, güçlü görsel kimlik |
| Denge (şans oyunlarında zor) | Orta | Veri odaklı tablolar, otomatik simülasyon testi (bin run'ı headless oynatan bot) |
| Kapsam şişmesi | Orta | "Kapsam dışı" listesine sadık kal |
| Sanat üretim hızı | Orta | Küçük sprite boyutu, sınırlı palet, modüler birim parçaları |

## Repo yapısı (öneri)

```
reelkeep/
├── README.md
├── docs/            # bu dokümanlar, GDD, karar kayıtları
├── moodboard/       # moodboard sayfası + referans görseller
├── design/          # birim/sembol/rölik denge tabloları (CSV/JSON)
├── src/core/        # oyun kuralları (DOM'suz, test edilir)
├── src/render/      # çizim + sanat (sprites.ts)
├── tests/           # birim testleri + bot simülasyonu
└── marketing/       # kapsül, fragman, basın kiti
```
