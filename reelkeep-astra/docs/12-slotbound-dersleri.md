# 12 · Slotbound demosundan alınacak mekanikler

Kaynak: kullanıcının paylaştığı 6,7 dakikalık demo kaydı (tutorial + ilk 7 dalga).
Kural yine aynı: **mekaniği alıyoruz, görseli, adları ve metinleri almıyoruz.** Bizim çarkımız
ödeme hatlı 3×3 değil, 6×5 Lanet Fırtınası (8+ aynı sembol kazandırır, kazananlar patlar,
yukarıdakiler düşer). Her mekanik bu çarka uyarlanmalı.

## Videoda gördüklerim

| Demo mekaniği | Nasıl çalışıyor | Bizde karşılığı |
|---|---|---|
| Çevir → hat = birim | 3×3, 8 hat, 3 aynı sembol bir birim çağırır | Var (6×5 küme + yuvarlanma) |
| Artan çevirme fiyatı | Dalga içinde her çevirme pahalanır (100 → 150 → 200 → 250) | Var (`spinCostStepEvery`) |
| **Dürtme (Nudge)** | Dalga başına bir kez, bir makarayı bir adım kaydırıp hattı tamamlarsın | **Yok** |
| Birimi serbestçe dizme | Savaşçı öne, okçu arkaya | Var (Kapı, Sur, Avlu, Kule) |
| Birim kartı | Can, saldırı, hız, menzil; yıldız ve seviye | Kısmen (tooltip var, seviye yok) |
| **Emdirme (Absorb)** | Bir birimi başkasına sürüklersin. Ya onun **izini** (yeteneğini) alır ya da **+2 seviye** kazanır | **Yok** (bizde 3 aynı birim kendiliğinden birleşiyor) |
| **İz (Imprint)** | Her birim bir yetenekle gelir ("Delici Atış I": oku 1 düşmana daha %25 işler). Aynı iz üst üste gelirse **II** olur | **Yok** (bizde yetenek sadece eşyayla) |
| İz yuvaları | 5 yuva, seviyeyle açılır | **Yok** |
| **Sınıf atlama** | 5. seviyede iki üst sınıftan birini seçersin (Okçu → Arbaletçi "Vurucu" / Devriye "Çevik"); statlar ok işaretleriyle değişir | **Yok** |
| **Çekirdek (Core)** | Birkaç çevirmede bir 3 seçenekli kart; **çarkın matematiğini** değiştirir: boş ilk çevirmede son makara ilkini kopyalar; kullanılmayan çevirme başına altın biriktir; boş çevirmede 4+ aynı sembol → +1 öz | Kısmen (kalıntılar ordu güçlendirir, çark matematiğini değiştiren azdır) |
| **İkinci para: Öz** | Yargı dalgası ve şanssız çevirmelerden gelir; dükkânda ordu çapında eşya ve yeniden çekiliş alır | **Yok** (her şey altınla) |
| Ordu eşyaları | "Tüm birimler +%8 saldırı (Sv.1)", "ilk öldürmede davul çalar", "okçular +%5 hız"; tekrar alınca seviye atlar. Sil modu %50 iade eder | Kısmen (Pazar'da birim başına eşya var, ordu çapında yok) |
| Yargı dalgası | Birkaç dalgada bir kırmızı ay, zor dalga, +öz ödülü ve "ilk ulaşma" bonusu | Var (boss gecesi, Hücum) |
| Tutorial | Her adımda tek bir şeyi parlatır, gerisini karartır, ilk çevirmeleri hileli verir, oyuncu o adımı yapmadan ilerlemez | **Yok** (bizde sadece ipuçları var) |

## Bize uyarlanmış hali

### A. Seviye, İz, Emdirme, Sınıf (ordu derinliği)

- Her birim **Sv.1** başlar ve rolüne göre **bir İz** ile gelir (aşağıdaki havuzdan rastgele).
- **Emdir:** gündüz bir birimi başka bir birimin üstüne sürükle. İki seçenek çıkar:
  - **İzini al:** hedef +1 XP ve kurbanın izini alır. Aynı iz zaten varsa **II**'ye çıkar
    (değerleri iki katı).
  - **Gücünü al:** hedef +2 XP.
  - Kurbanın yıldızı (tier) kazancı çarpar: 2 yıldızlı kurban 2 kat verir.
- Kazanılan XP: İzini al 1, Gücünü al 2 (kurbanın yıldızıyla çarpılır). Seviye eşikleri: Sv.2 = 1 XP, Sv.3 = 3,
  Sv.4 = 6, Sv.5 = 10.
- Her seviye **+%8 can ve saldırı** verir. İz yuvaları Sv.1'de 1, Sv.3'te 2, Sv.5'te 3 tanedir.
- Denge: bu derinlik orduyu çok güçlendirdi (bot %30 → %94). Gece düşmanlarının canı ×1,8 yapıldı;
  bot artık ~%37 kazanıyor.
- **Sv.5'te sınıf atlama:** rolüne göre iki seçenek çıkar.

| Rol | Seçenek 1 | Seçenek 2 |
|---|---|---|
| Yakın dövüş | Muhafız: +%50 can, dikenli | Gazi: +%35 saldırı, öldürdükçe büyür |
| Okçu | Arbaletçi: +%35 saldırı, delici +1, %10 yavaş | Avcı: %20 hızlı, +20 menzil |
| Mancınık | Topçu: +%40 saldırı | Ateşçi: vuruşu yavaşlatır (%30) |
| Şifacı | Aziz: +%40 iyileştirme | Hekim: +%25 can, kutsal |
| Sancak | Sancaktar: aura +%50 | Borazan: aura tüm bölgelere |

- 3 aynı birimin kendiliğinden birleşmesi (yıldız) kalıyor: o hızlı yol, emdirme ise elle,
  bilinçli yol. Birleşmede tutulan birim en yüksek seviyeyi ve tüm izleri (yuvaya sığdığı kadar) alır.

**İz havuzu** (değerler I seviye için):

| İz | Etki | Roller |
|---|---|---|
| Keskin | +%15 saldırı | hepsi |
| Sağlam | +%25 can | hepsi |
| Çevik | saldırı arası %10 kısa | hepsi |
| Delici | atış 1 düşmana daha işler | okçu |
| Uzak Görüş | +15 menzil | okçu, mancınık, şifacı |
| Ayaz | vuruş %20 yavaşlatır | okçu, mancınık |
| İtici | vuruş 4 geri iter | yakın, mancınık |
| Kana Susamış | hasarın %10'u kadar iyileşir | yakın, okçu |
| Dikenli | vurana %20 geri döner | yakın |
| Nazarlı | sersemlemez, zehirlenmez | hepsi |
| Ganimetçi | bitirdiği düşman +1 altın | yakın, okçu |
| Kutsal | hayaletlere işler | hepsi |

Teknik not: İz ve sınıf, Pazar eşyasıyla aynı "yama" yapısını kullanır. Savaş kodu eşyayı nasıl
okuyorsa iz ve sınıfı da öyle okur (tek bir `gear` toplamı).

### B. Dürtme (çevirme sonrası ekstra hamle)

- Gündüz **günde 1 Dürtme** hakkı (kalıntı ve Kor eşyasıyla artar).
- Asker çağırmayan bir çevirmeden sonra her sütunun **üstünde bekleyen sembol** görünür. Bir
  sütuna tıklayınca sütun bir adım iner: alttaki sembol düşer, bekleyen sembol en üste girer.
  Grid yeniden sayılır; 8'e ulaşan sembol kazanır ve yuvarlanma devam eder. Bekleyen sembol
  önceden göründüğü için bu bir şans değil, bir karar.
- Ekranda "**1 eksik!**" uyarısı: dürtülünce hemen kazandıran sütunlar altınla parlar. Bu
  demodaki "So close!" anının bizdeki karşılığı.
- Dürtmede yalnız asker kazançları ve **yeni** tamamlanan altın yığını öder; kafatasları ikinci
  kez sayılmaz.

### C. Kor (ikinci para) ve Kor tezgâhı

- **Kor kazanma:**
  - Şanssız çevirme: kazanmayan gridde 7 aynı sembol varsa +1 (çevirme başına en fazla 1).
  - Hücum zaferi +2, boss gecesi +2, perde sonu +1.
- **Kor harcama** (Pazar'da ayrı tezgâh):
  - Ordu eşyaları, tekrar alınca Sv.II ve Sv.III olur:
    - Demir Yumruk: tüm birimler +%6 saldırı.
    - Savaş Davulu: sancak auraları +%15.
    - Okçu Kılavuzu: okçular +8 menzil, +%5 saldırı.
    - Kalkan Yağı: yakın dövüşçüler +%12 can.
    - Kader Eli: +1 Dürtme.
  - Kalıntı ve sandık seçeneklerini yeniden çekmek: 1 Kor.
  - Sil: ordu eşyasını sat, %50 iade.

### D. Çark çekirdekleri (çarkın matematiğini değiştiren kalıntılar)

| Kalıntı | Etki |
|---|---|
| Ayna Makara | Günün ilk boş çevirmesinde 6. sütun 1. sütunu kopyalar, grid yeniden sayılır |
| Kumbara | Her çevirmede 1 altın kumbaraya; 20 olunca kırılır, 30 öder |
| Yankı Aynası | Boş çevirmede 6+ aynı sembol de +1 Kor verir |
| Kader Eli (kalıntı) | +1 Dürtme |
| Yapışkan Sütun | Dürttüğün sütun bir sonraki çevirmede yerinde kalır |

### E. Eğitim (tutorial)

Yeni oyuncunun **ilk seferi** eğitimdir (ayrı bir mod değil): ilk üç çevirme hileli gelir
(`src/core/data/tutorial.ts`), sonra sefer normal devam eder. Her adımda tek bir öğe
parlar, gerisi kararır, oyuncu istenen hamleyi yapmadan geçilmez.

1. Kolu çek: 8 Kalkan gelir → Kalkancı çağrıldı.
2. Birimin üstüne gel: can, saldırı, hız, menzil, İz.
3. Kalkancıyı **KAPI**'ya sürükle.
4. Tekrar çevir: Okçu gelir → **SUR**'a koy.
5. Geceyi başlat (kolay gece) → zafer → altın.
6. Çevir: 7 Mızrak, "1 eksik!" → bir sütunu **dürt** → Mızrakçı.
7. Hazine sandığını aç.
8. **Emdir:** Mızrakçıyı Okçunun üstüne sürükle → izini al → Okçu Sv.2.
9. Kor ile Pazar'dan bir ordu eşyası al.
10. "Artık kendi başınasın", ardından normal sefer.

## Güncellenmiş yol haritası

1. ~~**A:** Seviye, İz, Emdirme, Sınıf~~ (v24).
2. ~~**B:** Dürtme ve "1 eksik!" uyarısı~~ (v25).
3. ~~**C:** Kor, Kor tezgâhı, yeniden çekiliş ve sil~~ (v25).
4. ~~**D:** Çark çekirdekleri~~ (v25).
5. ~~**E:** Eğitim seferi~~ (v25).
   - Denge: A–E sonrası bot ~%38 kazanıyor. Düşman canı geç perdelere doğru artan bir eğriyle
     ölçeklendi.
6. ~~6 hükümdar~~ (v26): başlık ekranında seçilir, her biri başlangıç havuzu, pasif ve bir başlangıç
   röliğiyle gelir. Ayrıntı: `docs/10-v2-tasarim.md` bölüm 5.
7. ~~Final: Çarkın Efendisi, zincirler, son, sonsuz mod~~ (v27). Ayrıntı: `docs/10-v2-tasarim.md` bölüm 1.
8. Küçük eksikler:
   - ~~Hücum ödülü ve dalga sırası.~~ (v28)
   - ~~Kara Karakol'un karanlığı.~~ (v28)
   - ~~Sandıkla üst üste binen bildirimler.~~ (v28)
   - ~~Baca dumanı.~~ (v28)
9. ~~Tiny Swords'tan ilhamla arayüz ve savaş efektleri (kendi tarzımızda yeniden çizilmiş).~~ (v29) Ayrıntı: `docs/08-sanat-yonu.md`.
10. ~~Işık, grunge ve gölge geçişi; ses.~~ (v30) Ayrıntı: `docs/08-sanat-yonu.md`.
