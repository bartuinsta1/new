import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { Game } from '../src/core/game';
import { createRegistry } from '../src/core/registry';
import { rollRelicChoices } from '../src/core/relics';
import { Rng } from '../src/core/rng';
import { copies, gem, rollReels, type Treasure } from '../src/core/treasure';
import type { NightDef } from '../src/core/types';
import { contentWith } from './helpers';

const reg = createRegistry(DEFAULT_CONTENT);
const runnerNights = (n: number, boss = false): NightDef[] =>
  Array.from({ length: n }, (_, i) => ({ id: `r${i}`, name: 'r', groups: [{ enemy: boss && i === 0 ? 'baron' : 'runner', count: 1, start: 0, every: 1 }] }));

function afterFirstNight(boss = false) {
  const g = new Game(3, contentWith({ startGold: 50 }, { nights: runnerNights(3, boss) }));
  g.state.units.push({ uid: 900, def: 'archer', tier: 3, slot: 'wall', hp: 9999, cd: 0, alive: true });
  g.dispatch({ type: 'startNight' });
  for (let i = 0; i < 2000 && g.state.phase === 'night'; i++) g.dispatch({ type: 'advance', ticks: 10 });
  g.state.buildingChoices = []; // the village's building pick is tested in village.test.ts
  return g;
}

describe('Hazine Sandığı', () => {
  it('a won night lands a chest that blocks spinning until a reward is taken', () => {
    const g = afterFirstNight();
    expect(g.state.phase).toBe('day');
    expect(g.state.treasure?.reels).toHaveLength(3);
    expect(g.dispatch({ type: 'spin' }).ok).toBe(false);
    expect(g.dispatch({ type: 'startNight' }).ok).toBe(false);
    g.state.treasure!.reels = ['gold', 'gold', 'heal'];
    const gold = g.state.gold;
    expect(g.dispatch({ type: 'takeTreasure', index: 0 }).ok).toBe(true);
    expect(g.state.gold - gold).toBeGreaterThanOrEqual(14);
    expect(g.state.treasure).toBeNull();
    expect(g.dispatch({ type: 'spin' }).ok).toBe(true);
  });

  it('three of a kind pays the best version', () => {
    const g = afterFirstNight();
    g.state.treasure!.reels = ['unit', 'unit', 'unit'];
    const before = g.state.units.length;
    g.dispatch({ type: 'takeTreasure', index: 1 });
    const fresh = g.state.units.slice(before);
    expect(fresh.some((u) => u.tier >= 2) || g.state.units.some((u) => u.uid !== 900 && u.tier >= 2)).toBe(true);
  });

  it('first reroll is free, the next costs gold', () => {
    const g = afterFirstNight();
    const gold = g.state.gold;
    expect(g.dispatch({ type: 'rerollTreasure' }).ok).toBe(true);
    expect(g.state.gold).toBe(gold);
    expect(g.dispatch({ type: 'rerollTreasure' }).ok).toBe(true);
    expect(g.state.gold).toBe(gold - 5);
  });

  it('a boss night brings the golden chest with a crown', () => {
    const g = afterFirstNight(true);
    expect(g.state.treasure?.golden).toBe(true);
    expect(g.state.treasure?.reels).toContain('crown');
    expect(gem(g.state.treasure!)).toBe('legendary');
  });

  it('a curse reward makes the next chest count one copy more', () => {
    const g = afterFirstNight();
    g.state.treasure!.reels = ['curse', 'gold', 'heal'];
    g.dispatch({ type: 'takeTreasure', index: 0 });
    expect(g.state.curse).toBe(2);
    expect(g.state.treasureBoost).toBe(true);
  });

  it('crown pity rises until a crown shows', () => {
    const rng = new Rng(7);
    let pity = 0, seen = 0;
    for (let i = 0; i < 400; i++) {
      const r = rollReels(rng, pity, false);
      if (r.includes('crown')) { pity = 0; seen++; } else pity++;
    }
    expect(seen).toBeGreaterThan(10);
  });

  it('copies counts matching reels; legendary relic rolls only pick legendaries first', () => {
    const t: Treasure = { reels: ['gold', 'relic', 'gold'], golden: false, rerolls: 0 };
    expect(copies(t, 0)).toBe(2);
    expect(copies(t, 1)).toBe(1);
    expect(gem(t)).toBe('rare');
    const ids = rollRelicChoices(new Rng(1), reg, [], 3, 2);
    for (const id of ids) expect(reg.relic(id).rarity).toBe('legendary');
  });
});
