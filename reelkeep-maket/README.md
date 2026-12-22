# Reelkeep (çalışma adı) — Kader Kalesi

Ortaçağ temalı, 2.5D "karanlık masal kitabı" görünümlü bir slot + auto-battler + kale savunması roguelite. Referans oyun: **Slotbound**. Sanat yönü: [docs/08-sanat-yonu.md](docs/08-sanat-yonu.md).

> Lanetli kalenin Kader Çarkı'nı çevir, ortaçağ ordunu çağır, kuşatma gecelerinde surları tut.

## Çalıştırma

```bash
npm install
npm run dev        # http://localhost:5173  (?seed=123 sabit seed, ?flat WebGL'siz düz sahne)
                   # /artsheet.html: tüm karakter parçaları tek sayfada
npm test           # tüm testler + 200 oyunluk bot simülasyonu ve denge raporu
npm run build      # tip kontrolü + üretim derlemesi
```

Masaüstü (Steam) sürümü için: [desktop/README.md](desktop/README.md)

## Kontroller

| Eylem | Fare | Klavye |
|-------|------|--------|
| Çarkı çevir | ÇEVİR butonu | Boşluk |
| Birimi seç | Birime tıkla | — |
| Yerleştir | Seçiliyken boş bir yuvaya tıkla (sur / kapı / avlu / kule / yedek) | — |
| Sat | SAT butonu ya da sağ tık | S / Delete |
| Geceyi başlat | GECEYİ BAŞLAT | Enter |
| Hız | ×1/×2/×4 | — |
| Demirci | DEMİRCİ butonu | D |
| Rölik seç | Karta tıkla | 1 / 2 / 3 |
| Ferman (gece) | FERMAN butonu | F |
| Başla (başlangıç ekranı) | HÜKÜMDARLIĞA BAŞLA | Enter / Boşluk |
| Duraklat / ayarlar | sağ üstteki ❚❚ | Esc / P |
| Ses seviyesi | — | M |
| Bug kaydı | — | **F9** |

Seçili birimin güçlü olduğu bölgeler altınla parlar. Yakın dövüşçüler sadece kapıda ve avluda savaşabilir.

## Faz 1 · Gri kutu prototip — mevcut durum

- [x] Kader Çarkı: 3×3 ızgara, 8 hat, sembol havuzu, küme (3+) ödülü, hat ödülü (★2 birim)
- [x] Kader Mührü (pity): 4 boş çevirmede bir garanti hat
- [x] Altın ve kafatası (lanet) sembolleri, Lanetli Şövalye
- [x] 8 birim, 3 kademe, otomatik birleştirme (3 aynı = terfi)
- [x] Kale kesiti: sur, kapı, avlu, kule + bölge bonusları
- [x] Gece savaşı: 5 düşman tipi, koçbaşı, kapı kırılması, kral canı
- [x] 1. Perde: 5 gece + Yağmacı Baron
- [x] Bug kaydı / tekrar oynatma, içerik ağı doğrulayıcı, bot simülasyonu
- [x] Demirci: her gün 3 sembol teklifi, sembol çıkarma (gittikçe pahalı), altın varak (küme/altında ×2)
- [x] Rölikler (14) ve Kraliyet Fermanı (3)
- [x] 2. ve 3. Perde (15 gece, 3 boss), arbaletçi/şaman/zırhlı düşmanlar, Sonsuz mod
- [x] Hanedan: şan, aile hazinesi, miras rölik, başlangıç ekranı
- [x] Ses (WebAudio, `src/audio/cues.ts` içinde olay → ses haritası)
- [x] Boss mekanikleri, bilgi kutuları, gece önizlemesi, 10 birim, 20 rölik
- [x] Sızma modeli, kapı tutma, faiz, zorluk seçimi
- [x] Duraklatma, ayarlar, otomatik kayıt / devam
- [x] Masaüstü kabuğu (desktop/), tek dosyalık paylaşım sürümü (`npm run build:single`)

## Dokümanlar

| Doküman | İçerik |
|---------|--------|
| [docs/01-pazar-arastirmasi.md](docs/01-pazar-arastirmasi.md) | Son 30 günde ≥10K $ yapan 20 Steam oyunu |
| [docs/02-slotbound-analizi.md](docs/02-slotbound-analizi.md) | Slotbound analizi |
| [docs/03-oyun-konsepti.md](docs/03-oyun-konsepti.md) | Oyun konsepti v0.1 |
| [docs/04-yol-haritasi.md](docs/04-yol-haritasi.md) | Fazlar, pazarlama, riskler |
| [docs/05-acik-kararlar.md](docs/05-acik-kararlar.md) | Açık kararlar |
| [docs/06-mimari.md](docs/06-mimari.md) | **Mimari: her şeyin birbirine nasıl bağlandığı, bug yakalama akışı** |
| [docs/07-zevk-degerlendirmesi.md](docs/07-zevk-degerlendirmesi.md) | **Zevkli mi? Ölçümler, güçlü/zayıf yönler** |
| [docs/ILERLEME.md](docs/ILERLEME.md) | **Güncel ilerleme notu** |
| [docs/moodboard.html](docs/moodboard.html) | Görsel moodboard |

## Sanatı değiştirmek

Bütün çizimler `src/render/sprites.ts` dosyasında, anahtarla (`unit.archer`, `enemy.ram`, `sym.crown`…) tutuluyor. Sanat yönü değişince yalnızca bu dosya değişir. Eksik ya da hatalı bir sprite anahtarını testler hemen yakalar.
