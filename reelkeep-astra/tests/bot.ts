// A simple greedy player used by the simulation and replay tests.
// Spins while it can afford to keep a reserve, places units where their
// zone bonus is, then fights the night.
import { DEFAULT_CONTENT } from '../src/core/data/content';
import type { RunOptions } from '../src/core/dynasty';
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
  militia: ['gate', 'courtyard'],
  arbalest: ['tower', 'wall', 'courtyard'],
  hunter: ['wall', 'tower', 'courtyard'],
  rider: ['courtyard', 'gate'],
  digger: ['courtyard', 'gate'],
  pyro: ['tower', 'wall', 'courtyard'],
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

const ITEM_RANK = ['chalice', 'whetstone', 'boots', 'fork', 'mail', 'amulet', 'thorns', 'frost', 'boss', 'holy_water', 'string', 'rabbit', 'headsman', 'greatsword', 'raven_feather', 'bear_pelt', 'black_powder', 'silver_tip', 'royal_pin', 'lantern', 'rage_charm', 'fishing_net', 'oak_heart', 'silver_beads'];

/** Pazar habits: from night 2, spend up to a third of the purse on gear for the best placed fighters. */
function shop(g: Game): void {
  const s = g.state;
  if (s.night < 2) return;
  const floor = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.BOT_SHOP === '0' ? Infinity : Math.floor(s.gold * 0.66);
  const fighters = () => s.units
    .filter((u) => u.slot !== 'bench' && !u.item && g.reg.unit(u.def).role !== 'support')
    .sort((a, b) => b.tier - a.tier || a.uid - b.uid);
  for (let k = 0; k < 3; k++) {
    const offers = s.itemOffers.map((id, i) => ({ id, i, r: ITEM_RANK.indexOf(id) })).sort((a, b) => a.r - b.r);
    let bought = false;
    for (const o of offers) {
      if (s.gold - g.itemPrice(o.id) < floor) continue;
      const it = g.reg.item(o.id);
      const u = fighters().find((x) => !it.roles || it.roles.includes(g.reg.unit(x.def).role));
      if (u && g.dispatch({ type: 'buyItem', index: o.i, uid: u.uid }).ok) { bought = true; break; }
    }
    if (!bought) break;
  }
}

const RELIC_RANK = ['iron_discipline', 'archer_seal', 'treasury', 'spear_wall', 'iron_hinge', 'watchtower', 'scales', 'oracle_die'];

/** Pick the highest-ranked relic on offer (else the first). */
export function chooseRelic(g: Game): void {
  const c = g.state.relicChoices;
  if (!c.length) return;
  const ranked = c.map((id, i) => ({ i, r: RELIC_RANK.indexOf(id) })).sort((a, b) => (a.r < 0 ? 99 : a.r) - (b.r < 0 ? 99 : b.r));
  g.dispatch({ type: 'chooseRelic', index: ranked[0]!.i });
}

const CHEST_RANK = ['crown', 'relic', 'unit', 'gold', 'symbol', 'heal', 'curse'];

/** Hazine Sandığı: heal when the king is low, else the best-ranked reward (more copies first). */
export function openChest(g: Game): void {
  const t = g.state.treasure;
  if (!t) return;
  const low = g.state.kingHp <= g.kingMax() * 0.4;
  const score = (r: string, i: number) => (low && r === 'heal' ? -10 : CHEST_RANK.indexOf(r)) - t.reels.filter((x) => x === t.reels[i]).length * 0.5;
  const best = t.reels.map((r, i) => ({ i, sc: score(r, i) })).sort((a, b) => a.sc - b.sc)[0]!;
  g.dispatch({ type: 'takeTreasure', index: best.i });
}

const BUILDING_RANK = ['bld_forge', 'bld_archery', 'bld_market', 'bld_stable', 'bld_tavern', 'bld_well', 'bld_church', 'bld_watchtower', 'bld_graveyard'];

/** Pick the highest-ranked village building; mend houses when there is gold to spare. */
export function tendVillage(g: Game): void {
  const c = g.state.buildingChoices;
  if (c.length) {
    const ranked = c.map((id, i) => ({ i, r: BUILDING_RANK.indexOf(id) })).sort((a, b) => a.r - b.r);
    g.dispatch({ type: 'chooseBuilding', index: ranked[0]!.i });
  }
  while (g.state.gold >= 20 && g.state.houses.some((hp) => hp < 2) && g.dispatch({ type: 'repairHouse' }).ok);
}

/** Sınıf: always the first option (the hard-hitting one). */
export function promote(g: Game): void {
  for (let i = 0; i < 10 && g.state.promotion; i++) g.dispatch({ type: 'promote', index: 0 });
}

/** Emdirme: bench leftovers feed the strongest placed unit below level 5 (İz first, else levels). */
export function feed(g: Game): void {
  for (const u of g.state.units.filter((x) => x.slot === 'bench')) {
    const target = g.state.units
      .filter((x) => x.slot !== 'bench' && (x.lvl ?? 1) < 5)
      .sort((a, b) => b.tier - a.tier || (b.lvl ?? 1) - (a.lvl ?? 1))[0];
    if (!target) return;
    if (!g.dispatch({ type: 'absorb', from: u.uid, into: target.uid, mode: 'fuse' }).ok && !g.dispatch({ type: 'absorb', from: u.uid, into: target.uid, mode: 'trait' }).ok) g.dispatch({ type: 'absorb', from: u.uid, into: target.uid, mode: 'level' });
    promote(g);
  }
}

/** Kor stall: the bot buys the first gear it can afford, in a fixed order. */
function korShop(g: Game): void {
  for (let k = 0; k < 6; k++) {
    const id = ['iron_fist', 'shield_oil', 'archer_guide', 'fate_hand', 'war_drum'].find((x) => {
      const p = g.gearPrice(x);
      return p !== undefined && (g.state.kor ?? 0) >= p;
    });
    if (!id || !g.dispatch({ type: 'buyGear', id }).ok) return;
  }
}

export function playDay(g: Game, reserve = 0, useForge = true): void {
  promote(g);
  chooseRelic(g);
  openChest(g);
  chooseRelic(g);
  tendVillage(g);
  if (useForge) { forge(g); shop(g); korShop(g); }
  const pickOdd = () => { if (g.state.oddChoice) g.dispatch({ type: 'pickOdd', index: g.state.oddsFound.length % 2 }); };
  for (let i = 0; i < 500 && g.state.phase === 'day' && g.state.gold - g.spinCost() >= reserve; i++) {
    pickOdd();
    promote(g);
    if (!g.dispatch({ type: 'spin' }).ok) break;
    // Dürtme: take a sure win when the peek shows one
    const hint = g.nudgeHints()[0];
    if (hint !== undefined) { pickOdd(); promote(g); g.dispatch({ type: 'nudge', col: hint }); }
  }
  // a Curse Storm's free spins must be played out before night
  for (let i = 0; i < 100 && g.state.storm; i++) { pickOdd(); promote(g); g.dispatch({ type: 'spin' }); }
  pickOdd();
  promote(g);
  placeAll(g);
  if (FEED) feed(g);
}

/** sims can switch Emdirme off to compare */
export let FEED = true;
export function setFeed(on: boolean): void { FEED = on; }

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

export function playRun(seed: number, maxNightTicks = 20000, useForge = true, onStart?: (g: Game) => void, useEdict = true, options: RunOptions = {}): Game {
  const g = new Game(seed, DEFAULT_CONTENT, options);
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
