# 07 · Zevkli mi? — Dürüst değerlendirme

Bu değerlendirme üç kaynağa dayanıyor: (1) 200 oyunluk bot simülasyonundan ölçülen sayılar, (2) yalnızca fare tıklamalarıyla oynanan tarayıcı testleri, (3) Slotbound ve benzer oyunlarla tasarım karşılaştırması. **Gerçek bir insan oyuncuyla test edilmedi.** O yüzden aşağıdakiler "veriye dayalı tahmin"dir; son sözü senin oyun deneyimin söyler.

## Kısa cevap

**Çekirdek döngü zevkli olmaya aday; şu haliyle "iyi bir prototip", "bitmiş bir oyun" değil.** Anlık his (çevir → birim gelir → birleşir → kale savaşır) iyi çalışıyor. Uzun vadeli derinlik (her gün gerçekten farklı kararlar) orta seviyede. Steam'de rekabet edebilmesi için aşağıdaki "zayıf yönler"in ilk üçü çözülmeli.

## Ölçülen sayılar (greedy bot, 200 oyun, Normal zorluk)

| Ölçüm | Değer | Yorum |
|-------|-------|-------|
| Kazanma oranı | %65 | Bot zayıf bir oyuncu; iyi bir insan daha yüksek kazanır → Normal fazla kolay kalabilir, Zor seçeneği bunun için var |
| Oyun süresi | ~14 dk savaş (×1 hızda) + gündüzler ≈ **25–35 dk** | Roguelite için ideal oturum süresi |
| Gün başına çevirme | 9,8 | Gündüz kısa ve akıcı |
| Bir şey kazandıran çevirme | **%80** | Çok cömert: sürekli küçük ödül var ama "büyük vuruş" heyecanı az |
| Hat (büyük ödül) | oyun başına 37 | Her ~4 çevirmede bir hat: biraz sık |
| Birleşme | oyun başına 37 | Güçlenme hissi düzenli geliyor |
| Kral hasar alan gece | %10 | Düzeltmeden önce %4'tü |
| Kıl payı gece (kral ≤%50) | %4,4 ≈ oyun başına ~0,7 | Düzeltmeden önce **%0**'dı |
| Kaybedilen geceye giren kral canı | ortalama 11,6 / 20 | Yenilgiler artık birikmiş yıpranmanın sonucu, ani çöküş değil |
| Demirci kullanmayan bot | %9 kazanır (kullanan %65) | Demirci zorunlu hale gelmiş |

## Güçlü yönler

1. **Üç tatmin edici fiil tek döngüde:** çevirme (anlık kumar hissi), kurma (yerleştirme, birleştirme, sinerji), izleme (kalenin dayanması). Slotbound'un başarılı formülü bu.
2. **Her gün okunabilir bir karar var:** "Bu gece kim geliyor" şeridi, bilgi kutuları ve bölge bonusları oyuncuya *neden* kaybettiğini gösteriyor. İyi roguelite'ların en önemli özelliği bu.
3. **Gerilim artık birikiyor:** Sızma modeliyle kötü bir gece can kaybettiriyor ama oyunu bitirmiyor. Oyuncu "bir gece daha dayanırsam toparlarım" hissini yaşıyor.
4. **Boss'lar soru soruyor:** Baron alan hasarı, Veba Anası şifacı, Kara Şövalye ani yüksek hasar istiyor. Kurulan ordu her perdede sınanıyor.
5. **Yapı çeşitliliği:** okçu-sur, yakın dövüş + sancak, mancınık + kule, varaklı taç gibi 4-5 farklı yol var; 20 rölik bunları güçlendiriyor.
6. **Tekrar oynama nedeni:** Hanedan (şan, miras rölik, hazine), Sonsuz mod, üç zorluk.
7. **Oturum dostu:** otomatik kayıt, kaldığın yerden devam, duraklatma.

## Zayıf yönler (önem sırasıyla)

1. **Gece neredeyse sadece izleniyor.** Gecede tek etkileşim tek kullanımlık ferman. Slotbound'da da öyle ama orada savaş çok kısa. Bizde geceler 30–110 saniye. **Öneri:** gece ×2/×4 hızlandırma zaten var. Ek olarak ikinci bir gece aksiyonu (ör. altınla "okçu yağmuru", yer seçmeli) ya da gecelerin varsayılan olarak ×2 başlaması.
2. **Çark fazla cömert.** Çevirmelerin %80'i bir şey kazandırıyor. Sürekli ödül ilk 10 dakika keyifli, sonra sıradanlaşır. "Büyük vuruş" anı (taç hattı, varaklı küme) daha nadir ve daha gösterişli olmalı. **Öneri:** küme eşiğini 3'ten 4'e çıkarmayı test etmek, hatlara daha büyük ödül.
3. **Demirci zorunlu.** Demirci'siz oynamak %9 kazandırıyor. Demirci'yi kullanmak doğal ama tek doğru yol olmamalı. **Öneri:** alternatif güç yolları, ör. röliklerden ya da faizden beslenen bir "ekonomi" yapısı.
4. **Ekonomi kararları sığdı.** Faiz bunu kısmen çözdü (biriktir mi, çevir mi?). Daha fazla gerilim için çevirme fiyatının gün içinde artması zaten var; buna "dükkânı yenile" (Demirci teklifleri için altın) eklenebilir.
5. **Görsel okunabilirlik:** 480×270 çözünürlükte birimler 12×15 piksel; telefonda küçük kalıyor. Kalıcı sanat aşamasında birim boyutu ve yazı boyutu büyütülmeli.
6. **Denge yalnızca botla yapıldı.** Gerçek oyuncu farklı oynar. İlk 5–10 kişilik oyun testinin bulguları buradaki tüm sayılardan daha değerli.

## Benim kararım

Bir oyun tasarımcısı gözüyle: **Evet, devam etmeye değer.** Çekirdek döngü sağlam, mimari değişikliklere çok açık (bu oturumda gerilim modelini 30 satırla değiştirebildik). En büyük risk, oyuncunun 3. oyundan sonra "hep aynı şeyi yapıyorum" demesi. Bunu önleyecek üç iş: gece etkileşimi, daha seyrek ama daha büyük çark ödülleri, Demirci'ye alternatif güç yolları.

## Senin test ederken bakmanı istediğim şeyler

1. İlk oyunda neyi **anlamadın**? (ipucu yetersiz kalan yerler)
2. Hangi an **en keyifliydi**, hangi an **sıkıcıydı**? (çevirme mi, savaş mı, Demirci mi?)
3. Kaybettiğinde "**benim hatam**" mı dedin, "**şans**" mı?
4. Bitirince "**bir el daha**" dedin mi?
5. Gece hızını ×1'de mi bıraktın, ×4'e mi aldın? (×4'e alıyorsan geceler uzun demektir)
