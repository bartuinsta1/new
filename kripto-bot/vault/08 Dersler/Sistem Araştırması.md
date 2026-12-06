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
3. Pozisyon limitleri: aynı anda en fazla N işlem / toplam risk tavanı; aylık dağılım yeniden.
4. Maliyet duyarlılığı (%0,3–0,4, fonlama).
5. İleriye dönük sanal test: her 6 saatte `python -m research.live`.
6. Son gün: kurallar + sermaye/risk önerisi → onaylanırsa bota ekleme.

## İleriye dönük sanal test günlüğü
- 6 Ara 19:00 (TR): ilk tarama → MEME short, CKB short (sönen pompa).
