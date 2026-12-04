import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { Game } from '../src/core/game';
import { effectiveStats, findMerge } from '../src/core/units';
import type { UnitInstance } from '../src/core/types';
import { contentWith } from './helpers';

const B = DEFAULT_CONTENT.balance;
const archer = DEFAULT_CONTENT.units.find((u) => u.id === 'archer')!;
const knight = DEFAULT_CONTENT.units.find((u) => u.id === 'knight')!;

function mk(uid: number, def: string, tier = 1, slot: UnitInstance['slot'] = 'bench'): UnitInstance {
  return { uid, def, tier, slot, hp: 1, cd: 0, alive: true };
}

describe('units', () => {
  it('zone bonuses apply', () => {
    expect(effectiveStats(archer, 1, 'wall', B).atk).toBeGreaterThan(effectiveStats(archer, 1, 'courtyard', B).atk);
    expect(effectiveStats(archer, 1, 'tower', B).range).toBe(archer.range + 40);
  });

  it('tiers scale stats', () => {
    expect(effectiveStats(knight, 2, 'gate', B).maxHp).toBeGreaterThan(effectiveStats(knight, 1, 'gate', B).maxHp);
  });

  it('melee units are inactive on the wall and tower', () => {
    expect(effectiveStats(knight, 1, 'wall', B).active).toBe(false);
    expect(effectiveStats(knight, 1, 'gate', B).active).toBe(true);
    expect(effectiveStats(archer, 1, 'wall', B).active).toBe(true);
  });

  it('merge keeps the placed unit', () => {
    const m = findMerge([mk(1, 'archer'), mk(2, 'archer', 1, 'wall'), mk(3, 'archer'), mk(4, 'knight')], 3)!;
    expect(m.keep.uid).toBe(2);
    expect(m.consume.map((u) => u.uid)).toEqual([1, 3]);
  });

  it('no merge across tiers or at max tier', () => {
    expect(findMerge([mk(1, 'archer', 1), mk(2, 'archer', 2), mk(3, 'archer', 1)], 3)).toBeNull();
    expect(findMerge([mk(1, 'archer', 3), mk(2, 'archer', 3), mk(3, 'archer', 3)], 3)).toBeNull();
  });

  it('placement respects capacity and phase', () => {
    const g = new Game(1, contentWith({ startingPool: { bow: 1 }, startGold: 100, zoneCapacity: { wall: 1, gate: 3, courtyard: 3, tower: 2 } }));
    g.dispatch({ type: 'spin' });
    const ids = g.state.units.map((u) => u.uid);
    expect(ids.length).toBeGreaterThanOrEqual(1);
    expect(g.dispatch({ type: 'place', uid: ids[0]!, slot: 'wall' }).ok).toBe(true);
    if (ids[1] !== undefined) expect(g.dispatch({ type: 'place', uid: ids[1], slot: 'wall' }).ok).toBe(false);
    g.dispatch({ type: 'startNight' });
    expect(g.dispatch({ type: 'place', uid: ids[0]!, slot: 'bench' }).ok).toBe(false);
  });

  it('selling gives gold by tier', () => {
    const g = new Game(1, contentWith({ startingPool: { bow: 1 }, startGold: 100 }));
    g.dispatch({ type: 'spin' });
    const u = g.state.units[0]!;
    const before = g.state.gold;
    g.dispatch({ type: 'sell', uid: u.uid });
    expect(g.state.gold).toBe(before + B.sellValue[u.tier]!);
  });

  it('bench overflow discards the newest unit', () => {
    const g = new Game(2, contentWith({ benchSize: 1, startingPool: { shield: 1, spear: 1, bow: 1, sword: 1, cross: 1, potion: 1 }, startGold: 1000 }));
    for (let i = 0; i < 30; i++) g.dispatch({ type: 'spin' });
    expect(g.state.units.filter((u) => u.slot === 'bench').length).toBeLessThanOrEqual(1);
  });
});
