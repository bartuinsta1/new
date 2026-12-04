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

export function rollGrid(rng: Rng, pool: Record<SymbolId, number>): SymbolId[] {
  const grid: SymbolId[] = [];
  for (let i = 0; i < 9; i++) grid.push(rng.weighted(pool));
  return grid;
}

/**
 * Fate Seal payout: overwrite one random line with a unit symbol taken from the
 * pool (weighted by how many the player owns). Returns the line index used.
 */
export function forceLine(rng: Rng, grid: SymbolId[], pool: Record<SymbolId, number>, reg: Registry): number {
  const unitPool: Record<SymbolId, number> = {};
  for (const [id, n] of Object.entries(pool)) {
    if (n > 0 && reg.symbol(id).kind === 'unit') unitPool[id] = n;
  }
  if (Object.keys(unitPool).length === 0) return -1;
  const sym = rng.weighted(unitPool);
  const li = rng.int(LINES.length);
  for (const cell of LINES[li]!) grid[cell] = sym;
  return li;
}

export interface Evaluation {
  lines: { line: readonly number[]; symbol: SymbolId }[];
  counts: Record<SymbolId, number>;
}

export function evaluateGrid(grid: readonly SymbolId[]): Evaluation {
  const lines: Evaluation['lines'] = [];
  for (const line of LINES) {
    const [a, b, c] = line.map((i) => grid[i]);
    if (a !== undefined && a === b && b === c) lines.push({ line, symbol: a });
  }
  const counts: Record<SymbolId, number> = {};
  for (const s of grid) counts[s] = (counts[s] ?? 0) + 1;
  return { lines, counts };
}
