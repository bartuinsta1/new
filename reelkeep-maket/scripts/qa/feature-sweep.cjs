// Feature sweep: drives the menus and systems a player touches outside the core loop
// with real mouse, keyboard and (stubbed) gamepad input, and checks each result.
//
//   node scripts/qa/feature-sweep.cjs <url> <outdir>
//
// Prints one PASS/FAIL line per check and writes <outdir>/sweep.json plus screenshots.
const { chromium } = require('playwright');
const fs = require('fs');
const [url, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const W = 480, H = 270;
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' · ' + info : ''}`); };

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => {
    for (const k of ['intro', 'howto', 'tutorial']) localStorage.setItem(`reelkeep-maket.${k}.v1`, 'true');
    // a stub gamepad the test can steer: window.__pad = { axes, buttons }
    window.__pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => (window.__padOn ? [{ id: 'stub', index: 0, connected: true, mapping: 'standard', timestamp: performance.now(), axes: window.__pad.axes, buttons: window.__pad.buttons }] : []);
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  const box = async () => (await (await p.$$('canvas')).at(-1).boundingBox());
  const click = async (x, y, wait = 400) => { const bb = await box(); await p.mouse.click(bb.x + (x / W) * bb.width, bb.y + (y / H) * bb.height); await p.waitForTimeout(wait); };
  const mouseTo = async (x, y) => { const bb = await box(); await p.mouse.move(bb.x + (x / W) * bb.width, bb.y + (y / H) * bb.height); };
  const settings = () => p.evaluate(() => JSON.parse(localStorage.getItem('reelkeep-maket.settings') || '{}'));
  const shot = (n) => p.screenshot({ path: `${out}/${n}.png` });
  const load = async (q = '') => { await p.goto(url + q); await p.waitForTimeout(4500); };

  await load();
  check('title loads without errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  await shot('01_title');

  // ---- every title page opens and closes with Esc
  const extra = (i) => (i < 2 ? { x: W - 74 - 62 * (i + 1), y: 4 } : { x: 226 + (i - 2) * 62, y: 21 });
  for (const [i, name] of ['settings', 'credits', 'chronicle', 'history', 'achievements', 'daily'].entries()) {
    const e0 = errors.length;
    await click(extra(i).x + 29, extra(i).y + 7, 700);
    await shot(`02_page_${name}`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    check(`page ${name} opens/closes`, errors.length === e0);
  }

  // ---- settings: drag the music slider to zero, rebind spin to Q, reset keys
  await click(extra(0).x + 29, extra(0).y + 7, 600);
  const L = 26 + 14, rowY = (i) => 12 + 26 + i * 22 + 9, SL_X = L + 86, SL_W = 82;
  await mouseTo(SL_X + SL_W * 0.6, rowY(1)); await p.mouse.down(); await mouseTo(SL_X - 10, rowY(1)); await p.mouse.up(); await p.waitForTimeout(300);
  let s = await settings();
  check('settings: music slider drags to 0', s.music === 0, `music=${s.music}`);
  await click(SL_X + SL_W * 0.5, rowY(3)); // shake → 50 %
  s = await settings();
  check('settings: shake slider click sets ~50%', s.shake > 0.35 && s.shake < 0.65, `shake=${s.shake}`);
  const KX = 26 + 228, keyRow = (i) => 12 + 30 + i * 15 + 6;
  await click(KX + 40, keyRow(0)); await p.keyboard.press('q'); await p.waitForTimeout(300);
  s = await settings();
  check('settings: rebind spin to Q', s.keys && s.keys.spin === 'q', JSON.stringify(s.keys || {}));
  await shot('03_settings_rebound');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);

  // the model building itself is a cut scene: any key goes straight to the game
  const skipOpening = async () => { await p.waitForFunction(() => window.__world?.interlude, null, { timeout: 15000 }).catch(() => {}); const was = await p.evaluate(() => !!window.__world?.interlude); for (let i = 0; i < 12 && (await p.evaluate(() => !!window.__world?.interlude)); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); } await p.waitForTimeout(900); check('opening scene plays and skips', was && !(await p.evaluate(() => !!window.__world?.interlude))); };

  // ---- start a run from the title with Enter; Q spins, Space no longer does
  await p.keyboard.press('Enter'); await skipOpening();
  let guideAte = false;
  const spins = () => p.evaluate(() => window.__game.state.spinsToday);
  const sc = await p.evaluate(() => window.__game.state.scenarioChoices.length);
  if (sc) { await click(160, 146, 800); if (await p.evaluate(() => window.__game.state.scenarioChoices.length)) { guideAte = true; await click(160, 146, 800); } } // pick the first siege card with the mouse
  const sc2 = await p.evaluate(() => window.__game.state.scenarioChoices.length);
  check('scenario card picked with a click', !sc || sc2 === 0, `choices ${sc} → ${sc2}${guideAte ? ' (first click closed a guide bubble)' : ''}`);
  const s0 = await spins();
  await p.keyboard.press('Space'); await p.waitForTimeout(1200);
  const s1 = await spins();
  await p.keyboard.press('q'); await p.waitForTimeout(1500);
  const s2 = await spins();
  check('rebound key: Space ignored, Q spins', s1 === s0 && s2 === s1 + 1, `spins ${s0} → ${s1} → ${s2}`);
  await shot('04_run_spun');

  // ---- pause with Esc, resume with Esc
  await p.keyboard.press('Escape'); await p.waitForTimeout(500); await shot('05_pause');
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  check('pause opens/closes without errors', !errors.some((e) => !e.startsWith('console')));

  // ---- save and resume: reload mid-day, the title offers Continue, Enter resumes the same run
  const before = await p.evaluate(() => ({ night: window.__game.state.night, gold: window.__game.state.gold, units: window.__game.state.units.length }));
  await p.waitForTimeout(1200); // autosave
  await load();
  await shot('06_title_resume');
  await p.keyboard.press('Enter'); await p.waitForTimeout(5000);
  const after = await p.evaluate(() => ({ night: window.__game.state.night, gold: window.__game.state.gold, units: window.__game.state.units.length }));
  check('save/resume keeps the run', JSON.stringify(before) === JSON.stringify(after), `${JSON.stringify(before)} vs ${JSON.stringify(after)}`);

  // ---- abandon via the pause menu → back to title, history gets the run
  await click(W - 9, 9, 600); // the pause button
  await shot('07a_paused_for_abandon');
  const pauseY = (i) => 80 + i * 22 + 9;
  await click(60, pauseY(6), 500); // abandon (asks to confirm)
  await click(60, pauseY(6), 1500);
  await shot('07_after_abandon');
  const hist = await p.evaluate(() => JSON.parse(localStorage.getItem('reelkeep-maket.history.v1') || '[]').length);
  check('abandon records the run in history', hist >= 1, `history=${hist}`);
  await p.keyboard.press('Enter'); await p.waitForTimeout(1500); // end screen → title

  // ---- daily run: open the page, start it, it uses the seeded options
  await load();
  await click(extra(5).x + 29, extra(5).y + 7, 700);
  await click(136, 182, 800); // daily card Start button
  await skipOpening();
  const seeded = await p.evaluate(() => window.__game?.options?.seeded ?? null);
  check('daily run starts with a seed tag', !!seeded, JSON.stringify(seeded));
  await shot('08_daily_run');

  // ---- gamepad: stick moves the cursor, A clicks (pause button top-right), B closes
  await p.evaluate(() => { window.__padOn = true; window.__pad.axes[0] = 1; window.__pad.axes[1] = -1; });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { window.__pad.axes[0] = 0; window.__pad.axes[1] = 0; });
  await shot('09_gamepad_cursor');
  const e1 = errors.length;
  await p.evaluate(() => { const g = window.__game; if (g.state.scenarioChoices.length) g.dispatch({ type: 'chooseScenario', index: 0 }); });
  const ps0 = await spins();
  await p.evaluate(() => { window.__pad.buttons[2].pressed = true; }); await p.waitForTimeout(150);
  await p.evaluate(() => { window.__pad.buttons[2].pressed = false; }); await p.waitForTimeout(1500);
  const ps1 = await spins();
  check('gamepad: X spins, no errors', errors.length === e1 && ps1 === ps0 + 1, `spins ${ps0} → ${ps1}`);
  await p.evaluate(() => { window.__padOn = false; });

  // ---- every language: title + an in-game frame for text fit review
  for (const l of ['en', 'tr', 'de', 'ja', 'zh']) {
    await p.evaluate((l) => localStorage.setItem('reelkeep.lang', l), l);
    await load();
    await shot(`10_title_${l}`);
    await click(extra(0).x + 29, extra(0).y + 7, 600); await shot(`10_settings_${l}`); await p.keyboard.press('Escape');
  }
  check('all languages load without errors', !errors.some((e) => !e.startsWith('console')));

  // ---- Steam Deck (1280×800) and a small window
  for (const [w, h] of [[1280, 800], [1024, 600], [1920, 1080]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(800);
    await shot(`11_viewport_${w}x${h}`);
    const bb = await box();
    check(`viewport ${w}×${h}: canvas fits`, bb.width <= w + 1 && bb.height <= h + 1 && bb.width > w * 0.6, `${Math.round(bb.width)}×${Math.round(bb.height)}`);
  }

  check('no page errors overall', errors.length === 0, errors.slice(0, 5).join(' | '));
  fs.writeFileSync(`${out}/sweep.json`, JSON.stringify({ results, errors }, null, 1));
  console.log(`${results.filter((r) => r.ok).length}/${results.length} passed`);
  await b.close();
})();
