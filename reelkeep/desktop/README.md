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
5. **Mağaza sayfası:** kapsül görselleri (460×215, 616×353, 231×87, 374×448, 1920×620 arka plan), en az 5 ekran görüntüsü, fragman.
6. **Demo / Next Fest:** 1. Perde (5 gece) demo olarak ayrı bir App ID ile.
