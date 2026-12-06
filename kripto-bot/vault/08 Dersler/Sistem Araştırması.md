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
1. 5 yıllık veriyle (2022 ayı piyasası dahil) tekrar — veri iniyor (`state/k1h_1825`).
2. Kayan pencereli (walk-forward) ayar seçimi.
3. ✅ Pozisyon limitleri (tur 1).
4. ✅ Maliyet duyarlılığı (tur 1; fonlama ayrıca bakılacak).
5. İleriye dönük sanal test: her 6 saatte `python -m research.live`.
6. Son gün: kurallar + sermaye/risk önerisi → onaylanırsa bota ekleme.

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

## İleriye dönük sanal test günlüğü
- 6 Ara 19:00 (TR): ilk tarama → MEME short, CKB short (sönen pompa).
- 6 Ara 21:31: yeni sinyal yok. Açık: MEME +0,12R, CKB −0,05R → anlık +0,23 $. 5 yıllık veri: 16/69 coin indi (indirme yeniden başlatıldı).
