# Reelkeep · Masaüstü (Steam) sürümü

Web sürümüyle aynı oyun, Electron kabuğu içinde. İnternet gerekmez.

## Bilgisayarında dene

```bash
cd desktop
npm install          # bir kez, ~100 MB
npm start            # oyunu derler ve pencerede açar (F11: tam ekran)
```

## Steam paketleri

```bash
npm run dist         # tam oyun: dist/full/win-unpacked, dist/full/linux-unpacked
npm run dist:demo    # demo:     dist/demo/win-unpacked, dist/demo/linux-unpacked
npm run dist:mac     # yalnız bir Mac üzerinde çalışır (tam + demo, Intel + Apple Silicon)
```

Durum (Aralık 2026): Linux paketi (tam ve demo) açılıp denendi, kayıt dosyası okundu. Windows paketi (tam ve demo) Ocak 2027'de gerçek bir Windows 11 bilgisayarında denendi: açılıyor, oynanıyor, kayıt kapat-aç sonrası duruyor. Steam bağlantısı (başarım, bulut) gerçek App ID ile **henüz denenmedi**. Windows'ta Steam katmanı (Shift+Tab) bilerek kapalı: açıkken çift ekran kartlı dizüstüler zayıf kartı kullanıyor. Mac paketi yalnızca ayarlı, hiç oluşturulmadı. Steam dışında Mac'te açılması için Apple imzası (yılda 99 $ geliştirici hesabı) gerekir.

## Steam'e yükleme

1. Steamworks hesabı aç, oyun başına 100 $ öde. Tam oyun ve demo için iki ayrı App ID gelir.
2. `steam_appid.txt` (tam) ve `steam_appid_demo.txt` (demo) içindeki **480** yerine gerçek numaraları yaz. 480 Valve'ın test uygulamasıdır.
3. `steam/app_build_full.vdf` ve `steam/app_build_demo.vdf` içindeki `..._APP_ID` ve `..._DEPOT_...` yerlerine Steamworks'teki numaraları yaz.
4. `npm run dist` ve `npm run dist:demo`.
5. Yükle: `steamcmd +login KULLANICI +run_app_build "TAM/YOL/desktop/steam/app_build_full.vdf" +quit` (demo için öteki dosya).
6. Steamworks → Installation → Launch Options: Windows `Reelkeep.exe`, Linux `reelkeep` (demo: `Reelkeep Demo.exe`, `reelkeep-demo`).
7. Steamworks → Builds: yüklenen sürümü önce gizli bir "beta" dalında dene, sonra yayına al.

`steam_appid.txt` depoya yüklenmez (vdf dosyaları dışarıda bırakır); Steam oyunu açarken numarayı kendisi verir.

## Steam köprüsü

- `steam.cjs`, Steam'i `steamworks.js` ile açar. Steam kapalıysa oyun yine çalışır, kayıt yalnız yerel dosyada durur.
- Başarımlar BÜYÜK HARF API adlarıyla açılır (ör. `FIRST_NIGHT`). Tablo: `docs/14-steam-magaza.md`, simgeler: `store/achievements/`.
- Bulut kayıt: `userData/reelkeep-save.json` ve Steam Cloud. Açılışta yenisi kullanılır.
- Kumanda: Steam Input'ta "Gamepad" şablonu yeterli.
