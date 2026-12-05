# İlerleme Notu

Bu dosya her özellik bitince güncellenir. Oturum ne zaman biterse bitsin, son durum burada yazar.

## Son durum

**Faz 1 · gri kutu prototip devam ediyor.** Her adım testlerden geçirilip `claude/inspiring-mccarthy-iyhugf` dalına gönderiliyor.

| # | Özellik | Durum | Test |
|---|---------|-------|------|
| 1 | Çekirdek: çark, birimler, birleştirme, kale bölgeleri, gece savaşı, 1. Perde | ✅ | 27 |
| 2 | Demirci: sembol teklifi, çıkarma, altın varak | ✅ | +10 |
| 3 | Rölikler (14 adet, geceden sonra 3'ten 1) ve Kraliyet Fermanı (3 adet, gecede 1 kez) | ✅ | +12 |
| 4 | Hanedan: Şan, aile hazinesi (miras rölik), hazine (başlangıç altını), varis isimleri, tarayıcıda kayıt | ✅ | +6 |
| 5 | Ses: 30 efekt, olaylardan anında üretiliyor (dosya yok), M ile aç/kapa | ✅ | +2 |
| 6 | Başlangıç ekranı (Hanedan) ve 8 adımlı ilk oyun ipuçları (bir kez görülür, tarayıcıda saklanır) | ✅ | +2 |
| 7 | 2. ve 3. Perde (15 gece), 5 yeni düşman (arbaletçi, şaman, zırhlı, Veba Anası, Kara Şövalye), Sonsuz mod, öfke sayacı | ✅ | +7 |
| 8 | Denge turu 1: bot %80,5 → %62; ölümler 9. ve 13-15. gecelere yayıldı, ilk gece yumuşatıldı | ✅ | |

## Oynamak için

- **Tarayıcıda:** https://claude.ai/artifact/3GYwfFw6WHy88nqehokmhj (özel link; telefonda yatay tut)
- **Yerelde:** `npm install && npm run dev`

## Sıradaki adımlar (karar senin)

1. **Oyna ve hisset:** İlk 2-3 gece sana nasıl geliyor? Çark çok mu şans, Demirci anlaşılıyor mu? Takıldığın yerde F9'a basıp kaydı bana gönder.
2. **Sanat yönü:** Şu anki çizimler geçici. Bir tarz seçersen (ör. 16×16 daha detaylı piksel, ya da el çizimi) sadece `sprites.ts` değişir.
3. **Denge turu 2:** Veba Anası'na özel mekanik, Demirci'ye bağımlılığın azaltılması, Hanedan ödüllerinin zorluğa etkisi.
4. **Steam yolu:** Electron paketleme + steamworks.js, demo kapsamı (1. Perde), mağaza sayfası görselleri.
5. **Ayrı repo:** GitHub'da boş bir `reelkeep` reposu açarsan projeyi oraya taşırım.

## Notlar ve bulgular

- **Sonsuz para açığı** (yedek dolunca otomatik satış altını çevirme maliyetini geçiyordu): kapatıldı.
- **Demirci erken oyunda tuzak:** İlk gün sembol alan bot 1. gecede ölüyor. Yatırım kararı olarak tasarıma uygun.
- **Rölikler oyunu kolaylaştırdı:** Bot kazanma oranı %86'dan %93,5'e çıktı. 2. ve 3. Perde eklenince zorluk birlikte ayarlanacak.
- Godot bu ortamda çalıştırılamadığı için motor TypeScript oldu (bkz. `06-mimari.md`).
- Yeni GitHub reposu açma izni yok; proje şimdilik `bartuinsta1/new` reposunun `reelkeep/` klasöründe.

- **Sonsuz gece kilidi:** Arbaletçiler uzaktan kapı muhafızlarını vururken rahipler onları iyileştiriyordu, gece hiç bitmiyordu (seed 95). Düzeltme: arbaletçi sadece sur/kule birimlerini uzaktan vurur, yoksa kapıya yürür. Ayrıca 120 saniyeden sonra düşmanlar **öfkelenir** (saniyede +%5 hasar), böylece her gece mutlaka biter. Regresyon testi eklendi.
- **Sonsuz mod:** Zafer ekranındaki SONSUZ MODA DEVAM, son perdenin gecelerini her seferinde %15 daha güçlü düşmanlarla tekrar eder.

- **Hanedan:** Her gece 1 şan, her biten perde +5, zafer +10, sonsuz gecelerde gece başına +2. Şanla aile hazinesine sırayla rölik açılır (8, 12, 16… şan) ya da hazine büyütülür (3 seviye, her biri +3 başlangıç altını). Yeni hükümdar hazineden seçtiği bir rölikle başlar. Miras ve bonus bug kaydına yazılır, tekrar oynatma birebir aynı kalır.

- **Denge bulgusu:** Demirci'yi hiç kullanmayan bot artık %3,5 kazanıyor, kullanan %62. Demirci oyunun omurgası oldu. Bu bilinçli bir tercih olabilir, ama oyuncuya erken öğretilmesi şart (ipucu sisteminde var).
- **Denge bulgusu:** 2. Perde'de bot sadece 9. gecede ölüyor; Veba Anası boss'u fazla kolay. Bir sonraki denge turunda boss'a özel bir mekanik (ör. ölünce zehir bulutu) eklenebilir.

## Kontroller (özet)

Boşluk: çevir · Enter: gece · F: ferman · D: demirci · 1/2/3: rölik seç · S: sat · F9: bug kaydı
