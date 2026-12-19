// Steam store capsules from the storybook trailer's scenes, rendered crisp at
// every size. Needs the dev server: npx vite --port 5179
// usage: node scripts/trailer/store-art.cjs <outdir>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const NIGHT = { scene: 3, t: 26.4 }; // after the hand-written labels have faded
const SHOTS = {
  header_capsule: { w: 920, h: 430, ...NIGHT, crop: [0, 80, 1920, 897], logo: { x: 300, y: 130, size: 100 } },
  small_capsule: { w: 462, h: 174, ...NIGHT, crop: [0, 200, 1920, 724], dim: 0.2, logo: { x: 231, y: 100, size: 74 } },
  main_capsule: { w: 1232, h: 706, ...NIGHT, crop: [0, 0, 1920, 1080], logo: { x: 380, y: 175, size: 140, tag: true } },
  vertical_capsule: { w: 748, h: 896, ...NIGHT, crop: [640, 0, 902, 1080], logo: { x: 374, y: 160, size: 104, tag: true } },
  library_capsule: { w: 600, h: 900, ...NIGHT, crop: [1080, 0, 720, 1080], logo: { x: 300, y: 330, size: 92, tag: true } },
  library_hero: { w: 3840, h: 1240, ...NIGHT, crop: [0, 380, 1920, 620] },
  library_logo: { w: 1280, h: 720, ...NIGHT, crop: [0, 0, 1920, 1080], logoOnly: true, logo: { x: 640, y: 420, size: 270 } },
  // extra: the bargain, for the page background / events
  page_background: { w: 1438, h: 810, scene: 1, t: 10.5, crop: [0, 0, 1920, 1080], dim: 0.35 },
};

(async () => {
  const out = process.argv[2] || 'store';
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('http://localhost:5179/story.html?lang=en&subs=0&still=0');
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  for (const [name, o] of Object.entries(SHOTS)) {
    const data = await p.evaluate((o) => { window.__store(o); return document.querySelector('canvas').toDataURL('image/png'); }, o);
    fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(data.split(',')[1], 'base64'));
    console.log(name, `${o.w}x${o.h}`);
  }
  await b.close();
})();
