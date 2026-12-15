// Camera probe: one still per camera, to choose framings. usage: node probe.cjs <out> '<json [[dx,dy,dz,lx,ly,lz,fov],...]>' [setup=army|night]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [out, camsJson, mode = 'army'] = process.argv.slice(2);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('http://localhost:4300/?lang=en');
  await p.evaluate(() => { localStorage.setItem('reelkeep.tutorial.v1', 'true'); localStorage.setItem('reelkeep.howto.v1', 'true'); localStorage.setItem('reelkeep.guide.v1', JSON.stringify(['scenario','treasure','relic','curse','rune','storm','village','promotion','forge','assault','boss'])); localStorage.setItem('reelkeep.settings', JSON.stringify({ volume: 0, speed: 2 })); });
  await p.reload(); await p.waitForTimeout(3000);
  for (let i = 0; i < 6; i++) { await p.mouse.click(960, 600); await p.waitForTimeout(250); }
  await p.keyboard.press('Enter'); await p.waitForTimeout(2000);
  await p.evaluate(({ a, b }) => { window.__trLang = 'en'; window.__trTitle = 'Reelkeep'; eval(a); eval(b); }, { a: fs.readFileSync(path.join(__dirname, 'overlay.js'), 'utf8'), b: fs.readFileSync(path.join(__dirname, 'shots.js'), 'utf8') });
  console.log(await p.evaluate((m) => String(window.__shots[m].setup(window.__game, window.__world)), mode));
  await p.evaluate(() => window.__cine(true));
  await p.waitForTimeout(mode === 'army' || mode === 'open' ? 1500 : 6000);
  const cams = JSON.parse(camsJson);
  for (let i = 0; i < cams.length; i++) {
    await p.evaluate((c) => { window.__world.home.scale.set(1, 1, 1); window.__tr.clear(); window.__tr.cam(...c); }, cams[i]);
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${out}/c${i}.jpg`, type: 'jpeg', quality: 80 });
  }
  console.log(await p.evaluate(() => { const g = window.__game; return g.state.units.filter((u) => u.slot !== 'bench').length + ' placed ' + g.state.phase + ' e' + g.state.enemies.length; }));
  await b.close();
})();
