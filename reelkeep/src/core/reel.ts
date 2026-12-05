// The Curse Storm reel: a 6×5 grid with no paylines. Symbols fall from the
// player's pool; 8 or more of one symbol anywhere wins. Winners burst, the
// symbols above slide down and new ones drop in (a tumble), until nothing wins.
// The king's Curse Runes fall onto the grid with an omen symbol on them: a rune
// multiplies only its omen's win, and a rune whose omen does not win feeds the
// curse instead.
//
// Pure functions: they take an Rng and return data; Game applies the effects.

import type { Rng } from './rng';
import type { SymbolId } from './types';

export const COLS = 6;
export const ROWS = 5;
export const CELLS = COLS * ROWS;
/** Most tumbles one spin may chain (a pool of a single symbol would never stop). */
export const MAX_TUMBLES = 12;

export const cellOf = (col: number, row: number) => row * COLS + col;

export interface Roll {
  grid: SymbolId[];
  gilded: boolean[];
}

/** A Curse Rune on the grid: multiplies its omen's win, or feeds the curse. */
export interface Rune {
  cell: number;
  mult: number;
  omen: SymbolId;
}

/** One win inside a tumble: every cell showing `symbol` bursts. */
export interface Win {
  symbol: SymbolId;
  /** weighted count (gilded cells and relic weights included) */
  count: number;
  cells: number[];
}

/** One tumble: the grid as it stood, what won on it, and which cells burst. */
export interface Tumble {
  grid: SymbolId[];
  gilded: boolean[];
  wins: Win[];
}

export interface Cascade {
  /** every grid state in order; the last one has no wins */
  tumbles: Tumble[];
  final: Roll;
}

export interface Rules {
  /** how many of a symbol anywhere win (gold wins with fewer) */
  need: (s: SymbolId) => number;
  gildWeight: number;
  /** extra weight per symbol (relics) */
  symbolWeight: Record<SymbolId, number>;
  /** symbols that never burst (curse symbols stay on the grid) */
  stays: (s: SymbolId) => boolean;
}

/** Draw one symbol and its gilding. */
function draw(rng: Rng, pool: Record<SymbolId, number>, gilded: Record<SymbolId, number>): [SymbolId, boolean] {
  const s = rng.weighted(pool);
  const g = gilded[s] ?? 0;
  return [s, g > 0 && rng.next() < g / (pool[s] ?? 1)];
}

/** Draw a full grid. A drawn symbol is gilded with chance gilded/count for that symbol. */
export function rollGrid(rng: Rng, pool: Record<SymbolId, number>, gilded: Record<SymbolId, number> = {}): Roll {
  const grid: SymbolId[] = [];
  const flags: boolean[] = [];
  for (let i = 0; i < CELLS; i++) {
    const [s, g] = draw(rng, pool, gilded);
    grid.push(s);
    flags.push(g);
  }
  return { grid, gilded: flags };
}

/** Write `symbol` into `n` distinct random cells (the die's seal, the Fate Seal's forced win). */
export function stamp(rng: Rng, roll: Roll, symbol: SymbolId, n: number): number[] {
  const free = Array.from({ length: CELLS }, (_, i) => i).filter((i) => roll.grid[i] !== symbol);
  const cells: number[] = [];
  for (let k = 0; k < n && free.length; k++) {
    const i = free.splice(rng.int(free.length), 1)[0]!;
    roll.grid[i] = symbol;
    roll.gilded[i] = false;
    cells.push(i);
  }
  return cells;
}

/** Weighted counts of every symbol on the grid. */
export function countGrid(grid: readonly SymbolId[], gilded: readonly boolean[], r: Pick<Rules, 'gildWeight' | 'symbolWeight'>): Record<SymbolId, number> {
  const counts: Record<SymbolId, number> = {};
  grid.forEach((s, i) => (counts[s] = (counts[s] ?? 0) + (r.symbolWeight[s] ?? 1) * (gilded[i] ? r.gildWeight : 1)));
  return counts;
}

/** What wins on this grid right now. */
export function findWins(grid: readonly SymbolId[], gilded: readonly boolean[], r: Rules): Win[] {
  const counts = countGrid(grid, gilded, r);
  const wins: Win[] = [];
  for (const [symbol, count] of Object.entries(counts)) {
    if (count < r.need(symbol) || r.stays(symbol)) continue;
    wins.push({ symbol, count, cells: grid.flatMap((s, i) => (s === symbol ? [i] : [])) });
  }
  return wins;
}

/** Burst the given cells: survivors fall to the bottom of their column, new symbols drop in on top. */
export function collapse(rng: Rng, roll: Roll, burst: ReadonlySet<number>, pool: Record<SymbolId, number>, gilded: Record<SymbolId, number>): Roll {
  const grid = [...roll.grid];
  const flags = [...roll.gilded];
  for (let col = 0; col < COLS; col++) {
    const keep: [SymbolId, boolean][] = [];
    for (let row = 0; row < ROWS; row++) {
      const i = cellOf(col, row);
      if (!burst.has(i)) keep.push([grid[i]!, flags[i]!]);
    }
    const fresh = ROWS - keep.length;
    for (let row = 0; row < ROWS; row++) {
      const i = cellOf(col, row);
      const [s, g] = row < fresh ? draw(rng, pool, gilded) : keep[row - fresh]!;
      grid[i] = s;
      flags[i] = g;
    }
  }
  return { grid, gilded: flags };
}

/** Play a spin's tumbles out to the end. */
export function cascade(rng: Rng, start: Roll, pool: Record<SymbolId, number>, gilded: Record<SymbolId, number>, r: Rules): Cascade {
  const tumbles: Tumble[] = [];
  let roll: Roll = { grid: [...start.grid], gilded: [...start.gilded] };
  for (let k = 0; k <= MAX_TUMBLES; k++) {
    const wins = k < MAX_TUMBLES ? findWins(roll.grid, roll.gilded, r) : [];
    tumbles.push({ grid: [...roll.grid], gilded: [...roll.gilded], wins });
    if (!wins.length) break;
    roll = collapse(rng, roll, new Set(wins.flatMap((w) => w.cells)), pool, gilded);
  }
  return { tumbles, final: roll };
}

/** Power points one win is worth by its size: 8-9 → 1, 10-11 → 2, 12+ → 3 (a ★2). */
export function winPoints(count: number, winCount: number): number {
  return count >= winCount + 4 ? 3 : count >= winCount + 2 ? 2 : count >= winCount ? 1 : 0;
}

/** Gold one coin win pays by its size: need, need+2, need+4 or more. */
export function coinPay(count: number, winCount: number, pay: readonly number[]): number {
  return count >= winCount + 4 ? pay[2]! : count >= winCount + 2 ? pay[1]! : count >= winCount ? pay[0]! : 0;
}

/**
 * Turn power points into units, merge math: 1 point = ★1, 3 = ★2, 9 = ★3.
 * Biggest first, at most `cap` units. Returns tiers, e.g. 4 points → [2, 1].
 */
export function pointsToTiers(points: number, maxTier: number, cap: number): number[] {
  const out: number[] = [];
  let left = Math.floor(points);
  for (let t = maxTier; t >= 1 && out.length < cap; t--) {
    const v = 3 ** (t - 1);
    while (left >= v && out.length < cap) { out.push(t); left -= v; }
  }
  return out;
}

/** Rune multipliers and how likely each is. */
export const RUNE_MULTS: Record<string, number> = { 2: 40, 3: 28, 5: 18, 10: 10, 25: 4 };

/**
 * The king raises his staff: 0-2 Curse Runes (at least one during a storm).
 * Omens are drawn from the pool's payable symbols, so a rune hints at what may come.
 */
export function dropRunes(rng: Rng, omens: Record<SymbolId, number>, storm: boolean): Rune[] {
  if (Object.keys(omens).length === 0) return [];
  const roll = rng.next();
  const n = storm ? (roll < 0.6 ? 1 : 2) : roll < 0.6 ? 0 : roll < 0.92 ? 1 : 2;
  const runes: Rune[] = [];
  const used = new Set<number>();
  for (let k = 0; k < n; k++) {
    let cell = rng.int(CELLS);
    while (used.has(cell)) cell = (cell + 7) % CELLS;
    used.add(cell);
    runes.push({ cell, mult: Number(rng.weighted(RUNE_MULTS)), omen: rng.weighted(omens) });
  }
  return runes;
}
