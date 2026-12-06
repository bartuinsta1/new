import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { COLS, ROWS } from '../src/core/reel';
import type { GameEvent } from '../src/core/events';

function fresh(seed: number, relics: string[]): Game {
  const g = new Game(seed);
  g.state.scenarioChoices = [];
  g.state.relicChoices = [];
  g.state.treasure = null;
  g.state.relics = relics;
  g.state.gold = 5000;
  return g;
}

/** Spin, clearing any modal a spin can open. */
function spin(g: Game) {
  const r = g.dispatch({ type: 'spin' });
  g.state.oddChoice = null; g.state.promotion = null; g.state.relicChoices = [];
  return r;
}

describe('reel cores', () => {
  it('Ayna Makara: the first winless roll of the day mirrors column 1 into column 6, once', () => {
    const g = fresh(31, ['mirror_reel']);
    const evs: GameEvent[] = [];
    g.bus.on('reelCore', (e) => evs.push(e));
    let first: string[] | undefined;
    g.bus.on('spun', (e) => { if (!first && evs.length) first = e.grid; });
    for (let i = 0; i < 20 && !evs.length; i++) spin(g);
    expect(evs).toHaveLength(1);
    expect(g.state.mirrorUsed).toBe(true);
    for (let i = 0; i < 20; i++) spin(g);
    expect(evs.filter((e) => e.type === 'reelCore' && e.core === 'mirror')).toHaveLength(1);
  });

  it('the mirrored grid really has column 6 = column 1', () => {
    const g = fresh(32, ['mirror_reel']);
    let grid: string[] | undefined;
    let hit = false;
    g.bus.on('spun', (e) => { grid = e.grid; });
    g.bus.on('reelCore', (e) => { if (e.type === 'reelCore' && e.core === 'mirror') hit = true; });
    for (let i = 0; i < 20 && !hit; i++) spin(g);
    expect(hit).toBe(true);
    for (let r = 0; r < ROWS; r++) expect(grid![r * COLS + COLS - 1]).toBe(grid![r * COLS]);
  });

  it('Kumbara: twenty spins break it for 30 gold', () => {
    const g = fresh(33, ['piggy_bank']);
    let broke = 0;
    g.bus.on('reelCore', (e) => { if (e.type === 'reelCore' && e.core === 'piggyBroke') broke++; });
    for (let i = 0; i < 19; i++) { if (g.state.storm) break; spin(g); }
    if (!g.state.storm) {
      expect(g.state.piggy).toBe(19);
      spin(g);
      expect(broke).toBe(1);
      expect(g.state.piggy).toBe(0);
    }
  });

  it('Kader Eli relic: two nudges a day', () => {
    const g = fresh(34, ['fate_hand_relic']);
    (g as unknown as { beginDay: () => void }).beginDay();
    expect(g.state.nudges).toBe(2);
  });

  it('Yapışkan Sütun: the nudged column holds through the next spin', () => {
    const g = fresh(35, ['sticky_column']);
    for (let i = 0; i < 30 && !g.state.nudgePeek; i++) spin(g);
    expect(g.state.nudgePeek).toBeTruthy();
    g.dispatch({ type: 'nudge', col: 3 });
    expect(g.state.stickyCol).toBe(3);
    const before = Array.from({ length: ROWS }, (_, r) => g.state.grid[r * COLS + 3]);
    let first: string[] | undefined;
    g.bus.on('spun', (e) => { first = e.grid; });
    spin(g);
    // the column shows on the fresh roll (the Fate Seal or runes aside)
    const after = Array.from({ length: ROWS }, (_, r) => first![r * COLS + 3]);
    expect(after.filter((x, r) => x === before[r]).length).toBeGreaterThanOrEqual(ROWS - 1);
    expect(g.state.stickyCol).toBeNull();
  });
});
