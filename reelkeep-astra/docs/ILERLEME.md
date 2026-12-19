# İlerleme Notu

Bu dosya her özellik bitince güncellenir. Oturum ne zaman biterse bitsin, son durum burada yazar.

## Son durum

**Faz 1 tamamlandı + ikinci tur cilalama bitti.** 77 test geçiyor. Her adım `claude/inspiring-mccarthy-iyhugf` dalında.

| # | Özellik | Durum |
|---|---------|-------|
| 1 | Çekirdek: çark, birimler, birleştirme, kale bölgeleri, gece savaşı | ✅ |
| 2 | Demirci: sembol teklifi, çıkarma, altın varak (12 sembollük ızgara) | ✅ |
| 3 | 20 rölik, 3 Kraliyet Fermanı | ✅ |
| 4 | Hanedan: şan, aile hazinesi, miras rölik, hazine, varis isimleri | ✅ |
| 5 | Ses: 33 efekt, olaylardan üretiliyor | ✅ |
| 6 | Başlangıç ekranı, 9 ipucu, zorluk (Kolay/Normal/Zor) | ✅ |
| 7 | 3 perde, 15 gece, 3 boss mekaniği (takviye, zehir, çılgınlık), Sonsuz mod | ✅ |
| 8 | Denge: sızma modeli + kapı tutma → birikimli gerilim; bot %65 | ✅ |
| 9 | 10 birim (Mancınık ve Sancaktar yeni), destek rolü | ✅ |
| 10 | Bilgi kutuları (birim/düşman/sembol), "bu gece kim geliyor" şeridi | ✅ |
| 11 | Duraklatma menüsü, ayarlar, otomatik kayıt, kaldığın yerden devam | ✅ |
| 12 | Oyun hissi: vuruş parlaması, öne atılma, parçacıklar, kapı çatlakları | ✅ |
| 13 | Faiz ekonomisi (biriktir ya da çevir) | ✅ |
| 14 | Masaüstü (Electron) kabuğu, gömülü yazı tipi, Steam notları | ✅ hazır, senin bilgisayarında denenmeli |
| 15 | Fuzz testi (54 bin rastgele komut), tıklamayla oynayan tarayıcı testi | ✅ |
| 16 | Sanat: 2.5D "karanlık masal kitabı" sahnesi (three.js + postprocessing), 20 kâğıt kukla karakter, ortaçağ yazı tipi | ✅ |
| 17 | Hareketler: zıplayan yürüyüş, hazırlıklı saldırılar, vurulma/ezilme, fizikle parçalanan ölümler (Rapier) | ✅ |
| — | Kalıcı (elle çizilmiş) sanat | ⏳ istersen: kod çizimleri PNG ile değiştirilebilir |
| — | Gerçek oyuncu testi | ⏳ senin sıran |

**Zevk değerlendirmesi:** [07-zevk-degerlendirmesi.md](07-zevk-degerlendirmesi.md)

## Oynamak için

- **Tarayıcıda:** https://claude.ai/artifact/3GYwfFw6WHy88nqehokmhj (özel link; telefonda yatay tut)
- **Yerelde:** `npm install && npm run dev`

## Sıradaki adımlar (karar senin)

1. **Oyna ve hisset:** `07-zevk-degerlendirmesi.md` sonundaki 5 soruya cevap ver. Takıldığın yerde F9'a basıp kaydı bana gönder.
2. **Sanat yönü:** Şu anki çizimler geçici. Bir tarz seçersen (ör. 16×16 daha detaylı piksel, ya da el çizimi) sadece `sprites.ts` değişir.
3. **Tasarım turu 2 (değerlendirmedeki ilk üç zayıflık):** gece etkileşimi, çarkın daha seyrek ama daha büyük ödülleri, Demirci'ye alternatif güç yolları.
4. **Steam yolu:** `desktop/README.md` adımları: masaüstü sürümünü kendi bilgisayarında aç, Steamworks hesabı, başarımlar, mağaza sayfası.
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
- **Gerilim bulgusu ve düzeltme:** Gecelerin %90'ında kapıya dokunulmuyordu, yenilgiler tam canlı bir kralın tek gecede çökmesiydi. Sızma modeli (krala ulaşan düşman bir kez vurup gider) ve kapı tutma (muhafız başına 2 düşman) ile kıl payı geceler %0'dan %4,4'e çıktı.
- **Electron:** Bulut ortamında Electron'u çalıştırma izni çıkmadı; masaüstü sürümü ilk kez senin bilgisayarında açılacak.

## Kontroller (özet)

Boşluk: çevir · Enter: gece · F: ferman (gece okur, gündüz değiştirir) · E: emdir · Z: zar · K: kumar · H: nasıl oynanır · 1/2/3: seçim · S: sat · Esc/P: duraklat · M: ses · F9: bug kaydı · (masaüstü) F11: tam ekran

## v32 (Aralık 2026)

- **Ferman değiştirme:** gündüz ferman şeridine tıkla ya da F'ye bas. İlki 2 altın, her seferinde 2 altın daha.
- **Emdirme ayrı tuşta:** askeri seç, EMDİR (E), sonra gücünü vereceği askere tıkla. Asker üstüne sürüklemek artık sadece seçer.
- **Kaynaşma sınıfları:** farklı türde iki asker KAYNAŞ ile yeni bir sınıf olur. Her ikili için bir tane, 10 sınıf: Kargıcı, Ak Şövalye, Balyozcu, Bayraklı Er, Kutlu Okçu, Kor Okçusu, Gözcü, Simyacı, Kuşatma Ustası, Başrahip.
- **Demirci binası:** tüm orduya +%12 saldırı, yakın dövüşçülere +%15 can. Kurulunca her askerin üstünde ne kazandığı yazar.
- **Hücum geceleri ordugâhta geçer:** kale ve köy toplanır. Solda düşman kalesi, sağda çadırlar, kamp ateşi ve bizim sancak.
- **Final perdesi:** 5 gece, içinde Zincir Kalesi'ne bir hücum var. Kendi gökyüzü var, Efendi 1,7 kat büyük.
- **Hikâyenin sonu:** Efendi düşünce oyun biter (sonsuz mod yok), sonsöz gelir, ardından **Kâbus** (zor mod) başlar. Ayrıntı: `13-final-ve-tempo.md` (~5–6 saat).
- **Nasıl Oynanır:** resimli 8 sayfa. İlk seferden önce bir kez açılır; sonra menüden ya da H ile.
- **Karakterler:** daha büyük kafa, iri nokta gözler, belirgin yanak, kalın çizgi, temiz palet.
- **Sesler:** kullanıcı finalde kendi müzik ve efektlerini ekleyecek. Şimdiki sentez sesler geçici.
