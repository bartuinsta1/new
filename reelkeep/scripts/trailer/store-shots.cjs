// Steam screenshots (1920×1080, the real game with its interface): drives a
// seeded run through the debug hooks and saves a handful of moments.
// Needs the dev server: npx vite --port 5179
// usage: node scripts/trailer/store-shots.cjs <outdir> [lang=en]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const GUIDE = ['scenario', 'treasure', 'relic', 'curse', 'rune', 'storm', 'village', 'promotion', 'forge', 'assault', 'boss'];

(async () => {
  const out = process.argv[2] || 'store';
  const lang = process.argv[3] || 'en';
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((guide) => {
    localStorage.setItem('reelkeep.guide.v1', JSON.stringify(guide));
    localStorage.setItem('reelkeep.howto.v1', 'true');
    localStorage.setItem('reelkeep.tutorial.v1', 'true');
    localStorage.setItem('reelkeep.intro.v1', 'true');
  }, GUIDE);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  const shot = async (name, wait = 1500) => { await p.waitForTimeout(wait); await p.screenshot({ path: path.join(out, `${name}.png`) }); console.log(name); };
  const setup = (fn, arg) => p.evaluate(fn, arg);

  // helpers live in the page
  const HELPERS = `
    window.__clear = (g) => { for (const k of ['oddChoice','promotion','treasure','storm','fate']) g.state[k] = null; g.state.relicChoices = []; g.state.buildingChoices = []; g.state.scenarioChoices = []; };
    window.__army = (g, n0 = 12) => {
      const Z = ['gate','wall','tower','courtyard']; let n = 0;
      for (let i = 0; i < 80; i++) {
        g.state.gold = 999; __clear(g); g.dispatch({ type: 'spin' }); __clear(g);
        for (const u of [...g.state.units]) { if (u.slot !== 'bench') continue; for (let j = 0; j < 4; j++) if (g.dispatch({ type: 'place', uid: u.uid, slot: Z[(n + j) % 4] }).ok) { n++; break; } }
        if (g.state.units.filter((u) => u.slot !== 'bench').length >= n0) break;
      }
      const combos = g.reg.content.combos || [];
      g.state.units.forEach((u, i) => { u.lvl = Math.max(u.lvl || 1, 3 + (i % 2)); u.tier = Math.max(u.tier, 1 + (i % 3 === 0 ? 1 : 0)); const role = g.reg.unit(u.def).role; if (u.slot !== 'bench' && i % 2 === 0) { const c = combos.filter((c) => c.roles.includes(role))[i % 3]; if (c) u.combo = c.id; } u.hp = g.unitStats(u).maxHp; });
      g.state.gold = 37; __clear(g);
    };
    window.__go = (g, n, edict = 'oil') => { g.state.night = n; g.state.edict = edict; __clear(g); return g.dispatch({ type: 'startNight' }); };
    window.__adv = (g, sec) => g.dispatch({ type: 'advance', ticks: Math.round(sec * 10) });
  `;
  const load = async (seed) => {
    await p.goto(`http://localhost:5179/?seed=${seed}&lang=${lang}`);
    await p.waitForFunction(() => !!window.__game, null, { timeout: 60000 });
    await p.waitForTimeout(5000);
    await p.evaluate(HELPERS);
  };

  // 1. day: a built-up castle, the reel just spun
  await load(11);
  await setup(() => { const g = __game; __army(g, 12); g.state.night = 4; g.state.relics = ['iron_hinge', 'war_horn', 'crown_shard', 'bone_dice'].filter((r) => g.reg.content.relics.some((q) => q.id === r)); g.state.gold = 60; g.dispatch({ type: 'spin' }); __clear(g); });
  await shot('screenshot_01_day', 3500);

  // 2. night battle
  await setup(() => { const g = __game; __go(g, 7, 'rally'); __adv(g, 14); });
  await shot('screenshot_02_night', 2500);

  // 3. boss night (act I)
  await load(23);
  await setup(() => { const g = __game; __army(g, 13); __go(g, 5, 'oil'); __adv(g, 18); });
  await shot('screenshot_03_boss', 2500);

  // 4. relic choice
  await load(31);
  await setup(() => { const g = __game; __army(g, 10); g.state.night = 3; g.state.relicChoices = g.reg.content.relics.slice(3, 6).map((r) => r.id); });
  await shot('screenshot_04_relics', 2500);

  // 5. the market
  await load(41);
  await setup(() => { const g = __game; __army(g, 10); g.state.night = 6; g.state.gold = 48; });
  await p.keyboard.press('d');
  await shot('screenshot_05_market', 2500);

  // 6. assault night: storming the enemy fort
  await load(53);
  await setup(() => { const g = __game; __army(g, 12); const n = g.nights().findIndex((q) => q.assault) + 1; if (n > 0) { __go(g, n, 'oil'); __adv(g, 10); } });
  await shot('screenshot_06_assault', 3000);

  // 7. the dynasty (title screen)
  await p.goto(`http://localhost:5179/?lang=${lang}`);
  await p.waitForTimeout(6000);
  await shot('screenshot_07_dynasty', 500);

  await b.close();
})();
