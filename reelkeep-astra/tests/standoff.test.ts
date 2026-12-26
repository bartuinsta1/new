// Standoffs: whatever army marches and whatever guards wait, somebody must always be doing
// something. Random armies (all bows, all healers, a lone shield…) play every night of the
// campaign, and the longest stretch of nobody acting is measured.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { Game } from '../src/core/game';
import { Rng } from '../src/core/rng';
import { ZONES } from '../src/core/types';
import type { UnitInstance, ZoneId } from '../src/core/types';

const T = 10;
const ALL = DEFAULT_CONTENT.units;
const KINDS = ['mixed', 'ranged', 'splash', 'healer', 'support', 'melee', 'backline', 'lone'] as const;

function field(g: Game, kind: (typeof KINDS)[number], r: Rng, tier: number) {
  const s = g.state;
  s.units = [];
  const roles = kind === 'mixed' || kind === 'lone' ? null : kind === 'backline' ? ['ranged', 'splash', 'healer'] : [kind];
  const pool = ALL.filter((u) => !roles || roles.includes(u.role));
  const n = kind === 'lone' ? 1 : 3 + r.int(8);
  for (let i = 0; i < n; i++) {
    const free = ZONES.filter((z) => s.units.filter((u) => u.slot === z).length < g.slotCapacity(z));
    if (!free.length) break;
    s.units.push({ uid: s.nextUid++, def: r.pick(pool).id, tier: Math.max(1, Math.min(3, tier - r.int(2))), slot: r.pick(free) as ZoneId, hp: 1, alive: true, cd: 0 } as UnitInstance);
  }
}

export interface Watch { ticks: number; still: number; bag: number; useless: number; phase: string }

/** Play one night. still: longest seconds nobody moved or struck; bag: longest seconds a gate guard took hits without moving or striking back. */
export function watch(night: number, kind: (typeof KINDS)[number], seed: number, tier: number): Watch {
  const g = new Game(seed, DEFAULT_CONTENT, { difficulty: (['normal', 'hard', 'nightmare'] as const)[seed % 3] });
  const r = new Rng(seed * 31 + night);
  g.state.night = night;
  g.state.scenarioChoices = [];
  g.state.kingHp = 1e6; // no early defeat: the night has to run its course
  if (night > g.totalNights()) g.state.endless = true;
  field(g, kind, r, tier);
  // half the armies carry relics; every march order gets its turn; the edict falls at a random moment
  if (seed % 2) for (let i = 0; i < 6; i++) { const id = r.pick(DEFAULT_CONTENT.relics).id; if (!g.state.relics.includes(id)) g.state.relics.push(id); }
  g.state.formation = (['wall', 'storm', 'siege'] as const)[r.int(3)];
  g.state.edict = r.pick(DEFAULT_CONTENT.edicts).id;
  const edictAt = r.int(400);
  let acted = false, hitFor = 0, shots = 0;
  const busy = new Set<number>();
  g.bus.on('unitAttacked', (e) => { shots++; if (e.damage > 0) { acted = true; hitFor++; } });
  g.bus.on('fortHit', () => { acted = true; });
  g.bus.on('enemyAttacked', (e) => { acted = true; busy.add(e.eid); });
  g.bus.on('enemyBombarded', (e) => { acted = true; busy.add(e.eid); });
  g.bus.on('enemyExploded', () => { acted = true; });
  g.dispatch({ type: 'startNight' });
  const w: Watch = { ticks: 0, still: 0, bag: 0, useless: 0, phase: '' };
  let still = 0;
  const pos = new Map<string, number>(), idle = new Map<number, number>();
  while (g.state.phase === 'night' && w.ticks < 6000) {
    acted = false; busy.clear();
    if (w.ticks === edictAt) g.dispatch({ type: 'edict' });
    g.dispatch({ type: 'advance', ticks: 1 });
    w.ticks++;
    const s = g.state;
    if (s.phase !== 'night') break;
    for (const [k, x] of [...s.enemies.map((e) => [`e${e.eid}`, e.x] as const), ...s.units.filter((u) => u.alive && u.x !== undefined).map((u) => [`u${u.uid}`, u.x!] as const)]) {
      if (pos.get(k) !== x) { acted = true; if (k[0] === 'e') busy.add(+k.slice(1)); }
      pos.set(k, x);
    }
    if (!s.enemies.length && !s.assault) acted = true; // a lull before the next group
    still = acted ? 0 : still + 1;
    w.still = Math.max(w.still, still / T);
    if (s.assault) for (const e of s.enemies) {
      if (e.post !== 'gate') continue;
      const stunned = e.stunUntil !== undefined && s.tick < e.stunUntil;
      const n = busy.has(e.eid) || stunned || e.hp >= e.maxHp ? 0 : (idle.get(e.eid) ?? 0) + 1;
      idle.set(e.eid, n);
      w.bag = Math.max(w.bag, n / T);
    }
  }
  w.useless = shots ? 1 - hitFor / shots : 0;
  w.phase = g.state.phase;
  return w;
}

// every night of the campaign, the final act and one lap of endless
const probe = new Game(1, DEFAULT_CONTENT, {});
const NIGHTS = probe.totalNights();
const forts = Array.from({ length: NIGHTS }, (_, i) => i + 1).filter((n) => { probe.state.night = n; return !!probe.nightDef()?.assault; });

describe('nobody ever just stands there', () => {
  for (const kind of KINDS) {
    it(`${kind}: every night, many armies`, () => {
      const bad: string[] = [];
      const top = { fort: { ticks: 0, still: 0, bag: 0, useless: 0 }, night: { ticks: 0, still: 0, bag: 0, useless: 0 } };
      for (let night = 1; night <= NIGHTS + 6; night++) {
        const fort = forts.includes(night);
        for (let seed = 1; seed <= (fort ? 24 : 6); seed++) {
          const w = watch(night, kind, seed, 1 + (seed % 4));
          const t = fort ? top.fort : top.night;
          for (const k of ['ticks', 'still', 'bag', 'useless'] as const) t[k] = Math.max(t[k], w[k]);
          if (w.ticks >= 6000 || w.still > 4 || w.bag > 4) bad.push(`n${night}/${seed} t${w.ticks} still ${w.still} bag ${w.bag}`);
        }
      }
      console.log(kind, JSON.stringify(top), 'bad', bad.length, bad.slice(0, 6).join(' | '));
      expect(bad).toEqual([]);
    }, 120_000);
  }
});
