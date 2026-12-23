# Reelkeep: kâğıt maket varyasyonu

Ana oyunun (`reelkeep/`) ayrı bir kopyası. Kurallar, içerik ve arayüz aynıdır; yalnızca sahnenin
çizimi değişir. Kayıtları ayrıdır (`reelkeep-maket.*`), ana oyunun kaydına dokunmaz.

- `src/render3d/maket/sketch.ts`: kâğıt, suluboya, kalem taraması, kontur çizgisi, gece lekesi, alan derinliği
- `src/render3d/maket/stage.ts`: çizili harita, dağlar, çarklar, güneş/ay kolu, ipli bulutlar, sahnenin kurulması
- `src/render3d/world.ts`: oyunu bu sahneye bağlar (açılış, patron tanıtımı, gecenin yayılması)

Çalıştırma: `npm ci && npm run dev` · Tek dosya: `npm run build:single`
