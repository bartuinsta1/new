// The Fate Reel: a 3×3 grid drawn from the player's symbol pool, 8 paylines.
// Pure functions — they take an Rng and return data; Game applies the effects.

import type { Rng } from './rng';
import type { Registry } from './registry';
import type { SymbolId } from './types';

/** Cell indices of the 8 lines: 3 rows, 3 columns, 2 diagonals. Grid is row-major. */
export const LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export interface Roll {
  grid: SymbolId[];
  gilded: boolean[];
}

/** Draw 9 symbols. A drawn symbol is gilded with chance gilded/count for that symbol. */
export function rollGrid(rng: Rng, pool: Record<SymbolId, number>, gilded: Record<SymbolId, number> = {}): Roll {
  const grid: SymbolId[] = [];
  const flags: boolean[] = [];
  for (let i = 0; i < 9; i++) {
    const s = rng.weighted(pool);
    const g = gilded[s] ?? 0;
    grid.push(s);
    flags.push(g > 0 && rng.next() < g / (pool[s] ?? 1));
  }
  return { grid, gilded: flags };
}

/**
 * Fate Seal payout: overwrite one random line with a unit symbol taken from the
 * pool (weighted by how many the player owns). Returns the line index used.
 */
export function forceLine(rng: Rng, roll: Roll, pool: Record<SymbolId, number>, reg: Registry): number {
  const unitPool: Record<SymbolId, number> = {};
  for (const [id, n] of Object.entries(pool)) {
    if (n > 0 && reg.symbol(id).kind === 'unit') unitPool[id] = n;
  }
  if (Object.keys(unitPool).length === 0) return -1;
  const sym = rng.weighted(unitPool);
  const li = rng.int(LINES.length);
  for (const cell of LINES[li]!) {
    roll.grid[cell] = sym;
    roll.gilded[cell] = false;
  }
  return li;
}

export interface Evaluation {
  lines: { line: readonly number[]; symbol: SymbolId }[];
  /** Weighted count per symbol: a gilded cell counts as `gildWeight`. */
  counts: Record<SymbolId, number>;
}

export function evaluateGrid(
  grid: readonly SymbolId[],
  gilded: readonly boolean[] = [],
  gildWeight = 2,
  baseWeight: Record<SymbolId, number> = {},
): Evaluation {
  const lines: Evaluation['lines'] = [];
  for (const line of LINES) {
    const [a, b, c] = line.map((i) => grid[i]);
    if (a !== undefined && a === b && b === c) lines.push({ line, symbol: a });
  }
  const counts: Record<SymbolId, number> = {};
  grid.forEach((s, i) => (counts[s] = (counts[s] ?? 0) + (baseWeight[s] ?? 1) * (gilded[i] ? gildWeight : 1)));
  return { lines, counts };
}
