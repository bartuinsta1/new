// Trailer shot list, injected after overlay.js. Each shot: length, how the game is set up, and a
// per-frame function that moves the camera and draws the overlay. t is seconds into the shot.
(() => {
  const tr = window.__tr;
  const { E, ramp, lerp } = tr;
  const ZH = window.__trLang === 'zh';
  const L = (en, zh) => (ZH ? zh : en);

  // ---- setup helpers (run in the page once the run has started)
  const clearChoices = (g) => {
    for (const k of ['oddChoice', 'promotion', 'treasure', 'storm', 'fate']) g.state[k] = null;
    g.state.relicChoices = []; g.state.buildingChoices = []; g.state.scenarioChoices = [];
  };
  /** spin a lot, place everything, raise levels and give some units their fused looks */
  function army(g, lvl = 4) {
    const Z = ['gate', 'wall', 'tower', 'courtyard'];
    let n = 0;
    for (let i = 0; i < 60; i++) {
      g.state.gold = 999; clearChoices(g); g.dispatch({ type: 'spin' }); clearChoices(g);
      for (const u of [...g.state.units]) {
        if (u.slot !== 'bench') continue;
        for (let j = 0; j < 4; j++) if (g.dispatch({ type: 'place', uid: u.uid, slot: Z[(n + j) % 4] }).ok) { n++; break; }
      }
      if (g.state.units.filter((u) => u.slot !== 'bench').length >= 12) break;
    }
    const combos = g.reg.content.combos || [];
    g.state.units.forEach((u, i) => {
      u.lvl = Math.max(u.lvl || 1, lvl - (i % 2)); u.tier = Math.max(u.tier, 2);
      const role = g.reg.unit(u.def).role;
      if (u.slot !== 'bench' && i % 2 === 0) { const c = combos.filter((c) => c.roles.includes(role))[i % 3]; if (c) u.combo = c.id; }
      u.hp = g.unitStats(u).maxHp;
    });
    g.state.gold = 40;
    clearChoices(g);
  }
  const night = (g, pred) => g.nights().findIndex(pred) + 1;
  const isBossNight = (g) => (n) => (n.groups || []).some((gr) => g.reg.content.enemies.find((e) => e.id === gr.enemy)?.boss);
  const go = (g, n, edict = 'oil') => { g.state.night = n; g.state.edict = edict; clearChoices(g); return g.dispatch({ type: 'startNight' }); };

  window.__shots = {
    // 1. the book opens on the castle
    open: {
      secs: 7.5, cine: true,
      setup(g, w) { army(g, 3); w.home.scale.set(1, 0.02, 1); return 'ok'; },
      frame(t, w) {
        const c = E.inout(ramp(t, 2.2, 7.5));
        tr.cam(lerp(100, 80, c), lerp(-60, 30, c), lerp(-100, 60, c), lerp(100, 80, c), lerp(-20, 0, c), 0, lerp(28, 32, c));
        w.home.scale.set(1, Math.max(0.02, E.el(ramp(t, 2.6, 4.4))), 1);
        tr.frame();
        tr.cover(ramp(t, 1.8, 3.4), 1, L('A roguelite of fortune and steel', '命运与钢铁的肉鸽之旅'));
        if (t < 1.8) { /* closed book */ }
      },
    },
    // 2. the wheel (UI shot)
    spin: {
      secs: 9, cine: false, bot: true, preroll: 1.5,
      setup(g) { if (g.state.scenarioChoices.length) g.dispatch({ type: 'chooseScenario', index: 0 }); clearChoices(g); g.state.gold = 60; return 'ok'; },
      frame(t) { tr.caption(L('SPIN THE WHEEL', '转动命运之轮'), L('Every symbol becomes a soldier', '每个符号都化作一名士兵'), t, 0.8, 8.4, true); },
    },
    // 3. the army on the walls
    army: {
      secs: 8, cine: true,
      setup(g) { army(g, 5); return g.state.units.length; },
      frame(t) {
        const c = E.inout(ramp(t, 0, 8));
        tr.cam(lerp(30, 150, c), -30, -50, lerp(30, 150, c), -10, 0, 30);
        tr.frame();
        tr.caption(L('FUSE · FORGE · PROMOTE', '融合 · 锻造 · 晋升'), L('Raise an army of legends', '打造一支传奇之师'), t, 0.7, 7.4);
      },
    },
    // 4. a night defense
    defend: {
      secs: 12, cine: true, preroll: 5,
      setup(g) { army(g, 4); return JSON.stringify(go(g, night(g, (n, i) => i >= 1 && !n.assault && !isBossNight(g)(n)))); },
      frame(t) {
        const c = E.inout(ramp(t, 0, 12));
        tr.cam(lerp(-30, -80, c), lerp(10, -20, c), lerp(30, -20, c), lerp(-50, -80, c), lerp(-5, -10, c), 0, lerp(32, 30, c));
        tr.frame();
        tr.caption(L('HOLD THE GATE', '死守城门'), L('Survive until dawn', '坚持到黎明'), t, 1, 11.4);
      },
    },
    // 5. the assault on the enemy fort
    assault: {
      secs: 8, cine: true, preroll: 3.5,
      setup(g) { army(g, 5); return JSON.stringify(go(g, night(g, (n) => n.assault))); },
      frame(t) {
        const c = E.inout(ramp(t, 0, 8));
        tr.cam(lerp(-90, -170, c), lerp(-10, -20, c), lerp(0, -10, c), lerp(-90, -170, c), -8, 0, 32);
        tr.frame();
        tr.caption(L('MARCH ON THEIR FORT', '兵临敌寨'), L('Wave after wave', '一波接一波'), t, 0.8, 7.4);
      },
    },
    // 6. a lord of the realm
    boss: {
      secs: 7.5, cine: true, preroll: 11,
      setup(g) { army(g, 5); return JSON.stringify(go(g, night(g, isBossNight(g)), 'rally')); },
      frame(t) {
        const c = E.inout(ramp(t, 0, 7.5));
        tr.cam(lerp(-150, -110, c), lerp(0, -30, c), lerp(20, -40, c), lerp(-150, -110, c), lerp(-6, -12, c), 0, lerp(32, 28, c));
        tr.frame();
        tr.caption(L('BREAK THEIR LORDS', '击溃领主'), L('Four tyrants rule the realm', '四位暴君统治着这片土地'), t, 0.8, 6.9);
      },
    },
    // 7. the dynasty (title screen, UI shot)
    dynasty: {
      secs: 7, cine: false, start: 'title',
      frame(t) { tr.caption(L('THE CROWN PASSES ON', '王冠代代相传'), L('Every fallen king leaves an heir', '每位陨落的君王都留下继承人'), t, 0.8, 6.4, true, 1380); },
    },
    // 8. the book closes
    end: {
      secs: 8, cine: true,
      setup(g) { army(g, 4); return 'ok'; },
      frame(t) {
        const c = E.out(ramp(t, 0, 2.6));
        tr.cam(80, lerp(30, -10, c), lerp(60, 0, c), 80, lerp(0, -8, c), 0, 32);
        tr.frame();
        const shut = 1 - ramp(t, 0.6, 2.4);
        tr.cover(shut, ramp(t, 2.2, 3.2), '');
        const a = E.out(ramp(t, 3.0, 3.8));
        if (a > 0) {
          tr.text(L('Spin your fate.', '转动你的命运。'), tr.W / 2, tr.H / 2 + 190, 64, `rgba(243,230,200,${a})`, 'center', 700, 'rgba(20,8,12,0.9)', 10);
          tr.pill(L('WISHLIST ON STEAM', '加入 Steam 愿望单'), tr.H / 2 + 330, E.out(ramp(t, 3.8, 4.6)));
        }
      },
    },
  };
  window.__shotOrder = ['open', 'spin', 'army', 'defend', 'assault', 'boss', 'dynasty', 'end'];
})();
