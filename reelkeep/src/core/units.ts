// Unit math: effective stats per tier and zone, slot occupancy, merging.

import type { Registry } from './registry';
import { withSynergy, type Synergy } from './synergy';
import { NO_MODS, type Modifiers } from './relics';
import type { Balance, ClassDef, ComboDef, GearPatch, RunState, Slot, TraitDef, UnitDef, UnitInstance, UnitRole } from './types';

/** Emdirme: the highest level; reaching it offers a class. */
export const MAX_LVL = 5;
/** hp and attack gained per level above 1 */
export const LVL_BONUS = 0.08;
/** Emdirme XP needed for each level (index = level - 1): each level asks a little more */
export const XP_AT = [0, 1, 3, 6, 10];

export function levelFor(xp: number): number {
  let l = 1;
  while (l < MAX_LVL && xp >= XP_AT[l]!) l++;
  return l;
}

/** a unit's XP (old saves and hand-made units carry only a level) */
export function xpOf(u: Pick<UnitInstance, 'xp' | 'lvl'>): number {
  return u.xp ?? XP_AT[Math.min(MAX_LVL, u.lvl ?? 1) - 1]!;
}

/** İz slots open with level: 1, then 2 at level 3, 3 at level 5. */
export function traitSlots(lvl: number): number {
  return lvl >= 5 ? 3 : lvl >= 3 ? 2 : 1;
}

export function traitDef(reg: Registry, id: string): TraitDef | undefined {
  return reg.content.traits?.find((t) => t.id === id);
}

export function comboDef(reg: Registry, id: string | undefined): ComboDef | undefined {
  return id ? reg.content.combos?.find((c) => c.id === id) : undefined;
}

/** The fused class two roles make (order does not matter). */
export function comboFor(reg: Registry, a: UnitRole, b: UnitRole): ComboDef | undefined {
  if (a === b) return undefined;
  return reg.content.combos?.find((c) => (c.roles[0] === a && c.roles[1] === b) || (c.roles[0] === b && c.roles[1] === a));
}

export function classDef(reg: Registry, id: string | undefined): ClassDef | undefined {
  return id ? reg.content.classes?.find((c) => c.id === id) : undefined;
}

/** Item, İz and class folded into one patch: what combat reads for lifesteal, thorns, ward, bounty… */
export function gearOf(reg: Registry, u: Pick<UnitInstance, 'def' | 'item' | 'traits' | 'cls' | 'combo'>): GearPatch | undefined {
  const role = reg.unit(u.def).role;
  const parts: { p: GearPatch; k: number }[] = [];
  if (u.item) {
    const it = reg.item(u.item);
    if (!it.roles || it.roles.includes(role)) parts.push({ p: it, k: 1 });
  }
  for (const t of u.traits ?? []) {
    const d = traitDef(reg, t.id);
    if (d) parts.push({ p: d, k: t.lv });
  }
  const c = classDef(reg, u.cls);
  if (c) parts.push({ p: c, k: 1 });
  const cb = comboDef(reg, u.combo);
  if (cb) parts.push({ p: cb, k: 1 });
  if (!parts.length) return undefined;
  const g: GearPatch = {};
  const add = (key: 'hp' | 'atk' | 'range' | 'haste' | 'slow' | 'knockback' | 'pierce' | 'lifesteal' | 'thorns' | 'bounty' | 'regen' | 'fury', v: number | undefined, k: number) => {
    if (v) g[key] = (g[key] ?? 0) + v * k;
  };
  for (const { p, k } of parts) {
    add('hp', p.hp, k); add('atk', p.atk, k); add('range', p.range, k); add('haste', p.haste, k);
    add('slow', p.slow, k); add('knockback', p.knockback, k); add('pierce', p.pierce, k);
    add('lifesteal', p.lifesteal, k); add('thorns', p.thorns, k); add('bounty', p.bounty, k);
    add('regen', p.regen, k); add('fury', p.fury, k);
    if (p.execute) g.execute = Math.max(g.execute ?? 0, p.execute);
    if (p.holy) g.holy = true;
    if (p.ward) g.ward = true;
  }
  if (g.slow) g.slow = Math.min(0.6, g.slow);
  return g;
}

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
export function wornDef(reg: Registry, u: Pick<UnitInstance, 'def' | 'item' | 'lvl' | 'traits' | 'cls' | 'combo'>, syn?: Synergy): UnitDef {
  const def = syn ? withSynergy(reg.unit(u.def), syn) : reg.unit(u.def);
  const lv = 1 + LVL_BONUS * (Math.min(MAX_LVL, u.lvl ?? 1) - 1);
  const it = gearOf(reg, u);
  const c = classDef(reg, u.cls);
  if (!it && lv === 1) return def;
  if (!it) return { ...def, hp: def.hp * lv, atk: def.atk * lv };
  return {
    ...def,
    hp: def.hp * lv * (1 + (it.hp ?? 0)),
    atk: def.atk * lv * (1 + (it.atk ?? 0)),
    range: def.range + (it.range ?? 0),
    cooldown: Math.max(4, Math.round(def.cooldown * (1 - (it.haste ?? 0)))),
    slow: Math.max(def.slow ?? 0, it.slow ?? 0) || undefined,
    knockback: Math.max(def.knockback ?? 0, it.knockback ?? 0) || undefined,
    holy: def.holy || it.holy,
    pierce: it.pierce ? (def.pierce ?? 1) + it.pierce : def.pierce,
    killGrow: (def.killGrow ?? 0) + (c?.killGrow ?? 0) || undefined,
    aura: def.aura && c?.auraMult ? def.aura * c.auraMult : def.aura,
    auraAll: def.auraAll || c?.auraAll,
  };
}

export function effectiveStats(def: UnitDef, tier: number, slot: Slot, b: Balance, m: Modifiers = NO_MODS, u?: Pick<UnitInstance, 'kills'>, curse = 0): EffectiveStats {
  const mult = Math.pow(b.tierMultiplier, tier - 1);
  const bonus = slot === 'bench' ? undefined : def.zoneBonus[slot];
  const relicZone = slot === 'bench' ? undefined : m.zone[slot];
  const relicRole = slot === 'bench' ? undefined : m.role[def.role];
  const sum = (k: 'hp' | 'atk' | 'range') => (bonus?.[k] ?? 0) + (relicZone?.[k] ?? 0) + (relicRole?.[k] ?? 0) + (slot === 'bench' ? 0 : m.all[k] ?? 0);
  const maxHp = Math.round(def.hp * mult * (1 + sum('hp')));
  const odd = ((def.curseAtk ?? 0) + (slot === 'bench' ? 0 : m.curseAtk)) * curse + (def.killGrow ?? 0) * Math.min(KILL_GROW_CAP, u?.kills ?? 0) + (slot === 'bench' ? 0 : m.starAtk * (tier - 1));
  const atk = Math.round(def.atk * mult * (1 + sum('atk') + odd));
  const range = def.role === 'melee' ? b.meleeReach : def.range + sum('range');
  const active =
    slot !== 'bench' && (def.role !== 'melee' || slot === 'gate' || slot === 'courtyard');
  return { maxHp, atk, range, cooldown: m.haste && slot !== 'bench' ? Math.max(4, Math.round(def.cooldown * (1 - m.haste))) : def.cooldown, active };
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
    const base = reg.unit(u.def);
    if (base.role !== 'support' || !base.aura) continue;
    const c = classDef(reg, u.cls);
    if (u.slot !== slot && !base.auraAll && !c?.auraAll) continue;
    a += base.aura * (c?.auraMult ?? 1) * u.tier;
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
