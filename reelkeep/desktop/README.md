# Reelkeep · Masaüstü (Steam) sürümü

Web sürümüyle aynı oyun, Electron kabuğu içinde. Yazı tipi oyuna gömülü, internet gerekmez.

## Çalıştırma (kendi bilgisayarında)

```bash
cd desktop
npm install          # Electron'u indirir (~100 MB, bir kez)
npm start            # oyunu derler ve pencerede açar (F11: tam ekran)
npm run dist         # Windows + Linux için paket klasörü üretir: desktop/dist/
```

> Not: Bu klasör bulut oturumunda hazırlandı ama Electron orada çalıştırılıp denenemedi (izin yok). İlk `npm start` senin bilgisayarında yapılmalı; sorun çıkarsa çıktıyı bana gönder.

## Steam'e çıkış adımları

1. **Steamworks hesabı:** partner.steamgames.com → Steam Direct ücreti (100 $, oyun başına). App ID gelir.
2. **Steam entegrasyonu (başarımlar, bulut kaydı):** `steamworks.js` paketi eklenir, `main.cjs` içinde `require('steamworks.js').init(APP_ID)`. Başarımlar oyunun olaylarından (EventBus) tetiklenir; ör. `bossDied` → "İlk Boss".
3. **Bulut kaydı:** Hanedan ve yarım kalan oyun şu an `localStorage`'da. Steam Cloud için `src/app/storage.ts` içindeki `load/save` fonksiyonları dosyaya yazacak şekilde değiştirilir; oyunun geri kalanı değişmez.
4. **Paket yükleme:** `npm run dist` çıktısı SteamPipe (`steamcmd` + depot betiği) ile yüklenir.
5. **Mağaza sayfası:** kapsül görselleri (başlık 920×430, küçük 462×174, ana 1232×706, dikey 748×896), kütüphane görselleri (kapsül 600×900, hero 3840×1240, logo en fazla 1280×720), en az 5 ekran görüntüsü (1920×1080), fragman. Güncel ölçüler: partner.steamgames.com/doc/store/assets
7. **Yapay zekâ beyanı:** Steamworks içerik anketinde, oyuncunun gördüğü yapay zekâ destekli içerik (çizimleri üreten kod, metinler) beyan edilir.
6. **Demo / Next Fest:** 1. Perde (5 gece) demo olarak ayrı bir App ID ile.

## Steamworks köprüsü (başarımlar, bulut kayıt, overlay)

- `steam.cjs` Steam'i `steamworks.js` ile açar. Paket `optionalDependencies` içinde: kurulamazsa ya da Steam kapalıysa oyun yine açılır, kayıt yalnız yerel dosyaya yazılır.
- App ID `steam_appid.txt` dosyasından (ya da `STEAM_APP_ID` ortam değişkeninden) okunur. Şu an **480** (Valve'ın test uygulaması Spacewar). Steamworks'ten gerçek App ID'yi alınca bu dosyayı değiştir.
- Başarımlar: oyun `ACH_` öneksiz BÜYÜK HARF API adlarıyla açar (ör. `FIRST_NIGHT`). Tam liste ve adlar: `docs/14-steam-magaza.md`. Steamworks panelinde aynı API adlarıyla tanımla.
- Bulut kayıt: kayıt `userData/reelkeep-save.json` dosyasına ve Steam Cloud'a (`reelkeep-save.json`) yazılır; açılışta hangisinin `savedAt` değeri yeniyse o kullanılır. Steamworks'te Steam Cloud'u aç, kota olarak 1 MB yeterli.
- Overlay: `electronEnableSteamOverlay()` ile açılır (Shift+Tab).
- Kumanda: tarayıcı Gamepad API'si kullanılır; Steam Input'ta "Gamepad" şablonu yeterli.
