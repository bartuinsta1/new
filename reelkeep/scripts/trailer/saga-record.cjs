// Films the saga trailer (needs `npx vite --port 5179`).
// usage: node scripts/trailer/saga-record.cjs <outdir> [fps=24] [from] [to]   STILLS="1,5.5" for chosen moments · ARGS="q=0.5&ss=1&w=960" for quick looks
const { chromium } = require('playwright');
const fs = require('fs');
const [out, fpsA = '24', from = '0', to] = process.argv.slice(2);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => { if (m.type() === 'error') console.log(m.type(), m.text().slice(0, 1500)); });
  await p.goto(`${process.env.URL || 'http://localhost:5179'}/saga.html?${process.env.ARGS || ''}&t=${from}`);
  await p.waitForFunction(() => window.__ready === true, null, { timeout: 240000 });
  const len = await p.evaluate(() => window.__length), fps = +fpsA;
  const T = process.env.STILLS ? process.env.STILLS.split(',').map(Number) : Array.from({ length: Math.round(((to ? +to : len) - +from) * fps) }, (_, i) => +from + i / fps);
  const t0 = Date.now();
  for (let i = 0; i < T.length; i++) {
    const n = process.env.STILLS ? `s${T[i].toFixed(1).padStart(5, '0')}.jpg` : `f${String(Math.round(T[i] * fps)).padStart(5, '0')}.jpg`;
    if (!process.env.STILLS && fs.existsSync(`${out}/${n}`)) continue;
    const d = await p.evaluate((t) => { window.__draw(t); return document.getElementById('c').toDataURL('image/jpeg', 0.95); }, T[i]);
    fs.writeFileSync(`${out}/${n}`, Buffer.from(d.split(',')[1], 'base64'));
    if (i % 100 === 0) console.log(i, '/', T.length, ((Date.now() - t0) / (i + 1)).toFixed(0), 'ms/frame');
  }
  console.log('done', ((Date.now() - t0) / T.length).toFixed(0), 'ms/frame'); await b.close();
})();
