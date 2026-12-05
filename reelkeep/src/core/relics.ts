// Relics and Royal Edicts. Every relic effect is folded into ONE Modifiers
// object here; the rest of the game asks this object, never the relic list.
// Adding a relic = one data row in content.ts (and a sprite key).

import type { Registry } from './registry';
import type { Rng } from './rng';
import type { RelicId, SymbolId, UnitRole, UnitStat, ZoneId } from './types';

type StatBonus = Partial<Record<UnitStat, number>>;

export interface Modifiers {
  symbolWeight: Record<SymbolId, number>;
  zone: Partial<Record<ZoneId, StatBonus>>;
  role: Partial<Record<UnitRole, StatBonus>>;
  dawnGold: number;
  spinDiscount: number;
  sealMax: number;
  gateHp: number;
  kingHp: number;
  curseWard: number;
  capacity: Partial<Record<ZoneId, number>>;
  auraBoost: number;
}

export const NO_MODS: Modifiers = {
  symbolWeight: {}, zone: {}, role: {}, dawnGold: 0, spinDiscount: 0, sealMax: 0, gateHp: 0, kingHp: 0, curseWard: 0, capacity: {}, auraBoost: 0,
};

export function modifiers(relics: readonly RelicId[], reg: Registry): Modifiers {
  const m: Modifiers = { ...NO_MODS, symbolWeight: {}, zone: {}, role: {}, capacity: {} };
  const add = (bag: StatBonus, stat: UnitStat, n: number) => (bag[stat] = (bag[stat] ?? 0) + n);
  for (const id of relics) {
    for (const e of reg.relic(id).effects) {
      switch (e.type) {
        case 'symbolWeight': m.symbolWeight[e.symbol] = Math.max(m.symbolWeight[e.symbol] ?? 1, e.weight); break;
        case 'zoneStat': add((m.zone[e.zone] ??= {}), e.stat, e.amount); break;
        case 'roleStat': add((m.role[e.role] ??= {}), e.stat, e.amount); break;
        case 'dawnGold': m.dawnGold += e.amount; break;
        case 'spinDiscount': m.spinDiscount += e.amount; break;
        case 'sealMax': m.sealMax += e.amount; break;
        case 'gateHp': m.gateHp += e.amount; break;
        case 'kingHp': m.kingHp += e.amount; break;
        case 'curseWard': m.curseWard = Math.min(1, m.curseWard + e.amount); break;
        case 'zoneCapacity': m.capacity[e.zone] = (m.capacity[e.zone] ?? 0) + e.amount; break;
        case 'auraBoost': m.auraBoost += e.amount; break;
      }
    }
  }
  return m;
}

/** Pick up to n distinct relics the player does not own yet. */
export function rollRelicChoices(rng: Rng, reg: Registry, owned: readonly RelicId[], n: number): RelicId[] {
  const left = reg.content.relics.filter((r) => !r.odd).map((r) => r.id).filter((id) => !owned.includes(id));
  const out: RelicId[] = [];
  while (out.length < n && left.length) out.push(left.splice(rng.int(left.length), 1)[0]!);
  return out;
}

/** Max gate / king hp after relics. */
export const gateMax = (reg: Registry, m: Modifiers) => Math.round(reg.content.balance.gateHp * (1 + m.gateHp));
export const kingMax = (reg: Registry, m: Modifiers) => reg.content.balance.kingHp + m.kingHp;
