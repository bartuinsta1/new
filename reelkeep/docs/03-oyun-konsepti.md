# 03 · Oyun Konsepti (taslak v0.1)

> Çalışma adı: **REELKEEP** (TR: *Kader Kalesi*). İsim sonra kesinleşecek.

## Tek cümle

**Lanetli kalenin Kader Çarkı'nı çevir, ortaçağ ordunu çağır, kuşatma gecelerinde surları tut.**

## Fantezi

Ölmekte olan bir krallığın son kalesindesin. Kalenin kalbinde eski bir **Kader Çarkı** (3×3 makaralı, dişli ve zincirli bir rölik) var. Her çevirişte köylüler, mızrakçılar, okçular, şövalyeler, rahipler ve simyacılar çağrılır. Gündüz hazırlanır, gece kuşatmaya dayanırsın. Kral düşerse **varisi** tahta geçer — hanedan devam eder.

## Çekirdek döngü (Slotbound'dan farkları **kalın**)

```
GÜNDÜZ (hazırlık)                       GECE (kuşatma)
┌──────────────────────────┐           ┌──────────────────────────┐
│ Altın harca → Çarkı çevir │           │ Dalgalar surlara gelir   │
│ 3×3, 8 hat                │  ──────▶  │ Savaş otomatik           │
│ Eşleşme → birim çağır     │           │ **Sur & kapı hasar alır** │
│ **Birimi sur/kule/kapıya  │           │ **Tek aktif yetenek:     │
│   yerleştir (konum önemli)│           │   Kraliyet Fermanı**     │
│ Birleştir (3 aynı = terfi)│           └────────────┬─────────────┘
│ **Sembol Dövme (Demirci)**│                        │
└──────────────────────────┘                        ▼
          ▲                              Ödül: altın, rölik, sembol
          └──────────────── Hesap Günü / Kuşatma Lordu (boss) ◀──┘
```

### 1. Kader Çarkı (slot)
- 3×3, 8 hat. Semboller: **Kalkan, Mızrak, Yay, Kılıç, Haç, Şişe, Taç, Kafatası, Altın**.
- Hat eşleşmesi birim çağırır; çoklu hat = combo bonusu.
- **Kafatası** sembolü lanet getirir (risk/ödül: lanetli birimler güçlü ama bedelli).
- **Taç** üçlüsü = nadir kahraman birim (jackpot anı, ekran sarsılır, çan sesi).

### 2. Sembol Dövme — bizim imzamız
- Köydeki **Demirci**'de makaralara sembol ekle / çıkar / "altın varak" (dövülmüş sembol çift sayılır).
- Böylece çark bir *deste* gibi kurulur (Luck be a Landlord / Balatro hissi). Şans kontrol edilebilir hale gelir.
- **Kader Mührü (pity):** Her eşleşmeyen çevirme mührü doldurur; dolunca bir sonraki çevirmede garanti hat. Slotbound'un "en iyi birimler çok nadir" eleştirisine doğrudan cevap.

### 3. Sur savunması (konum stratejisi)
- Tek şerit yerine **kale kesiti**: dış hendek, sur, kapı, iç avlu, kule.
- Okçular surda, mızrakçılar kapıda, rahipler avluda daha etkili. Konum = sinerji.
- Kapı düşerse düşman avluya girer; kral ölürse run biter.

### 4. Birimler
- 6 sınıf × 3 kademe (Köylü → Asker → Usta) + nadir **Kahramanlar**.
- 3 aynı birim birleşince terfi (auto-chess klasiği; Slotbound'daki "absorb" yerine okunaklı kural).
- Her birimin 1 rastgele **Erdem** veya **Kusur** özelliği (Slotbound'un Imprint'i karşılığı).

### 5. Röliker ve Fermanlar
- **Rölikler** (pasif, run boyu): "Aziz'in Kemiği — Haç sembolü iki kez sayılır."
- **Kraliyet Fermanı** (gece başına 1 aktif): "Seferberlik — tüm köylüler 10 sn kalkan alır."

### 6. Hanedan (meta-ilerleme)
- Her run bir **kral/kraliçe**. Ölünce **varis** seçilir; varis 1 özellik ve 1 sembol miras alır (Mewgenics / Kingdom esinli).
- Kalıcı açılımlar: yeni sınıflar, yeni sembol türleri, yeni kale haritaları, zorluk "Lanet" kademeleri (Balatro stake'leri gibi).
- Soy ağacı ekranı: hikâye ve koleksiyon hissi.

### 7. Run yapısı
- 1 run ≈ 30–40 dk: 3 Perde × (4 gece + 1 Kuşatma Lordu).
- Lordlar: **Yağmacı Baron**, **Veba Rahibesi**, **Kara Şövalye**, **Kuşatma Kulesi Ustası**, final: **Kader'in Kendisi**.
- Sonsuz mod + haftalık seeded "Kuşatma Takvimi" (liderlik tablosu).

## Neden kazanabilir

| Pazar kalıbı (01'den) | REELKEEP karşılığı |
|------------------------|-------------------|
| Tek cümlelik kanca | "Çarkı çevir, ordunu çağır, kaleyi tut." |
| Şansı bükme aracı | Sembol Dövme + Kader Mührü |
| Jackpot / yayıncı anı | Taç üçlüsü, lanet zinciri, kapı kırılma anı |
| Düşük fiyat | 7,99–9,99 $ |
| Kısa run | 30–40 dk |
| Ortaçağ teması ispatlı | Slots & Daggers, Thronefall, Kingdom, Going Medieval |
| AI tartışması | El yapımı piksel sanat = güven ve basın hikâyesi |

## Kapsam dışı (v1.0'da yok)

- Çok oyunculu / PvP (belki sonra asenkron, Backpack Battles gibi)
- Hikâye ara sahneleri (metin + illüstrasyon yeter)
- Mobil (Steam Deck yeterli; mobil sonra)
