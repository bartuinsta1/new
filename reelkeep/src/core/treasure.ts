// Hazine Sandığı: after every won night a chest lands and a 1×3 mini reel spins.
// The player takes one of the three rewards; the more copies of it the reel shows,
// the better it pays (three of a kind = the best version). Pure: only the rng.

import type { Rng } from './rng';

export type TreasureSym = 'gold' | 'symbol' | 'unit' | 'relic' | 'heal' | 'curse' | 'crown';
export type Rarity = 'common' | 'rare' | 'legendary';

export const TREASURE: Record<TreasureSym, { name: string; weight: number; sprite: string }> = {
  gold: { name: 'Altın Kesesi', weight: 30, sprite: 'sym.coin' },
  symbol: { name: 'Yeni Sembol', weight: 22, sprite: 'relic.die' },
  unit: { name: 'Gönüllü', weight: 16, sprite: 'sym.shield' },
  relic: { name: 'Rölik', weight: 12, sprite: 'relic.book' },
  heal: { name: 'Şifa', weight: 10, sprite: 'sym.potion' },
  curse: { name: 'Lanet', weight: 8, sprite: 'sym.skull' },
  crown: { name: 'Taç', weight: 2, sprite: 'sym.crown' },
};
export const TREASURE_ORDER = Object.keys(TREASURE) as TreasureSym[];

export interface Treasure {
  reels: TreasureSym[];
  /** boss and fort nights: a golden chest, at least one crown */
  golden: boolean;
  rerolls: number;
}

/** Each chest without a crown makes the next crown likelier (+1 weight); a crown resets it. */
export function rollReels(rng: Rng, pity: number, golden: boolean): TreasureSym[] {
  const w = TREASURE_ORDER.map((k) => TREASURE[k].weight + (k === 'crown' ? pity : 0));
  const total = w.reduce((a, n) => a + n, 0);
  const one = (): TreasureSym => {
    let r = rng.next() * total;
    for (let i = 0; i < w.length; i++) if ((r -= w[i]!) < 0) return TREASURE_ORDER[i]!;
    return 'gold';
  };
  const reels = [one(), one(), one()];
  if (golden && !reels.includes('crown')) reels[rng.int(3)] = 'crown';
  return reels;
}

/** How many reels show this symbol (1–3); a cursed chest from last dawn adds one. */
export const copies = (t: Treasure, i: number): number => t.reels.filter((r) => r === t.reels[i]).length;

/** The gem on the chest: gold for a crown or three of a kind, purple for a pair, grey otherwise. */
export function gem(t: Treasure): Rarity {
  const best = Math.max(...t.reels.map((_, i) => copies(t, i)));
  if (best >= 3 || t.reels.includes('crown')) return 'legendary';
  return best === 2 ? 'rare' : 'common';
}

export const rerollPrice = (t: Treasure) => (t.rerolls === 0 ? 0 : 5);

/** What taking reel i gives, as one short line for the card. */
export function treasureText(sym: TreasureSym, n: number): string {
  switch (sym) {
    case 'gold': return n >= 3 ? '30 altın' : n === 2 ? '14–20 altın' : '6–12 altın';
    case 'symbol': return `çarka ${n + 1} asker sembolü`;
    case 'unit': return n >= 3 ? 'yedeğe 2★ asker' : n === 2 ? 'yedeğe 2 asker' : 'yedeğe 1 asker';
    case 'relic': return n >= 3 ? 'efsane rölik seç' : n === 2 ? 'nadir rölik seç' : 'rölik seç';
    case 'heal': return `kral +${2 * n} can, kapı onarılır`;
    case 'curse': return 'bu gece +2 lanet, sonraki sandık güçlü';
    case 'crown': return 'efsane rölik ve 10 altın';
  }
}

/** Gold for n copies; `roll` in [0,1) picks within the range. */
export const goldFor = (n: number, roll: number) => (n >= 3 ? 30 : n === 2 ? 14 + Math.floor(roll * 7) : 6 + Math.floor(roll * 7));
