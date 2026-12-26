// Headless simulation, split over four test files so they run at the same time.
// A bot plays 200 full runs with the shop and 200 without. Guards invariants (no crash,
// no NaN, no negative gold, every night ends) and prints a balance report per part.
import { describe, expect, it } from 'vitest';
import { playRun } from './bot';

const RUNS = 200;
export const SHARDS = 4;
export const LONG = 300_000;

export function simShard(shard: number): void {
  const seeds = Array.from({ length: RUNS }, (_, i) => i + 1).filter((s) => s % SHARDS === shard);
  describe(`simulation, part ${shard + 1} of ${SHARDS}`, () => {
    it(`${seeds.length} bot runs finish with sane state, and the Pazar helps`, async () => {
      const outcome = { victory: 0, defeat: 0 };
      const diedOn: Record<number, number> = {};
      let spins = 0, kills = 0, merges = 0, plain = 0;
      for (const seed of seeds) {
        const s = playRun(seed).state;
        expect(['victory', 'defeat']).toContain(s.phase);
        expect(Number.isFinite(s.gold)).toBe(true);
        expect(s.gold).toBeGreaterThanOrEqual(0);
        expect(s.kingHp).toBeGreaterThanOrEqual(0);
        for (const u of s.units) expect(Number.isFinite(u.hp)).toBe(true);
        outcome[s.phase as 'victory' | 'defeat']++;
        if (s.phase === 'defeat') diedOn[s.night] = (diedOn[s.night] ?? 0) + 1;
        spins += s.stats.spins; kills += s.stats.kills; merges += s.stats.merges;
        if (playRun(seed, 20000, false).state.phase === 'victory') plain++;
        await new Promise((ok) => setTimeout(ok)); // let the test runner breathe
      }
      const n = seeds.length, winRate = outcome.victory / n;
      console.log(
        `\nBALANCE REPORT (part ${shard + 1}, ${n} greedy-bot runs)\n` +
        `  win rate: ${(winRate * 100).toFixed(1)}% (without the Pazar ${(plain / n * 100).toFixed(1)}%)\n` +
        `  defeats by night: ${JSON.stringify(diedOn)}\n` +
        `  avg spins/run: ${(spins / n).toFixed(1)}, kills: ${(kills / n).toFixed(1)}, merges: ${(merges / n).toFixed(1)}`,
      );
      // the greedy bot is a weak player: the game should be beatable but not trivial for it
      expect(winRate).toBeGreaterThan(0.15);
      expect(winRate).toBeLessThan(0.95);
      expect(outcome.victory).toBeGreaterThanOrEqual(plain);
    }, LONG);
  });
}
