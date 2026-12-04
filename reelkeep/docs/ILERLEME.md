# İlerleme Notu

Bu dosya her özellik bitince güncellenir. Oturum ne zaman biterse bitsin, son durum burada yazar.

## Son durum

**Faz 1 · gri kutu prototip devam ediyor.** Her adım testlerden geçirilip `claude/inspiring-mccarthy-iyhugf` dalına gönderiliyor.

| # | Özellik | Durum | Test |
|---|---------|-------|------|
| 1 | Çekirdek: çark, birimler, birleştirme, kale bölgeleri, gece savaşı, 1. Perde | ✅ | 27 |
| 2 | Demirci: sembol teklifi, çıkarma, altın varak | ✅ | +10 |
| 3 | Rölikler (14 adet, geceden sonra 3'ten 1) ve Kraliyet Fermanı (3 adet, gecede 1 kez) | ✅ | +12 |
| 4 | Hanedan (varis, kalıcı ilerleme) | ⏳ sırada | |
| 5 | Ses (WebAudio ile üretilen efektler) | ⏳ | |
| 6 | Başlangıç ekranı, ipuçları | ⏳ | |
| 7 | 2. ve 3. Perde, yeni boss'lar, Sonsuz mod | ⏳ | |
| 8 | Denge turu (şu an bot %93 kazanıyor, oyun fazla kolay) | ⏳ | |

## Notlar ve bulgular

- **Sonsuz para açığı** (yedek dolunca otomatik satış altını çevirme maliyetini geçiyordu): kapatıldı.
- **Demirci erken oyunda tuzak:** İlk gün sembol alan bot 1. gecede ölüyor. Yatırım kararı olarak tasarıma uygun.
- **Rölikler oyunu kolaylaştırdı:** Bot kazanma oranı %86'dan %93,5'e çıktı. 2. ve 3. Perde eklenince zorluk birlikte ayarlanacak.
- Godot bu ortamda çalıştırılamadığı için motor TypeScript oldu (bkz. `06-mimari.md`).
- Yeni GitHub reposu açma izni yok; proje şimdilik `bartuinsta1/new` reposunun `reelkeep/` klasöründe.

## Kontroller (özet)

Boşluk: çevir · Enter: gece · F: ferman · D: demirci · 1/2/3: rölik seç · S: sat · F9: bug kaydı
