// Steam achievement icons: 256×256 PNG, <API>.png and <API>_locked.png, plus
// the name/description table in English for docs. Needs: npx vite --port 5179
// usage: node scripts/trailer/achievement-icons.cjs [outdir]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const out = process.argv[2] || 'store/achievements';
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const tables = {};
  for (const lang of ['en', 'tr']) {
    const p = await b.newPage();
    p.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
    await p.goto(`http://localhost:5179/achicons.html?lang=${lang}`);
    await p.waitForFunction(() => !!window.__ach, null, { timeout: 30000 });
    tables[lang] = await p.evaluate(() => window.__ach.list);
    if (lang === 'en') for (const a of tables.en) for (const locked of [false, true]) {
      const url = await p.evaluate(([id, l]) => window.__ach.draw(id, l), [a.id, locked]);
      fs.writeFileSync(path.join(out, `${a.id.toUpperCase()}${locked ? '_locked' : ''}.png`), Buffer.from(url.split(',')[1], 'base64'));
    }
  }
  await b.close();
  const tr = Object.fromEntries(tables.tr.map((a) => [a.id, a]));
  console.log('| API adı | EN adı | EN açıklama | TR adı |\n|---|---|---|---|');
  for (const a of tables.en) console.log(`| ${a.id.toUpperCase()}${a.hidden ? ' (gizli)' : ''} | ${a.name} | ${a.desc} | ${tr[a.id].name} |`);
})();
