import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { evaluateGrid, LINES } from '../src/core/reel';
import { Rng } from '../src/core/rng';
import { contentWith } from './helpers';

describe('reel', () => {
  it('has 8 distinct lines', () => {
    expect(LINES).toHaveLength(8);
    expect(new Set(LINES.map((l) => l.join())).size).toBe(8);
  });

  it('finds row, column and diagonal lines', () => {
    const g = ['bow', 'bow', 'bow', 'coin', 'bow', 'skull', 'bow', 'skull', 'bow'];
    const ev = evaluateGrid(g);
    const found = ev.lines.map((l) => l.line.join());
    expect(found).toContain('0,1,2'); // top row
    expect(found).toContain('0,4,8'); // diagonal
    expect(found).toContain('2,4,6'); // anti-diagonal
    expect(ev.counts.bow).toBe(6);
  });

  it('same seed → same rolls', () => {
    const a = new Rng(42), b = new Rng(42);
    for (let i = 0; i < 50; i++) expect(a.next()).toBe(b.next());
  });

  it('a pool with one symbol summons a line unit on every line', () => {
    const g = new Game(1, contentWith({ startingPool: { bow: 1 }, startGold: 100 }));
    g.dispatch({ type: 'spin' });
    // 8 lines of bows (tier 2) + 3 clusters (tier 1); merges then collapse them
    expect(g.state.stats.summons).toBe(11);
    expect(g.state.units.length).toBeGreaterThan(0);
    expect(g.state.seal).toBe(0);
  });

  it('Fate Seal fills on empty spins and forces a line when full', () => {
    // only coins → never summons, so the seal must fill
    const g = new Game(3, contentWith({ startingPool: { coin: 1 }, startGold: 500, sealMax: 3 }));
    let forcedSeen = false;
    g.bus.on('spun', (e) => { if (e.forced) forcedSeen = true; });
    for (let i = 0; i < 3; i++) g.dispatch({ type: 'spin' });
    expect(g.state.seal).toBe(3);
    g.dispatch({ type: 'spin' });
    // no unit symbols in pool → forceLine has nothing to place, but seal still resets
    expect(forcedSeen).toBe(true);
    expect(g.state.seal).toBe(0);
  });

  it('forced spin places a unit line when the pool has unit symbols', () => {
    const g = new Game(5, contentWith({ startingPool: { coin: 50, bow: 1 }, startGold: 500, sealMax: 1 }));
    g.state.seal = 1;
    g.dispatch({ type: 'spin' });
    expect(g.state.units.some((u) => u.def === 'archer')).toBe(true);
  });

  it('rejects spinning without gold', () => {
    const g = new Game(1, contentWith({ startGold: 0 }));
    expect(g.dispatch({ type: 'spin' }).ok).toBe(false);
  });

  it('skulls add curse, coins add gold', () => {
    const g = new Game(9, contentWith({ startingPool: { skull: 1, coin: 1 }, startGold: 10 }));
    const goldBefore = g.state.gold;
    g.dispatch({ type: 'spin' });
    const skulls = g.state.grid.filter((s) => s === 'skull').length;
    expect(g.state.curse).toBe(skulls);
    expect(g.state.gold).toBeGreaterThanOrEqual(goldBefore - g.spinCost());
  });
});
