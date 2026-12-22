// The tutorial's rigged first spins. The first run of a new player draws these grids
// instead of random ones, so each lesson shows up on cue: a Kalkancı, an Okçu, then a
// Mızrak one short with the right column waiting above (Dürtme). After them the reel is
// random again. Counts are checked in tests/tutorial.test.ts.

import type { SymbolId } from '../types';

export interface RiggedSpin {
  grid: SymbolId[];
  /** the Dürtme peek after this spin (one symbol per column) */
  peek?: SymbolId[];
}

export const TUTORIAL_RIG: RiggedSpin[] = [
  // 8 Kalkan: a Kalkancı
  { grid: [
      'sword', 'potion', 'shield', 'bow', 'spear', 'sword',
      'sword', 'coin', 'spear', 'bow', 'cross', 'coin',
      'shield', 'bow', 'spear', 'crown', 'shield', 'skull',
      'bow', 'potion', 'shield', 'cross', 'shield', 'shield',
      'bow', 'spear', 'cross', 'shield', 'spear', 'shield',
    ] },
  // 8 Yay: an Okçu
  { grid: [
      'cross', 'spear', 'spear', 'potion', 'coin', 'bow',
      'coin', 'bow', 'skull', 'potion', 'bow', 'spear',
      'shield', 'bow', 'bow', 'spear', 'sword', 'bow',
      'bow', 'spear', 'shield', 'cross', 'shield', 'sword',
      'bow', 'shield', 'cross', 'sword', 'crown', 'shield',
    ] },
  // 7 Mızrak, one short; a Mızrak waits above the first column
  {
    grid: [
      'cross', 'spear', 'bow', 'spear', 'shield', 'potion',
      'coin', 'sword', 'sword', 'potion', 'shield', 'bow',
      'bow', 'spear', 'cross', 'shield', 'spear', 'bow',
      'shield', 'spear', 'potion', 'bow', 'spear', 'skull',
      'shield', 'spear', 'cross', 'sword', 'crown', 'coin',
    ],
    peek: ['spear', 'coin', 'skull', 'sword', 'cross', 'potion'],
  },
];

/** Kor the tutorial run starts with (with the near miss it buys a first army gear). */
export const TUTORIAL_KOR = 1;
