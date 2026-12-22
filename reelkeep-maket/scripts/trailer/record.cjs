// Records one trailer shot frame by frame on a virtual clock (silent, 1920×1080 JPEGs).
// usage: node scripts/trailer/record.cjs <shot> <outdir> [lang=en] [url=http://localhost:4300/]
//   STILLS=1,3.5,6  → only save those moments (fast look while tuning a shot)
// Needs a served build (npm run build, then serve dist/) and the preinstalled Playwright.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const [shot, out, lang = 'en', url = 'http://localhost:4300/'] = process.argv.slice(2);
const FPS = 30, WIPE = 0.7;
const here = __dirname;
const stills = process.env.STILLS ? process.env.STILLS.split(',').map(Number) : null;
const title = process.env.TITLE || 'Reelkeep';
const DYN = "{glory:30,totalGlory:90,ruler:6,runs:5,wins:2,bestNight:9,vault:[],treasury:1,difficulty:'normal',pick:'berengar',chains:2,final:false,slainBy:[],cycle:0}";
const HINTS = ['relic', 'spin', 'rune', 'storm', 'place', 'merge', 'curse', 'night', 'edict', 'interest', 'synergy', 'forge'];
const GUIDE = ['scenario', 'treasure', 'relic', 'curse', 'rune', 'storm', 'village', 'promotion', 'forge', 'assault', 'boss'];

// the same small player the footage recorder uses: spins, places, starts the night
const BOT = fs.readFileSync(path.join(here, 'bot.js'), 'utf8');

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => {
    let T = 0; let q = [];
    window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
    performance.now = () => T;
    window.__vt = { step(ms) { T += ms; const c = q; q = []; for (const f of c) f(T); } };
  });
  await p.goto(`${url}?lang=${lang}`);
  await p.evaluate(({ DYN, HINTS, GUIDE }) => {
    localStorage.clear();
    localStorage.setItem('reelkeep.tutorial.v1', 'true');
    localStorage.setItem('reelkeep.howto.v1', 'true');
    localStorage.setItem('reelkeep.guide.v1', JSON.stringify(GUIDE));
    localStorage.setItem('reelkeep.hints', JSON.stringify(HINTS));
    localStorage.setItem('reelkeep.settings', JSON.stringify({ speed: 2, volume: 0 }));
    localStorage.setItem('reelkeep.dynasty.v1', JSON.stringify(eval('(' + DYN + ')')));
  }, { DYN, HINTS, GUIDE });
  await p.reload();
  await p.evaluate(({ lang, title }) => { window.__trLang = lang; window.__trTitle = title; }, { lang, title });
  await p.addScriptTag({ content: fs.readFileSync(path.join(here, 'overlay.js'), 'utf8') });
  await p.addScriptTag({ content: fs.readFileSync(path.join(here, 'shots.js'), 'utf8') });
  const S = await p.evaluate((n) => { const s = window.__shots[n]; return s && { secs: s.secs, cine: !!s.cine, bot: !!s.bot, start: s.start || 'run', preroll: s.preroll || 0, order: window.__shotOrder }; }, shot);
  if (!S) throw new Error('no shot ' + shot);
  const step = async (n = 1) => { for (let i = 0; i < n; i++) await p.evaluate(() => window.__vt.step(1000 / 30)); };
  await step(60);
  for (let i = 0; i < 6; i++) { await p.mouse.click(960, 540); await step(12); }
  await step(30);
  if (S.start === 'run') {
    await p.keyboard.press('Enter');
    await step(60);
    console.log('setup:', await p.evaluate((n) => String(window.__shots[n].setup?.(window.__game, window.__world)), shot));
  }
  await p.mouse.move(2, 2);
  if (S.bot) await p.evaluate(BOT);
  if (S.cine) await p.evaluate(() => window.__cine(true));
  const first = S.order[0] === shot, last = S.order[S.order.length - 1] === shot;
  const frameJs = (t) => `(() => { const tr = window.__tr, s = window.__shots[${JSON.stringify(shot)}]; tr.clear(); s.frame(${t}, window.__world, window.__game);
    ${first ? '' : `if (${t} < ${WIPE}) tr.wipe(${t} / ${WIPE}, true);`}
    ${last ? '' : `if (${t} > ${S.secs - WIPE}) tr.wipe((${t} - ${S.secs - WIPE}) / ${WIPE}, false);`} })()`;
  // preroll: let the fight develop without saving frames
  for (let f = 0; f < S.preroll * FPS; f++) {
    await p.evaluate(() => window.__vt.step(1000 / 30));
    if (S.bot && f % 2 === 0) await p.evaluate(() => window.__bot());
  }
  const N = Math.round(S.secs * FPS);
  for (let f = 0; f < N; f++) {
    const t = f / FPS;
    await p.evaluate(frameJs(t));
    await p.evaluate(() => window.__vt.step(1000 / 30));
    if (S.bot && f % 2 === 0) await p.evaluate(() => window.__bot());
    const want = !stills || stills.some((s) => Math.abs(s - t) < 0.5 / FPS);
    if (want) await p.screenshot({ path: `${out}/f${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
    if (f % 90 === 0) console.log(shot, 'frame', f, '/', N, await p.evaluate(() => { const s = window.__game?.state; return s ? `${s.phase} n${s.night} e${s.enemies.length} u${s.units.length}` : '-'; }));
  }
  console.log('errors:', [...new Set(errs.map((e) => e.slice(0, 200)))]);
  await b.close();
})();
