// Headless simulation: a bot plays many full runs. Guards invariants (no crash,
// no NaN, no negative gold, every night ends) and prints a balance report.
import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { playRun } from './bot';

const RUNS = 200;
const LONG = 120_000;

describe('simulation', () => {
  it(`${RUNS} bot runs finish with sane state`, () => {
    const outcome = { victory: 0, defeat: 0 };
    const diedOn: Record<number, number> = {};
    let spins = 0, kills = 0, merges = 0;
    for (let seed = 1; seed <= RUNS; seed++) {
      const g = playRun(seed);
      const s = g.state;
      expect(['victory', 'defeat']).toContain(s.phase);
      expect(Number.isFinite(s.gold)).toBe(true);
      expect(s.gold).toBeGreaterThanOrEqual(0);
      expect(s.kingHp).toBeGreaterThanOrEqual(0);
      for (const u of s.units) expect(Number.isFinite(u.hp)).toBe(true);
      outcome[s.phase as 'victory' | 'defeat']++;
      if (s.phase === 'defeat') diedOn[s.night] = (diedOn[s.night] ?? 0) + 1;
      spins += s.stats.spins; kills += s.stats.kills; merges += s.stats.merges;
    }
    const winRate = outcome.victory / RUNS;
    console.log(
      `\nBALANCE REPORT (${RUNS} greedy-bot runs)\n` +
      `  win rate: ${(winRate * 100).toFixed(1)}%\n` +
      `  defeats by night: ${JSON.stringify(diedOn)}\n` +
      `  avg spins/run: ${(spins / RUNS).toFixed(1)}, kills: ${(kills / RUNS).toFixed(1)}, merges: ${(merges / RUNS).toFixed(1)}`,
    );
    // the greedy bot is a weak player: the game should be beatable but not trivial for it
    expect(winRate).toBeGreaterThan(0.15);
    expect(winRate).toBeLessThan(0.95);
  }, LONG);

  it('the Blacksmith helps: forging bot beats the plain bot', () => {
    let plain = 0, forged = 0;
    for (let seed = 1; seed <= RUNS; seed++) {
      if (playRun(seed, 20000, false).state.phase === 'victory') plain++;
      if (playRun(seed, 20000, true).state.phase === 'victory') forged++;
    }
    console.log(`\nFORGE IMPACT: plain ${(plain / RUNS * 100).toFixed(1)}% → forging ${(forged / RUNS * 100).toFixed(1)}%`);
    expect(forged).toBeGreaterThanOrEqual(plain);
  }, LONG);

  it('replaying a bug report reproduces the exact same state', () => {
    for (const seed of [7, 99, 1234]) {
      const g = playRun(seed);
      const copy = Game.replay(JSON.parse(JSON.stringify(g.bugReport())));
      expect(copy.state).toEqual(g.state);
    }
  }, LONG);
});
