// One measured bot run per scenario (see balance.mjs).
import { DEFAULT_CONTENT as C } from '../../src/core/data/content';
import { bequeath, newDynasty, runOptions, testaments, type RunOptions } from '../../src/core/dynasty';
import type { Game } from '../../src/core/game';
import { scoreOf } from '../../src/core/score';
import { playRun } from '../../tests/bot';

// DIFF=1.3 node scripts/qa/balance.mjs … tries another base difficulty without touching the content
if (process.env.DIFF) C.balance.difficulty = Number(process.env.DIFF);

const report = (g: Game) => ({ won: g.state.phase === 'victory', night: g.state.night, score: scoreOf(g.state, g.totalNights(), g.options), stand: g.state.lastStand ? 1 : 0, avenged: g.state.avenged ? 1 : 0 });
const heirOf = (g: Game, pick: number): RunOptions => {
  const t = testaments(g.state, g.options, C);
  return runOptions(bequeath(newDynasty(), t[pick % t.length]!, g.state, g.totalNights()));
};

export function run(name: string, seed: number) {
  let g = playRun(seed);
  if (name === 'base') return [report(g)];
  if (name === 'heir') return [report(playRun(seed + 5000, undefined, undefined, undefined, undefined, heirOf(g, seed)))];
  for (let k = 0; k < 4; k++) g = playRun(seed + 5000 * (k + 1), undefined, undefined, undefined, undefined, heirOf(g, seed + k));
  return [report(g)];
}
