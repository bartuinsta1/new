// Steam store capsules: the 3D world's own stills (store-shots.cjs plates,
// 3840×1280) with the logo drawn on top by story.html, crisp at every size.
// Needs the dev server: npx vite --port 5179
// usage: node scripts/trailer/store-shots.cjs store/plates en plates
//        node scripts/trailer/store-art.cjs [outdir] [platedir]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

// crop: [x, y, w, h] in plate pixels
const N = 'plate_night', D = 'plate_dusk';
const SHOTS = {
  header_capsule: { w: 920, h: 430, plate: N, crop: [560, 0, 2739, 1280], logo: { x: 270, y: 120, size: 104 } },
  small_capsule: { w: 462, h: 174, plate: N, crop: [560, 330, 2520, 949], dim: 0.35, logo: { x: 231, y: 100, size: 84 } },
  main_capsule: { w: 1232, h: 706, plate: N, crop: [700, 0, 2233, 1280], logo: { x: 370, y: 170, size: 146 } },
  vertical_capsule: { w: 748, h: 896, plate: N, crop: [1880, 0, 1068, 1280], shade: 0.75, logo: { x: 374, y: 160, size: 150 } },
  library_capsule: { w: 600, h: 900, plate: N, crop: [1960, 0, 853, 1280], shade: 0.75, logo: { x: 300, y: 160, size: 124 } },
  library_hero: { w: 3840, h: 1240, plate: N, crop: [0, 20, 3840, 1240] },
  library_logo: { w: 1280, h: 720, crop: [0, 0, 1, 1], logoOnly: true, logo: { x: 640, y: 420, size: 270 } },
  page_background: { w: 1438, h: 810, plate: D, crop: [500, 0, 2272, 1280], dim: 0.45 },
};

(async () => {
  const out = process.argv[2] || 'store';
  const plates = process.argv[3] || 'store/plates';
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('http://localhost:5179/story.html?lang=en&subs=0&still=0');
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  for (const n of [N, D]) await p.evaluate(async ([n, src]) => { const i = new Image(); i.src = src; await i.decode(); (window.__plates ??= {})[n] = i; }, [n, `data:image/png;base64,${fs.readFileSync(path.join(plates, `${n}.png`)).toString('base64')}`]);
  for (const [name, o] of Object.entries(SHOTS)) {
    const data = await p.evaluate((o) => { window.__store({ scene: 0, t: 0, ...o, plate: window.__plates[o.plate] }); return document.querySelector('canvas').toDataURL('image/png'); }, o);
    fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(data.split(',')[1], 'base64'));
    console.log(name, `${o.w}x${o.h}`);
  }
  await b.close();
})();
