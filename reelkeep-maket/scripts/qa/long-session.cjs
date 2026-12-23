// Long-session playtest: plays whole runs back to back in a real browser with the
// renderer running, the way a player meets the game, and watches for leaks.
//
//   node scripts/qa/long-session.cjs <url> <outdir> [runs=3] [endless=3]
//
// Real input: Space spins, Enter starts the night, Enter on the end screen goes
// home and Enter on the title starts the next run (the title → run → end → title
// loop is never driven by hooks). Decisions a player makes with the mouse (where a
// unit stands, which relic to take) are sent as game commands, chosen from the
// visible state. Night time is fast-forwarded in small steps between real frames
// so the 3D scene, FX and audio graph all run under load.
//
// Every night it samples: JS heap, DOM nodes, event listeners (CDP), three.js
// geometries/textures/programs/draw calls, frame interval over ~1 s, commands
// the game rejected, page and console errors. Writes <outdir>/report.json and a
// screenshot per run end.
const { chromium } = require('playwright');
const fs = require('fs');
const [url, out, runsArg = '3', endlessArg = '3'] = process.argv.slice(2);
const RUNS = Number(runsArg), ENDLESS = Number(endlessArg);
fs.mkdirSync(out, { recursive: true });

const PREF = { melee: ['gate', 'courtyard', 'wall'], ranged: ['wall', 'tower', 'courtyard'], splash: ['tower', 'wall', 'courtyard'], healer: ['courtyard', 'wall', 'gate'], support: ['courtyard', 'wall', 'gate'] };

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => {
    for (const k of ['intro', 'howto', 'tutorial']) localStorage.setItem(`reelkeep-maket.${k}.v1`, 'true');
  });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Performance.enable');
  const errors = [], consoleErrors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 300)); });
  await p.goto(url);
  await p.waitForTimeout(5000);

  const metrics = async () => {
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const r = await p.evaluate(() => new Promise((res) => {
      const w = window.__world; const g = window.__game;
      const t = []; let last = performance.now(); let n = 0;
      const tick = () => { const now = performance.now(); t.push(now - last); last = now; if (++n < 40) requestAnimationFrame(tick); else done(); };
      const done = () => {
        t.sort((a, b) => a - b);
        const info = w ? w.renderer.info : null;
        res({ frameMed: +t[t.length >> 1].toFixed(1), frameP95: +t[Math.floor(t.length * 0.95)].toFixed(1),
          geo: info?.memory.geometries, tex: info?.memory.textures, prog: info?.programs?.length, calls: info?.render.calls, tris: info?.render.triangles,
          night: g.state.night, phase: g.state.phase, king: g.state.kingHp, gold: g.state.gold, units: g.state.units.length, enemies: g.state.enemies.length, relics: g.state.relics.length });
      };
      requestAnimationFrame(tick);
    }));
    return { heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners, ...r };
  };

  // the decision-maker: the same greedy player the balance tests use (tests/bot.ts),
  // bundled for the page: npx esbuild tests/bot.ts --bundle --format=iife --global-name=RKBot
  const BOT = process.env.BOT;
  if (process.env.GOD === '1') await p.evaluate(() => { window.__god = true; });
  if (BOT) await p.addScriptTag({ content: fs.readFileSync(BOT, 'utf8') });

  // one day: the first spins with the real Space key, then the greedy player finishes the day
  // GOD=1: coverage pass — the king is healed every dawn so the run reaches the final act and endless
  const GOD = process.env.GOD === '1';
  const playDay = async () => {
    if (GOD) await p.evaluate(() => { const g = window.__game; g.state.kingHp = g.kingMax(); g.state.gateHp = g.gateMax(); });
    await p.evaluate(() => { const g = window.__game; RKBot.promote(g); RKBot.chooseRelic(g); RKBot.openChest(g); RKBot.chooseRelic(g); RKBot.tendVillage(g); if (g.state.scenarioChoices?.length) g.dispatch({ type: 'chooseScenario', index: 0 }); if (!g.state.dieThrown) g.dispatch({ type: 'throwDie' }); });
    await p.waitForTimeout(400);
    for (let i = 0; i < 3; i++) {
      const before = await p.evaluate(() => { const g = window.__game, s = g.state; return s.phase === 'day' && !s.relicChoices.length && !s.treasure && !s.oddChoice && !s.promotion && s.gold >= g.spinCost() ? s.gold : -1; });
      if (before < 0) break;
      await p.keyboard.press('Space');
      await p.waitForTimeout(1400);
      const after = await p.evaluate(() => window.__game.state.gold);
      if (after === before) keyMisses++;
      await p.evaluate(() => { const g = window.__game, s = g.state; if (s.oddChoice) g.dispatch({ type: 'pickOdd', index: 0 }); RKBot.promote(g); });
    }
    await p.evaluate(() => RKBot.playDay(window.__game, 0, true));
    await p.waitForTimeout(1200);
    await p.keyboard.press('Enter'); // start the night
    await p.waitForTimeout(500);
    const started = await p.evaluate(() => window.__game.state.phase);
    if (started === 'day') { enterMisses++; await p.evaluate(() => window.__game.dispatch({ type: 'startNight' })); }
  };
  let keyMisses = 0, enterMisses = 0;

  // one night: fast-forward between real frames, call the edict when it gets busy
  const playNight = async () => {
    for (let k = 0; k < 2500; k++) {
      const ph = await p.evaluate(() => {
        const g = window.__game, s = g.state;
        if (s.phase !== 'night' && s.phase !== 'assault') return s.phase;
        if (!s.edictUsed && (s.gateHp < g.gateMax() * 0.5 || s.enemies.length >= 8)) g.dispatch({ type: 'edict' });
        if (window.__god) { if (s.kingHp < g.kingMax() * 0.8) s.kingHp = g.kingMax(); if (s.gateHp < g.gateMax() * 0.3) s.gateHp = g.gateMax(); }
        g.dispatch({ type: 'advance', ticks: 4 });
        return s.phase;
      });
      if (ph !== 'night' && ph !== 'assault') return ph;
      await p.waitForTimeout(16);
    }
    return 'timeout';
  };

  const report = { url, startedAt: new Date().toISOString(), runs: [], errors, consoleErrors };
  const t0 = Date.now();
  for (let run = 1; run <= RUNS; run++) {
    // title → run with the real key (story cards after a run are skipped by the same key)
    await p.evaluate(() => { window.__oldGame = window.__game; });
    for (let i = 0; i < 8; i++) {
      await p.keyboard.press('Enter');
      await p.waitForTimeout(2000);
      if (await p.evaluate(() => window.__game !== window.__oldGame && window.__game.state.phase === 'day')) break;
    }
    await p.evaluate(() => { window.__rejects = []; window.__game.bus.on('commandRejected', (e) => window.__rejects.push(`${e.command}: ${e.error}`)); });
    const rec = { run, seed: await p.evaluate(() => window.__game.state.seed ?? null), nights: [], endless: 0 };
    let endlessLeft = ENDLESS;
    for (let guard = 0; guard < 40; guard++) {
      const phase = await p.evaluate(() => window.__game.state.phase);
      if (phase === 'defeat') break;
      if (phase === 'victory') {
        if (endlessLeft-- <= 0) break;
        await p.evaluate(() => window.__game.dispatch({ type: 'continueEndless' }));
        rec.endless++;
        await p.waitForTimeout(800);
      }
      if (process.env.VERBOSE) console.log('  day', await p.evaluate(() => [window.__game.state.night, window.__game.state.phase]));
      await playDay();
      if (process.env.VERBOSE) console.log('  night', await p.evaluate(() => [window.__game.state.night, window.__game.state.phase, window.__game.state.enemies.length]));
      const end = await playNight();
      await p.waitForTimeout(900);
      const m = await metrics();
      m.rejects = await p.evaluate(() => window.__rejects.splice(0).slice(0, 6));
      m.nightEnd = end;
      m.minutes = +((Date.now() - t0) / 60000).toFixed(1);
      rec.nights.push(m);
      console.log(`run ${run} night ${m.night} ${m.phase} king=${m.king} heap=${m.heapMB}MB nodes=${m.nodes} geo=${m.geo} tex=${m.tex} calls=${m.calls} frame=${m.frameMed}/${m.frameP95}ms rejects=${m.rejects.length} t=${m.minutes}m`);
      if (end === 'timeout') { rec.stuck = true; break; }
    }
    rec.result = await p.evaluate(() => ({ phase: window.__game.state.phase, night: window.__game.state.night }));
    await p.screenshot({ path: `${out}/run${run}_end.png` });
    report.runs.push(rec);
    // end screen → home with the real key
    await p.keyboard.press('Enter'); await p.waitForTimeout(2000);
    await p.screenshot({ path: `${out}/run${run}_title.png` });
  }
  report.keyMisses = keyMisses; report.enterMisses = enterMisses;
  report.minutes = +((Date.now() - t0) / 60000).toFixed(1);
  report.final = await metrics().catch(() => null);
  fs.writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
  console.log('errors:', JSON.stringify(errors.slice(0, 10)));
  console.log('console errors:', JSON.stringify(consoleErrors.slice(0, 10)));
  await b.close();
})();
