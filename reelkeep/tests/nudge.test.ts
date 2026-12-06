import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { COLS, ROWS } from '../src/core/reel';
import type { GameEvent } from '../src/core/events';

/** A 6×5 grid with no win: a filler pattern, then `put` cells overwritten. */
function grid(put: Record<number, string> = {}): string[] {
  const fill = ['skull', 'coin', 'crown', 'skull', 'coin', 'crown'];
  const g = Array.from({ length: COLS * ROWS }, (_, i) => fill[(i + Math.floor(i / COLS)) % fill.length]!);
  // break the filler into something harmless: few of each
  for (let i = 0; i < g.length; i++) g[i] = ['shield', 'spear', 'bow', 'sword', 'cross'][(i * 7) % 5]!;
  for (const [i, s] of Object.entries(put)) g[Number(i)] = s;
  return g;
}

function ready(g: Game, cells: string[], peek: string[]) {
  const s = g.state;
  s.scenarioChoices = [];
  s.relicChoices = [];
  s.treasure = null;
  s.grid = cells;
  s.gridGilded = cells.map(() => false);
  s.runes = [];
  s.nudges = 1;
  s.nudgePeek = peek;
}

describe('Dürtme (nudge)', () => {
  it('an empty spin opens a peek of one symbol per column', () => {
    const g = new Game(3);
    g.state.scenarioChoices = [];
    g.state.gold = 999;
    let opened = false;
    for (let k = 0; k < 30 && !opened; k++) {
      const n = g.state.units.length;
      g.dispatch({ type: 'spin' });
      if (g.state.storm) break;
      if (g.state.units.length === n) {
        expect(g.state.nudgePeek).toHaveLength(COLS);
        opened = true;
      } else expect(g.state.nudgePeek).toBeNull();
    }
    expect(opened).toBe(true);
  });

  it('a nudge shifts the column down one and drops the peek in on top', () => {
    const g = new Game(4);
    const cells = grid();
    ready(g, cells, ['coin', 'coin', 'skull', 'coin', 'coin', 'coin']);
    let ev: Extract<GameEvent, { type: 'nudged' }> | undefined;
    g.bus.on('nudged', (e) => (ev = e));
    expect(g.dispatch({ type: 'nudge', col: 2 }).ok).toBe(true);
    expect(ev!.grid[2]).toBe('skull');
    for (let r = 1; r < ROWS; r++) expect(ev!.grid[r * COLS + 2]).toBe(cells[(r - 1) * COLS + 2]);
    expect(ev!.grid[3]).toBe(cells[3]); // other columns untouched
    expect(g.state.nudges).toBe(0);
    expect(g.state.nudgePeek).toBeNull();
    expect(g.dispatch({ type: 'nudge', col: 1 }).ok).toBe(false);
  });

  it('"1 eksik!": the column whose peek completes a win is hinted, and the nudge summons', () => {
    const g = new Game(5);
    const cells = grid();
    // seven bows, none in column 0 below the top row
    const bows = [1, 2, 3, 7, 8, 9, 13];
    for (let i = 0; i < cells.length; i++) if (cells[i] === 'bow') cells[i] = 'shield';
    for (const i of bows) cells[i] = 'bow';
    // keep shields below a win: turn some into crosses (need 7) spread thin
    let sh = 0;
    for (let i = 0; i < cells.length; i++) if (cells[i] === 'shield' && ++sh > 6) cells[i] = ['spear', 'sword', 'cross'][i % 3]!;
    ready(g, cells, ['bow', 'shield', 'shield', 'shield', 'shield', 'shield']);
    const hints = g.nudgeHints();
    expect(hints).toContain(0);
    const archers = () => g.state.units.filter((u) => u.def === 'archer').length;
    const before = archers();
    expect(g.dispatch({ type: 'nudge', col: 0 }).ok).toBe(true);
    expect(archers()).toBeGreaterThan(before);
  });

  it('no peek, no nudge; a new day gives the charge back', () => {
    const g = new Game(6);
    g.state.scenarioChoices = [];
    g.state.nudgePeek = null;
    expect(g.dispatch({ type: 'nudge', col: 0 }).ok).toBe(false);
    g.state.nudges = 0;
    (g as unknown as { beginDay: () => void }).beginDay();
    expect(g.state.nudges).toBe(g.balance.nudgesPerDay);
  });
});
