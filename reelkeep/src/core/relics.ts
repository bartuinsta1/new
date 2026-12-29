// Relics and Royal Edicts. Every relic effect is folded into ONE Modifiers
// object here; the rest of the game asks this object, never the relic list.
// Adding a relic = one data row in content.ts (and a sprite key).

import type { Registry } from './registry';
import type { Rng } from './rng';
import { ZONES, type RelicEffect, type RelicId, type RunState, type SymbolId, type UnitRole, type UnitStat, type ZoneId } from './types';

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
  /** every unit in the castle */
  all: StatBonus;
  freeSpins: number;
  skullGold: number;
  sealGift: { gold: number; kor: number } | null;
  streakCap: number;
  mergeGold: number;
  gambleSafe: boolean;
  calmRunes: boolean;
  dieThrows: number;
  itemDiscount: number;
  interestMax: number;
  stormSpins: number;
  nthStar: number;
  dawnKor: number;
  dawnHeal: number;
  benchXp: number;
  fallenGold: number;
  haste: number;
  killGold: number;
  dusk: { atk: number; seconds: number } | null;
  gateBrokenAtk: number;
  gateThorns: number;
  execute: number;
  nthHit: { n: number; mult: number } | null;
  phoenix: number;
  chill: number;
  vamp: Partial<Record<UnitRole, number>>;
  loneWolf: number;
  bossSlayer: number;
  starAtk: number;
  relicAtk: number;
  goldAtk: { per: number; max: number } | null;
  houseAtk: number;
}

export const NO_MODS: Modifiers = {
  symbolWeight: {}, zone: {}, role: {}, dawnGold: 0, spinDiscount: 0, sealMax: 0, gateHp: 0, kingHp: 0, curseWard: 0, capacity: {}, auraBoost: 0, nudges: 0, mirror: false, piggy: null, echoKor: false, sticky: false, curseAtk: 0,
  all: {}, freeSpins: 0, skullGold: 0, sealGift: null, streakCap: 0, mergeGold: 0, gambleSafe: false, calmRunes: false, dieThrows: 0, itemDiscount: 0, interestMax: 0,
  stormSpins: 0, nthStar: 0, dawnKor: 0, dawnHeal: 0, benchXp: 0, fallenGold: 0, haste: 0, killGold: 0, dusk: null, gateBrokenAtk: 0, gateThorns: 0, execute: 0, nthHit: null,
  phoenix: 0, chill: 0, vamp: {}, loneWolf: 0, bossSlayer: 0, starAtk: 0, relicAtk: 0, goldAtk: null, houseAtk: 0,
};

export function modifiers(relics: readonly RelicId[], reg: Registry, extra: readonly RelicEffect[] = []): Modifiers {
  const m: Modifiers = { ...NO_MODS, symbolWeight: {}, zone: {}, role: {}, capacity: {}, all: {}, vamp: {} };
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
        case 'allStat': add(m.all, e.stat, e.amount); break;
        case 'sealGift': m.sealGift = { gold: (m.sealGift?.gold ?? 0) + e.gold, kor: (m.sealGift?.kor ?? 0) + e.kor }; break;
        case 'gambleSafe': m.gambleSafe = true; break;
        case 'calmRunes': m.calmRunes = true; break;
        case 'nthStar': m.nthStar = m.nthStar ? Math.min(m.nthStar, e.n) : e.n; break;
        case 'killGold': m.killGold = m.killGold ? Math.min(m.killGold, e.every) : e.every; break;
        case 'duskAtk': m.dusk = { atk: (m.dusk?.atk ?? 0) + e.amount, seconds: Math.max(m.dusk?.seconds ?? 0, e.seconds) }; break;
        case 'execute': m.execute = Math.max(m.execute, e.below); break;
        case 'nthHit': m.nthHit = { n: e.n, mult: e.mult }; break;
        case 'phoenix': m.phoenix += e.count; break;
        case 'chillShots': m.chill = Math.max(m.chill, e.slow); break;
        case 'vamp': m.vamp[e.role] = (m.vamp[e.role] ?? 0) + e.amount; break;
        case 'goldAtk': m.goldAtk = { per: Math.min(m.goldAtk?.per ?? 99, e.per), max: Math.max(m.goldAtk?.max ?? 0, e.max) }; break;
        // the rest simply add up
        case 'freeSpins': case 'skullGold': case 'streakCap': case 'mergeGold': case 'dieThrows': case 'itemDiscount': case 'interestMax': case 'stormSpins':
        case 'dawnKor': case 'dawnHeal': case 'benchXp': case 'fallenGold': case 'haste': case 'gateBrokenAtk': case 'gateThorns': case 'loneWolf':
        case 'bossSlayer': case 'starAtk': case 'relicAtk': case 'houseAtk': m[e.type] += e.amount; break;
      }
    }
  }
  return m;
}

/** Fold in the relics whose strength depends on how the run stands right now (purse, houses, dusk, a broken gate). */
export function situational(m: Modifiers, s: RunState): Modifiers {
  let all = m.relicAtk * s.relics.length;
  if (m.goldAtk) all += Math.min(m.goldAtk.max, Math.floor(s.gold / m.goldAtk.per) * 0.01);
  if (m.houseAtk) all += m.houseAtk * s.houses.filter((h) => h > 0).length;
  if (s.phase === 'night') {
    if (m.dusk && s.tick < m.dusk.seconds * 10) all += m.dusk.atk;
    if (m.gateBrokenAtk && s.gateHp <= 0 && !s.assault) all += m.gateBrokenAtk;
  }
  if (all) m.all.atk = (m.all.atk ?? 0) + all;
  if (m.loneWolf) {
    for (const z of ZONES) if (s.units.filter((u) => u.slot === z).length === 1) { const bag = (m.zone[z] ??= {}); bag.atk = (bag.atk ?? 0) + m.loneWolf; }
  }
  return m;
}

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
