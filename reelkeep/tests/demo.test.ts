import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { Game } from '../src/core/game';
import { playRun } from './bot';

describe('demo build', () => {
  it('the demo is the first act: five nights ending with the Baron', () => {
    const g = new Game(1, DEFAULT_CONTENT, { demo: true });
    expect(g.totalNights()).toBe(5);
    expect(g.nights().every((n) => (n.act ?? 1) === 1)).toBe(true);
    expect(g.nights().at(-1)!.groups.some((x) => x.enemy === 'baron')).toBe(true);
  });

  it('the demo ignores the final act', () => {
    const g = new Game(1, DEFAULT_CONTENT, { demo: true, final: true });
    expect(g.totalNights()).toBe(5);
  });

  it('a demo run can be won, and endless mode stays locked', () => {
    let won: Game | null = null;
    for (let seed = 1; seed <= 12 && !won; seed++) {
      const g = playRun(seed, 20000, true, undefined, true, { demo: true });
      if (g.state.phase === 'victory') won = g;
    }
    expect(won).not.toBeNull();
    expect(won!.state.night).toBe(6);
    expect(won!.dispatch({ type: 'continueEndless' }).ok).toBe(false);
  });
});
