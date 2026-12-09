// Hazine Sandığı: after every won night a chest lands and a 1×3 mini reel spins.
// The player takes one of the three rewards; the more copies of it the reel shows,
// the better it pays (three of a kind = the best version). Pure: only the rng.

import type { Rng } from './rng';
import { T } from '../i18n/index';

export type TreasureSym = 'gold' | 'symbol' | 'unit' | 'relic' | 'heal' | 'curse' | 'crown';
export type Rarity = 'common' | 'rare' | 'legendary';

export const TREASURE: Record<TreasureSym, { name: string; weight: number; sprite: string }> = {
  gold: { name: T('Altın Kesesi'), weight: 30, sprite: 'sym.coin' },
  symbol: { name: T('Yeni Sembol'), weight: 22, sprite: 'relic.die' },
  unit: { name: T('Gönüllü'), weight: 16, sprite: 'sym.shield' },
  relic: { name: T('Rölik'), weight: 12, sprite: 'relic.book' },
  heal: { name: T('Şifa'), weight: 10, sprite: 'sym.potion' },
  curse: { name: T('Lanet'), weight: 8, sprite: 'sym.skull' },
  crown: { name: T('Taç'), weight: 2, sprite: 'sym.crown' },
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
    case 'gold': return n >= 3 ? T('30 altın') : n === 2 ? T('14–20 altın') : T('6–12 altın');
    case 'symbol': return T('çarka {0} asker sembolü', n + 1);
    case 'unit': return n >= 3 ? T('yedeğe 2★ asker') : n === 2 ? T('yedeğe 2 asker') : T('yedeğe 1 asker');
    case 'relic': return n >= 3 ? T('efsane rölik seç') : n === 2 ? T('nadir rölik seç') : T('rölik seç');
    case 'heal': return T('kral +{0} can, kapı onarılır', 2 * n);
    case 'curse': return T('bu gece +2 lanet, sonraki sandık güçlü');
    case 'crown': return T('efsane rölik ve 10 altın');
  }
}

/** Gold for n copies; `roll` in [0,1) picks within the range. */
export const goldFor = (n: number, roll: number) => (n >= 3 ? 30 : n === 2 ? 14 + Math.floor(roll * 7) : 6 + Math.floor(roll * 7));
