import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { loadDynasty, newDynasty, newlyOpened, recordRun, rulerOpen, runOptions } from '../src/core/dynasty';
import { Game } from '../src/core/game';
import { slotCapacity } from '../src/core/units';

const rulers = DEFAULT_CONTENT.rulers!;
const R = (id: string) => rulers.find((r) => r.id === id)!;

describe('rulers', () => {
  it('there are six, Berengar open from the start', () => {
    expect(rulers.map((r) => r.id)).toEqual(['berengar', 'anselm', 'isolde', 'eira', 'godric', 'morgause']);
    const d = newDynasty();
    expect(rulers.filter((r) => rulerOpen(d, r)).map((r) => r.id)).toEqual(['berengar']);
  });

  it('unlock by nights reached and wins', () => {
    const d = { ...newDynasty(), bestNight: 5 };
    expect(rulerOpen(d, R('isolde'))).toBe(true); // reached night 6
    expect(rulerOpen(d, R('eira'))).toBe(false);
    expect(rulerOpen({ ...d, wins: 2 }, R('morgause'))).toBe(true);
  });

  it('a finished run reports newly opened rulers', () => {
    const g = new Game(1);
    g.state.night = 5; // survived 4 nights
    const before = newDynasty();
    const after = recordRun(before, g.state, g.totalNights()).dynasty;
    expect(newlyOpened(before, after, DEFAULT_CONTENT).map((r) => r.id)).toEqual(['anselm']);
  });

  it('the pick is saved, and a locked pick falls back to Berengar', () => {
    expect(loadDynasty({ pick: 'anselm', bestNight: 3 }, DEFAULT_CONTENT).pick).toBe('anselm');
    expect(loadDynasty({ pick: 'morgause' }, DEFAULT_CONTENT).pick).toBe('berengar');
    expect(runOptions({ ...newDynasty(), pick: 'isolde' }).ruler).toBe('isolde');
  });

  it('the ruler brings its core, pool and passive', () => {
    const g = new Game(7, DEFAULT_CONTENT, { ruler: 'godric' });
    expect(g.state.relics).toContain('mirror_reel');
    expect(g.state.pool.boulder).toBe((DEFAULT_CONTENT.balance.startingPool.boulder ?? 0) + 1);
    expect(slotCapacity('tower', DEFAULT_CONTENT.balance, g.mods())).toBe(slotCapacity('tower', DEFAULT_CONTENT.balance) + 2);
    const plain = new Game(7);
    expect(g.mods().role.splash?.atk).toBeCloseTo(0.25);
    expect(new Game(7, DEFAULT_CONTENT, { ruler: 'berengar' }).state.gateHp).toBeGreaterThan(plain.state.gateHp);
  });

  it('Isolde throws the die twice a day and starts richer', () => {
    const g = new Game(3, DEFAULT_CONTENT, { ruler: 'isolde' });
    expect(g.state.gold).toBe(DEFAULT_CONTENT.balance.startGold + 4);
    expect(g.dispatch({ type: 'throwDie' }).ok).toBe(true);
    expect(g.state.dieThrown).toBe(false);
    g.state.fate = null; // pretend the fated spin happened
    expect(g.dispatch({ type: 'throwDie' }).ok).toBe(true);
    expect(g.state.dieThrown).toBe(true);
    g.state.fate = null;
    expect(g.dispatch({ type: 'throwDie' }).ok).toBe(false);
  });

  it('Morgause: curses feed every unit attack', () => {
    const g = new Game(5, DEFAULT_CONTENT, { ruler: 'morgause' });
    expect(g.mods().curseAtk).toBeCloseTo(0.05);
  });

  it('a ruler run replays exactly', () => {
    const g = new Game(11, DEFAULT_CONTENT, { ruler: 'eira' });
    g.dispatch({ type: 'spin' });
    g.dispatch({ type: 'spin' });
    const r = Game.replay(g.bugReport());
    expect(r.state.grid).toEqual(g.state.grid);
    expect(r.state.gold).toBe(g.state.gold);
  });
});
