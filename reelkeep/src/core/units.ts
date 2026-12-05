// Unit math: effective stats per tier and zone, slot occupancy, merging.

import type { Registry } from './registry';
import { withSynergy, type Synergy } from './synergy';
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

/** Most kills a unit that grows on kills counts. */
export const KILL_GROW_CAP = 10;

/** A unit's def as worn: its Pazar item folded in (base hp/atk scaled, range and quirks added). */
export function wornDef(reg: Registry, u: Pick<UnitInstance, 'def' | 'item'>, syn?: Synergy): UnitDef {
  const def = syn ? withSynergy(reg.unit(u.def), syn) : reg.unit(u.def);
  if (!u.item) return def;
  const it = reg.item(u.item);
  if (it.roles && !it.roles.includes(def.role)) return def;
  return {
    ...def,
    hp: def.hp * (1 + (it.hp ?? 0)),
    atk: def.atk * (1 + (it.atk ?? 0)),
    range: def.range + (it.range ?? 0),
    cooldown: Math.max(4, Math.round(def.cooldown * (1 - (it.haste ?? 0)))),
    slow: Math.max(def.slow ?? 0, it.slow ?? 0) || undefined,
    knockback: Math.max(def.knockback ?? 0, it.knockback ?? 0) || undefined,
    holy: def.holy || it.holy,
    pierce: it.pierce ? (def.pierce ?? 1) + it.pierce : def.pierce,
  };
}

export function effectiveStats(def: UnitDef, tier: number, slot: Slot, b: Balance, m: Modifiers = NO_MODS, u?: Pick<UnitInstance, 'kills'>, curse = 0): EffectiveStats {
  const mult = Math.pow(b.tierMultiplier, tier - 1);
  const bonus = slot === 'bench' ? undefined : def.zoneBonus[slot];
  const relicZone = slot === 'bench' ? undefined : m.zone[slot];
  const relicRole = slot === 'bench' ? undefined : m.role[def.role];
  const sum = (k: 'hp' | 'atk' | 'range') => (bonus?.[k] ?? 0) + (relicZone?.[k] ?? 0) + (relicRole?.[k] ?? 0);
  const maxHp = Math.round(def.hp * mult * (1 + sum('hp')));
  const odd = (def.curseAtk ?? 0) * curse + (def.killGrow ?? 0) * Math.min(KILL_GROW_CAP, u?.kills ?? 0);
  const atk = Math.round(def.atk * mult * (1 + sum('atk') + odd));
  const range = def.role === 'melee' ? b.meleeReach : def.range + sum('range');
  const active =
    slot !== 'bench' && (def.role !== 'melee' || slot === 'gate' || slot === 'courtyard');
  return { maxHp, atk, range, cooldown: def.cooldown, active };
}

export function slotCount(state: RunState, slot: Slot): number {
  return state.units.filter((u) => u.slot === slot).length;
}

export function slotCapacity(slot: Slot, b: Balance, m: Modifiers = NO_MODS): number {
  return slot === 'bench' ? b.benchSize : b.zoneCapacity[slot] + (m.capacity[slot] ?? 0);
}

/** Attack bonus (fraction) from support units (banners) standing in a zone. */
export function zoneAura(units: readonly UnitInstance[], slot: Slot, reg: Registry, m: Modifiers = NO_MODS): number {
  if (slot === 'bench') return 0;
  let a = 0;
  for (const u of units) {
    if (u.slot === 'bench' || !u.alive) continue;
    const d = reg.unit(u.def);
    if (u.slot !== slot && !d.auraAll) continue;
    if (d.role === 'support' && d.aura) a += d.aura * u.tier;
  }
  return a * (1 + m.auraBoost);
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
