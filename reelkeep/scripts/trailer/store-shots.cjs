// Steam screenshots (1920×1080, the real game with its interface): every shot
// sets up its own page through the debug hooks, so shots can run side by side.
// Needs the dev server: npx vite --port 5179
// usage: node scripts/trailer/store-shots.cjs <outdir> [lang=en] [names,comma,separated]
//   two halves at once: "day,night,boss,assault" & "relics,market,succession,dynasty"
//   "plates" saves the 3D world alone (no interface) for store-capsules.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const GUIDE = ['scenario', 'treasure', 'relic', 'curse', 'rune', 'storm', 'village', 'promotion', 'synergy', 'economy', 'forge', 'assault', 'boss'];
const HINTS = ['relic', 'spin', 'rune', 'storm', 'place', 'merge', 'curse', 'night', 'edict', 'interest', 'synergy', 'forge'];
const VAULT = ['morning_star', 'phoenix_feather', 'clockwork_heart', 'midas_hand', 'star_map', 'blood_vow', 'golden_fang', 'war_paint', 'ember_lantern', 'hourglass', 'village_bell', 'third_eye', 'bottled_storm', 'frost_quiver'];

const HELPERS = `
  window.__clear = (g) => { for (const k of ['oddChoice','promotion','treasure','storm','fate']) g.state[k] = null; g.state.relicChoices = []; g.state.buildingChoices = []; g.state.scenarioChoices = []; };
  window.__army = (g, n0 = 12) => {
    const Z = ['gate','wall','tower','courtyard']; let n = 0;
    for (let i = 0; i < 80; i++) {
      g.state.gold = 999; __clear(g); g.dispatch({ type: 'spin' }); __clear(g);
      for (const u of [...g.state.units]) { if (u.slot !== 'bench') continue; for (let j = 0; j < 4; j++) if (g.dispatch({ type: 'place', uid: u.uid, slot: Z[(n + j) % 4] }).ok) { n++; break; } }
      if (g.state.units.filter((u) => u.slot !== 'bench').length >= n0) break;
    }
    // a few recruits wait on the bench
    for (let i = 0; i < 12 && g.state.units.filter((u) => u.slot === 'bench').length < 3; i++) { g.state.gold = 999; __clear(g); g.dispatch({ type: 'spin' }); __clear(g); }
    const combos = g.reg.content.combos || [];
    g.state.units.forEach((u, i) => { if (u.slot === 'bench') return; u.lvl = Math.max(u.lvl || 1, 3 + (i % 2)); u.tier = Math.max(u.tier, 1 + (i % 3 === 0 ? 1 : 0)); const role = g.reg.unit(u.def).role; if (i % 2 === 0) { const c = combos.filter((c) => c.roles.includes(role))[i % 3]; if (c) u.combo = c.id; } u.hp = g.unitStats(u).maxHp; });
    g.state.gold = 37; g.state.curse = 3; __clear(g);
  };
  window.__go = (g, n, edict = 'oil') => { g.state.night = n; g.state.edict = edict; __clear(g); const r = g.dispatch({ type: 'startNight' }); if (window.__world) { window.__world.nightK = 1; window.__world.pal = undefined; } return r; };
  window.__adv = (g, sec) => g.dispatch({ type: 'advance', ticks: Math.round(sec * 10) });
  window.__hush = () => { if (window.__fx) { const f = window.__fx; f.toast = { text: '', age: 999 }; f.particles = []; f.texts = f.texts.filter((t) => t.age < 2); } };
  window.__relics = (g, ids) => { g.state.relics = ids.filter((r) => g.reg.content.relics.some((q) => q.id === r)); };
`;

const SHOTS = {
  day: { file: 'screenshot_01_day', seed: 11, wait: 9000, run: () => { const g = __game; __army(g, 12); g.state.night = 4; __relics(g, ['morning_star', 'phoenix_feather', 'midas_hand', 'war_paint']); g.state.gold = 60; } },
  night: { file: 'screenshot_02_night', seed: 11, wait: 5000, run: () => { const g = __game; __army(g, 12); __relics(g, ['frost_quiver', 'phoenix_feather', 'clockwork_heart', 'war_paint']); __go(g, 7, 'rally'); __adv(g, 14); } },
  boss: { file: 'screenshot_03_boss', seed: 23, wait: 5000, run: () => { const g = __game; __army(g, 13); __relics(g, ['giant_tooth', 'blood_vow', 'third_eye']); __go(g, 5, 'oil'); __adv(g, 18); } },
  relics: { file: 'screenshot_04_relics', seed: 31, wait: 3000, run: () => { const g = __game; __army(g, 10); g.state.night = 4; __relics(g, ['ember_lantern', 'star_map']); g.state.relicChoices = ['phoenix_feather', 'clockwork_heart', 'village_bell']; } },
  market: { file: 'screenshot_05_market', seed: 41, key: 'd', wait: 3000, run: () => { const g = __game; __army(g, 10); g.state.night = 6; g.state.gold = 48; __relics(g, ['merchant_ring', 'golden_fang']); } },
  assault: { file: 'screenshot_06_assault', seed: 53, wait: 3500, run: () => { const g = __game; __army(g, 12); const n = g.nights().findIndex((q) => q.assault) + 1; if (n > 0) { __go(g, n, 'oil'); __adv(g, 10); } } },
  succession: { file: 'screenshot_07_succession', seed: 61, wait: 5000, after: async (p, wait) => { await p.keyboard.press('Enter'); await p.waitForTimeout(wait); await p.keyboard.press('1'); },
    run: () => { const g = __game; __army(g, 12); const s = g.state; __relics(g, ['hourglass', 'phoenix_feather', 'merchant_ring', 'blood_vow', 'star_map']); s.stats.dmg = {}; s.units.forEach((u, i) => { s.stats.dmg[u.uid] = 2400 - i * 130; }); s.night = 9; s.stats.kills = 246; s.stats.merges = 31; s.kingHp = 0; g.endRun('defeat'); } },
  dynasty: { file: 'screenshot_08_dynasty', title: true, wait: 1500 },
  plates: { plates: true },
};

(async () => {
  const out = process.argv[2] || 'store/shots';
  const lang = process.argv[3] || 'en';
  const names = (process.argv[4] || 'day,night,boss,relics,market,assault,succession,dynasty').split(',');
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
  const one = async (o) => {
    const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: o.big ? 2 : 1 });
    await ctx.addInitScript(([guide, hints, vault]) => {
      if (localStorage.getItem('reelkeep.howto.v1')) return;
      const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
      set('reelkeep.guide.v1', guide); set('reelkeep.hints', hints);
      for (const k of ['howto', 'tutorial', 'intro']) set(`reelkeep.${k}.v1`, true);
      set('reelkeep.dynasty.v1', { version: 1, glory: 14, totalGlory: 212, ruler: 6, runs: 11, wins: 3, bestNight: 15, vault, treasury: 2, difficulty: 'normal', die: ['shield', 'spear', 'bow', 'coin', 'cross', 'crown'], pick: 'berengar', chains: 3 });
    }, [GUIDE, HINTS, VAULT]);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    await p.goto(`http://localhost:5179/?lang=${lang}${o.title ? '' : `&seed=${o.seed || 11}`}`);
    await p.waitForFunction(() => !!window.__game, null, { timeout: 60000 });
    await p.waitForTimeout(4000);
    await p.evaluate(HELPERS);
    return p;
  };
  for (const n of names) {
    const o = SHOTS[n];
    if (o.plates) {
      // the bare world at 3840 px wide, night and dusk: no badges, bubbles or interface
      for (const [name, night] of [['plate_night', true], ['plate_dusk', false]]) {
        const p = await one({ seed: 23, big: true });
        await p.evaluate((night) => {
          const g = __game, w = __world; __army(g, 13); g.state.units = g.state.units.filter((u) => u.slot !== 'bench');
          for (const u of g.state.units) u.combo = null;
          if (night) { __go(g, 5, 'oil'); __adv(g, 16); } else g.state.night = 2;
          w.react = () => {};
        }, night);
        await p.waitForTimeout(7000);
        const url = await p.evaluate(() => new Promise((ok) => {
          const w = __world;
          for (const a of w.actors.values()) { if (a.crest) a.crest.visible = false; if (a.bubble) a.bubble.visible = false; }
          w.composer.render(0.001);
          ok(w.renderer.domElement.toDataURL('image/png'));
        }));
        fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
        console.log(name);
        await p.context().close();
      }
      continue;
    }
    const p = await one(o);
    if (o.run) await p.evaluate(o.run);
    if (o.key) await p.keyboard.press(o.key);
    await p.waitForTimeout(o.wait);
    if (o.after) { await o.after(p, 3500); await p.waitForTimeout(1200); }
    // the pull's coins, toasts and floating texts belong to another moment
    await p.evaluate(() => { __hush(); __fx.say = () => {}; });
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(out, `${o.file}.png`) });
    console.log(o.file);
    await p.context().close();
  }
  await b.close();
})();
