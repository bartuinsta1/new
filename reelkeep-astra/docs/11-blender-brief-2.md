# Blender brief 2: Hazine Sandığı, Hücum kaleleri, köy

Genel kurallar `docs/09-blender-brief.md` ile aynı:
- 1 m = 20 oyun birimi; asker 1.6 m, kral 2.3 m.
- Ön yüz **−Y**. Sırtlar ve alt yüzler görünmez, sade kalabilir.
- Düz renk ya da vertex rengi kullanılır. PBR ve normal map yok, çizgi modellenmez (oyun ekler).
- Parlayacak parçaların adı `_glow` ile biter.
- Her parçanın orijini alt-ortada, Ctrl+A ile dönüşümler uygulanmış olmalı.
- Dışa aktarma `.glb` olarak yapılır; kamera, ışık ve iskelet eklenmez.
- Tarz: el yapımı masal kitabı. Tombul, hafif eğri, abartılı oranlar.
- **Hiçbir oyunun görselini ya da karakterini kopyalamıyoruz.**

Palet: `09`'daki palete ek olarak her temanın kendi renkleri aşağıda.

---

## 1. Hazine Sandığı (`treasure_chest.glb`), ilk iş

**Ne işe yarar:** Gece sonunda (ya da Fırtına bitince) savaş alanının ortasına iner, zincirleri
kopar, kapağı açılır. İçinden 1×3'lük mini bir çark yükselir ve döner. Çıkan ödülün nadirliğini
taşın rengi söyler.

**Hikâye:** Sandık Çarkın Efendisi'nin "hediyesi". Güzel ama biraz tekinsiz: kapağında oyulmuş
bir çark amblemi (bizim Kader Çarkı motifimiz) ve onu saran lanet zincirleri var.

| Parça | Ölçü | Not |
|---|---|---|
| `chest_body` | 1.2 × 0.7 × 0.6 m | Tahta, demir köşebent, önde büyük bir kilit yuvası |
| `chest_lid` | gövdeye uyan kavisli kapak | **Ayrı obje, orijini arka menteşede.** Oyun kapağı döndürür |
| `chest_inner_glow` | gövdenin içinde düz bir plaka | Açılınca içeriden altın ışık vurur |
| `chain_a`, `chain_b` | sandığı çapraz saran iki zincir | Ayrı objeler. Açılışta kopup fırlarlar |
| `chain_lock` | zincirlerin birleştiği asma kilit | Ayrı obje |
| `reel_frame` | 0.9 m geniş, 0.4 m yüksek çerçeve | Kapağın içinden yükselen 1×3 pencere. Üç pencere de **hafif içe gömük düz panel** olmalı; oyun sembolleri oraya çizer (zardaki gibi) |
| `gem_socket` | çerçevenin tepesinde boş yuva | Nadirlik taşı buraya oturur |
| `gem` | 0.15 m kesik taş | Tek obje, **beyaz** boyanmalı; oyun gri, mor ya da altın renge boyar |
| `coin_pile_a/b` | küçük altın yığınları | Sandığın yanına saçılır |

Renkler: tahta `#a8743e` / `#6f4826`, demir `#3b3346`, altın `#f2c84b`, zincir için soğuk mor-gri
`#6f6a7d`, iç ışık altın.

Bütçe: **3 000 üçgenin altında.**

---

## 2. Hücum kaleleri (`forts_kit.glb`)

**Sahne:** Hücum gecesinde sahne ters döner. Ordumuz **sağdan (+X)** sola yürür, düşman kalesi
solda durur.
- **Sur:** yolun arkasında, X ekseni boyunca uzanır. Tepesinde okçu ve mancınığın durduğu bir
  yürüme yolu olmalı.
- **Kapı kulesi:** yolun üstünde, surun **sağ ucunda** durur.
- **Kapı:** **+X'e, yani bize bakar.** Askerler bu kapıyı vurur.

Her kale aynı parça listesini kullanır; parça adlarının başına kalenin öneki gelir (`raider_`,
`plague_`, `black_`):

| Parça | Ölçü | Not |
|---|---|---|
| `<ön>_wall` | 5–6 m geniş, 3–3.5 m yüksek | **Tepesinde en az 0.6 m derinliğinde düz yürüme yolu** olmalı |
| `<ön>_tower` | 1.8–2.2 m geniş, 4.5–5.5 m yüksek | Bir ya da iki tane, surun sol ucunda ve ortasında |
| `<ön>_gatehouse` | 1.2 m (X) × 2.5 m (derinlik) × 3.5 m | Kemerli geçidi **+X'e açık** |
| `<ön>_door` | 0.15 × 1.2 × 2.0 m | **Ayrı obje, orijini alt-ortada.** Oyun vuruşta sarsar, kırılınca yere yatırır |
| `<ön>_door_broken_1..3` | | *İsteğe bağlı.* Kırık kapı parçaları |
| `<ön>_props` | | Temaya özel süsler (aşağıda) |
| `_glow` parçaları | | Meşaleler ve pencereler; gece seçilsin diye |

### 2a. Yağmacı Ağılı (`raider_`), Perde I: derme çatma eşkıya yuvası

- Sivri uçlu, eğri büğrü kazık çit. Kazıkların boyları farklı, aralarına tahta yamalar çakılmış.
- Kule: kazık ayaklar üstünde ahşap bir gözcü platformu, üstünde yırtık deri bir tente.
- Kapı: yamalı tahta; üstünde çalınmış bir at nalı ve bir kalkan çakılı.
- Süsler:
  - Çalınmış çuvallar, devrilmiş bir araba tekerleği, fıçılar.
  - Kafatası takılmış boynuzlu bir direk.
  - Yırtık kızıl-kahve paçavra sancaklar.
  - Kamp ateşi (`campfire_glow`).
- Renkler: ham tahta `#b07a44` / `#7a5230`, paçavra kızılı `#9b2a2a`, deri `#8a5a3c`.

### 2b. Veba Manastırı (`plague_`), Perde II: hastalık sinmiş eski bir manastır

- Duvar: yosunlu, çatlak taş. Yer yer çökmüş, sarmaşıklar sarkıyor.
- Kule: hafif eğik bir çan kulesi. **Çan ayrı obje olmalı (`plague_bell`); oyun onu sallar.**
- Pencereler: kirli yeşil vitraylar (`window_glow`, yeşil yanar).
- Kapı: çürük tahta, üstünde çapraz bir zincir ve boyanmış bir veba işareti (basit bir daire ve
  çarpı).
- Süsler:
  - Kaynayan kazanlar, içinde yeşil sıvı (`cauldron_glow`).
  - Mezar taşları ve küçük haçlar.
  - Kuzgun heykelleri.
  - Mantar kümeleri.
- Renkler: taş `#8a8a7a` / `#5d5f52`, yosun `#5f8a4a`, hastalıklı yeşil ışık `#9be36b`, mor kumaş
  `#5a4a6e`.

### 2c. Kara Karakol (`black_`), Perde III: Kara Şövalye'nin demir kalesi

- Duvar: kara, düzgün kesilmiş taş. Mazgallar sivri.
- Kuleler: iki tane, uçları sivri, demir taçlı.
- Kapı: **demir parmaklık (`black_portcullis`, ayrı obje; oyun yukarı-aşağı kaydırır)** ve
  arkasında kalın bir demir kapı.
- Pencereler: dar ok delikleri, kızıl yanar (`window_glow`).
- Süsler:
  - Duvarlardan sarkan zincirler.
  - Kara-kızıl sancaklar.
  - Demir kazıklar.
  - Kömür mangalları (`brazier_glow`).
- Renkler: kara taş `#3d3946` / `#2a2731`, demir `#55505f`, kızıl ışık `#e0483a`, sancak
  `#7a1f2a`.

Bütçe: **üç kale toplam 12 000 üçgenin altında.**

---

## 3. Köy (`village_kit.glb`), sonraki faz

**Yeri:** Köy, kalemizin arkasında, sağ tarafta, biraz uzakta durur. Orta detay yeterli.
**Kural:** Kapıdan sızan düşman önce en yakın evi yakar.

**Evler:** `house_a`, `house_b`, `house_c`.
- Ölçü: 1.6–2.2 m geniş, 1.8–2.6 m yüksek.
- Her evin **üç hali** olmalı:
  - `_intact`: sağlam, pencereleri `_glow`.
  - `_damaged`: çatıda delik, kırık kepenk.
  - `_burnt`: kömürleşmiş, çatısız, kara (`#2a2228`) yıkıntı.
- Malzeme: ahşap iskelet, sıva, saman ya da kiremit çatı.

**Binalar:** her biri yaklaşık 2.5 m, kendi silueti olmalı ki uzaktan seçilsin:

| Parça | Bina |
|---|---|
| `bld_forge` | Demirhane: örs ve ocak (`forge_glow`) |
| `bld_church` | Kilise: küçük çan kulesi |
| `bld_stable` | Ahır |
| `bld_archery` | Ok Atölyesi: dışarıda hedef tahtası |
| `bld_tavern` | Meyhane: asma tabela ve fıçılar |
| `bld_market` | Pazar: tenteli tezgâh |
| `bld_graveyard` | Mezarlık: çitle çevrili |
| `bld_well` | Kuyu |
| `bld_watchtower` | Gözcü Kulesi |

Bütçe: **toplam 15 000 üçgenin altında.**

---

## Sıra ve teslim

1. `treasure_chest.glb`: Hazine Çarkı ile birlikte oyuna girer.
2. `forts_kit.glb`: şu an kodla yapılmış geçici kaleyi değiştirir.
3. `village_kit.glb`: köy fazında kullanılır.

Dosyaları bu oturuma gönder ya da `reelkeep/src/assets/models/` klasörüne koy. Oyun tarafı
yüklemeyi, ×20 ölçeği, toon gölgeyi, mürekkep çizgisini ve gece ışığını kendisi uygular.
