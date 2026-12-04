// Unit math: effective stats per tier and zone, slot occupancy, merging.

import { NO_MODS, type Modifiers } from './relics';
import type { Balance, RunState, Slot, UnitDef, UnitInstance } from './types';

export interface EffectiveStats {
  maxHp: number;
  atk: number;
  range: number;
  cooldown: number;
  /** Whether the unit can act at all from this slot (melee only fights at gate/courtyard). */
  active: boolean;
}

export function effectiveStats(def: UnitDef, tier: number, slot: Slot, b: Balance, m: Modifiers = NO_MODS): EffectiveStats {
  const mult = Math.pow(b.tierMultiplier, tier - 1);
  const bonus = slot === 'bench' ? undefined : def.zoneBonus[slot];
  const relicZone = slot === 'bench' ? undefined : m.zone[slot];
  const relicRole = slot === 'bench' ? undefined : m.role[def.role];
  const sum = (k: 'hp' | 'atk' | 'range') => (bonus?.[k] ?? 0) + (relicZone?.[k] ?? 0) + (relicRole?.[k] ?? 0);
  const maxHp = Math.round(def.hp * mult * (1 + sum('hp')));
  const atk = Math.round(def.atk * mult * (1 + sum('atk')));
  const range = def.role === 'melee' ? b.meleeReach : def.range + sum('range');
  const active =
    slot !== 'bench' && (def.role !== 'melee' || slot === 'gate' || slot === 'courtyard');
  return { maxHp, atk, range, cooldown: def.cooldown, active };
}

export function slotCount(state: RunState, slot: Slot): number {
  return state.units.filter((u) => u.slot === slot).length;
}

export function slotCapacity(slot: Slot, b: Balance): number {
  return slot === 'bench' ? b.benchSize : b.zoneCapacity[slot];
}

/**
 * Find one merge: three units with the same def and tier (below max). The kept
 * unit is the first one already placed in a zone, else the oldest. Returns null
 * when nothing can merge.
 */
export function findMerge(units: UnitInstance[], maxTier: number): { keep: UnitInstance; consume: UnitInstance[] } | null {
  const groups = new Map<string, UnitInstance[]>();
  for (const u of units) {
    if (u.tier >= maxTier) continue;
    const key = `${u.def}#${u.tier}`;
    const g = groups.get(key);
    if (g) g.push(u);
    else groups.set(key, [u]);
  }
  for (const g of groups.values()) {
    if (g.length < 3) continue;
    const sorted = [...g].sort((a, b) => a.uid - b.uid);
    const keep = sorted.find((u) => u.slot !== 'bench') ?? sorted[0]!;
    const consume = sorted.filter((u) => u !== keep).slice(0, 2);
    return { keep, consume };
  }
  return null;
}
