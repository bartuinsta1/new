import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { playRun } from './bot';
import { LONG, simShard } from './simshard';

simShard(0);

describe('replay', () => {
  it('replaying a bug report reproduces the exact same state', () => {
    for (const seed of [7, 99, 1234]) {
      const g = playRun(seed);
      const copy = Game.replay(JSON.parse(JSON.stringify(g.bugReport())));
      expect(copy.state).toEqual(g.state);
    }
  }, LONG);
});
