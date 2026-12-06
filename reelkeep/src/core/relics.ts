// Relics and Royal Edicts. Every relic effect is folded into ONE Modifiers
// object here; the rest of the game asks this object, never the relic list.
// Adding a relic = one data row in content.ts (and a sprite key).

import type { Registry } from './registry';
import type { Rng } from './rng';
import type { RelicEffect, RelicId, SymbolId, UnitRole, UnitStat, ZoneId } from './types';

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
  nudges: number;
  mirror: boolean;
  piggy: { per: number; at: number; pay: number } | null;
  echoKor: boolean;
  sticky: boolean;
  curseAtk: number;
}

export const NO_MODS: Modifiers = {
  symbolWeight: {}, zone: {}, role: {}, dawnGold: 0, spinDiscount: 0, sealMax: 0, gateHp: 0, kingHp: 0, curseWard: 0, capacity: {}, auraBoost: 0, nudges: 0, mirror: false, piggy: null, echoKor: false, sticky: false, curseAtk: 0,
};

export function modifiers(relics: readonly RelicId[], reg: Registry, extra: readonly RelicEffect[] = []): Modifiers {
  const m: Modifiers = { ...NO_MODS, symbolWeight: {}, zone: {}, role: {}, capacity: {} };
  const add = (bag: StatBonus, stat: UnitStat, n: number) => (bag[stat] = (bag[stat] ?? 0) + n);
  for (const list of [...relics.map((id) => reg.relic(id).effects), extra]) {
    for (const e of list) {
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
        case 'nudges': m.nudges += e.amount; break;
        case 'mirrorReel': m.mirror = true; break;
        case 'piggyBank': m.piggy = { per: e.per, at: e.at, pay: e.pay }; break;
        case 'echoKor': m.echoKor = true; break;
        case 'stickyNudge': m.sticky = true; break;
        case 'curseAtk': m.curseAtk += e.amount; break;
      }
    }
  }
  return m;
}

/** Pick up to n distinct relics the player does not own yet. */
/**
 * Up to n relics the player does not own. `grade` picks the Hazine rarity:
 * 0 = common or rare, 1 = rare, 2 = legendary; short pools fill up from any rarity.
 */
export function rollRelicChoices(rng: Rng, reg: Registry, owned: readonly RelicId[], n: number, grade = 0): RelicId[] {
  const all = reg.content.relics.filter((r) => !r.odd && !r.building && !owned.includes(r.id));
  const want = (r: (typeof all)[number]) => {
    const rar = r.rarity ?? 'common';
    return grade === 2 ? rar === 'legendary' : grade === 1 ? rar === 'rare' : rar !== 'legendary';
  };
  const first = all.filter(want).map((r) => r.id);
  const rest = all.filter((r) => !want(r)).map((r) => r.id);
  const out: RelicId[] = [];
  while (out.length < n && first.length) out.push(first.splice(rng.int(first.length), 1)[0]!);
  while (out.length < n && rest.length) out.push(rest.splice(rng.int(rest.length), 1)[0]!);
  return out;
}

/** Up to n village buildings not yet built. */
export function rollBuildingChoices(rng: Rng, reg: Registry, built: readonly RelicId[], n: number): RelicId[] {
  const left = reg.content.relics.filter((r) => r.building && !built.includes(r.id)).map((r) => r.id);
  const out: RelicId[] = [];
  while (out.length < n && left.length) out.push(left.splice(rng.int(left.length), 1)[0]!);
  return out;
}

/** Max gate / king hp after relics. */
export const gateMax = (reg: Registry, m: Modifiers) => Math.round(reg.content.balance.gateHp * (1 + m.gateHp));
export const kingMax = (reg: Registry, m: Modifiers) => reg.content.balance.kingHp + m.kingHp;
