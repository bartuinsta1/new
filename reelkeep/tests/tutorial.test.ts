import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { TUTORIAL_RIG } from '../src/core/data/tutorial';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { COLS } from '../src/core/reel';

const count = (g: string[], s: string) => g.filter((x) => x === s).length;

describe('tutorial rig', () => {
  it('the rigged grids hold exactly the lesson they teach', () => {
    const [a, b, c] = TUTORIAL_RIG;
    for (const r of TUTORIAL_RIG) expect(r.grid).toHaveLength(30);
    expect(count(a!.grid, 'shield')).toBe(8);
    expect(count(b!.grid, 'bow')).toBe(8);
    expect(count(c!.grid, 'spear')).toBe(7);
    for (const r of TUTORIAL_RIG) {
      expect(count(r.grid, 'coin')).toBeLessThan(DEFAULT_CONTENT.balance.coinCount);
      expect(count(r.grid, 'crown')).toBeLessThan(DEFAULT_CONTENT.balance.stormCrowns);
    }
  });

  it('plays out: Kalkancı, Okçu, a near miss nudged into a Mızrakçı, Kor for the stall', () => {
    for (const seed of [1, 2, 3, 77, 1234]) {
      const g = new Game(seed, DEFAULT_CONTENT, { tutorial: true });
      g.dispatch({ type: 'chooseScenario', index: 0 });
      const has = (def: string) => g.state.units.some((u) => u.def === def);
      expect(g.dispatch({ type: 'spin' }).ok).toBe(true);
      expect(has('shieldbearer')).toBe(true);
      g.dispatch({ type: 'spin' });
      expect(has('archer')).toBe(true);
      g.dispatch({ type: 'spin' });
      expect(g.state.nudgePeek).toHaveLength(COLS);
      expect(g.nudgeHints()).toEqual([0]);
      expect(g.state.kor).toBe(2);
      expect(g.dispatch({ type: 'nudge', col: 0 }).ok).toBe(true);
      expect(has('spearman')).toBe(true);
      expect(g.state.rig).toBeUndefined();
      const sp = g.state.units.find((u) => u.def === 'spearman')!;
      const ar = g.state.units.find((u) => u.def === 'archer')!;
      expect(g.dispatch({ type: 'absorb', from: sp.uid, into: ar.uid, mode: 'level' }).ok).toBe(true);
      expect(g.dispatch({ type: 'buyGear', id: 'archer_guide' }).ok).toBe(true);
    }
  });
});
