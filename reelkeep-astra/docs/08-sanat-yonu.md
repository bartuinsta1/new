# 08 · Sanat yönü: "Masal kitabı, biraz karanlık"

Hedef: ortaçağ kalesi, Cult of the Lamb'in **genel havasından** ilham alan bir görünüm. Sevimli ama hafif ürkütücü karakterler, kalın mürekkep konturları, sahne gibi kurulmuş bir 2.5D diorama, gece parlayan gözler ve meşaleler. O oyunun karakterleri, çizimleri ya da logosu kopyalanmadı. Bütün karakterler bu proje için sıfırdan çizildi (kod ile, vektör olarak).

## Teknik yığın

| Paket | Sürüm | Ne için |
|-------|-------|---------|
| three | 0.186.1 | 2.5D sahne: zemin, kale, ağaçlar, ışıklar, kukla karakterler |
| postprocessing | 6.39.5 | Bloom (meşale/göz parlaması), vinyet, renk doygunluğu, film grenini, vuruşta renk kayması |
| @dimforge/rapier3d-compat | 0.21.0 | Ölen düşmanın parçaları (kafa, gövde, silah) fizikle savrulup yere düşer |
| @fontsource/grenze | 5.3.0 | Ortaçağ havalı, dar, Türkçe karakterli yazı tipi (oyuna gömülü) |
| vite, playwright | mevcut | Derleme ve ekran görüntülü testler (Playwright ortamda hazır kurulu) |

**Kurulmayanlar ve nedenleri:**
- **transformers.js**: tarayıcıda yapay zekâ modeli çalıştırır. Oyunda kullanılacak bir yeri yok, eklenirse oyun boyutu yüzlerce MB büyür. İleride NPC diyaloğu gibi bir fikir olursa eklenir.
- **meshoptimizer**: dışarıdan yüklenen 3D modelleri (glTF) sıkıştırır. Bizim modellerimiz kodla üretiliyor, dışarıdan model yüklenmiyor. Kalıcı 3D modellere geçilirse eklenir.

## Katmanlar

```
#stage
 ├─ <canvas id="world">  three.js diorama (sahne alanı, üst 160/270)
 └─ <canvas id="game">   2D arayüz (şeffaf üst kısım + alt panel)
```

- **Konumların kaynağı hâlâ `layout.ts`.** Dünya, her karakteri layout'un verdiği ekran noktasının arkasındaki derinlik düzlemine yerleştiriyor (`World3D.at(sx, sy, z)`). Böylece tıklama kutuları ile çizilen karakter hep üst üste düşüyor.
- WebGL yoksa (ya da `?flat` ile) eski 2D piksel sahne çiziliyor.

## Karakterler: kâğıt kuklalar (`src/render/art.ts`)

Her karakter ayrı dokulardan oluşan bir kukla: **kafa, kırpan kafa, gövde, silah, kalkan, sırt eşyası (pelerin/sadak), iki ayak**. Görünüm bir veri tablosu (`LOOKS`): miğfer tipi, göz tipi, renkler, silah, kalkan, pelerin. Yeni bir karakter = tabloya bir satır.

Çizim kuralları:
- Büyük kafa (boyun ~%45'i), yuvarlak hatlar.
- Her şeklin etrafında koyu mürekkep kontur (`#1b1020`).
- Düz renk + sağ alta tek gölge bandı (ışık sol üstten).
- Dostlar: iri siyah gözler + parlama noktası + yanak pembesi. Düşmanlar: çatık kaşlar. Lanetli/boss: parlayan gözler (gece bloom ile ışıldar).

Karakter sayfası: `npm run dev` → `/artsheet.html` (tüm parçalar, pivot noktaları, ikonlar).

## Hareketler (`src/render3d/puppet.ts`)

Saf fonksiyonlar, testli (`tests/puppet.test.ts`). Animasyon ilkeleri:

| Hareket | Ne oluyor |
|---------|-----------|
| Bekleme | Nefes alma (gövde esner), kafa gövdeden biraz geride sallanır, rastgele göz kırpma |
| Yürüme | Zıplayarak adım + yalpalama; yere değince basılma (squash), havada uzama; ayaklar sırayla; pelerin dalgalanır |
| Kılıç/balta | Önce geri çekilip silahı kaldırma (hazırlık) → hızlı savuruş + öne atılma (lekeli kare) → takip → yerine oturma |
| Ok/arbalet | Çekerken geri yaslanma, bırakınca geri tepme; ok yay çizerek uçar |
| Mancınık | Kol daha da geri gerilir, savrulur, sallanarak durur; taş kavisle uçar, düştüğü yerde toz |
| Simyacı | Kafa üstünden şişe fırlatma; yeşil patlama |
| Rahip | Çömelip asasını kaldırma, hedefte yeşil-altın ışıltı |
| Vurulma | Beyaz parlama, ezilme-esneme, geri itilme; hazırlanan bir savuruşu bölmez |
| Ortaya çıkma | Aşağıdan yaylanarak büyüme (hedefi aşıp yerine oturur) |
| Ölüm | Kukla parçalanır: kafa, gövde, silah Rapier fiziğiyle savrulur ve yerde yuvarlanır, ruh ışığı yükselir |
| Bayılma | Birim yana devrilir, solar; ertesi gün kalkar |
| Zafer | Gece kazanılınca birimler sevinçle zıplar |
| Koçbaşı | Tekerler döner, geri çekilip kapıya hücum eder |

Her karakterin kendi zaman kayması var, kalabalık hep birlikte aynı anda hareket etmez.

## Sahne (`src/render3d/world.ts`)

- Kamera 30° yukarıdan bakar. Karakterler kameraya doğru yatırılmış kâğıt kesikler gibi durur, altlarında yumuşak gölge vardır.
- Toon (kademeli) gölgeli taş sur, dişli bedenler, ahşap kapı (hasar aldıkça çatlak dokusu, kırılınca tahtalar fizikle saçılır), kırmızı külahlı kule, kralın penceresi (kral yaralanınca kırmızı yanar).
- Çam ağaçları, mezar taşları, kırmızı mantarlar, kayalar, hendek, sancaklar.
- **Gündüz ↔ gece** yumuşak geçiş: gökyüzü, sis, ışık rengi, karakter tonu. Gece meşaleler parlar, ateş böcekleri ve kıvılcımlar çıkar, yıldızlar yanar.
- Efektler: bloom, vinyet, hafif doygunluk ve kontrast, film greni. Boss ölümü, kapının kırılması ve fermanlarda renk kayması (chromatic aberration).

## Değiştirmek istersen

- Renkler / kıyafetler: `art.ts` → `LOOKS` ve `P` paleti.
- Hareketin hızı ya da şiddeti: `puppet.ts` → `ACTION_DUR` ve `keys(...)` değerleri.
- Işık ve sis: `world.ts` → `updateEnvironment`.
- Gerçek çizimlere (PNG) geçiş: `rigFor(key)` aynı parçaları PNG'den dönerse oyunun geri kalanı hiç değişmez.

## Arayüz dili (okült hikâye kitabı)

Tüm 2D arayüz `src/render/ui.ts` kitiyle çizilir; ekranlar yalnızca bu primitifleri kullanır.

- **Renkler:** mürekkep siyahı paneller, krem metin + 1px gölge, kızıl vurgu (`U.red`), altın değerler, ayarlar için teal.
- **Odak:** seçili/üzerine gelinen öğenin arkasına kızıl fırça darbesi (`brush`, `menuItem`); parşömen üzerinde mürekkep kurdele.
- **Başlıklar:** iki yanında kıvrım ve elmas olan büyük başlık (`flourishTitle`) + kızıl noktalı çizgi (`dots`).
- **Seçimler:** tarot kartları (koyu gövde, odakta kalın kızıl çerçeve, elmas çerçeveli ikon, krem "Seç" kurdelesi).
- **HUD:** kral canı kalp sırası (1 kalp = 2 can), ortada gece kurdelesi, sağda ferman + röliker, solda "Bu gece" listesi, altta boss barı.
- **Menüler:** duraklatma ve modallar açıkken 3D dünya griye döner ve kararır (`World3D.moodTarget`).
- **Başlık ekranı:** solda yırtık parşömen şerit (logo, dikey menü, siluet kalabalığı), sağda koyu Hanedan paneli.

## Dövüş hareketi

- Her karakterin kendi saldırısı var (`puppet.ts` → `STYLE`): mızrakçı dürter, şövalye yay çizer, kalkanlı kalkanla vurur, paladin zıplayıp yere çakar, lanetli şövalye ileri ışınlanır; akıncı baltayı tepeden indirir, koşucu iki kez hançerler, kaba kuvvet ve baron yere çakar, arbaletçi geri teper, koçbaşı geri çekilip kapıya bindirir.
- Her saldırının bir "isabet anı" var (`IMPACT`); vuruş izi, isabet yıldızı ve hasar tam o anda çıkar.
- İsabette iki taraf da kısa süre donar (hit-stop), kamera sarsılır. Darbe salınımı kesmez, sadece parlatır.
- Ölümde ✕ gözler, şok halkası, yere yayılan toz halkası, yükselen mor ruh bulutu ve yerde şafağa kadar kalan kan lekesi (`vfx.ts`).

## Çizgi film bulutları ve ateş (v29)

Tiny Swords'un tombul toz ve patlama bulutlarından ilham aldık, ama çizim bizim: birkaç yuvarlak
lobdan oluşan, kalın mürekkep çerçeveli, üstü aydınlık altı gölgeli bulutlar (`vfx.ts` → `puff`).

- **Tonlar:** toz (krem), duman (gri), koyu duman, ateş (turuncu/sarı), ruh (mor).
- **Adım tozu:** ayak yere bastığında (adım fazı yarım turu geçince). Ağır yürüyenler her adımda,
  hafifler arada bir toz kaldırır; süzülenler hiç.
- **Toz halkası:** geri savrulma, yere çakma, mancınık taşı, ölüm.
- **Patlama (`boom`):** beyaz parlama, ateş lobları, ardından yükselen duman ve yerde toz.
  Patlayan düşman, ev vurulması, kalenin düşüşü.
- **Çatı alevleri:** hasarlı evlerin çatısında üç kareli titreyen alevler.
- Dokular önceden çarpılmış alfa ile yüklenir; küçülünce kenarları siyaha kaçmaz.
- Son işlemde doygunluk, canlı turuncunun mavi kanalını eksiye itiyordu ve gren katmanı o pikseli
  siyaha çeviriyordu. Doygunluktan sonra renkler sıfırda kesiliyor (`floor` efekti).

## Can barları ve hasar sayıları (v29)

- Can barı (`ui.ts` → `hpBar`): kalın mürekkep çerçeve, aydınlık üst kenar, 30 ve üstü canda her
  10 canda bir çentik. Vuruştan sonra krem bir "hasar izi" kısa bir an bekler, sonra erir.
- Hasar ve şifa sayıları: kalın mürekkep çerçeveli, büyüyüp oturarak çıkan sayılar. Büyük darbe
  daha büyük yazılır; art arda vuruşlar yana yelpazelenir.

## Yürüyüş

- Her karakterin bir yürüyüş stili var (`puppet.ts` → `GAIT`): `march` (asker adımı, dizler yukarı), `trudge` (ağır, yana yalpalayan, derin iniş), `scurry` (öne eğik, hızlı, kollar pompalıyor), `glide` (cüppeliler havada süzülür), `hop` (hafif kukla zıplaması), `roll` (tekerlekliler).
- Adım fazı geçen zamandan değil, kat edilen mesafeden ilerler: ayak kayması ve hız değişince faz sıçraması olmaz.
- Simülasyon adım adım ilerler; kukla bu adımlar arasında yumuşakça kayar, yürüme/durma geçişi harmanlanır.
- Duran birimler de stillerine göre bekler: büyücüler süzülür, ağırlar ağır nefes alır, koşucu parmak ucunda yaylanır.

## Karakterleri yeniden çizdirme

`npm run dev` → `/posesheet.html`: her karakter, oyunun kendi hareket eğrileriyle (`puppet.ts`) bekleme,
yürüme, saldırı, darbe, sevinç, belirme ve düşme karelerinde; sağda da onu oluşturan parçalar.
`?only=unit`, `?only=enemy` ya da `?only=<anahtar>` süzer, `?scale=N` büyütür.

Karakterler tek kare çizimler değil, parçalı kuklalar: hareketin hepsi koddan gelir. Yeni çizimin
oyuna girmesi için her parça ayrı ve saydam arka planlı gelmeli (kafa, göz kırpan kafa, sevinç/korku/aşk
yüzleri, gövde, silah, sol el, sırt, ayak). En-boy oranı ve kırmızı eklem noktasının yeri korunmalı.
Gelen PNG'ler `art.ts` → `rigFor` içinde aynı parçaların yerine geçer, hareket kodu değişmez.

## Işık, gölge ve grunge (v30)

- Güneş soldan alçak gelir ve gerçek gölge düşürür (`PCFSoftShadowMap`, 2048). Sarmaşıklar, mazgallar ve kuleler
  duvarlara gölge atar. Kuklalar gölge düşürmez, leke gölgeleri kalır. Sahne gölgesi nadiren değiştiği için
  gölge haritası saniyede iki kez yenilenir.
- Grunge (`GRUNGE_FRAG`): ekran sabiti eski baskı dokusu; kâğıt lifi, soluk çay lekeleri, kenarlarda mum yanığı.
- Birinci perdenin gecesi daha az doygun, ay ışığı griye yakın.

## Ses (v30)

Hepsi WebAudio ile anlık sentezlenir, dosya yok (`src/audio`).

- Miksaj: sıkıştırıcı ve üretilmiş kısa bir taş salon yankısı; her efektin yankı payı ayrı.
- Efektler: çelik çınlaması (yüksek geçiren gürültü ve uyumsuz kısmi sesler), süpürülen ok vınlaması,
  alçak geçiren gürleme patlamalar, tahta zar takırtısı; zar, katla ve seri artık sessiz değil.
- Ortam (`ambience.ts`): sürekli rüzgâr; gündüz kuşlar; gece cırcır böcekleri ve uzaktan baykuş.
- Müzik: D ve A üzerinde bir dron, D dorian dizisinde gezinen ud tıngırtıları, gece ve hücumda çerçeve davulu.
  Tempo ve yoğunluk ruh haline göre: başlık, gündüz, gece, hücum, sessiz.

## Karakter stili: yıpranmış baskı (v31)

Kullanıcının getirdiği referans sayfalardan yalnızca hava alındı: soluk, toprak tonlu palet ve yıpranmış doku.
Hayvan tarikatçı kadrosu alınmadı (Cult of the Lamb'e fazla yakın); karakterlerimiz ve tasarımları aynı.

- Palet (`art.ts` → `P`): kirli kırmızı, kömür siyahı, parşömen kremi, zeytin yeşili, tozlu çelik; mavi takım arduvaz mavisi.
- Doku (`wear`): her parçaya, yalnızca boyalı piksellere, benekli lekeler, mürekkep ve sıyrık noktaları, ince çizikler
  ve alta doğru hafif kararma. Parça başına sabit tohumlu, kare kare titremez.

## v32 stil dozu: daha sevimli, daha karanlık

Kullanıcının isteği karakter renk ve şekillerinde Cult of the Lamb'e biraz daha yaklaşmaktı. Kadroyu insan tuttuk: hayvan kafalı tarikatçılar o oyunun kimliği, onu almıyoruz. Yaptıklarımız:

- **Kafa:** dünyada 1,16'dan 1,30 kata büyüdü (chibi oran).
- **Gözler:** iri, yuvarlak mürekkep noktaları ve tek bir küçük parıltı. Yüze daha önden bakar, miğfer siperlerinin altında kalır.
- **Yanaklar:** daha büyük ve daha belirgin al.
- **Çizgi:** dış çizgi 7'den 8,5'e kalınlaştı.
- **Palet:** daha temiz ve doygun. Kan kırmızısı `#bf2f37`, açık şeftali ten, krem, pastel mavi takım.
- **Eskime dokusu:** yaklaşık %40 azaldı. Daha düz renk, daha "baskı" hissi.
- **Yuvarlak miğfer:** yanak koruması gözlerin arasına burun siperi olarak taşındı.
