# Reelkeep v2: 8 saatlik tasarım

Seçilenler: **Final:** Çarkın Efendisi · **Amaç:** Köyü koru, büyüt · **Kalıcı ilerleme:** Hükümdar
karakterleri · **Bölümler:** Kuşatma senaryoları · **Güçlenme:** Sinerji etiketleri · **Ödül:** Hazine çarkı.

Sonradan eklenen karar: **çark, Gates of Olympus mantığına geçiyor** (aşağıda 0. bölüm), içine
kralın laneti, tuhaf birleşimler ve Undertale tadında bir mizah katılıyor.

Bu belge hepsini tek bir oyun döngüsünde birleştirir. Rakamlar başlangıç değerleridir;
denge testleriyle (otomatik bot oyunları) ayarlanır.

## 0. Çark v2: Lanet Fırtınası (Gates of Olympus mantığı)

Mekanik türün ortak dili alınıyor: her yerde sayım, düşme ve çarpan. Gates of Olympus'un görünüşü
(Zeus, mücevherler, antik tema) **kopyalanmaz**; her şey bizim ortaçağ ve lanet dünyamızda.

- **6×5 ızgara, hat yok.** Semboller çarktaki havuzdan (demirciyle değiştirilebilir) düşer.
  Ekranda **8 veya daha fazla aynı birim sembolü** o birimi çağırır.
- **Güç puanı ve kademeler.** Kazanç adet arttıkça güç puanı verir: 8-9 adet = 1 puan, 10-11 adet
  = 2 puan, 12+ adet = 4 puan. Puan birime dönüşürken 1 puan = 1★, 3 puan = 2★, 9 puan = 3★ olur
  (birleşme matematiğiyle aynı). Sembol başına en çok 3 birim çağrılır.
- **Altın ve lanet.**
  - 8+ altın sembolü altın verir: 8 adet 4 altın, 10 adet 7 altın, 12+ adet 12 altın.
  - 4+ kafatası lanet getirir. Kafatası patlamaz, ızgarada kalır: lanet görünür durur.
- **Düşme (zincir).** Kazanan semboller patlar, üstündekiler aşağı kayar, boşluğa yenileri
  düşer. Kazanç bitene kadar sürer, tek çevirmede zincirleme kazançlar olur.
- **Lanet Rünleri (kralın gücü ve laneti):**
  - Çevirme sırasında kral asasını kaldırır, ızgaraya şimşekle kırmızı **Lanet Rünleri** düşer:
    ×2, ×3, ×5, ×10, nadiren ×25.
  - Her rünün üstünde bir **alamet** var: bir birim ya da altın sembolü. Bu, ödülün ipucu: o rün
    yalnızca kendi alametinin kazancını katlar. Okçu alametli bir ×5 düştüyse "okçular gelirse
    beşe katlanacak" demektir. Oyuncu ızgarayı okur, umutlanır.
  - Çevirme bitince alameti kazanmış rünler toplanır ve o kazancın güç puanını çarpar. 1 puanlık
    okçu ×3 ile 2★ okçu olur.
  - **Bedeli:** alameti kazanmayan her rün sönerken krala **+1 lanet** bulaştırır ("lanet
    beslenir"). Güç bedava değil; lanet yükseldikçe düşmanlar güçlenir.
- **Fırtına (bedava çevirmeler).**
  - 4+ **Taç** düşerse "Lanet Fırtınası" başlar: 5 bedava çevirme. Fırtına boyunca rün çarpanları
    çevirmeden çevirmeye **birikir**.
  - Fırtınada 3+ taç daha gelirse +3 çevirme.
  - Boss gecelerinin sonunda Altın Fırtına bedava açılır (Hazine Çarkı kararının yerini alır).
- **Kral zarı:** atılan yüzün sembolü bir sonraki çevirmede ızgaraya 4 adet olarak "mühürlenir",
  8'e ulaşmayı kolaylaştırır.
- **Mühür (şanssızlık sayacı):** dolarsa bir sonraki çevirme kesin bir kazançla gelir.

- **Uygulanan ayarlar (0. aşama, bot dengesiyle):**
  - Yaygın birimler (kalkan, mızrak, yay) 8+, nadirler (kılıç, haç, şişe, taş, sancak) 7+, taç 5+
    adette kazanır. Güç puanı: eşik → 1, eşik+2 → 2, eşik+4 → 3 (doğrudan ★2).
  - Yalnızca birim sembolleri patlar ve düşmeyi başlatır. **Altın ve kafatası patlamaz**, son
    ızgarada sayılır: 5+ altın 2 / 4 / 8 altın verir; 5+ kafatası lanet getirir (5 → 2, sonra +1).
    Zincirler bu yüzden ızgarayı altın ve kafatasıyla doldurur: büyük zincir, büyük kese ve lanet.
  - Rünlerin alameti yalnızca birim sembolüdür. **Altın hiçbir zaman katlanmaz** (altın çevirme
    satın alır; katlanmış altın sonsuz çevirme demekti).
  - Kazanamayan rünlerden yalnızca **×5 ve üstü** lanet besler (her biri +1).
  - Fırtına: 5+ taç. En çok iki kez uzar; birikmiş çarpan ×25'te durur.
  - Seri bonusu yalnızca birim çağıran çevirmeleri sayar, en çok +2 altın.
  - Yedek taşarsa giden, en zayıf (en düşük ★, en çok kopyası olan, en eski) birimdir.
  - Bot kazanma oranı: %60,5 (v1: %64).

### Tuhaf Birleşimler (TFT gibi beklenmedik seçimler)

Aynı çevirmede **birbiriyle alakasız iki sembol** birlikte kazanırsa (ör. kafatası + haç, iksir +
mancınık, kalkan + altın), Efendi bir "tuhaf birleşim" sunar: **iki garip birimden birini seç**.

| Birleşim | Seçenek A | Seçenek B |
|---|---|---|
| Kafatası + Haç | **Pişman İskelet**: iyileştirir ama her iyileştirmede özür diler | **Aforoz Rahip**: lanet başına güçlenir |
| İksir + Mancınık | **Patlak Simyacı**: alan hasarı, bazen kendine | **Şişe Mancınığı**: iksir fırlatır, iyileştirir |
| Kalkan + Altın | **Tefeci Muhafız**: her gece 2 altın faiz ister, çok dayanıklı | **Altın Kapı**: kapıya altın kaplama, kapı +%40 can |
| Kılıç + Kafatası | **Kendini Beğenmiş Hortlak**: düşman öldürdükçe büyür | **Ağlayan Şövalye**: düşmanları ağlatır (yavaşlatır) |
| Yay + Taç | **Saray Şairi**: savaşmaz, şiir okur, tüm birimler +%10 | **Prenses Okçu**: tek okla iki düşman |

Bunlar bir kez çıkan sürprizler. Koleksiyon ekranında "bulunan tuhaflıklar" olarak birikir.

### Mizah tonu (Undertale tadı)

- **Çarkın Efendisi konuşur:** Rün söndüğünde, büyük zincirde ya da kral yaralandığında ızgaranın
  kenarında küçük, alaycı repliklerle konuşur: "Lanet tatlıdır, değil mi?", "Yine mi okçu? Tamam,
  al bakalım." Dördüncü duvarı hafifçe yıkar: "Bu çevirmeyi kaydetmeyi düşündün mü? Ben
  düşündüm."
- **Birim açıklamaları ve düşman tanıtımları** ciddi değil, sevimli ve tuhaf: "Kalkanlı. Kalkanını
  çok sever. Geceleri ona isim verir."
- **Olaylar:** Ara sıra gündüz garip konuklar gelir: konuşan kafatası tüccarı, kapıyı yanlışlıkla
  çalan yağmacı ("Ah pardon, yanlış kale"). Her biri küçük bir seçim ve ödülle gelir.
- **Kural:** Mizah oyunu bölmez. Tek satır, hızlı okunur, tekrar etmesin diye her replik havuzdan
  seçilir.

## 0b. Savaş 2.0, Pazar ve adil zorluk (yapıldı)

Oyuncu notu: "3. perdeye kadar hep aynı hissettirdi, düşmanlar bana bir şey yapamıyor."

**Savaş 2.0: 3D sahnede 2D savaş.** Düşmanlar artık derinlik şeritlerinde yürür (z: -1 yakın, 1 uzak).
Yakın dövüşçüler yalnızca yatayda vurur, uçanlara yetişemez; oklar ve alan saldırıları x ve derinliği
birlikte ölçer. Çarpışmalar etkileşimli:

| Etkileşim | Kim |
|---|---|
| Uçar, kapının üstünden geçer, surdakileri didikler | Harpi |
| Toprağın altından gelir, avluda çıkar | Lağımcı |
| Oklar içinden geçer (kutsal güç ve kılıç işler) | Hayalet |
| Kapıda patlar, yakındaki muhafızları yakar | Barutçu |
| Muhafızları yok sayar, kraldan altın çalar | Kese Hırsızı |
| Arkasındakileri oklardan korur | Kalkan Duvarı |
| Düşenleri iskelet olarak kaldırır | Ölü Çağıran |
| Yakındakilere hız ve saldırı verir / herkesi hızlandırır | Sancaklı, Davulcu |
| Yaralandıkça hızlanır | Öfkeli Barbar |
| Vurduğunu sersemletir | Sopalı Dev |
| Yaşadıkça laneti artırır | Bataklık Cadısı |
| Uzaktan kapıya taş yağdırır | Düşman Mancınığı |
| Saniyede can yeniler | Köprü Trolü |
| Kapıdan avluya dumanla geçer | Gölge Hançer |
| Ölünce çakıllara bölünür | Taş Golem |
| İlk darbesi üç kat | Mızraklı Atlı |
| Isırığı zehirler (rahip temizler) | Veba Faresi |
| En zayıf muhafızın şeridine kayar | Kurt Postlu |

Bizim tarafta: Kalkanlı, Paladin ve Mancınık geri iter (devler ve kuşatma makineleri etkilenmez);
Paladin ve Rahip kutsaldır. Toplam 31 düşman. Her gece en az bir yeni düşman tanıtır ve bu düşman
arayüzde **YENİ** etiketiyle görünür; ipucunda kendi mizahi satırı vardır.

**Pazar (Demirci'nin yerine).** İki sekme:
- *Askere eşya:* her gün 4 eşya. Bileği Taşı, Zincir Zırh, Çevik Çizme, Uzun Kiriş, Buz Taşı, Kutsal Su,
  Kalkan Kabarası, Kan Kadehi, Dikenli Yelek, Nazar Muskası, Çatal Ok, Tavşan Ayağı. Bir eşyayı tek bir
  asker taşır. Birleşen asker eşyasını korur. Satışta eşya fiyatının yarısı geri gelir. Fiyatlar her
  perdede %50 artar; tezgâh yenilemenin fiyatı gün içinde her seferinde 1 artar.
- *Çark sembolü:* eski demirci işleri (al, sök, varakla).

**Adil zorluk.** Ölçüm: ordu gücü 1. geceden 8. geceye ~17 kat büyüyordu, düşman canı ~3 kat; düşman
saldırısı hiç büyümüyordu. Bu yüzden II. perdede kimse ölmüyordu. Düzeltme:
- Düşman saldırısı da gecenin can çarpanıyla büyür (`atkPerHp` 0.3). Kolay/Zor modu hem canı hem
  saldırıyı ×0.8 / ×1.2 yapar.
- Gece can eğrisi: I. perde 1.0 → 1.65, II. perde 2.6 → 4.2, III. perde 3.1 → 3.0 (III. perde
  düşmanları zaten daha nitelikli).
- Eşyalar ölçülü (ör. +%20 saldırı, +%40 can).
- Hedef ve sonuç (Normal, 200 bot koşusu): kazanma %35. Kayıplar her perdeye yayılır ve boss
  gecelerinde zirve yapar (5. gece 11, 9–10. geceler 29, 15. gece 49 kayıp). Pazar kullanmayan bot
  %24 kazanır; Pazar fark yaratır ama tek başına oyunu kazandırmaz.

## 0c. Sefer ve Hücum (ilk hali yapıldı)

**Seçilen yapı (melez):** koşu bir *sefer*: kral laneti bozmak için yola çıkar. Her perde savunma
geceleriyle geçer; perdenin ortasında ordu bölge efendisinin kalesine **Hücum** eder (gece 3, 8, 13).

- **Yapılan:** sahne ters döner, kale solda. Ordu sağdan yürür, kapıyı kırar. Kapıda muhafızlar
  (çıkış yapıp saldırır), surda okçular ve mancınık. Süre 100 sn. Kral en önde yürür.
- **Kazanırsan:** kale düşer, hazinesi (18 / 30 / 45 altın) senin.
- **Kaybedersen:** düşen askerler esir düşer (kalıcı gider), kral 4 can kaybeder ama son canına
  inmez: "Çark izin vermedi." Kral yine ölemedi.
- **Ölçüm:** bot hücumların ~%95 / %85 / %77'sini kazanıyor; koşu kazanma oranı ~%30.
- **Kale hazinesi (v28):** kale düşünce ertesi şafak lordun hazine odasından bir rölik seçilir
  (perde I sıradan, II nadir, III efsane derecesi); sandıktan önce gelir.
- **Yürüyüş düzeni (v28):** Hücum gününde sahnenin üstünde üç düzen seçilir, seçim sonraki
  kalelere de taşınır:
  - *Kalkan Duvarı:* eski dengeli yürüyüş.
  - *Yıldırım Hücumu:* 1.6× hızlı yürür, +%20 vurur, +%25 hasar alır.
  - *Kuşatma Düzeni:* 0.75× yürür, kapıya +%60, muhafızlara −%20 vurur.
  - Bot ölçümü (100 koşu): kale düşürme %86 / %84 / %88, koşu kazanma %40 / %39 / %44.
- **Sonra:** köye ganimet.

Eski fikir notu:

Oyuncu fikri: bir bölüm savunuruz, bir bölüm biz saldırırız. Kral aslında **ölmeye gider ama
ölemez**: Çark hep kazandırır, gücünü kimse elinden alamaz. Bu, hikâyenin kara mizahı olur.

- **Ritim:** her perde "savunma → saldırı → savunma → saldırı → kuşatma bossu" diye ilerler.
- **Saldırı bölümü:** sahne ters döner. Biz soldan düşman kalesine yürürüz, kapıyı biz kırarız. Çark
  aynı. Askerler yerine *dalga sırası* kurarız (önden kalkanlı, arkadan okçu, mancınık en arkada).
  Düşmanın surlarında ve kulesinde okçular, kapısında muhafızlar bulunur.
- **Kralın ölüm arzusu:** kral her saldırıda en öne geçmek ister ("Bugün güzel bir gün ölmek
  için."). Ölemez: bir vuruş alırsa Çark onu geri çevirir ve Efendi bir laf sokar ("Yine mi? Sözleşmeyi
  okumadın mı?"). Bu, kralın kaybedemeyeceği ama asıl bedeli halkın ve köyün ödediği bir oyun
  döngüsüdür: saldırıda kaybedilen askerler kalıcı olarak gider.
- **Ödül:** saldırı bölümünü kazanmak, düşmanın hazinesinden bir rölik ve köy için ganimet verir.
- **Final bağlantısı:** son perdede kral, Çarkın Efendisine saldırır ve ilk kez ölmeyi başarır ya da
  başaramaz (iki son).

## 1. Hikâye ve final: Çarkın Efendisi

> **Yapıldı (v27).**
> - **Zincirler:** Her kazanılan sefer sözleşmenin bir zincirini kırar ve bir hikâye kartı açar
>   (5 kart). Zincirler hanedan panelinde görünür. Beşi kırılınca panele tıklayarak final seferi
>   açılıp kapanır.
> - **Final seferi:** Üç perdenin üstüne dördüncü perde gelir: Çatlayan Gök, Zincir Muhafızları,
>   Çarkın Efendisi. Savaş alanının arkasında Efendinin dev çarkı belirir.
>   - Efendi her çevirmede oyuncunun çarkına zincir hücreleri atar: günde 2, 3 ve 4 hücre. Zincir
>     hücreleri kazanmaz ve lanet getirmez.
>   - İkinci gün zarı çalar.
>   - Dördüncü perdede **10 ya da daha çok sembollük bir kazanç** Efendinin 5 zincirinden birini
>     kırar (çevirme başına en fazla bir).
>   - Son gece kırılmamış her zincir Efendiye gelen her darbeden %12 alır. Yani "boss çark
>     hücrelerine vurularak yenilir" fikri, çarktaki büyük kazançların onu korumasız bırakması oldu.
>   - Efendi savaşta 8 saniyede bir kendi çarkını çevirip çıkan düşmandan 2 tane salar (hayalet,
>     harpi, barbar, hançer, iskelet, kurt).
> - **Gerçek son:** Efendi düşünce epilog kartları gelir: çark durur, köyde kaç ev ayakta kaldığı,
>   o hükümdarın kendi epilog satırı (yalnız ilk zaferinde), "SON". Ardından sonsuz mod sürer.
>   Hanedan Efendiyi yenen hükümdarları hatırlar.
> - **Denge (bot, Berengar, 60 final seferi):** 25'i dördüncü perdeye, 23'ü Efendiye ulaşır;
>   Efendiye ulaşanların ~%39'u kazanır. Efendiye varıldığında ortalama 2 zincir kırılmamış olur.

- Kader Çarkı bir lütuf değil, bir **anlaşma**. Hanedanın kurucusu, krallığı kurtarmak için çarkın
  içindeki varlıkla, **Çarkın Efendisi** ile pazarlık yaptı: çark asker verir, karşılığında her
  hükümdarın ruhu çarka bağlanır. Kral zarı, bu zincirin görünen ucudur.
- Düşmanlar (yağmacılar, veba, kara şövalye) aslında Efendinin gönderdiği sınavlar. Her biri
  hanedanı "borcunu ödemeye" zorlar.
- **5 Zincir:** Her kazanılan sefer (koşu) bir zinciri kırar. Zincirler hanedan ekranında, çarkın
  etrafında görünür. Her zincirle birlikte bir hikâye kartı açılır (intro kartlarının devamı).
- **Final seferi:** 5 zincir kırılınca "Çarkın Efendisi" seferi açılır. Üç perdenin üstüne bir
  dördüncü perde gelir: savaş alanının ortasında dev çark belirir. Boss'un sembolleri düşman çağırır,
  oyuncunun çarkındaki hücreleri kilitler ve zarı çalar. Boss, çark hücrelerine vurularak yenilir.
- **Gerçek son:** Efendi yenilir, zincir kırılır, köy (ne kadarı ayakta kaldıysa) sabaha uyanır.
  Epilogda köyün büyüklüğü ve hükümdar görünür. Son jeneriğinden sonra sonsuz mod açılır.
- Her hükümdar Efendiyi bir kez yendiğinde o hükümdarın kısa epilog kartı açılır (tamamlayıcılar için).

## 2. Bir sefer (koşu) nasıl akar

- **Uzunluk:** 3 perde × 4-5 gece ≈ 14 gece ≈ 35-45 dakika. Final seferi +1 perde (≈ 55 dk).
- **Gündüz:** çevir, birim yerleştir, demirci, köy binası, kral zarı, katla.
- **Gece:** otomatik savaş, ferman.
- **Gece sonu:** Hazine Çarkı (bölüm 6), köy büyür, perde sonunda boss ve bir sonraki senaryonun seçimi.

## 3. Bölümler: Kuşatma senaryoları

Her perdenin başında **2 senaryodan biri** seçilir (tekrar oynanabilirlik ve karar). Her senaryo
üç şeyi değiştirir: **hedef**, **kural** (değiştirici) ve gerekiyorsa **kale düzeni**.

| Perde | Senaryo | Hedef | Kural |
|---|---|---|---|
| I | Yağmacı Baskını | 4 gece dayan, Yağmacı Baron'u devir | yok (öğretici perde) |
| I | Hasat Konvoyu | her gece yoldan geçen arabayı köye ulaştır | araba korunursa +1 ev, +altın |
| I | Köprü Başı | ilk 2 gece köprüyü tut | düşman köprüden tek sıra gelir; köprü yıkılırsa hepsi birden |
| II | Hastalıklı Sis | Veba Anası'nı 5 gece içinde öldür | menzil −%30, rahipler +%50 |
| II | Çan Kulesi | kule çanını sustur (çan kulesine ulaşan düşman) | çan çaldıkça düşmanlar hızlanır |
| II | Arka Kapı | iki cephe | köy tarafından ikinci bir kapı açılır, ikinci yol |
| III | Demir Yürüyüş | Kara Şövalye'yi devir | düşmanlar zırhlı (ilk darbe −%50) |
| III | Yanan Köprü | 5 gece dayan | her gece bir ev yanma riski; söndürmek için birim ayır |
| III | Son Nöbet | kral hiç hasar almasın | kral hasar alırsa hazine ödülü düşer |
| IV | Çarkın Efendisi | finali kazan | yalnızca final seferinde |

Kale düzeni değişikliği (köprü, ikinci kapı) en pahalı iş. Önce hedefler ve kurallar gelir, sonra
düzenler.

> **Yapıldı (ilk hali, düzen değişmeden):** her perdenin başında 2 senaryo kartı (hedef / kural /
> ödül). Seçilmezse gece başlarken ilki alınır. I. perde hep Yağmacı Baskını'nı sunar. Köprü Başı
> yerine **Dar Geçit** (düşmanlar aralıklı ama %15 dayanıklı; perde sonu nadir rölik), Arka Kapı
> yerine **Veba Pazarı** (düşman %10 dayanıklı; eşyalar %40 ucuz). Hasat Konvoyu: kapı yarının
> üstünde kalırsa +1 ev +6 altın, düşmanlar %10 hızlı. Hastalıklı Sis: menzil −25, şifa +%50. Çan
> Kulesi: düşmanlar gece boyunca %40'a kadar hızlanır; sandık yeniden çevirme bedava, +20 altın.
> Demir Yürüyüş: her düşmana ilk darbe yarım; sandık ödülleri bir kopya fazla. Yanan Köprü: her
> savunma gecesi bir ev alev alır; vergi ×2. Son Nöbet: kral hasar almazsa altın sandık, alırsa
> sandık yok. Zorla seçilen senaryoya göre bot %26-35 kazanıyor; genel ~%30. Köprü / ikinci kapı
> düzenleri sonraya.

## 4. Amaç: Köyü koru, büyüt

> **Yapıldı (ilk hali):** köy 3 evle başlar, her kazanılan gece +1 ev (en çok 14). Evin 2 canı var:
> sağlam → hasarlı → yanık (Blender modellerinin üç hali). Kapıdan sızan düşman en yeni ayakta evi
> ateşe verir ve krala yine tam vurur (ev kalkan değil, kaybedilen vergi). Her 3 ayakta ev şafakta
> 1 altın. ONAR: 3 altına en kötü ev bir kademe onarılır. Her 4 evde bir 3 binadan biri seçilir;
> 9 bina rölik gibi etki eder ve köyde Blender modeliyle görünür. Ölçüm: köyle bot %55'e çıktı,
> vergi ve bina sıklığı kısılıp II-III. perde gecelerine %5-8 can eklendi; şimdi ~%34.

- **Evler:** Köy 3 evle başlar ve her kazanılan gecenin sabahı 1 ev büyür (şu anki görsel sistem).
  Her evin canı var (30).
- **Sızan düşman:** Kapıyı geçip kaleye ulaşan düşman önce **en yakın evi yakar**, sonra krala vurur.
  Yanan ev sabah yıkıntı olarak kalır, onarmak altın ister.
- **Vergi:** Her sabah 2 ev başına +1 altın. Köy büyüklüğü ekonominin parçası olur.
- **Binalar:** Her 3 evde bir, köye 3 binadan biri seçilir (kalıcı, sefer boyu):
  - Demirhane: birleşmede +1 kademe şansı %15.
  - Kilise: Kutsal etiketi +1 sayılır.
  - Ahır: Soylu birimler +%20 can.
  - Ok Atölyesi: Avcı birimler +20 menzil.
  - Meyhane: çevirme maliyeti −1.
  - Pazar: demirci teklifleri +1.
  - Mezarlık: kafatası sembolü 1 lanet yerine 0,5 (yukarı yuvarlanır).
  - Kuyu: her sabah kapı +%10 onarılır.
  - Gözcü Kulesi: gelecek 2 gecenin düşman ön izlemesi.
- **Skor ve son:** Sefer sonunda köy nüfusu şan olarak sayılır; finalde ayakta kalan köy epilogda görünür.

## 5. Kalıcı ilerleme: Hükümdarlar

> **Yapıldı (v26).** Hükümdarlar başlık ekranında parşömenin dibinde durur; kilitliler mürekkep
> gölgesi olarak görünür. Üstüne gelince sağ panelde pasif, başlangıç röliği ya da kilit koşulu yazar.
> Hanedan sistemi aynen kalır: zar, hazine ve miras rölik her hükümdarla çalışır. Seçilen hükümdar
> hata raporuna (`RunOptions.ruler`) yazılır, tekrar oynatma birebir aynı kalır.

| Hükümdar | Tarz | Pasif | Başlangıç çarkı | Başlangıç röliği | Kilidi | Bot |
|---|---|---|---|---|---|---|
| Berengar, Kalkan Kral | dengeli | kapı +%20 can, yakın dövüşçüler +%10 can | standart | yok | baştan açık | %38 |
| Anselm, Rahip Kral | iyileştirme | şifacılar +%25 can | +2 haç | Kutsal Su | 4. geceye ulaş | %47 |
| Isolde, Kumarbaz Kraliçe | kumar | günde 2 zar, 4 kez katla, +4 altın | +1 altın | Kumbara | 6. geceye ulaş | %52 |
| Eira, Avcı Prenses | menzil | sur +2 yuva, menzilliler +10 menzil | +3 yay, +1 kazık | Yapışkan Sütun | 11. geceye ulaş | %46 |
| Godric, Kuşatma Ustası | alan hasarı | kule +2 yuva, alan +%25 saldırı, Taş ve Şişe 1,5 sayılır | +1 taş, +1 şişe | Ayna Makara | 1 zafer | %47 |
| Morgause, Nekromant | lanet | her lanet birliklere +%5 saldırı, lanetin düşmana etkisi −%40, Kürek 1,5 sayılır | +2 kürek | Yankı Aynası | 2 zafer | %32 |

Bot sütunu: 120 seferde basit botun kazanma oranı. Havuza
çok sayıda zor sembol (7 gerektirenler) eklemek çarkı seyreltip orduyu küçülttüğü için, temalı
semboller az sayıda eklenip "1,5 sayılır" ağırlığıyla desteklendi.

Hükümdara özel zar yüzleri bilinçli olarak eklenmedi: Kader Zarı hanedanın mirası olarak kalır
(ölen hükümdar veliahda bir yüz kazır). İlk tasarımdaki "kafatası iskelet çağırır, ölen birim bir kez
kalkar" gibi ağır kurallar yerine Morgause'a lanetle büyüyen saldırı verildi. Başarım ve epilog
kartları finalle birlikte gelecek.

## 6. Ödül: Hazine Çarkı → Lanet Fırtınası

> **Yapıldı (ilk hali):** her kazanılan gecenin şafağında Hazine Sandığı süzülerek iner, zincirleri
> kopar, 1×3 çark döner; oyuncu üç ödülden birini alır. Şafak rölik seçimi kalktı: rölikler artık
> sandıktan gelir. Uygulanan ödüller: Altın, Yeni Sembol, Gönüllü (birim), Rölik, Şifa (bina taşı
> köy fazına kadar onun yerinde), Lanet, Taç. Aynısından 2 = nadir, 3 = efsane sürüm. Röliklerin
> sıradan / nadir / efsane sürümü var (4 yeni efsane rölik). Taç şansı birikir; boss ve Hücum
> gecesinden sonra Altın Sandık (Taç garanti). İlk yeniden çevirme bedava, sonra 5 altın. Lanet
> ödülü: bu gece +2 lanet, sonraki sandıkta her ödül bir kopya fazla sayılır. Bot ~%31 kazanıyor.

> Çark v2 ile birlikte Hazine Çarkı ayrı bir mini çark olmak yerine **Fırtına**'ya dönüşür (0.
> bölüm). Aşağıdaki ağırlıklar, Fırtına'nın bitişinde açılan ödül sandığının içeriği olarak
> kullanılır.

Her gece sonunda bir sandık açılır ve **1×3'lük mini bir çark** döner. Çarkta 7 ödül sembolü var:

| Sembol | Ağırlık | Ödül |
|---|---|---|
| Altın kesesi | 30 | 6-12 altın |
| Yeni sembol | 22 | çarka seçmeli sembol (3'ten 1) |
| Birim | 16 | yedeğe birim (mevcut sinerjilerden) |
| Rölik | 12 | sıradan rölik (3'ten 1) |
| Bina taşı | 10 | köy binası seçimi |
| Lanet | 8 | +1 lanet ama sonraki ödül ×2 |
| Taç (jackpot) | 2 | efsanevi rölik |

- Üç aynı sembol: o ödülün en iyi sürümü (ör. 3 rölik = nadir rölik).
- **Şans birikmesi:** Jackpot gelmeyen her çevirmede Taç ağırlığı +1 artar, gelince sıfırlanır.
- **Yeniden çevirme:** 1 bedava, sonraki 5 altın.
- **Lanetli çevirme:** +1 lanet karşılığında 2 ödül alınır.
- **Boss geceleri:** Altın Sandık açılır, çarkta en az bir Taç garanti.
- **Nadirlik:** röliklerin sıradan, nadir ve efsane sürümleri olur.

## 7. Güçlenme matematiği: Sinerji etiketleri

**Etiketler.** Her birimin 2 etiketi var. Aynı etiketten 2, 4 ya da 6 **farklı** birim kalede
duruyorsa bonus açılır (yedek sayılmaz; TFT'deki gibi aynı birimin kopyaları bir kez sayılır, ilk
ölçümde kopyalar sayılınca bot %87 kazandı). Uygulanan değerler:

| Etiket | 2 | 4 | 6 |
|---|---|---|---|
| Demir | +%15 can | +%35 can | +%60 can, kapı %30 az hasar alır |
| Avcı | +%15 saldırı hızı | +%30 | +%45, atış bir düşmana daha işler |
| Kutsal | iyileştirme +%25 | +%50 | +%75, ölen kutsal birim gecede 1 kez dirilir |
| Kuşatma | alan hasarı +%25 | +%50 | +%70, alan %50 genişler |
| Soylu | +%10 can ve saldırı | +%20 | +%35 |
| Halk | çevirme −1 altın | şafakta +2 altın vergi | herkes +%15 saldırı |
| Lanetli | lanet başına +%3 saldırı | +%5 | +%8, lanet düşmanları güçlendirmez |

**Birimler (16).** Mevcut 10 birim etiketlenir, 6 yeni birim eklenir:

| Birim | Etiketler |
|---|---|
| Kalkanlı | Demir · Halk |
| Mızrakçı | Demir · Halk |
| Okçu | Avcı · Halk |
| Şövalye | Demir · Soylu |
| Rahip | Kutsal · Halk |
| Simyacı | Kuşatma · Lanetli |
| Mancınık | Kuşatma · Demir |
| Sancaktar | Soylu · Kutsal |
| Paladin | Kutsal · Soylu |
| Lanetli Şövalye | Lanetli · Demir |
| *Köylü Milis* (yeni) | Halk · Halk sayılır |
| *Arbaletçi* (yeni) | Avcı · Demir |
| *Cadı Avcısı* (yeni) | Avcı · Kutsal |
| *Atlı* (yeni) | Soylu · Avcı |
| *Mezar Kazıcı* (yeni) | Lanetli · Halk |
| *Ateş Ustası* (yeni) | Kuşatma · Lanetli |

**Birleşme kademeleri.** 3'e çıkıyor ve çarpanlar artık katlanıyor:

| Kademe | 1★ | 2★ | 3★ |
|---|---|---|---|
| Can ve saldırı çarpanı | ×1 | ×1,9 | ×3,6 |

3 tane 1★ birleşip 2★, 3 tane 2★ birleşip 3★ olur.

**Düşman eğrisi.**
- Sefer içinde: düşman canı ×(1 + 0,16 × (gece − 1)).
- Perde katsayısı: I ×1, II ×1,7, III ×2,6, IV ×3,6.
- Boss geceleri: ek ×1,4 sıçrama.

Hedef eğri: iyi kurulmuş bir ordu perde başında %30-40 önde olmalı, perde sonunda başa baş
gelmeli. Boss gecesi zayıf kurulumları elemeli. Bunu bot oyunlarıyla ölçeriz: rastgele oynayan bot
1. perdeyi %50, 2. perdeyi %10 geçmeli.

## 8. Süre hesabı

- Sefer: 35-45 dk. İlk zafer genelde 3-4. seferde gelir.
- 5 zincir (5 zafer) için kayıplarla birlikte yaklaşık 10-12 sefer gerekir. Final dahil **~7-9 saat**.
- Sonrası: kalan hükümdarlar, her hükümdarla final, sonsuz mod ve başarımlar. Tamamlayıcılar için
  15+ saat.

## 9. Uygulama sırası

0. ✅ **Çark v2:** 6×5 ızgara, düşme, Lanet Rünleri, Fırtına, kral zarı ve mühür uyarlaması; yeni
   çark gösterisi ve alt panel; öğretici güncellemesi. Tuhaf birleşimler ve Efendinin replikleri.
1. ✅ **Güç matematiği:** etiketler, 6 yeni birim, 3★ birleşme, düşman eğrisi. Testler ve bot dengesi.
2. ✅ **Hazine Çarkı:** gece sonu sandık ve 1×3 çark, rölik nadirliği, şans birikmesi (Blender sandığı).
3. ✅ **Köy:** ev canı, sızan düşmanın ev yakması, vergi, onarım, binalar (Blender köyü).
4. ✅ **Kuşatma senaryoları:** perde başında senaryo seçimi, hedefler ve kurallar (köprü ve ikinci
   kapı düzenleri sonraya).
5. **Hükümdarlar:** seçim ekranı, 6 hükümdar, kilitler.
6. **Final:** zincirler, Çarkın Efendisi perdesi, epilog, sonsuz mod.
7. **Cila:** ses, son efektler, Steam (masaüstü sürüm, başarımlar, kayıt).
8. ✅ **Sefer / Hücum** (0c): yapıldı; kale hazinesinden rölik ve yürüyüş düzeni v28'de eklendi.

✅ Ara adım (0b): Savaş 2.0, 31 düşman, Pazar ve adil zorluk.
