import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { cascade, CELLS, cellOf, collapse, COLS, findWins, pointsToTiers, ROWS, winPoints, type Rules } from '../src/core/reel';
import { Rng } from '../src/core/rng';
import { contentWith } from './helpers';

const rules: Rules = { need: () => 8, gildWeight: 2, symbolWeight: {}, stays: (s) => s === 'skull' };

describe('reel v2 (Curse Storm grid)', () => {
  it('is a 6×5 grid', () => {
    expect(CELLS).toBe(30);
    const g = new Game(1);
    expect(g.state.grid).toHaveLength(30);
  });

  it('8 or more of a symbol anywhere wins; skulls never burst', () => {
    const grid = Array.from({ length: CELLS }, (_, i) => (i < 8 ? 'bow' : i < 20 ? 'skull' : ['coin', 'spear', 'shield', 'sword', 'cross'][i % 5]!));
    const wins = findWins(grid, [], rules);
    expect(wins.map((w) => w.symbol)).toEqual(['bow']);
    expect(wins[0]!.cells).toHaveLength(8);
    const seven = grid.map((s, i) => (i === 0 ? 'x' : s));
    expect(findWins(seven, [], rules)).toHaveLength(0);
  });

  it('burst cells are refilled from the top; survivors fall down their column', () => {
    const grid = Array.from({ length: CELLS }, (_, i) => `s${i}`);
    const bottomLeft = cellOf(0, ROWS - 1);
    const out = collapse(new Rng(1), { grid, gilded: grid.map(() => false) }, new Set([bottomLeft]), { new: 1 }, {});
    // the column above slid down one row, a new symbol dropped in on top
    expect(out.grid[bottomLeft]).toBe(`s${cellOf(0, ROWS - 2)}`);
    expect(out.grid[cellOf(0, 0)]).toBe('new');
    // other columns untouched
    for (let c = 1; c < COLS; c++) expect(out.grid[cellOf(c, 2)]).toBe(`s${cellOf(c, 2)}`);
  });

  it('tumbles chain until nothing wins', () => {
    const start = { grid: Array.from({ length: CELLS }, () => 'bow'), gilded: Array(CELLS).fill(false) };
    const cas = cascade(new Rng(3), start, { bow: 1, spear: 1 }, {}, rules);
    expect(cas.tumbles.length).toBeGreaterThan(1);
    expect(cas.tumbles[0]!.wins[0]!.symbol).toBe('bow');
    expect(cas.tumbles[cas.tumbles.length - 1]!.wins).toHaveLength(0);
  });

  it('power points: 8-9 → 1, 10-11 → 2, 12+ → 3; points become tiers by merge math', () => {
    expect([7, 8, 9, 10, 11, 12, 30].map((c) => winPoints(c, 8))).toEqual([0, 1, 1, 2, 2, 3, 3]);
    expect(pointsToTiers(1, 3, 3)).toEqual([1]);
    expect(pointsToTiers(4, 3, 3)).toEqual([2, 1]);
    expect(pointsToTiers(9, 3, 3)).toEqual([3]);
    expect(pointsToTiers(100, 3, 3)).toEqual([3, 3, 3]);
  });

  it('same seed → same rolls', () => {
    const a = new Rng(42), b = new Rng(42);
    for (let i = 0; i < 50; i++) expect(a.next()).toBe(b.next());
  });

  it('a pool with one unit symbol summons on every spin', () => {
    const g = new Game(1, contentWith({ startingPool: { bow: 1 }, startGold: 100 }));
    g.dispatch({ type: 'spin' });
    expect(g.state.units.some((u) => u.def === 'archer')).toBe(true);
    expect(g.state.seal).toBe(0);
  });

  it('Fate Seal fills on empty spins and forces a win when full', () => {
    // coins and skulls rarely win anything that summons, so the seal fills
    const g = new Game(3, contentWith({ startingPool: { coin: 1, skull: 1, spear: 1, bow: 1, shield: 1, sword: 1, cross: 1, potion: 1 }, startGold: 500, sealMax: 2 }));
    let forced = false;
    g.bus.on('spun', (e) => { if (e.forced) forced = true; });
    for (let i = 0; i < 12 && !forced; i++) g.dispatch({ type: 'spin' });
    expect(forced).toBe(true);
  });

  it('forced spin always summons a unit', () => {
    const g = new Game(5, contentWith({ startingPool: { coin: 50, bow: 1 }, startGold: 500, sealMax: 1 }));
    g.state.seal = 1;
    g.dispatch({ type: 'spin' });
    expect(g.state.units.some((u) => u.def === 'archer')).toBe(true);
  });

  it('rejects spinning without gold', () => {
    const g = new Game(1, contentWith({ startGold: 0 }));
    expect(g.dispatch({ type: 'spin' }).ok).toBe(false);
  });

  it('a rune multiplies its omen\'s win; a rune whose omen does not win feeds the curse', () => {
    let multiplied = 0, fizzled = 0;
    for (let seed = 1; seed < 200; seed++) {
      const g = new Game(seed, contentWith({ startGold: 999 }));
      g.bus.on('symbolWon', (e) => { if (e.runes.length) { multiplied++; expect(e.mult).toBeGreaterThan(1); } });
      g.bus.on('runeFizzled', () => fizzled++);
      g.bus.on('spun', (e) => {
        for (const r of e.runes) expect(['bow', 'spear', 'shield', 'sword', 'cross', 'potion', 'crown']).toContain(r.omen);
      });
      g.dispatch({ type: 'spin' });
    }
    expect(multiplied).toBeGreaterThan(0);
    expect(fizzled).toBeGreaterThan(0);
  });

  it('4+ crowns start a Curse Storm: free spins, and night waits for it to end', () => {
    const g = new Game(2, contentWith({ startingPool: { crown: 1 }, startGold: 50 }));
    g.dispatch({ type: 'spin' });
    expect(g.state.storm).not.toBeNull();
    const gold = g.state.gold;
    expect(g.dispatch({ type: 'startNight' }).ok).toBe(false);
    g.state.gold = 0;
    expect(g.dispatch({ type: 'spin' }).ok).toBe(true); // free
    expect(g.state.gold).toBeGreaterThanOrEqual(0);
    void gold;
  });

  it('skulls stay on the grid and bring curse', () => {
    const g = new Game(9, contentWith({ startingPool: { skull: 1, coin: 1 }, startGold: 10 }));
    g.dispatch({ type: 'spin' });
    const skulls = g.state.grid.filter((s) => s === 'skull').length;
    expect(skulls).toBeGreaterThan(0);
    if (skulls >= g.balance.skullCount) expect(g.state.curse).toBeGreaterThan(0);
  });
});
