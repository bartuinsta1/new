// Films the story trailer page frame by frame (needs `npx vite --port 5179` running).
// usage: node scripts/trailer/story-record.cjs <outdir> [lang=en|tr] [fps=30]   STILLS="1,5.5,9" for chosen moments only   CUT=long for the 78-second cut
const { chromium } = require('playwright');
const fs = require('fs');
const [out, lang = 'en', fpsArg = '30'] = process.argv.slice(2);
const fps = Number(fpsArg);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://localhost:5179/story.html?lang=${lang}&still=0${process.env.CUT ? '&cut=' + process.env.CUT : ''}`);
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  await p.addStyleTag({ content: 'canvas{width:1920px!important;height:1080px!important}' });
  const len = await p.evaluate(() => window.__length);
  const times = process.env.STILLS ? process.env.STILLS.split(',').map(Number) : Array.from({ length: Math.round(len * fps) }, (_, i) => i / fps);
  const el = await p.$('canvas');
  for (let i = 0; i < times.length; i++) {
    await p.evaluate((t) => window.__draw(t), times[i]);
    const name = process.env.STILLS ? `s${String(times[i]).replace('.', '_')}.jpg` : `f${String(i).padStart(5, '0')}.jpg`;
    await el.screenshot({ path: `${out}/${name}`, type: 'jpeg', quality: 92 });
    if (i % 150 === 0) console.log('frame', i, '/', times.length);
  }
  console.log('errors:', JSON.stringify(errs));
  await b.close();
})();
