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

## 5 Aralık 14:06 (TR) — EVAA/USDT (MEXC) long fikri
- Fikir: "10,0060'dan long". Not: o an fiyat **0,5504**'tü (gün +%15,9); 10,0667 grafikteki imleç çizgisiydi.
- Coin birkaç günde ~16–20 $ tepeden ~0,47'ye çökmüş (≈ %-97), sonra küçük sıçrama.
- Bot kurallarına göre: BTC 24s %-15 → VETO. Ayrıca bot sadece spot işlem yapar, long/kaldıraç yok; MEXC'de de taramıyor.
- 3 saat sonra (17:08 TR) tekrar bakılacak.

### Sonuç (17:05 TR)
- Fiyat **0,4961** (14:06'da 0,5504) → 0,55'ten long açılsaydı **%-9,9** (kaldıraçsız; 10 $'la ≈ -1 $). %15 stop (0,468) henüz çalışmamış olurdu.
- 10,006'dan long emri hiç dolmazdı (fiyat oraya yaklaşmadı).
- Uzun grafik: Kasım başında ~0,3 → Aralık başı ~20 $ → tekrar ~0,47. Tam pompala-boşalt döngüsü.
- Ders: çöküş sonrası küçük yeşil mum "dönüş" değildi; kural (BTC vetosu + skor ≥ 50) girmemeyi söylüyordu ve doğru çıktı.

## Sanal pozisyon (kâğıt üstünde) — EVAA/USDT short
- Açılış: 5 Ara ~17:10 TR, giriş **0,4961** (son görülen fiyat)
- Yön: **SHORT**, izole marj, **10 $ marj × 2x** = 20 $ pozisyon (~40,3 EVAA)
- Tasfiye: yaklaşık **0,73** (girişin ~%47 üstü; borsa bakım marjına göre biraz değişir)
- Kâr/zarar: fiyattaki her %1 düşüş ≈ +0,20 $, her %1 yükseliş ≈ -0,20 $ (komisyon/fonlama hariç)
- Plan: 3 saat sonra (~20:10 TR) ekran görüntüsüyle kontrol.
- Ara kontrol (~19:15 TR): fiyat **0,4679** → **+1,14 $** (marja göre %+11,4). Gün dibi 0,4350'ye inmişti (o an +2,46 $ idi). Günün zirvesi hâlâ 1,13 (girişten önce oluşmuştu); tasfiye seviyesi 0,73'e yaklaşılmadı.

## Sanal pozisyon — RITUAL/USD short
- Açılış: 5 Ara ~19:06 TR, giriş **0,05156** (gün -%33,7; A 0,07775 · Y 0,08245 · D 0,05036)
- Grafik: Kasım tabanı ~0,03–0,05 → Aralık başı ~0,42 → tekrar 0,05. EVAA ile aynı pompala-boşalt.
- Yön: **SHORT**, izole, **10 $ marj × 2x** = 20 $ pozisyon (~388 RITUAL)
- Tasfiye ≈ **0,076** (girişin ~%47 üstü) — günün zirvesi 0,0825 bunun ÜSTÜNDE, risk gerçek.
- **Stop: 0,068** (+%32 → ≈ -6,4 $), tasfiyeden önce çık.
- **Hedef: 0,040** (Kasım tabanı, -%22 → ≈ +4,4 $)
- Not: EVAA'dan zayıf kurulum — çoğu düşüş zaten olmuş, tabana az yer kaldı, risk/ödül < 1.
- Kontrol: ~22:06 TR

## Sanal pozisyon — XPL/U (Binance) short
- Açılış: 5 Ara ~19:07 TR, giriş **0,02577** (gün -%15,3)
- Grafik: pompala-boşalt değil, **uzun düşüş trendi**: Ekim ~0,12 → Kasım sonu ~0,045'te 3 hafta yatay → son 2 günde destek kırıldı, 0,026.
- Haber: Kasım sonu token kilit açılışı (arz baskısı).
- Yön: **SHORT**, izole, **10 $ marj × 2x** = 20 $ pozisyon (~776 XPL)
- **Stop: 0,033** (+%28 → ≈ -5,6 $) · **Hedef: 0,020** (-%22 → ≈ +4,4 $) · Tasfiye ≈ 0,038
- Risk: 2 günde ~%45 düştü, aşırı satım; 0,035–0,045 (eski destek) yönüne tepki gelebilir.
- Üç pozisyonun ortak kontrolü: ~22:08 TR

### 3 saat kontrolü (22:08 TR)
- XPL (Binance verisi, girişten beri 5 dk mumlar): son **0,02520** → **+0,44 $**. En yüksek 0,02774 (stop 0,033'e uzak), en düşük 0,02438 (o an +1,08 $).
- EVAA ve RITUAL: veri bu ortamdan alınamadı (MEXC kapalı, Binance'te yok) → ekran görüntüsü bekleniyor.
- Ekran görüntüleri (22:31 TR):
  - EVAA (Binance perp): **0,6004** (gün +%28,8) → **-4,20 $** (fiyat girişin %21 üstünde). Tasfiye 0,73'e %22 kaldı. Stop konmamıştı.
  - RITUAL (Coinbase USDC): **0,05433** → **-1,07 $**. Stop 0,068 girişten sonra aşıldı mı günlük mumdan doğrulanamadı.
  - XPL: **0,02514** → **+0,49 $**.
  - **Toplam: ≈ -4,78 $** (30 $ marj üzerinden %-16).
- Ders: EVAA'da tam uyarılan şey oldu — çöküş sonrası coinde 3 saatte %+29 sıçrama (short squeeze). Stopsuz short = en büyük hata. Düşüş trendi en net olan (XPL) tek kârlı olan.
- **KAPATILDI (22:35 TR):** EVAA -4,20 $ · RITUAL -1,07 $ · XPL +0,49 $ → **Toplam -4,78 $**

## Sanal LONG'lar — 5 Ara ~22:40 TR (hepsi izole 10 $ marj × 2x)
Piyasa: BTC 24s %-10,9 (dip 40.833, şimdi 43.248). Korku/Açgözlülük **9** (aşırı korku). Sebep: kuantum/şifreleme korkusu + kaldıraç tasfiyeleri, marjin çağrıları (Trump Media). Son haber: "Bitcoin 44.600'e toparlandı, OpenAI ve Anthropic şifreleme tehdidini küçümsedi".
Not: botun kuralı (BTC 24s %-6 vetosu) bu alımları YASAKLIYOR — bu bilinçli bir kural dışı deneme. Üçü de BTC'ye bağlı, aslında tek bahis.

| Coin | Giriş | Stop | Hedef |
|---|---|---|---|
| BTC | 43.248 | 40.500 (-%6,4 → -1,28 $) | 48.000 (+%11 → +2,20 $) |
| ETH | 1.319,6 | 1.230 (-%6,8 → -1,36 $) | 1.500 (+%13,7 → +2,73 $) |
| SOL | 56,54 | 51,50 (-%8,9 → -1,78 $) | 62,50 (+%10,5 → +2,11 $) |

## Sanal LONG ek — ALGO, CKB (5 Ara ~22:44 TR, izole 10 $ × 2x) — kullanıcı tercihi
Çöküşte yükselen "güçlü" coinler (momentum). Zirveye yakın giriş.

| Coin | Giriş | Stop | Hedef |
|---|---|---|---|
| ALGO | 0,1278 (24s +%36) | 0,1190 (-%6,9 → -1,38 $) | 0,1500 (+%17,4 → +3,47 $) |
| CKB | 0,001668 (24s +%81) | 0,00150 (-%10,1 → -2,01 $) | 0,00210 (+%25,9 → +5,18 $) |

Açık toplam: 5 long (BTC, ETH, SOL, ALGO, CKB), 50 $ marj.

### Long'ların kontrolü — 6 Ara 18:38 (Binance 5 dk mumlarıyla)
| Coin | Sonuç | K/Z |
|---|---|---|
| CKB | **HEDEF** 0,00210 (05:30) — sonra 0,001576'ya düştü | **+5,18 $** |
| SOL | **HEDEF** 62,50 (18:20) | **+2,11 $** |
| ETH | açık, 1.456 (en düşük 1.312,65 — stopa yaklaşmadı) | +2,07 $ |
| BTC | açık, 46.883 (en yüksek 47.314, hedef 48.000) | +1,68 $ |
| ALGO | **STOP** 0,1190 (06:45) — sonra 0,1312'ye döndü | **-1,38 $** |
| **Toplam** | | **+9,66 $** (50 $ marjın %19'u) |
Ders: Hedefe önceden konmuş emir CKB'de kârı kurtardı (kapatmasaydık şu an -1,10 $). ALGO'da dar stop dipte patladı.

## 5 yeni sanal işlem — 6 Ara ~18:45 (izole 10 $ × 2x)
Haber: "OpenAI ve Anthropic: kriptografinin zayıflıkları var ama acil tehdit yok" → rahatlama rallisi. Korku/Açgözlülük hâlâ **8**, "Bitcoin VIX FTX dönemini aştı" (zirve korku). Genel toparlanma: SOL +%15, DOGE +%17, PEPE +%29.
Ders uygulandı: stoplar biraz daha geniş (ALGO'daki gibi dipte patlamasın).

| Coin | Yön | Giriş | Stop | Hedef |
|---|---|---|---|---|
| NEAR | long | 2,999 | 2,78 (-%7,3 → -1,46 $) | 3,40 (+%13,4 → +2,67 $) |
| DOGE | long | 0,04957 | 0,0458 (-%7,6 → -1,52 $) | 0,0560 (+%13 → +2,60 $) |
| PEPE | long | 0,00000362 | 0,00000330 (-%8,8 → -1,77 $) | 0,00000420 (+%16 → +3,20 $) |
| STRK | long | 0,06522 | 0,0590 (-%9,5 → -1,91 $) | 0,0780 (+%19,6 → +3,92 $) |
| CKB | **short** | 0,001574 | 0,00178 (+%13 → -2,62 $) | 0,00130 (-%17,4 → +3,48 $) |
Hâlâ açık: BTC (43.248), ETH (1.319,6).

## Geçmiş veri simülasyonu — elle yöntemimiz (6 Ara)
Kural: rastgele bir anda günün en çok yükselen 4 coini long + sönen pompayı (7g +%30, 24s -%10) short; BTC 24s -%8 altındaysa önce BTC/ETH/SOL long. 10 $ × 2x, long stop -%8 / hedef +%15, short stop +%13 / hedef -%17, komisyon dahil. **4 saat sonra** bakıldı. Veri: Binance 1 saatlik, 69 coin, 9 Tem → 6 Ara 2026. Betik: `scripts/elle_simulasyon.py`.

| Test | İşlem | Kazanma | Toplam |
|---|---|---|---|
| Ana (30 rastgele an) | 115 | %41 | **-4,68 $** |
| Aynı anlar, coin rastgele | 115 | %37 | -16,67 $ |
| 4 tekrar (başka rastgele anlar) | ~450 | %38–49 | -10,98 / -6,18 / +6,20 / -0,41 $ |
| Büyük (600 an) | 2.309 | %40 | **-126 $** (işlem başı -0,055 $) |
| Büyük, coin rastgele | 2.309 | %43 | -121 $ |
| Büyük, 24 saat tutulsa | 2.314 | %39 | -326 $ |
| Sadece "korku dibi" (BTC/ETH/SOL, 5 gün) | 15 | %67 | +2,73 $ (24 saatte -1,53 $) |
| Sadece sönen pompa short (büyük test) | 80 | %57 | +8,75 $ (24 saatte +25 $) |

Sonuç: "en çok yükseleni al" yöntemi uzun vadede **zarar** ediyor; rastgele coin seçmekten anlamlı farkı yok (komisyon + 4 saatte çoğu hiçbir yere gitmiyor). Son 2 günün +4,88 $'ı büyük ihtimalle şans + piyasanın dipten dönmesi. Umut veren tek parça: sönen pompaları short'lamak (az örnek, 80 işlem) ve aşırı korkuda büyüklere long (çok az örnek, 15 işlem).

## İki kuralın 2 yıllık testi (Aralık 2024 → Aralık 2026, 69 coin, saatlik)
Eğitim: ilk %70 (→ 1 May 2026), sınav: son %30. Ayar eğitimdeki sıraya göre seçildi. 10 $ × 2x, komisyon dahil, fonlama hariç. Betik: `scripts/kural_testi.py`.

**KURAL 1 — sönen pompa SHORT:** 7g > +%50 ve 24s < −%10 → short, stop +%25, hedef −%30, en fazla 72 saat.
- Eğitim: 44 işlem, %64 kazanma, **+23,9 $** · Sınav: 32 işlem, %59 kazanma, **+15,2 $**
- Eğitimde kârlı 9 ayarın 9'u sınavda da kârlı → tutarlı. Ama seyrek: 2 yılda ~76 işlem (ayda ~3).

**KURAL 2 — aşırı korku LONG:** BTC 24s < −%8 → BTC/ETH/SOL long, stop −%6, hedef +%15, en fazla 72 saat.
- Eğitim: 21 işlem, %81, **+24,4 $** · Sınav: 12 işlem, %50, **+3,1 $**
- Eğitimde kârlı 24 ayarın sadece 9'u sınavda kârlı → zayıf/şansa açık. Çok seyrek (2 yılda ~11 olay).

Şu an (18:55): Kural 1'e uyan tek coin CKB (7g +%91, 24s −%15) — zaten short'tayız. Kural 2 kapalı (BTC 24s +%8,7).

### 5 işlem KAPANDI (6 Ara 22:40, 3 saat doldu; stop/hedef değmedi)
| Coin | Yön | Giriş → Çıkış | K/Z |
|---|---|---|---|
| NEAR | long | 2,999 → 2,983 | −0,11 $ |
| DOGE | long | 0,04957 → 0,04932 | −0,10 $ |
| PEPE | long | 0,00000362 → 0,00000349 | −0,72 $ |
| STRK | long | 0,06522 → 0,06628 | +0,33 $ |
| CKB | short | 0,001574 → 0,001521 | +0,67 $ |
| **Toplam** | | | **+0,07 $** |
Açık kalanlar: BTC 46.107 (+1,32 $), ETH 1.437 (+1,78 $).
Bundan sonraki işlemler kurallı sanal defterde: `research/paper_ledger.csv` (bkz. [[Sistem Araştırması]]).

## Düzeltme (9 Ara 15:31 TR) — BTC/ETH long'ları çoktan hedefte kapanmış
Saatlik veriye geri bakınca: **BTC 7 Ara 08:00 TR'de 48.000 hedefine**, **ETH 7 Ara 11:00 TR'de 1.500 hedefine** değmiş (stopa hiç yaklaşmadılar). 7 Ara akşamki raporda bunları yanlışlıkla "açık" saymıştım.
| Coin | Giriş | Çıkış | Sonuç |
|---|---|---|---|
| BTC long | 43.248 | 48.000 (hedef) | **+2,20 $** |
| ETH long | 1.319,6 | 1.500 (hedef) | **+2,73 $** |
**Elle işlemler toplamı (hepsi kapandı): +6,13 $** (ilk 3 short −4,78 · 5 long +5,91 · BTC/ETH +4,93 · 6 Ara 5'li +0,07).

