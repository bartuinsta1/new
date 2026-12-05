import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT as C } from '../src/core/data/content';
import {
  DYNASTY_RULES as R, gloryFor, loadDynasty, newDynasty, recordRun, rulerName, runOptions, unlockRelic, upgradeTreasury, vaultCost,
} from '../src/core/dynasty';
import { Game } from '../src/core/game';
import { playRun } from './bot';

const at = (night: number) => ({ ...new Game(1).state, night });

describe('dynasty (Hanedan)', () => {
  it('glory: 1 per night, +5 per finished act, +10 for victory, +2 per endless night', () => {
    expect(gloryFor(at(1), 15)).toBe(0);
    expect(gloryFor(at(4), 15)).toBe(3);
    expect(gloryFor(at(6), 15)).toBe(5 + 5);
    expect(gloryFor(at(16), 15)).toBe(15 + 15 + 10);
    expect(gloryFor(at(18), 15)).toBe(40 + 4);
  });

  it('recording a run pays only the new glory and counts the ruler once', () => {
    let d = newDynasty();
    const first = recordRun(d, at(16), 15);
    expect(first.earned).toBe(40);
    d = first.dynasty;
    expect([d.runs, d.wins, d.ruler, d.bestNight]).toEqual([1, 1, 2, 15]);
    // the same run continued into endless and died on endless night 3
    const more = recordRun(d, at(18), 15, first.earned);
    expect(more.earned).toBe(4);
    expect([more.dynasty.runs, more.dynasty.ruler, more.dynasty.bestNight]).toEqual([1, 2, 17]);
  });

  it('vault unlocks relics in order with rising cost; treasury caps', () => {
    let d = { ...newDynasty(), glory: 1000 };
    const c0 = vaultCost(d);
    d = unlockRelic(d, C) as typeof d;
    expect(d.vault).toEqual([C.relics[0]!.id]);
    expect(vaultCost(d)).toBe(c0 + R.vaultStep);
    for (let i = 0; i < R.treasuryMax; i++) d = upgradeTreasury(d) as typeof d;
    expect(typeof upgradeTreasury(d)).toBe('string');
    expect(typeof unlockRelic({ ...newDynasty(), glory: 0 }, C)).toBe('string');
  });

  it('a corrupt or old save loads as a valid dynasty', () => {
    expect(loadDynasty(null, C)).toEqual(newDynasty());
    const d = loadDynasty({ glory: -5, vault: ['nope', C.relics[1]!.id, C.relics[1]!.id], treasury: 99, ruler: 0 }, C);
    expect(d.glory).toBe(0);
    expect(d.vault).toEqual([C.relics[1]!.id]);
    expect(d.treasury).toBe(R.treasuryMax);
    expect(d.ruler).toBe(1);
    expect(rulerName(d)).toBe('I. Aldric');
  });

  it('heirloom and treasury gold apply at start, and a replay reproduces them', () => {
    const d = { ...newDynasty(), vault: ['iron_hinge'], treasury: 2 };
    const opts = runOptions(d, 'iron_hinge');
    expect(runOptions(d, 'treasury').heirloom).toBeUndefined(); // not in vault
    const plain = new Game(3);
    const g = new Game(3, C, opts);
    expect(g.state.relics).toEqual(['iron_hinge']);
    expect(g.state.gold).toBe(plain.state.gold + 2 * R.treasuryGold);
    expect(g.state.gateHp).toBeGreaterThan(plain.state.gateHp);
    expect(g.state.grid).toEqual(plain.state.grid); // same seed, same reel
    g.dispatch({ type: 'spin' });
    const copy = Game.replay(JSON.parse(JSON.stringify(g.bugReport())));
    expect(copy.state).toEqual(g.state);
  });

  it('old bug reports without options still replay', () => {
    const g = playRun(11);
    const r = g.bugReport();
    delete r.options;
    expect(Game.replay(r).state).toEqual(g.state);
  });
});

describe('difficulty', () => {
  it('hard: tougher enemies, more glory; easy: the opposite; recorded in the bug report', () => {
    const at16 = { ...new Game(1).state, night: 16 };
    expect(gloryFor(at16, 15, 'hard')).toBe(60);
    expect(gloryFor(at16, 15, 'easy')).toBe(20);
    const hp = (difficulty?: 'easy' | 'hard') => {
      const g = new Game(5, C, difficulty ? { difficulty } : {});
      g.dispatch({ type: 'startNight' });
      g.dispatch({ type: 'advance', ticks: 40 });
      return g.state.enemies[0]!.maxHp;
    };
    expect(hp('hard')).toBeGreaterThan(hp());
    expect(hp('easy')).toBeLessThan(hp());
    const g = new Game(5, C, runOptions({ ...newDynasty(), difficulty: 'hard' }));
    expect(Game.replay(JSON.parse(JSON.stringify(g.bugReport()))).options.difficulty).toBe('hard');
  });
});
