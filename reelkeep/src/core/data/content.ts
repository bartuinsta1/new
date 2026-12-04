// All game content in one place. Change numbers here, not in logic.
// Every id reference (symbol → unit, night → enemy, def → sprite) is checked
// by `validateContent` and by tests/registry.test.ts.

import type { Balance, Content, EnemyDef, NightDef, SymbolDef, UnitDef } from '../types';

export const SYMBOLS: SymbolDef[] = [
  { id: 'shield', name: 'Kalkan', kind: 'unit', unit: 'shieldbearer', price: 3, gildable: true, sprite: 'sym.shield' },
  { id: 'spear', name: 'Mızrak', kind: 'unit', unit: 'spearman', price: 3, gildable: true, sprite: 'sym.spear' },
  { id: 'bow', name: 'Yay', kind: 'unit', unit: 'archer', price: 3, gildable: true, sprite: 'sym.bow' },
  { id: 'sword', name: 'Kılıç', kind: 'unit', unit: 'knight', price: 5, gildable: true, sprite: 'sym.sword' },
  { id: 'cross', name: 'Haç', kind: 'unit', unit: 'priest', price: 5, gildable: true, sprite: 'sym.cross' },
  { id: 'potion', name: 'Şişe', kind: 'unit', unit: 'alchemist', price: 5, gildable: true, sprite: 'sym.potion' },
  { id: 'crown', name: 'Taç', kind: 'unit', unit: 'paladin', price: 14, gildable: true, sprite: 'sym.crown' },
  { id: 'skull', name: 'Kafatası', kind: 'curse', lineUnit: 'revenant', sprite: 'sym.skull' },
  { id: 'coin', name: 'Altın', kind: 'gold', price: 4, gildable: true, sprite: 'sym.coin' },
];

export const UNITS: UnitDef[] = [
  {
    id: 'shieldbearer', name: 'Kalkanlı', role: 'melee',
    hp: 70, atk: 4, range: 0, cooldown: 10,
    zoneBonus: { gate: { hp: 0.5 } }, sprite: 'unit.shieldbearer',
  },
  {
    id: 'spearman', name: 'Mızrakçı', role: 'melee',
    hp: 42, atk: 8, range: 0, cooldown: 8,
    zoneBonus: { gate: { atk: 0.3 } }, sprite: 'unit.spearman',
  },
  {
    id: 'archer', name: 'Okçu', role: 'ranged',
    hp: 22, atk: 6, range: 80, cooldown: 9,
    zoneBonus: { wall: { atk: 0.3 }, tower: { range: 40 } }, sprite: 'unit.archer',
  },
  {
    id: 'knight', name: 'Şövalye', role: 'melee',
    hp: 80, atk: 11, range: 0, cooldown: 9,
    zoneBonus: { gate: { atk: 0.2 }, courtyard: { hp: 0.3 } }, sprite: 'unit.knight',
  },
  {
    id: 'priest', name: 'Rahip', role: 'healer',
    hp: 26, atk: 5, range: 999, cooldown: 14,
    zoneBonus: { courtyard: { atk: 0.5 } }, sprite: 'unit.priest',
  },
  {
    id: 'alchemist', name: 'Simyacı', role: 'splash',
    hp: 22, atk: 6, range: 70, cooldown: 14, splash: 14,
    zoneBonus: { tower: { atk: 0.4 }, wall: { range: 10 } }, sprite: 'unit.alchemist',
  },
  {
    id: 'paladin', name: 'Kahraman Paladin', role: 'melee', hero: true,
    hp: 160, atk: 18, range: 0, cooldown: 8,
    zoneBonus: { gate: { hp: 0.3 } }, sprite: 'unit.paladin',
  },
  {
    id: 'revenant', name: 'Lanetli Şövalye', role: 'melee',
    hp: 110, atk: 16, range: 0, cooldown: 9, upkeepKingDamage: 1,
    zoneBonus: {}, sprite: 'unit.revenant',
  },
];

export const ENEMIES: EnemyDef[] = [
  { id: 'raider', name: 'Yağmacı', hp: 40, atk: 5, speed: 12, cooldown: 10, bounty: 1, kingDamage: 1, sprite: 'enemy.raider' },
  { id: 'runner', name: 'Akıncı', hp: 24, atk: 3, speed: 22, cooldown: 8, bounty: 1, kingDamage: 1, sprite: 'enemy.runner' },
  { id: 'brute', name: 'Zırhlı Kaba', hp: 140, atk: 9, speed: 7, cooldown: 14, bounty: 2, kingDamage: 2, sprite: 'enemy.brute' },
  { id: 'ram', name: 'Koçbaşı', hp: 260, atk: 28, speed: 5, cooldown: 20, bounty: 4, kingDamage: 5, siege: true, sprite: 'enemy.ram' },
  { id: 'baron', name: 'Yağmacı Baron', hp: 1800, atk: 26, speed: 6, cooldown: 12, bounty: 20, kingDamage: 10, boss: true, sprite: 'enemy.baron' },
];

export const NIGHTS: NightDef[] = [
  { id: 'n1', name: 'Birinci Gece', groups: [{ enemy: 'raider', count: 6, start: 2, every: 2.2 }] },
  {
    id: 'n2', name: 'İkinci Gece', groups: [
      { enemy: 'raider', count: 12, start: 1, every: 1.4 },
      { enemy: 'runner', count: 6, start: 5, every: 2 },
    ],
  },
  {
    id: 'n3', name: 'Üçüncü Gece', groups: [
      { enemy: 'raider', count: 14, start: 1, every: 1.2 },
      { enemy: 'runner', count: 6, start: 4, every: 1.8 },
      { enemy: 'brute', count: 4, start: 8, every: 4 },
    ],
  },
  {
    id: 'n4', name: 'Dördüncü Gece', groups: [
      { enemy: 'raider', count: 16, start: 1, every: 1.1 },
      { enemy: 'runner', count: 8, start: 3, every: 1.5 },
      { enemy: 'brute', count: 6, start: 6, every: 3 },
      { enemy: 'ram', count: 2, start: 12, every: 8 },
    ],
  },
  {
    id: 'n5', name: 'Kuşatma: Yağmacı Baron', groups: [
      { enemy: 'raider', count: 18, start: 1, every: 1.1 },
      { enemy: 'brute', count: 6, start: 5, every: 3.5 },
      { enemy: 'ram', count: 1, start: 20, every: 1 },
      { enemy: 'baron', count: 1, start: 12, every: 1 },
    ],
  },
];

export const BALANCE: Balance = {
  startGold: 14,
  spinBaseCost: 2,
  spinCostPerNight: 1,
  spinCostStepEvery: 2,
  nightRewardBase: 8,
  nightRewardPerNight: 2,
  kingHp: 20,
  gateHp: 200,
  gateRepairPerDay: 0.5,
  sealMax: 4,
  benchSize: 8,
  zoneCapacity: { wall: 5, gate: 3, courtyard: 3, tower: 2 },
  zoneX: { wall: 190, gate: 200, courtyard: 228, tower: 262 },
  kingX: 268,
  spawnX: 0,
  meleeReach: 10,
  tierMultiplier: 1.8,
  maxTier: 3,
  sellValue: [0, 1, 3, 9],
  coinGold: 1,
  coinLineGold: 10,
  curseHpPerStack: 0.05,
  clusterSize: 3,
  lineTier: 2,
  startingPool: { shield: 4, spear: 4, bow: 4, sword: 2, cross: 2, potion: 2, crown: 1, skull: 2, coin: 3 },
  forgeOffers: 3,
  forgeRemoveBase: 3,
  forgeRemoveStep: 1,
  forgeGildBase: 6,
  forgeGildStep: 2,
  gildWeight: 2,
  minPoolSize: 6,
};

export const DEFAULT_CONTENT: Content = {
  symbols: SYMBOLS,
  units: UNITS,
  enemies: ENEMIES,
  nights: NIGHTS,
  balance: BALANCE,
};
