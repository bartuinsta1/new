# 06 · Mimari — "Ağ"

Amaç: her parça birbirine **tek bir yoldan** bağlı olsun. Bir bug çıktığında nereden geldiği belli olsun ve birebir tekrar üretilebilsin. Sanat ise oyunun kurallarına dokunmadan değiştirilebilsin.

```
                ┌──────────────────────── içerik (data) ────────────────────────┐
                │ src/core/data/content.ts  semboller · birimler · düşmanlar ·   │
                │                           geceler · denge sayıları             │
                └───────────────┬────────────────────────────────────────────────┘
                                │ validateContent()  ← her id bağlantısını kontrol eder
                                ▼
 Giriş (fare/klavye) ──Command──▶  Game.dispatch  ──değiştirir──▶  RunState (düz JSON)
 src/main.ts                      src/core/game.ts                     │
                                       │  │                            │ her kare okunur
                         komut kaydı ◀─┘  └──Event──▶ EventBus ──┬─▶ Fx (efektler)
                         (seed + log)                            ├─▶ Sfx (ses)    
                                                                 └─▶ testler
                                                                       │
 Renderer (src/render/renderer.ts) ◀── layout.ts (konumlar) ◀── sprites.ts (SANAT)
```

## Kurallar

1. **Durum sadece komutla değişir.** UI asla `state`'e yazmaz; `game.dispatch({type:'spin'})` gibi komut gönderir. Komutlar: `spin`, `place`, `sell`, `startNight`, `advance`, `forgeBuy`, `forgeRemove`, `forgeGild`, `chooseRelic`, `edict`, `continueEndless`.
7. **Kayıt = tekrar oynatma.** Yarım kalan oyun ayrı bir kayıt biçimi değil; bug raporuyla aynı şey (seed + seçenekler + komut kaydı). Devam etmek, o kaydı tekrar oynatmaktır.
2. **Tüm rastgelelik seed'li.** `Rng` (mulberry32) dışında `Math.random` oyun mantığında yasak. Aynı seed + aynı komut kaydı = birebir aynı oyun.
3. **Olaylar sadece bildirir.** `EventBus` dinleyicileri (efekt, ses, analitik) durumu değiştirmez.
4. **İçerik veridir.** Yeni birim, düşman veya gece eklemek için `content.ts`'e satır eklenir; mantık dosyalarına dokunulmaz.
5. **Sanat tek noktadan.** Her tanım bir `sprite` anahtarı taşır (`unit.archer`). Karakter ve ikon çizimleri `src/render/art.ts`'de (bkz. `docs/08-sanat-yonu.md`), piksel yedekleri `sprites.ts`'de. 3D dünya oyun durumunu sadece okur ve olay ağını dinler, durumu asla değiştirmez.
6. **Konumlar tek noktadan.** Çizim ve tıklama aynı `layout.ts` dikdörtgenlerini kullanır; "tıkladığım yer başka çıktı" bug'ı olamaz.

## Dosya haritası

| Dosya | Görev | DOM bilir mi? |
|-------|-------|---------------|
| `src/core/types.ts` | Tüm tipler: tanımlar, durum, komutlar | Hayır |
| `src/core/rng.ts` | Seed'li rastgelelik | Hayır |
| `src/core/events.ts` | Olay tipleri + EventBus | Hayır |
| `src/core/data/content.ts` | Tüm içerik ve denge sayıları | Hayır |
| `src/core/registry.ts` | id → tanım arama + bağlantı doğrulayıcı | Hayır |
| `src/core/reel.ts` | Çark: çekiliş, 8 hat, Kader Mührü | Hayır |
| `src/core/units.ts` | Kademe/bölge statları, birleştirme | Hayır |
| `src/core/combat.ts` | Gece savaşı, tick tabanlı | Hayır |
| `src/core/relics.ts` | Rölik etkilerini tek bir Modifiers nesnesinde toplar; oyunun geri kalanı yalnızca bunu sorar | Hayır |
| `src/core/dynasty.ts` | Hanedan: şan hesabı, hazine, miras. Oyuna sadece `RunOptions` (miras + bonus altın) olarak girer; bug kaydına yazılır | Hayır |
| `src/core/describe.ts` | Birim/düşman/sembol açıklamaları ve gece önizlemesi (bilgi kutuları buradan okur) | Hayır |
| `src/core/forge.ts` | Demirci: teklifler, çıkarma/varak fiyatı ve kuralları | Hayır |
| `src/core/game.ts` | Merkez: komut → durum → olay, kayıt/tekrar | Hayır |
| `src/render/sprites.ts` | Piksel sprite'lar (WebGL yoksa yedek sahne, sprite anahtarları, mantıksal boyutlar) | Evet |
| `src/render/art.ts` | **Sanat**: kukla parçaları (kafa/gövde/silah/ayak) ve yüksek çözünürlüklü ikonlar, `LOOKS` tablosu | Evet |
| `src/render3d/puppet.ts` | Kukla hareket eğrileri: bekleme, yürüme, vuruş, vurulma, ölüm... (saf, test edilir) | Hayır |
| `src/render3d/world.ts` | three.js 2.5D sahne: kale, ışık, gündüz/gece, karakterler, mermiler, parçacıklar, postprocessing | Evet |
| `src/render3d/debris.ts` | Rapier fiziğiyle ölüm parçaları (yalnızca görsel) | Evet |
| `src/dev/artsheet.ts` | Geliştirici sayfası: tüm karakter parçaları tek sayfada (`/artsheet.html`) | Evet |
| `src/render/layout.ts` | Ekran konumları | Hayır |
| `src/render/draw.ts` | Ortak yazı/buton çizimi | Evet |
| `src/render/hints.ts` | İlk oyun ipuçları: koşul görülüp ortadan kalkınca bir daha çıkmaz (saf, test edilir) | Hayır |
| `src/render/title.ts` | Başlangıç (Hanedan) ekranı | Evet |
| `src/audio/cues.ts` | **Ses haritası**: hangi olay hangi sesi çalar + ses tarifleri (saf veri, test edilir). Gerçek ses dosyalarına geçerken sadece oynatıcı değişir | Hayır |
| `src/audio/sfx.ts` | WebAudio oynatıcı, EventBus'ı dinler | Evet |
| `src/render/fx.ts` | Olaylardan efekt | Evet |
| `src/render/renderer.ts` | Çizim | Evet |
| `src/app/storage.ts` | Tarayıcının hatırladığı her şey: hanedan, ayarlar, ipuçları, yarım kalan oyun (Steam Cloud'a geçişte sadece bu dosya değişir) | Evet |
| `desktop/` | Electron masaüstü kabuğu (ayrı bağımlılıklar) | — |
| `src/main.ts` | Bağlantılar, giriş, oyun döngüsü, debug | Evet |

## Bug yakalama akışı

1. Oyunda bug görürsen **F9**'a bas. Seed ve komut kaydı panoya kopyalanır (konsola da yazılır, tekrar oynatma linkiyle birlikte).
2. Bana o JSON'u gönder.
3. Ben `tests/` altına bir test olarak koyarım: `Game.replay(rapor)` aynı anı birebir üretir. Bug'ı düzeltirim, test bir daha bozulmasını engeller.
4. `?replay=<base64>` linki aynı oyunu tarayıcıda yeniden oynatır. `?seed=123` ise belirli bir seed'le başlatır. Konsolda `__game` ile durumu inceleyebilirsin.

## Testler (`npm test`)

| Test | Neyi korur |
|------|-----------|
| `registry.test.ts` | İçerik ağı: sembol→birim, gece→düşman, tanım→sprite, renkler |
| `reel.test.ts` | Hatlar, kümeler, Kader Mührü, altın/lanet |
| `units.test.ts` | Bölge bonusları, kademe, birleştirme, kapasite, satış |
| `combat.test.ts` | Gece savaşı, koçbaşı davranışı, gece ödülleri, faz kuralları, arbaletçi menzili, öfke sayacı, seed 95 kilit regresyonu |
| `forge.test.ts` | Teklifler, alma, çıkarma sınırı ve artan fiyat, varak kuralları, şafakta yeni teklif |
| `acts.test.ts` | 3 perde/boss yapısı, zırh, şaman iyileştirmesi, Sonsuz mod zorlaşması |
| `dynasty.test.ts` | Şan hesabı, kayıt bozulmasına dayanıklılık, hazine/miras, miraslı oyunun birebir tekrar oynatılması |
| `audio.test.ts` | Ses tarifleri geçerli, tam bir oyunda önemli anlar sessiz kalmıyor |
| `hints.test.ts` | İpuçları sırayla çıkıp kayboluyor |
| `relics.test.ts` | Her rölik etki tipi, seçim zorunluluğu, tekrar teklif edilmeme, 3 fermanın davranışı |
| `fuzz.test.ts` | Binlerce rastgele (çoğu geçersiz) komut: reddedilen komut durumu değiştirmez, kapasite/altın/can kuralları hiç bozulmaz, rastgele oyun birebir tekrar oynanır |
| `describe.test.ts` | Her birim/düşman/sembolün açıklaması okunur, gece önizlemesi doğru |
| `sim.test.ts` | Bot 200 tam oyun oynar: çökme yok, NaN yok, her gece biter + **denge raporu** + Demirci'nin etkisi (kullanan bot kullanmayandan iyi mi?) + tekrar oynatma birebir aynı |

## Neden Godot değil de TypeScript?

Godot'u bu bulut ortamında çalıştırmak için izin çıkmadı. TypeScript ise burada kendim çalıştırabildiğim, test edebildiğim ve ekran görüntüsüyle kontrol edebildiğim bir yığın. "Bug çıkınca dönüp kolayca düzeltebilmek" isteğine en iyi o uyuyor. Steam'e masaüstü sürüm Electron (veya Tauri) ile paketlenir; Vampire Survivors da bu yolla (web teknolojisi + Electron) çıkmıştı. Çekirdek motor bağımsız olduğu için ileride başka bir motora geçmek gerekirse kurallar olduğu gibi taşınabilir.
