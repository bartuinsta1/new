import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT as C } from '../src/core/data/content';
import { Game } from '../src/core/game';

/** Spin until a spin pays gold; returns false if none did. */
function spinToWin(g: Game, tries = 40): boolean {
  for (let i = 0; i < tries; i++) {
    g.state.gold = Math.max(g.state.gold, 99);
    g.dispatch({ type: 'spin' });
    if (g.state.wager > 0) return true;
  }
  return false;
}

describe('double or nothing', () => {
  it('stakes exactly what the last spin paid, doubling or losing it', () => {
    let wins = 0, losses = 0;
    for (let seed = 1; seed < 60; seed++) {
      const g = new Game(seed);
      if (!spinToWin(g)) continue;
      const stake = g.state.wager, before = g.state.gold;
      expect(g.dispatch({ type: 'gamble' }).ok).toBe(true);
      if (g.state.gold === before + stake) { wins++; expect(g.state.wager).toBe(stake * 2); }
      else { losses++; expect(g.state.gold).toBe(before - stake); expect(g.state.wager).toBe(0); }
    }
    expect(wins).toBeGreaterThan(0);
    expect(losses).toBeGreaterThan(0);
  });

  it('is only open right after a winning spin, in daylight', () => {
    const g = new Game(3);
    expect(g.dispatch({ type: 'gamble' }).ok).toBe(false);
    expect(spinToWin(g)).toBe(true);
    g.dispatch({ type: 'throwDie' }); // any other action closes the stake
    expect(g.state.wager).toBe(0);
    expect(g.dispatch({ type: 'gamble' }).ok).toBe(false);
  });

  it('banks the pot after three wins in a row', () => {
    for (let seed = 1; seed < 400; seed++) {
      const g = new Game(seed);
      if (!spinToWin(g)) continue;
      let n = 0;
      while (g.state.wager > 0 && g.dispatch({ type: 'gamble' }).ok) n++;
      expect(n).toBeLessThanOrEqual(3);
    }
  });

  it('replays exactly from the command log', () => {
    const g = new Game(11);
    g.state.gold = 99;
    for (let i = 0; i < 12; i++) { g.dispatch({ type: 'spin' }); if (g.state.wager) g.dispatch({ type: 'gamble' }); }
    const r = new Game(11);
    r.state.gold = 99;
    for (const c of g.log) r.dispatch(c);
    expect(r.state.gold).toBe(g.state.gold);
    expect(r.state.streak).toBe(g.state.streak);
  });
});

describe('hot streak', () => {
  it('pays 1 extra gold per summoning spin in a row (capped) and resets on a dud', () => {
    const g = new Game(5, C);
    let prev = 0;
    g.bus.on('streakBonus', (e) => { expect(e.gold).toBe(Math.min(e.streak - 1, 2)); });
    for (let i = 0; i < 30; i++) {
      g.state.gold = 99;
      if (g.state.oddChoice) g.dispatch({ type: 'pickOdd', index: 0 });
      g.state.storm = null;
      g.dispatch({ type: 'spin' });
      const s = g.state.streak;
      expect(s === 0 || s === prev + 1).toBe(true);
      prev = s;
    }
  });
});
