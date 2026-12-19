// Tiny in-page player for recordings: spins, places units where they are strong, starts the night.
window.__bot = (() => {
  let cd = 0;
  const PREF = { shieldbearer: 'gate', spearman: 'gate', knight: 'gate', paladin: 'gate', revenant: 'gate', militia: 'gate', bannerman: 'courtyard', rider: 'courtyard', digger: 'courtyard',
    archer: 'wall', hunter: 'wall', arbalest: 'tower', catapult: 'tower', alchemist: 'tower', pyro: 'tower', priest: 'courtyard' };
  const ZONES = ['gate', 'wall', 'tower', 'courtyard'];
  return () => {
    const g = window.__game, fx = window.__fx;
    if (!g) return;
    const s = g.state;
    if (s.phase === 'victory' || s.phase === 'defeat') return s.phase;
    if (cd > 0) { cd--; return; }
    if (s.phase === 'night') {
      if (!s.edictUsed && (s.gateHp < g.gateMax() * 0.5 || s.enemies.length >= 9)) { g.dispatch({ type: 'edict' }); cd = 30; }
      return;
    }
    if (fx && fx.reel.busy()) return;
    const pick = (t, i = 0) => { g.dispatch(Object.assign({ type: t }, { index: i })); cd = 40; };
    if (s.promotion) return pick('promote');
    if (s.oddChoice) return pick('pickOdd');
    if (s.relicChoices.length) return pick('chooseRelic');
    if (s.treasure) return pick('takeTreasure');
    if (s.buildingChoices.length) return pick('chooseBuilding');
    if (s.scenarioChoices.length) return pick('chooseScenario');
    // place one benched unit where it is strong
    for (const u of s.units.filter((x) => x.slot === 'bench')) {
      const pref = PREF[u.def] || 'courtyard';
      for (const z of [pref, ...ZONES]) if (g.dispatch({ type: 'place', uid: u.uid, slot: z }).ok) { cd = 12; return; }
    }
    // a leftover on the bench feeds a placed unit (fuse first: the new classes show off)
    const left = s.units.find((x) => x.slot === 'bench');
    if (left) {
      const t = s.units.filter((x) => x.slot !== 'bench').sort((a, b) => b.tier - a.tier)[0];
      if (t && (g.dispatch({ type: 'absorb', from: left.uid, into: t.uid, mode: 'fuse' }).ok || g.dispatch({ type: 'absorb', from: left.uid, into: t.uid, mode: 'level' }).ok)) { cd = 40; return; }
    }
    if (s.gold >= g.spinCost() + 2 && (s.spinsToday ?? 0) < 40) { g.dispatch({ type: 'spin' }); cd = 8; return; }
    if (!s.dieThrown && !s.fate && s.gold >= g.spinCost()) { g.dispatch({ type: 'throwDie' }); cd = 30; return; }
    g.dispatch({ type: 'startNight' }); cd = 45;
  };
})();
