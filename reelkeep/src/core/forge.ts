// The Blacksmith: edits the reel's symbol pool so the player can bend luck.
//   buy    → add one symbol from today's offers to the pool
//   remove → take one symbol out of the pool (cost rises each time)
//   gild   → mark one copy of a symbol as gilded: it counts double for
//            clusters and coins (cost rises each time)
// Pure helpers here; Game applies them and emits events.

import type { Registry } from './registry';
import type { Rng } from './rng';
import type { Balance, ForgeOffer, RunState, SymbolId } from './types';
import { T } from '../i18n/index';

export function rollOffers(rng: Rng, reg: Registry): ForgeOffer[] {
  const n = reg.content.balance.forgeOffers;
  const shop = reg.content.symbols.filter((s) => s.price !== undefined);
  const offers: ForgeOffer[] = [];
  const left = [...shop];
  while (offers.length < n && left.length) {
    const s = left.splice(rng.int(left.length), 1)[0]!;
    offers.push({ symbol: s.id, price: s.price! });
  }
  return offers;
}

/** Today's Pazar stall: `n` different items. */
export function rollItems(rng: Rng, reg: Registry): string[] {
  const left = reg.content.items.map((i) => i.id);
  const out: string[] = [];
  while (out.length < reg.content.balance.itemOffers && left.length) out.push(left.splice(rng.int(left.length), 1)[0]!);
  return out;
}

export const poolSize = (pool: Record<SymbolId, number>) => Object.values(pool).reduce((a, n) => a + n, 0);

export const removeCost = (s: RunState, b: Balance) => b.forgeRemoveBase + b.forgeRemoveStep * s.forgeRemoves;

export const gildCost = (s: RunState, b: Balance) => b.forgeGildBase + b.forgeGildStep * s.forgeGilds;

/** Why a removal is not allowed right now, or null if it is. */
export function removeBlocker(s: RunState, b: Balance, symbol: SymbolId): string | null {
  if ((s.pool[symbol] ?? 0) <= 0) return T('Çarkta bu sembol yok.');
  if (poolSize(s.pool) <= b.minPoolSize) return T('Çarkta en az {0} sembol kalmalı.', b.minPoolSize);
  if (s.gold < removeCost(s, b)) return T('Yeterli altın yok.');
  return null;
}

/** Why gilding is not allowed right now, or null if it is. */
export function gildBlocker(s: RunState, b: Balance, reg: Registry, symbol: SymbolId): string | null {
  if (!reg.symbol(symbol).gildable) return T('Bu sembol varaklanamaz.');
  if ((s.gilded[symbol] ?? 0) >= (s.pool[symbol] ?? 0)) return T('Bu sembolün tüm kopyaları zaten varaklı.');
  if (s.gold < gildCost(s, b)) return T('Yeterli altın yok.');
  return null;
}
