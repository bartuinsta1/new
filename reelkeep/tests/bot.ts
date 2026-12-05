// A simple greedy player used by the simulation and replay tests.
// Spins while it can afford to keep a reserve, places units where their
// zone bonus is, then fights the night.
import { Game } from '../src/core/game';
import type { Slot, UnitInstance, ZoneId } from '../src/core/types';
import { slotCapacity, slotCount } from '../src/core/units';

const PREFERRED: Record<string, ZoneId[]> = {
  shieldbearer: ['gate', 'courtyard'],
  spearman: ['gate', 'courtyard'],
  knight: ['gate', 'courtyard'],
  paladin: ['gate', 'courtyard'],
  revenant: ['gate', 'courtyard'],
  archer: ['wall', 'tower', 'courtyard'],
  alchemist: ['tower', 'wall', 'courtyard'],
  priest: ['courtyard', 'wall', 'tower'],
  catapult: ['tower', 'wall', 'courtyard'],
  bannerman: ['gate', 'courtyard'],
};

/** Blacksmith habits: strip skulls, buy cheap fighters, gild bows when rich. */
function forge(g: Game): void {
  const s = g.state;
  if (s.night < 2) return; // night 1 needs every coin for fighters
  const keep = () => g.spinCost() * 3;
  if ((s.pool.skull ?? 0) > 0 && s.gold - g.removeCost() >= keep()) g.dispatch({ type: 'forgeRemove', symbol: 'skull' });
  s.offers.forEach((o, i) => {
    if (o.symbol !== 'coin' && o.price <= (s.night >= 4 ? 7 : 5) && s.gold - o.price >= keep()) g.dispatch({ type: 'forgeBuy', index: i });
  });
  if (s.gold - g.gildCost() >= keep() * 2) g.dispatch({ type: 'forgeGild', symbol: 'bow' });
}

const RELIC_RANK = ['iron_discipline', 'archer_seal', 'treasury', 'spear_wall', 'iron_hinge', 'watchtower', 'scales', 'oracle_die'];

/** Pick the highest-ranked relic on offer (else the first). */
export function chooseRelic(g: Game): void {
  const c = g.state.relicChoices;
  if (!c.length) return;
  const ranked = c.map((id, i) => ({ i, r: RELIC_RANK.indexOf(id) })).sort((a, b) => (a.r < 0 ? 99 : a.r) - (b.r < 0 ? 99 : b.r));
  g.dispatch({ type: 'chooseRelic', index: ranked[0]!.i });
}

export function playDay(g: Game, reserve = 0, useForge = true): void {
  chooseRelic(g);
  if (useForge) forge(g);
  const pickOdd = () => { if (g.state.oddChoice) g.dispatch({ type: 'pickOdd', index: g.state.oddsFound.length % 2 }); };
  for (let i = 0; i < 500 && g.state.phase === 'day' && g.state.gold - g.spinCost() >= reserve; i++) {
    pickOdd();
    if (!g.dispatch({ type: 'spin' }).ok) break;
  }
  // a Curse Storm's free spins must be played out before night
  for (let i = 0; i < 100 && g.state.storm; i++) { pickOdd(); g.dispatch({ type: 'spin' }); }
  pickOdd();
  placeAll(g);
}

function placeAll(g: Game): void {
  const bench = () => g.state.units.filter((u) => u.slot === 'bench').sort((a, b) => b.tier - a.tier);
  for (const u of bench()) {
    for (const z of PREFERRED[u.def] ?? ['courtyard']) {
      if (tryPlace(g, u, z)) break;
    }
  }
}

function tryPlace(g: Game, u: UnitInstance, z: Slot): boolean {
  if (slotCount(g.state, z) < slotCapacity(z, g.balance)) return g.dispatch({ type: 'place', uid: u.uid, slot: z }).ok;
  // zone full: swap out the weakest unit there if this one is stronger
  const weakest = g.state.units.filter((x) => x.slot === z).sort((a, b) => a.tier - b.tier)[0];
  if (weakest && weakest.tier < u.tier) {
    g.dispatch({ type: 'place', uid: weakest.uid, slot: 'bench' });
    return g.dispatch({ type: 'place', uid: u.uid, slot: z }).ok;
  }
  return false;
}

export function playRun(seed: number, maxNightTicks = 20000, useForge = true, onStart?: (g: Game) => void, useEdict = true): Game {
  const g = new Game(seed);
  onStart?.(g);
  for (;;) {
    if (g.state.phase !== 'day') break;
    playDay(g, 0, useForge);
    const started = g.dispatch({ type: 'startNight' });
    if (!started.ok) throw new Error(`seed ${seed}: could not start night ${g.state.night}: ${started.error}`);
    let t = 0;
    while (isNight(g) && t < maxNightTicks) {
      if (useEdict && !g.state.edictUsed && (g.state.gateHp < g.gateMax() * 0.5 || g.state.enemies.length >= 8)) g.dispatch({ type: 'edict' });
      g.dispatch({ type: 'advance', ticks: 50 });
      t += 50;
    }
    if (isNight(g)) {
      const st = g.state;
      const dump = {
        enemies: st.enemies.map((e) => `${e.def}@${Math.round(e.x)} ${e.hp}/${e.maxHp}`),
        units: st.units.filter((u) => u.slot !== 'bench').map((u) => `${u.def}${u.tier}@${u.slot} ${u.alive ? u.hp : 'dead'}`),
        gate: st.gateHp, king: st.kingHp, pending: st.pending.length,
      };
      throw new Error(`seed ${seed}: night ${st.night} never ended ${JSON.stringify(dump)}`);
    }
  }
  return g;
}

const isNight = (g: Game) => g.state.phase === 'night';
