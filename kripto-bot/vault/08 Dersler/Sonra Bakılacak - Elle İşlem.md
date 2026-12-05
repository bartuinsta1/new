---
tür: not
tarih: 2026-12-05
tags: [sonra-bak, elle-işlem]
---
# Sonra bakılacak: botun kurallarıyla elle (anlık) işlem

Fikir: Botu beklemeden, aynı kurallarla kendi kararımızla anlık işleme girmek.
Bağlantılar: [[Strateji]] · [[Çıkış Kuralları]] · [[Kırmızı Bayraklar]]

## 5 Aralık 2026 tarama anı
- `python -m bot scan` çalıştırıldı: BTC 24 saatte **%-15,4** → bütün coinlerde VETO (piyasa çöküşte), alım yok.
- Teknik olarak en güçlü görünenler (veto olmasa bile skor 50 eşiğinin altında):
  STRK +48.8 · MEME +37.9 · ALGO +23.8
- Sonuç: kurallar o an "hiçbir şey alma" diyordu.

## Elle işlem kontrol listesi (botun kuralları)
Alım öncesi, hepsi EVET olmalı:
1. BTC son 24 saatte %6'dan fazla düşmedi mi?
2. Coinde hack/delist/dava/soruşturma haberi yok mu? ([[Kırmızı Bayraklar]])
3. `python -m bot analyze COIN/USDT` skoru **50 veya üstü** mü?
4. RSI 85'in altında mı (tepeden almıyor muyuz)?
5. Açık pozisyon 5'ten az ve toplam yatırılan 75 $'ın altında mı? Bugünkü zarar 20 $'ı geçmedi mi?
6. Son 12 saatte bu coinde stop olmadık mı?

Giriş: 10–15 $ (skor yükseldikçe 15'e yakın).
Alır almaz borsaya emirleri koy:
- Stop: girişin **%15 altı**
- Kâr al 1: **+%25**'te yarısını sat
- Kâr al 2: **+%60**'ta kalanını sat
- +%25 görülünce stop'u giriş fiyatına çek
- 14 gün olduysa sonuç ne olursa olsun çık

## Neden dikkat
- Elle işlemde en büyük risk kuralı esnetmek ("bu sefer farklı").
  Kurallar ancak her seferinde aynı uygulanırsa test sonuçlarına benzer sonuç verir.
- Test sonucu küçük ama pozitifti (180 günde ~+28 $ / 75 $ kasa); "yüksek kârlılık" eşiğini geçmedi.
