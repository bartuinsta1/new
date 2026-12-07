# Final, Kâbus ve 5 saatlik tempo

## Hikâyenin yayı

1. **Sefer** (15 gece, 3 perde). Her perdede bir Hücum ve bir Kuşatma var. Kazanılan her sefer sözleşmenin bir zincirini kırar.
2. **Beş zincir** kırılınca bir sonraki sefer **final seferi** olur: 15 gece + **IV. perde, Çarkın Sarayı** (5 gece).
   - f1 *Çatlayan Gök*: Efendi uyanır, çarka zincir hücreleri atar.
   - f2 *Zincir Muhafızları*: Efendi zarı çalar.
   - f3 *Hücum: Zincir Kalesi*: zincirlerin döküldüğü kaleye hücum (ordugâh sahnesi).
   - f4 *Son Kehanet*: eski düşmanların hepsi bir kez daha gelir.
   - f5 *Çarkın Efendisi*: Efendi sahaya iner.
   - IV. perdenin kendi gökyüzü vardır: morarmış mor, hastalıklı altın kenar.
3. **Efendi düşünce oyun biter.** Sonsuz mod yoktur. Sonsöz kartları gelir (köyün durumu, hükümdarın kendi satırı, "SON").
4. **Kâbus** başlar. Sözleşme tüm zincirleriyle yeniden bağlanır ve hanedanın zorluğu Kâbus'a geçer:
   - düşman canı ×1,45, saldırısı ×1,35, şan ×2;
   - menüde "Zorluk: Kâbus · 2. devir" yazar;
   - Kâbus yalnız bir kez Efendi yenildikten sonra seçilebilir. Normal zorluklara dönmek serbesttir.

## Tempo hesabı (bot ölçümü, 40'ar sefer)

| mod | botun kazanma oranı | sefer başına gece | gece süresi (1×) |
|---|---|---|---|
| Normal | %75 | 13,2 | ~51 sn |
| Zor | %35 | 9,1 | ~48 sn |
| Kâbus | %15 | 7,4 | ~49 sn |
| Normal, final seferi | %30 | 16,6 | ~52 sn |

- **Gün:** gecede ortalama ~14 çevirme (~3 sn), artı yerleştirme ve kararlar: ~1,5 dk.
- **Gece + gün:** ~2,3 dk. 15 gecelik bir sefer ~35 dk sürer.
- **İlk kez oynayan biri için** (bot zayıf bir oyuncu, insan biraz daha iyi ama yavaş):
  - 5 kazanılan sefer × 35 dk ≈ 175 dk
  - 2–3 kaybedilen sefer × ~20 dk ≈ 50 dk
  - final seferi (20 gece, 2–3 deneme) × ~45 dk ≈ 90–135 dk
  - **toplam ≈ 5–6 saat**, Kâbus hariç.
- Kâbus, sonrasında tekrar oynama içindir: botun kazanma oranı %15.

## Ayar kolları

- Sözleşmedeki zincir sayısı (`PACT_CHAINS = 5`) toplam süreyi en çok değiştiren kol. Bir zincir ~35–45 dk demek.
- `DIFFICULTIES.nightmare`: Kâbus'un sertliği.
- Efendi'nin canı 2400'den 1500'e indi, zırhı 8'den 6'ya: final kazanma oranı %35, Efendi gecesi 1×'te ~90 sn.
- `FINAL_NIGHTS`: IV. perdenin gecelerinin `hpMult` değerleri ve `lordLocks` (çarka atılan zincir hücresi sayısı).
