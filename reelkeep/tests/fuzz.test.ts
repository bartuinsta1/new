// Fuzz: random (often illegal) commands from many seeds. The game must reject
// what is illegal, never corrupt its state, and replay exactly.
import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { Rng } from '../src/core/rng';
import type { Command, Slot } from '../src/core/types';
import { ZONES } from '../src/core/types';
import { playDay } from './bot';

const SLOTS: Slot[] = [...ZONES, 'bench'];

function randomCommand(g: Game, r: Rng): Command {
  const s = g.state;
  const anyUid = () => (s.units.length && r.next() < 0.9 ? r.pick(s.units).uid : 9999);
  const sym = () => r.pick(g.reg.content.symbols).id;
  switch (r.int(12)) {
    case 0: case 1: case 2: return { type: 'spin' };
    case 3: case 4: return { type: 'place', uid: anyUid(), slot: r.pick(SLOTS) };
    case 5: return { type: 'sell', uid: anyUid() };
    case 6: return { type: 'forgeBuy', index: r.int(4) };
    case 7: return r.next() < 0.5 ? { type: 'forgeRemove', symbol: sym() } : { type: 'forgeGild', symbol: sym() };
    case 8: return r.next() < 0.5 ? { type: 'chooseRelic', index: r.int(4) } : { type: 'pickOdd', index: r.int(3) };
    case 9: { const k = r.int(3); return k === 0 ? { type: 'edict' } : k === 1 ? { type: 'gamble' } : { type: 'throwDie' }; }
    case 10: return s.units.some((u) => u.slot !== 'bench') && r.next() < 0.3 ? { type: 'startNight' } : { type: 'spin' };
    default: return { type: 'advance', ticks: 1 + r.int(40) };
  }
}

function checkInvariants(g: Game, where: string) {
  const s = g.state;
  const ctx = `${where} seed ${s.seed}`;
  expect(Number.isFinite(s.gold) && s.gold >= 0, `${ctx}: gold ${s.gold}`).toBe(true);
  expect(s.kingHp >= 0 && s.kingHp <= g.kingMax(), `${ctx}: king`).toBe(true);
  expect(s.gateHp >= 0 && s.gateHp <= g.gateMax(), `${ctx}: gate ${s.gateHp}/${g.gateMax()}`).toBe(true);
  for (const slot of SLOTS) {
    const n = s.units.filter((u) => u.slot === slot).length;
    expect(n <= g.slotCapacity(slot), `${ctx}: ${slot} over capacity ${n}`).toBe(true);
  }
  for (const u of s.units) {
    expect(Number.isFinite(u.hp), `${ctx}: unit hp`).toBe(true);
    expect(u.tier >= 1 && u.tier <= g.balance.maxTier, `${ctx}: tier`).toBe(true);
  }
  for (const e of s.enemies) expect(Number.isFinite(e.hp) && Number.isFinite(e.x), `${ctx}: enemy`).toBe(true);
  expect(new Set(s.units.map((u) => u.uid)).size, `${ctx}: duplicate uid`).toBe(s.units.length);
  expect(Object.values(s.pool).every((n) => n >= 0), `${ctx}: pool`).toBe(true);
  expect(s.grid.length).toBe(30);
}

describe('fuzz', () => {
  it('4000 random commands × 40 seeds keep every invariant; rejected commands change nothing', () => {
    let total = 0, maxNight = 0;
    const ends: string[] = [];
    for (let seed = 1; seed <= 40; seed++) {
      const g = new Game(seed * 7919);
      const r = new Rng(seed);
      for (let i = 0; i < 4000 && (g.state.phase === 'day' || g.state.phase === 'night'); i++) {
        if (g.state.phase === 'day' && r.next() < 0.02) g.state.gold += 20; // let the fuzzer reach the forge and late game
        // half the days a sensible player builds the castle, so the fuzz reaches late acts
        if (g.state.phase === 'day' && r.next() < 0.05) playDay(g, 0, true);
        if (g.state.phase !== 'day' && g.state.phase !== 'night') break;
        const cmd = randomCommand(g, r);
        const before = JSON.stringify(g.state);
        const res = g.dispatch(cmd);
        if (!res.ok) expect(JSON.stringify(g.state), `rejected ${cmd.type} changed state`).toBe(before);
        checkInvariants(g, `after ${JSON.stringify(cmd)}`);
        total++;
        maxNight = Math.max(maxNight, g.state.night);
        // keep the fuzzer alive long enough to see later acts and bosses
        if (g.state.kingHp < g.kingMax() / 2) g.state.kingHp = g.kingMax();
      }
      ends.push(`${g.state.phase}@${g.state.night}`);
      // cheat gold breaks pure replay, so replay only checks commands up to here are deterministic
    }
    console.log(`FUZZ: ${total} commands, deepest night ${maxNight}, ends: ${ends.slice(0, 12).join(" ")} …`);
    expect(maxNight).toBeGreaterThanOrEqual(10);
  }, 120_000);

  it('random play without cheats replays to the identical state', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const g = new Game(seed);
      const r = new Rng(seed + 100);
      for (let i = 0; i < 2000 && (g.state.phase === 'day' || g.state.phase === 'night'); i++) g.dispatch(randomCommand(g, r));
      expect(Game.replay(JSON.parse(JSON.stringify(g.bugReport()))).state).toEqual(g.state);
    }
  }, 120_000);
});
