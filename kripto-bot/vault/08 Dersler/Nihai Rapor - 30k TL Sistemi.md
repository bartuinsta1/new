# Nihai Rapor — "Ayda 30.000 TL" sistemi (9 Ara 2026)
Araştırma: 6–9 Ara · ayrıntılar [[Sistem Araştırması]] · kod `research/` · kurallar `research/final_system.py`

## 1. Kısa cevap
- **"Her koşulda, her ay en az 30.000 TL" kazandıran bir sistem bulunamadı ve dürüstçe kurulamaz.** En iyi sistemde bile 5 yılın ayların ~%40'ı zararlı; 10.000 yıllık simülasyonda 12 ayın hepsinin ≥30k olma olasılığı %0,1.
- Ulaşılabilir hedef: **ortalamada** ayda 30k TL (yılda ~360k TL). Bunun için ≈ **38–50 bin $ (1,9–2,5 M TL)** sermaye ve **bazı yılların zararla kapanmasını** (olasılık ~%17; kötü yılda −250k TL'ye kadar) kabul etmek gerekiyor.

## 2. Kurallar (5 strateji)
| Strateji | Yön | Giriş | Stop / çıkış | Ağırlık |
|---|---|---|---|---|
| Kırılım | long (spot) | 20 günlük zirve kırılımı + hacim 1,5× · BTC 50g ortalama üstünde | %8 → %10 iz süren | ×0,15 |
| Büyüklerde trend | long (spot) | BTC/ETH/SOL/BNB/XRP'de 20g ort. 50g'yi yukarı keser | %8 → %10 iz süren, ≤60 gün | ×0,87 |
| Korku dibi | long (spot) | BTC 24s < −%8 → BTC, ETH, SOL | %6 / +%15 / 72 saat | ×0,66 |
| Sönen pompa | short (vadeli ≤2x) | 7g > +%50 ve 24s < −%10 · sadece BTC 30g < 0 | %15 / +%30 / 7 gün | ×1,5 |
| Haftalık tersine | short (vadeli ≤2x) | Pazartesi 03:00 TR, haftanın en çok yükselen 3 coini · sadece BTC 30g < 0 | %15 / 7 gün | ×0,60 |
- İşlem riski = sermaye × **%1,4** × ağırlık (stopta kaybedilecek tutar). En çok 20 açık işlem, strateji başına 12. Düşüş freni yok.

## 3. Kanıt (geçmiş test, 5 yıl, 69 coin, maliyet %0,2 + fonlama %0,01/8s)
| Ölçü | Değer |
|---|---|
| Ortalama ay | +1,11R (ihtiyatlı, sadece eski coinler: +0,84R) |
| Zararlı ay | 24/60 |
| En kötü ay | −6,9R (≈ sermayenin −%10'u) |
| En büyük düşüş | 16,6R (≈ −%23) |
| Ağırlıklar eğitimde (2022–24) seçildi → sınavda (2025–26) | kazanç/oynaklık 0,31 → 0,52 (tuttu) |
- Uyarılar: walk-forward'da 2025–26 zayıf; kazancın büyük kısmı altcoin boğa dönemlerinden; şu an (BTC 30g −%37) sistemin ana motoru kırılım hiç sinyal vermiyor.

## 4. İleriye dönük sanal test (6–9 Ara, 3 gün)
- Kurallı defter: 10 işlem (hepsi short). Kapalı 3 → **−9,12 $**; açık 7 → **+18,54 $** · net **+9,42 $** (10 $ × 2x / işlem).
- Elle işlemler (hepsi kapandı): **+6,13 $**.
- 3 gün ve tek rejim (derin düşüş) → istatistiksel anlamı yok; sistemin long tarafı hiç denenmedi.

## 5. Öneri
1. Gerçek parayla başlamadan **en az 1–3 ay daha sanal** çalıştır (özellikle bir toparlanma dönemi görülsün).
2. Gerçeğe geçilirse küçük başla (ör. sermayenin %10'u), %1,4 yerine **%0,5 risk** ile; 3 ay sonuçlara göre büyüt.
3. Long'lar spot'ta; short'lar sadece BTC 30g < 0 iken ve en çok 2x.
4. Aylık gelir beklentisini **ortalama** üzerinden kur; bir ayın zararlı olması sistemin bozulduğu anlamına gelmez, ama 12 ayın toplamı eksiyse dur ve yeniden değerlendir.
