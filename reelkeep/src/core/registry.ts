// Content registry: id → definition lookups plus a validator that checks every
// link in the content graph. If a symbol points at a missing unit, or a night
// spawns an enemy that does not exist, this reports it before the game runs.

import type { Content, EdictDef, EnemyDef, ItemDef, RelicDef, SymbolDef, UnitDef } from './types';
import { ZONES } from './types';
import { T } from '../i18n/index';

export interface Registry {
  content: Content;
  symbol(id: string): SymbolDef;
  unit(id: string): UnitDef;
  enemy(id: string): EnemyDef;
  relic(id: string): RelicDef;
  edict(id: string): EdictDef;
  item(id: string): ItemDef;
}

export function createRegistry(content: Content): Registry {
  const errors = validateContent(content);
  if (errors.length) throw new Error(T('Invalid content:\n- ') + errors.join('\n- '));
  const symbols = new Map(content.symbols.map((s) => [s.id, s]));
  const units = new Map(content.units.map((u) => [u.id, u]));
  const enemies = new Map(content.enemies.map((e) => [e.id, e]));
  const relics = new Map(content.relics.map((r) => [r.id, r]));
  const edicts = new Map(content.edicts.map((e) => [e.id, e]));
  const items = new Map(content.items.map((i) => [i.id, i]));
  const get = <T>(m: Map<string, T>, kind: string, id: string): T => {
    const v = m.get(id);
    if (!v) throw new Error(`Unknown ${kind}: ${id}`);
    return v;
  };
  return {
    content,
    symbol: (id) => get(symbols, 'symbol', id),
    unit: (id) => get(units, 'unit', id),
    enemy: (id) => get(enemies, 'enemy', id),
    relic: (id) => get(relics, 'relic', id),
    edict: (id) => get(edicts, 'edict', id),
    item: (id) => get(items, 'item', id),
  };
}

/** Returns a list of human-readable problems; empty means the content graph is consistent. */
export function validateContent(c: Content, spriteKeys?: Set<string>): string[] {
  const errs: string[] = [];
  const dup = (kind: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) errs.push(T('duplicate {0} id "{1}"', kind, id));
      seen.add(id);
    }
    return seen;
  };
  const symbolIds = dup('symbol', c.symbols.map((s) => s.id));
  const unitIds = dup('unit', c.units.map((u) => u.id));
  const enemyIds = dup('enemy', c.enemies.map((e) => e.id));
  dup('night', c.nights.map((n) => n.id));

  for (const s of c.symbols) {
    if (s.kind === 'unit' && !s.unit) errs.push(T('symbol "{0}" is kind unit but has no unit', s.id));
    if (s.unit && !unitIds.has(s.unit)) errs.push(T('symbol "{0}" → missing unit "{1}"', s.id, s.unit));
    if (s.lineUnit && !unitIds.has(s.lineUnit)) errs.push(T('symbol "{0}" → missing lineUnit "{1}"', s.id, s.lineUnit));
    if (spriteKeys && !spriteKeys.has(s.sprite)) errs.push(T('symbol "{0}" → missing sprite "{1}"', s.id, s.sprite));
    if (s.price !== undefined && s.price <= 0) errs.push(T('symbol "{0}" has a non-positive price', s.id));
    if (s.kind === 'curse' && s.gildable) errs.push(T('curse symbol "{0}" must not be gildable', s.id));
  }
  if (!c.symbols.some((s) => s.price !== undefined)) errs.push(T('Blacksmith has nothing to sell (no symbol has a price)'));
  for (const u of c.units) {
    if (u.hp <= 0 || u.cooldown <= 0) errs.push(T('unit "{0}" needs hp > 0 and cooldown > 0', u.id));
    if (u.role === 'splash' && !u.splash) errs.push(T('unit "{0}" is splash but has no splash radius', u.id));
    for (const z of Object.keys(u.zoneBonus)) {
      if (!(ZONES as readonly string[]).includes(z)) errs.push(T('unit "{0}" bonus for unknown zone "{1}"', u.id, z));
    }
    if (spriteKeys && !spriteKeys.has(u.sprite)) errs.push(T('unit "{0}" → missing sprite "{1}"', u.id, u.sprite));
  }
  for (const e of c.enemies) {
    if (e.hp <= 0 || e.speed <= 0 || e.cooldown <= 0) errs.push(T('enemy "{0}" needs positive hp/speed/cooldown', e.id));
    if (spriteKeys && !spriteKeys.has(e.sprite)) errs.push(T('enemy "{0}" → missing sprite "{1}"', e.id, e.sprite));
  }
  if (c.nights.length === 0) errs.push(T('no nights defined'));
  for (const e of c.enemies) {
    if (e.summon && !enemyIds.has(e.summon.enemy)) errs.push(T('enemy "{0}" summons missing enemy "{1}"', e.id, e.summon.enemy));
    if (e.summon && e.summon.every <= 0) errs.push(T('enemy "{0}" has bad summon timing', e.id));
    if (e.frenzyBelow !== undefined && (e.frenzyBelow <= 0 || e.frenzyBelow >= 1)) errs.push(T('enemy "{0}" frenzyBelow must be between 0 and 1', e.id));
  }
  for (const n of [...c.nights, ...(c.finalNights ?? [])]) {
    if (n.groups.length === 0) errs.push(T('night "{0}" has no spawn groups', n.id));
    for (const g of n.groups) {
      if (!enemyIds.has(g.enemy)) errs.push(T('night "{0}" → missing enemy "{1}"', n.id, g.enemy));
      if (g.count <= 0 || g.every <= 0 || g.start < 0) errs.push(T('night "{0}" group "{1}" has bad timing', n.id, g.enemy));
    }
    for (const p of n.assault?.posts ?? []) {
      if (!enemyIds.has(p.enemy)) errs.push(T('night "{0}" fort → missing enemy "{1}"', n.id, p.enemy));
      if (c.enemies.find((e) => e.id === p.enemy)?.boss) errs.push(T('night "{0}" fort holds a boss', n.id));
    }
    if (n.assault && !(n.assault.fortHp > 0)) errs.push(T('night "{0}" fort needs a gate', n.id));
  }
  dup('relic', c.relics.map((r) => r.id));
  dup('edict', c.edicts.map((e) => e.id));
  for (const r of c.relics) {
    if (spriteKeys && !spriteKeys.has(r.sprite)) errs.push(T('relic "{0}" → missing sprite "{1}"', r.id, r.sprite));
    if (!r.effects.length) errs.push(T('relic "{0}" has no effects', r.id));
    for (const e of r.effects) {
      if (e.type === 'symbolWeight' && !symbolIds.has(e.symbol)) errs.push(T('relic "{0}" → missing symbol "{1}"', r.id, e.symbol));
      if (e.type === 'zoneStat' && !(ZONES as readonly string[]).includes(e.zone)) errs.push(T('relic "{0}" → unknown zone "{1}"', r.id, e.zone));
      if (e.type === 'roleStat' && !c.units.some((u) => u.role === e.role)) errs.push(T('relic "{0}" → no unit has role "{1}"', r.id, e.role));
    }
  }
  for (const p of c.oddPairs ?? []) {
    for (const sym of p.symbols) if (!symbolIds.has(sym)) errs.push(T('odd pair "{0}" → missing symbol "{1}"', p.id, sym));
    for (const o of p.options) {
      if ('unit' in o && !c.units.some((u) => u.id === o.unit)) errs.push(T('odd pair "{0}" → missing unit "{1}"', p.id, o.unit));
      if ('relic' in o && !c.relics.some((r) => r.id === o.relic)) errs.push(T('odd pair "{0}" → missing relic "{1}"', p.id, o.relic));
    }
  }
  if (c.edicts.length === 0) errs.push(T('no edicts defined'));
  for (const e of c.edicts) {
    if (spriteKeys && !spriteKeys.has(e.sprite)) errs.push(T('edict "{0}" → missing sprite "{1}"', e.id, e.sprite));
  }
  const b = c.balance;
  for (const [sym, n] of Object.entries(b.startingPool)) {
    if (!symbolIds.has(sym)) errs.push(T('startingPool → missing symbol "{0}"', sym));
    if (n < 0) errs.push(T('startingPool "{0}" is negative', sym));
  }
  if (b.sellValue.length <= b.maxTier) errs.push(T('balance.sellValue needs an entry for every tier'));
  const poolSize = Object.values(b.startingPool).reduce((a, n) => a + n, 0);
  if (poolSize < b.minPoolSize) errs.push(T('startingPool has {0} symbols, below minPoolSize {1}', poolSize, b.minPoolSize));
  if (b.coinPay.length !== 3) errs.push(T('balance.coinPay needs three tiers'));
  dup('item', c.items.map((i) => i.id));
  for (const it of c.items) {
    if (!(it.price > 0)) errs.push(T('item "{0}" needs a price', it.id));
    if (spriteKeys && !spriteKeys.has(it.sprite)) errs.push(T('item "{0}" → missing sprite "{1}"', it.id, it.sprite));
  }
  if (c.items.length < c.balance.itemOffers) errs.push(T('fewer items than the Pazar stall shows'));
  dup('ruler', (c.rulers ?? []).map((r) => r.id));
  const relicIds = new Set(c.relics.map((r) => r.id));
  for (const r of c.rulers ?? []) {
    if (r.core && !relicIds.has(r.core)) errs.push(T('ruler "{0}" → missing relic "{1}"', r.id, r.core));
    for (const sym of Object.keys(r.pool ?? {})) if (!symbolIds.has(sym)) errs.push(T('ruler "{0}" → missing symbol "{1}"', r.id, sym));
  }
  return errs;
}
