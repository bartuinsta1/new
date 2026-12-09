---
tür: araştırma
başlangıç: 2026-12-06
bitiş: 2026-12-09
tags: [araştırma, sistem]
---
# Sistem araştırması — hedef: ayda 30.000 TL

Hedef: ayda 30.000 TL ≈ **587 $** (1 USDT = 51,11 TL, 6 Ara 2026).
Kod: `research/lab.py` (strateji laboratuvarı), `research/portfolio.py` (birleşim + Monte Carlo + sermaye), `research/live.py` (ileriye dönük sanal test, defter: `research/paper_ledger.csv`).
Ölçü birimi **R** = stop'a kadar olan kayıp. Aylık $ = işlem başı risk × aylık R.

## Gün 1 (6 Ara) — 8 strateji ailesi, ~300 ayar, 2 yıl (Ara 2024 → Ara 2026), 69 coin
Eğitim: ilk %70 (→ 1 May 2026), sınav: son %30. Maliyet %0,2 gidiş-dönüş.

| Aile | Sınavda tutan | Not |
|---|---|---|
| Kırılım LONG (20g zirve + hacim, iz süren stop) | 4/4 | Asıl motor ama dalgalı: 6 dönemden 2'si çok iyi, 4'ü hafif eksi |
| Haftalık tersine SHORT (7g en çok yükselen 5) | 4/4 | İstikrarlı, küçük |
| Sönen pompa SHORT | 28/33 | İstikrarlı, küçük |
| Büyüklerde trend LONG | 7/7 | Az işlem |
| Korku dibi LONG | 10/22 | Az işlem, şansa açık |
| Tek coin çöküş tepkisi LONG | 0/13 | ❌ elendi |
| Tek coin pompa SHORT | 3/5, ~0 | ❌ elendi |
| Haftalık momentum LONG | 0/3 | ❌ elendi |

**Birleşik portföy (5 strateji, ayda ~49 işlem):** ortanca ay +7,3R, en kötü ay −19,5R, 25 aydan 8'i zararlı; sınav döneminde ortanca +11R.
Monte Carlo: zararlı ay olasılığı %20; kötü ay (%10) −3,8R; en büyük düşüş 34R.

**Sermaye (işlem başı risk %0,5):** ortanca ayda 30.000 TL için ≈ **16.500 $ (~0,84 M TL)**. Aynı sermayeyle kötü ayların %10'unda ≈ −16.000 TL, geçmişteki en kötü düşüş ≈ −143.000 TL.
→ "Her koşulda en az 30.000 TL" **hiçbir sermayeyle garanti edilemez** (ayların ~%20'si zararlı).

Dikkat: coin evreni bugünkü hacme göre (hayatta kalma yanlılığı). Kırılım sadece başta var olan coinlerde de kârlı (sınav ort +0,30R) ama daha zayıf.

## Plan (Gün 2–3)
1. ✅ 5 yıllık veri indi; seçilen ayarlar görülmemiş 2022–24'te test edildi (yukarıda).
2. ✅ Kayan pencereli (walk-forward) ayar seçimi — 5 yıllık veriyle.
2b. ✅ Short'lara piyasa rejimi filtresi (örn. sadece BTC 50g ortalamanın altındayken) — 2022–24 çöküşü düzeliyor mu? Eğitimde seç, görülmemişte dene.
2c. ✅ Long portföyde aylık dalgalanmayı azaltma (risk bölüştürme, korku dibi ağırlığı).
3. ✅ Pozisyon limitleri (tur 1).
4. ✅ Maliyet duyarlılığı (tur 1) + fonlama stres testi (Gün 3 tur 2).
5. İleriye dönük sanal test: her 6 saatte `python -m research.live`.
6. ✅ Son gün: kurallar + sermaye/risk önerisi → [[Nihai Rapor - 30k TL Sistemi]]. Bota ekleme kullanıcı onayı bekliyor.

## Gün 1, tur 1 (6 Ara 21:31 TR) — pozisyon limiti + maliyet (`research/limits.py`)
Aynı coinde aynı anda tek pozisyon (stratejiler arası), 2 yıl, 5 strateji:

| Limit | İşlem | Ortanca ay | En kötü ay | Zararlı ay | Sınav ortanca | En büyük düşüş |
|---|---|---|---|---|---|---|
| Limitsiz | 1009 | +7,2R | −21,5R | 9/25 | +8,9R | 40,9R |
| En çok 20 açık (strateji başı 8) | 821 | +5,8R | −18,4R | 8/25 | +5,5R | 29,1R |
| En çok 12 açık (5) | 744 | +1,6R | −15,3R | 10/25 | −0,3R | 26,2R |
| En çok 8 açık (3) | 568 | +1,7R | −7,0R | 8/25 | +1,3R | 21,6R |

- **Maliyet önemsiz:** %0,2 → %0,4 ortanca ayı sadece ~0,4R düşürüyor.
- **Limit çok önemli:** kazancın çoğu kırılım stratejisinin boğa dönemlerinde aynı anda çok sayıda pozisyon açmasından geliyor. 12'nin altına inince sistem neredeyse sıfıra iniyor.
- Pratik ayar adayı: **en çok 20 açık, strateji başı 8** → ortanca ay +5,8R. İşlem başı %0,5 riskle aynı anda en çok %10 risk.
  - Bu ayarla ortanca ayda 30.000 TL için sermaye ≈ 587 $ / (5,8 × %0,5) ≈ **20.000 $ (~1 M TL)**.

## Gün 1, ek (6 Ara 22:10 TR) — 5 yıllık veri: GÖRÜLMEMİŞ 2022–2024 testi ⚠️
Ayarlar 2025–26 verisiyle seçilmişti; 2021-12 → 2024-12 dönemine hiç bakılmamıştı (34 coin o dönemde var). `research/oos_2022.py`

| Strateji | 2022–24 (görülmemiş) | 2025–26 |
|---|---|---|
| Kırılım LONG | 800 işlem, ort +0,070R, **+55,7R** | +80,5R |
| Haftalık tersine SHORT | 706 işlem, ort −0,037R, **−26,3R** ❌ | +41,8R |
| Sönen pompa SHORT | 152 işlem, ort −0,391R, **−59,5R** ❌ | +4,9R |
| Büyüklerde trend LONG | 60 işlem, **+5,7R** | +11,6R |
| Korku dibi LONG | 72 işlem, **+8,7R** | +25,5R |

- 5'li portföy 2022–24'te **sıfır/eksi**: ortanca ay +0,1R, 36 ayın 18'i zararlı, en büyük düşüş 64R. 2 yıllık testteki başarı büyük ölçüde o döneme özgüymüş.
- **Short'lar 2022–24'te çöktü** (özellikle 2023–24 alt coin yükselişlerinde sönen pompa sanılanlar yükselmeye devam etti).
- **Sadece LONG portföyü** (kırılım + trend + korku dibi), en çok 20 açık: yıllık R → 2022: **−38**, 2023: +36, 2024: +62, 2025: +59, 2026 (11 ay): +20. Ortalama ay ≈ +2,3R ama **ortanca ay ≈ 0**: ayların yarısı zararlı, kazanç birkaç büyük aydan geliyor.
- Sonuç: Bu tip (trend takipçisi) sistem "her ay sabit gelir" vermez; yılda bir-iki büyük ay + çok sayıda küçük zararlı ay üretir. Ortalama ayda 587 $ için ≈ 587/(2,3 × %0,5) ≈ **51.000 $ (~2,6 M TL)**; 2022 gibi bir yılda bu sermayenin ~%19'u kaybedilir.

## Gün 2, tur 1 (7 Ara 03:31 TR) — short'lara rejim filtresi (`research/regime.py`)
Ayar 2025–26'da seçildi, 2022–24'te (görülmemiş) denendi. ⚠️ Filtre fikri 2022–24 sonucunu gördükten sonra geldi → hafif veri gözetleme.

| Strateji | Filtre | 2025–26 | 2022–24 | Sağlamlık |
|---|---|---|---|---|
| Sönen pompa SHORT | yok | +11,7R | **−49,3R** | 0/18 |
| | **BTC 30g getiri < 0** | +12,6R (30 işlem) | **+6,6R** (7 işlem) | 16/18 |
| Haftalık tersine SHORT | yok | +26,1R | **−13,4R** | 0/8 |
| | **BTC 30g getiri < 0** | +13,3R (146) | **+5,6R** (203) | 5/7 |

- En iyi filtre: **short sadece BTC son 30 günde eksideyken.** Short'lar küçük ama iki dönemde de artıya dönüyor; ayrıca 2022 gibi düşüş yıllarında long'ların kaybını dengeleme işi görüyor.
- Sönen pompa için görülmemiş dönemde sadece 7 işlem var → az örnek.
- Sonraki: v2 portföy = long'lar + filtreli short'lar, 5 yıl, en çok 20 açık.

## Gün 2, tur 2 (7 Ara 09:31 TR) — v2 portföy, 5 yıl (`research/v2.py`)
Long'lar (kırılım, trend, korku dibi) + BTC 30g<0 filtreli short'lar (sönen pompa, haftalık tersine). En çok 20 açık, 2022-01 → 2026-12 (60 ay).

| Yıl | 2022 | 2023 | 2024 | 2025 | 2026 (11 ay) |
|---|---|---|---|---|---|
| R | **−24,9** | +41,1 | +50,5 | +69,4 | +29,7 |
| Zararlı ay | 6/12 | 3/12 | 5/12 | 4/12 | 5/11 |

- Aylık: ortanca **+1,7R**, ortalama **+2,8R**, en iyi +42R, en kötü −21,6R, zararlı ay **23/60**, en büyük düşüş 45R.
- Kırılım LONG yine motor (+104R); filtreli short'lar 2022'yi −38R'den −25R'ye indirdi.
- 12 aylık kayan toplamı eksi olan dönem: %13.

| Sermaye (işlem başı %0,5 risk) | Ortalama ay | Ortanca ay | 10 aydan 1 kötü ay | En kötü ay | En büyük düşüş |
|---|---|---|---|---|---|
| 10.000 $ | 7.100 TL | 4.300 TL | −23.800 TL | −55.200 TL | −115.900 TL |
| 25.000 $ | 17.700 TL | 10.700 TL | −59.600 TL | −138.000 TL | −289.700 TL |
| 50.000 $ | 35.300 TL | 21.400 TL | −119.200 TL | −275.900 TL | −579.500 TL |

**Ortalama ayda 30.000 TL ≈ 42.500 $ (~2,2 M TL) sermaye.** Ayların ~%38'i zararlı.

## Gün 2, tur 3 (7 Ara 15:31 TR) — walk-forward, 5 yıl (`research/walkforward.py`)
Her 6 ayda bir, önceki 18 ayın en iyi ayarı seçilip sonraki 6 ayda kullanıldı → her işlem gerçekten görülmemiş veride. Limitsiz (pozisyon tavanı yok). 2023-06 → 2026-12, 43 ay.

- Toplam: 1.351 işlem. Aile bazında: kırılım **+228,7R**, korku dibi +38,7R, trend +10R, haftalık tersine* +8,4R, sönen pompa* +3,3R (çoğu pencerede eğitimde kârlı ayar yok → çalışmadı).
- Yıllık: 2023 **+80,6R**, 2024 **+228,9R**, 2025 **−2,6R**, 2026 **−17,9R**.
- Aylık: ortanca **+0,1R**, ortalama +6,7R, en kötü −32,7R, zararlı ay **21/43**.

Yorum: Sistemin kazancının neredeyse tamamı **alt coin boğa dönemlerinde (özellikle 2024) kırılım long'larından** geliyor. Diğer zamanlarda yatay/eksi. Bu bir "aylık maaş" sistemi değil, **boğa piyasası yakalayıcısı**. Ayların yarısı zararlı; son 2 yılda walk-forward toplamı eksi.

## Gün 2, tur 4 (7 Ara 21:31 TR) — kırılıma "genişlik" filtresi (`research/breadth.py`)
Fikir: kırılım long'u sadece coinlerin çoğu 50g ortalamasının üstündeyken çalıştır. Eşik 2022–24'te seçilecekti, 2025–26'da denenecekti.
- Sonuç: **işe yaramadı.** Hiçbir eşik filtresizden belirgin iyi değil (seçim döneminde filtresiz +55,7R en iyilerden; 2025–26'da filtresiz +80,5R en iyi). Yüksek eşikler zararlı ay sayısını biraz azaltıyor (18/35 → 12/35) ama kazancı da kesiyor.
- Neden: kırılım zaten kendi kendini filtreliyor — düşüş piyasasında az sinyal üretiyor.
- Şu anki genişlik **%12** (coinlerin sadece %12'si 50g ortalamasının üstünde) → piyasa zayıf, kırılım sinyali beklenmez.

## Gün 3, tur 1 (8 Ara 03:31 TR) — dalgalanmayı azaltma (`research/smooth.py`)
v2 portföy (5 yıl, en çok 20 açık). Ağırlıklar **2022–24'te** seçildi, **2025–26'da** (görülmemiş) sınandı.
| Şema | Eğitim ort/std | Sınav ort/std | Tümü: ort R/ay | std | en kötü ay | en büyük düşüş |
|---|---|---|---|---|---|---|
| Eşit (mevcut) | 0,17 | 0,39 | +2,76 | 10,6 | −21,6 | 45,4R |
| **Ters-oynaklık** | **0,31** | **0,52** | +1,71 | **4,2** | **−7,1** | **16,1R** |
| Korku dibi ×2 | 0,17 | 0,43 | +3,18 | 11,7 | −23,7 | 58,7R |
| Short'lar yarım | 0,16 | 0,36 | +2,50 | 10,4 | −20,0 | 42,0R |
| Düşüş freni (10R'de risk yarıya) | hep daha kötü | | | | | |
- Ters-oynaklık ağırlıkları (her strateji, eğitimdeki aylık R std'sinin tersiyle): kırılım ×0,15 · trend ×0,87 · korku dibi ×0,66 · haftalık tersine short ×0,60 · sönen pompa short ×2,72.
- Kazanç: dalgalanma ~2,5 kat düştü, en kötü ay −21,6R → −7,1R, düşüş 45R → 16R. Sınavda da tuttu (0,39 → 0,52). Zararlı ay sayısı değişmedi (22/60) — **kötü aylar küçülüyor, yok olmuyor.**
- Sermaye: aynı en büyük düşüş bütçesiyle (~%22) R başına risk %0,5 → ~%1,4'e çıkabilir → ortalama ay ≈ %2,4 → **ortalama** 30.000 TL için ≈ 24.500 $ (~1,25 M TL; eskiden 42.500 $). En kötü ay ≈ −%10.
- Uyarı: sönen pompa short'un ×2,72 ağırlığı az işleme dayanıyor (std küçük çünkü seyrek) → gerçek kurulumda ×1,5 ile sınırlanmalı. Düşüş freni işe yaramadı (toparlanmayı kaçırıyor).

## Gün 3, tur 2 (8 Ara 09:31 TR) — fonlama (funding) stres testi (`research/funding.py`)
Binance vadeli API'si bu ortamda engelli → gerçek oran yerine her pozisyon 8 saatte bir sabit oran **öder** varsaydım (en kötü durum). Ağırlık: ters-oynaklık, sönen pompa ×1,5 ile sınırlı.
| Fonlama /8s | ort R/ay | ortanca | zararlı ay | en büyük düşüş |
|---|---|---|---|---|
| 0 | +1,25 | +1,02 | 22/60 | 15,7R |
| %0,01 (normal) | +1,11 | +0,89 | 24/60 | 16,6R |
| %0,03 (boğa piyasası) | +0,81 | +0,62 | 25/60 | 18,2R |
| %0,05 (aşırı) | +0,52 | +0,34 | 26/60 | 19,9R |
- Trend long'u ortalama **401 saat** tutuluyor → fonlamadan en çok o etkileniyor. **Long'lar spot'ta açılmalı** (fonlama yok); short'lar vadeli zorunlu ama short'lar boğada fonlama genelde *alır*.
- Sönen pompa ağırlığını 2,72 → 1,5'e sınırlamak ortalamayı +1,71 → +1,25R'ye indirdi (dürüst hesap bu).
- Güncel sermaye tahmini (R başına %1,4 risk, fonlama %0,01): ort ay ≈ %1,55 → **ortalama** 30.000 TL için ≈ **38.000 $ (~1,9 M TL)**. 60 ayın ~24'ü yine zararlı.

## Gün 3, tur 3 (8 Ara 15:31 TR) — şimdiki rejimde stratejiler ne yapmış? (`research/regime_now.py`)
Şu an BTC 30 günde **−%37** (47.875 $), coinlerin sadece 7/46'sı 50 günlük ortalamasının üstünde. 5 yılda böyle derin düşüş saatlerin sadece **%4'ü**.
v2 işlemleri, girişteki BTC 30g getirisine göre (adet · ort R):
| Strateji | < −%25 | −%25…−%10 | −%10…0 | 0…+%10 | > +%10 |
|---|---|---|---|---|---|
| Kırılım LONG | — | — | 104 · −0,23 | 336 · +0,24 | 593 · +0,08 |
| Büyüklerde trend LONG | — | 2 · +0,73 | 8 · −0,54 | 23 · +0,33 | 23 · −0,01 |
| Korku dibi LONG | 21 · +0,12 | 46 · **+0,35** | 12 · **+0,71** | 3 · −0,81 | 5 · +0,60 |
| Haftalık tersine SHORT | 21 · **−0,11** | 117 · +0,03 | 181 · +0,05 | — | — |
| Sönen pompa SHORT | 4 · +1,59 | 11 · +0,80 | 19 · +0,37 | — | — |
- Sistem bu rejimde **neredeyse boşta**: kırılım/trend sinyal vermiyor; asıl para getiren kırılım ancak BTC toparlanınca çalışıyor.
- Haftalık tersine short derin çöküşte hafif zararda (dip yakın → sert tepkiler). Sönen pompa short iyi ama örnek çok az (4).
- Korku dibi long düşüşlerde en tutarlı strateji.
- Sonuç: ileriye dönük test 3 günde ağırlıkla short'lardan oluşuyor ve sistemin ana motorunu (kırılım) **hiç test etmiyor** — 3 günlük sonuç sistemin değerini göstermez.
- Not: canlı defter eski `portfolio.CHOSEN` ayarlarıyla çalışıyor (v2 değil). Şu an BTC 30g < 0 olduğu için short filtresi zaten açık; fark sadece sönen pompa eşiklerinde.

## Gün 3, tur 4 (8 Ara 21:31 TR) — nihai sistem için yıllık Monte Carlo (`research/final_mc.py`)
Nihai aday: v2 (BTC 30g<0 filtreli short'lar) + ters-oynaklık ağırlık (sönen pompa ≤×1,5) + fonlama %0,01/8s, R başına %1,4 risk.
Geçmiş 60 aydan 3'er aylık bloklarla 10.000 yıl üretildi.
- Yıllık R yüzdelik (5/25/50/75/95): −8,3 / +3,6 / **+12,0** / +20,2 / +31,6 · **yılın zararla bitme olasılığı %17**.
| Sermaye | Yıllık ortanca | Kötü yıl (%5) | Bir ayın ≥30k TL olması | 12 ayın HEPSİ ≥30k |
|---|---|---|---|---|
| 10.000 $ (0,51 M TL) | +86k TL | −59k TL | %20 | %0 |
| 25.000 $ (1,28 M TL) | +214k TL | −148k TL | %44 | %0 |
| 38.000 $ (1,94 M TL) | +326k TL | −225k TL | %48 | %0,1 |
| 60.000 $ (3,07 M TL) | +514k TL | −356k TL | %51 | %0,1 |
- **Kesin sonuç:** "her ay en az 30.000 TL" hiçbir sermayede olmuyor (aylık kazanç dalgalı; ayların ~%40'ı zararlı). Ulaşılabilir hedef: **yıllık ortalama** ≈ 360k TL (= ayda 30k ortalama) için ~42k $; o sermayede kötü yıl −250k TL olabilir.

## Gün 4, tur 1 (9 Ara 03:31 TR) — kural kartı taslağı (`research/final_system.py`)
Nihai rapor için kurallar tek dosyada toplandı (henüz bota bağlı DEĞİL):
| Strateji | Yön | Giriş | Stop | Çıkış | Ağırlık |
|---|---|---|---|---|---|
| Kırılım | long (spot) | 20 günlük zirve kırılımı + 24s hacim haftalık ortalamanın 1,5 katı · sadece BTC 50g ortalamanın üstündeyken | %8 | %10 iz süren stop | ×0,15 |
| Büyüklerde trend | long (spot) | 20 günlük ortalama 50 günlüğü yukarı keser (büyük coinler) | %8 | %10 iz süren stop / en çok 60 gün | ×0,87 |
| Korku dibi | long (spot) | BTC 24 saatte −%8'den fazla düştü → BTC, ETH, SOL al (günde 1 kez) | %6 | +%15 hedef / 72 saat | ×0,66 |
| Sönen pompa | short (vadeli) | 7 günde +%50'den fazla, son 24 saatte −%10'dan fazla düşmüş · **sadece BTC 30g < 0** | %15 | +%30 hedef / 7 gün | ×1,5 |
| Haftalık tersine | short (vadeli) | Pazartesi 03:00 TR: 7 günde en çok yükselen 3 coin (hacim >10 M $) · **sadece BTC 30g < 0** | %15 | 7 gün | ×0,60 |
- Risk: işlem başı = sermaye × %1,4 × ağırlık. En çok 20 açık işlem, strateji başına 12. Kaldıraç en çok 2x.
- Düşüş freni YOK (testte zarar verdi). Maliyet %0,2 gidiş-dönüş + fonlama dahil hesaplandı.

## Gün 4, tur 2 (9 Ara 09:31 TR) — nihai sistemde hayatta kalma yanlılığı (`research/survivor_final.py`)
Coin listesi bugünün en hacimlileri → geçmişte "sonradan kazananları" bilmek gibi bir hile olabilir. Sadece Ara 2021'de zaten listelenmiş 32/69 coinle tekrar:
| Evren | İşlem | ort R/ay | ortanca | zararlı ay | düşüş |
|---|---|---|---|---|---|
| Tüm 69 coin | 1532 | +1,11 | +0,89 | 24/60 | 16,6R |
| Sadece başta var olan 32 coin | 1154 | **+0,84** | +0,51 | 24/60 | 16,8R |
- Fark neredeyse tamamen **sönen pompa short**'tan: 32,9R → 13,3R. Yeni listelenen coinler pompalanıp sönüyor; bu gelecekte de olacak bir davranış ama ihtiyatlı hesap için alt sınırı kullanmak doğru.
- Kırılım, korku dibi, trend etkilenmiyor (yanlılık sanılandan az).
- **İhtiyatlı sermaye tahmini:** 0,84R × %1,4 ≈ ayda %1,2 → **ortalama** 30.000 TL için ≈ **50.000 $ (~2,5 M TL)**. Aralık: 38–50 bin $.

## İleriye dönük sanal test günlüğü
- 6 Ara 19:00 (TR): ilk tarama → MEME short, CKB short (sönen pompa).
- 6 Ara 21:31: yeni sinyal yok. Açık: MEME +0,12R, CKB −0,05R → anlık +0,23 $. 5 yıllık veri: 16/69 coin indi (indirme yeniden başlatıldı).
- 6 Ara 22:40: yeni sinyal yok. Açık: MEME +0,31R, CKB +0,11R → anlık +1,26 $. (Elle açılan 5 işlem kapandı: +0,07 $.)
- 7 Ara 03:31: yeni sinyal yok. Açık: MEME +0,28R, CKB +0,48R → anlık +2,28 $.
- 7 Ara 09:31: CKB short **stop** (−1,01R, −3,04 $; fiyat %15 sıçradı). Pazartesi sinyali: haftalık tersine SHORT → STRK, ALGO, ZEC, PEPE açıldı. MEME açık +0,19R. Defter: kapalı −3,04 $, açık +0,39 $.
- 7 Ara 15:31: STRK short **stop** (−3,04 $). Açık: MEME +0,60R, ALGO +0,40R, ZEC −0,12R, PEPE −0,11R. Defter: kapalı **−6,08 $**, açık +2,32 $. (Düzeltme: açık pozisyonlu coin hacim filtresinden düşse de izleniyor.)
- 7 Ara 21:31: yeni: STRK short (sönen pompa, 0,05489). Açık 5 işlem anlık **+4,90 $** (MEME +0,78R, ALGO +0,64R, ZEC +0,30R, PEPE −0,07R). Kapalı −6,08 $ → net **−1,18 $**.
- 8 Ara 03:31: yeni sinyal yok. Açık: MEME +0,72R, ALGO +0,74R, ZEC +0,37R, STRK#2 +0,16R, PEPE −0,01R → anlık **+5,94 $**. Kapalı −6,08 $ → net **−0,14 $**.
- 8 Ara 09:31: STRK#2 short **stop** (−3,04 $). Yeni: CKB short (sönen pompa, 0,001652). Açık: MEME +0,83R, ALGO +0,66R, ZEC +0,08R, PEPE −0,01R, CKB −0,01R → anlık **+4,63 $**. Kapalı **−9,12 $** → net **−4,49 $**.
- 8 Ara 15:31: yeni: STRK short ve ESP short (sönen pompa). Açık 7 işlem anlık **+7,30 $** (ALGO +0,91R, MEME +0,86R, CKB +0,74R, PEPE −0,22R). Kapalı −9,12 $ → net **−1,82 $**.
- 8 Ara 21:31: yeni sinyal yok. Açık 7 işlem anlık **+11,70 $** (ALGO +1,20R, MEME +0,81R, CKB +0,74R, ESP +0,56R, STRK +0,45R, ZEC +0,39R, PEPE −0,26R). Kapalı −9,12 $ → net **+2,58 $**.
- 9 Ara 03:31: yeni sinyal yok. Açık 7 işlem anlık **+11,88 $** (ALGO +1,46R, MEME +0,99R). Kapalı −9,12 $ → net **+2,76 $**.
- 9 Ara 09:31: yeni sinyal yok. Açık 7 işlem anlık **+14,76 $** (ALGO +1,70R, CKB +1,07R, MEME +0,98R, STRK +0,98R). Kapalı −9,12 $ → net **+5,64 $**.
- 9 Ara 15:31: yeni sinyal yok. Açık 7 işlem anlık **+17,98 $** (ALGO +1,58R, CKB +1,41R, STRK +1,39R, MEME +1,19R). Kapalı −9,12 $ → net **+8,86 $**. (Elle BTC/ETH long'ları 7 Ara'da hedefte kapanmış: +4,93 $ — bkz. [[Sonra Bakılacak - Elle İşlem]].)
- 9 Ara 21:31 (SON TUR): yeni sinyal yok. Açık 7 işlem anlık **+18,54 $**. Kapalı −9,12 $ → net **+9,42 $**. Zamanlanmış görev kapatıldı; nihai rapor yazıldı.
