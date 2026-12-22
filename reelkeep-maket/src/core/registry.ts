// Content registry: id → definition lookups plus a validator that checks every
// link in the content graph. If a symbol points at a missing unit, or a night
// spawns an enemy that does not exist, this reports it before the game runs.

import type { Content, EdictDef, EnemyDef, ItemDef, RelicDef, SymbolDef, UnitDef } from './types';
import { ZONES } from './types';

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
  if (errors.length) throw new Error('Invalid content:\n- ' + errors.join('\n- '));
  const symbols = new Map(content.symbols.map((s) => [s.id, s]));
  const units = new Map(content.units.map((u) => [u.id, u]));
  const enemies = new Map(content.enemies.map((e) => [e.id, e]));
  const relics = new Map(content.relics.map((r) => [r.id, r]));
  const edicts = new Map([...content.edicts, ...(content.assaultEdicts ?? [])].map((e) => [e.id, e]));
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
      if (seen.has(id)) errs.push(`duplicate ${kind} id "${id}"`);
      seen.add(id);
    }
    return seen;
  };
  const symbolIds = dup('symbol', c.symbols.map((s) => s.id));
  const unitIds = dup('unit', c.units.map((u) => u.id));
  const enemyIds = dup('enemy', c.enemies.map((e) => e.id));
  dup('night', c.nights.map((n) => n.id));

  for (const s of c.symbols) {
    if (s.kind === 'unit' && !s.unit) errs.push(`symbol "${s.id}" is kind unit but has no unit`);
    if (s.unit && !unitIds.has(s.unit)) errs.push(`symbol "${s.id}" → missing unit "${s.unit}"`);
    if (s.lineUnit && !unitIds.has(s.lineUnit)) errs.push(`symbol "${s.id}" → missing lineUnit "${s.lineUnit}"`);
    if (spriteKeys && !spriteKeys.has(s.sprite)) errs.push(`symbol "${s.id}" → missing sprite "${s.sprite}"`);
    if (s.price !== undefined && s.price <= 0) errs.push(`symbol "${s.id}" has a non-positive price`);
    if (s.kind === 'curse' && s.gildable) errs.push(`curse symbol "${s.id}" must not be gildable`);
  }
  if (!c.symbols.some((s) => s.price !== undefined)) errs.push('Blacksmith has nothing to sell (no symbol has a price)');
  for (const u of c.units) {
    if (u.hp <= 0 || u.cooldown <= 0) errs.push(`unit "${u.id}" needs hp > 0 and cooldown > 0`);
    if (u.role === 'splash' && !u.splash) errs.push(`unit "${u.id}" is splash but has no splash radius`);
    for (const z of Object.keys(u.zoneBonus)) {
      if (!(ZONES as readonly string[]).includes(z)) errs.push(`unit "${u.id}" bonus for unknown zone "${z}"`);
    }
    if (spriteKeys && !spriteKeys.has(u.sprite)) errs.push(`unit "${u.id}" → missing sprite "${u.sprite}"`);
  }
  for (const e of c.enemies) {
    if (e.hp <= 0 || e.speed <= 0 || e.cooldown <= 0) errs.push(`enemy "${e.id}" needs positive hp/speed/cooldown`);
    if (spriteKeys && !spriteKeys.has(e.sprite)) errs.push(`enemy "${e.id}" → missing sprite "${e.sprite}"`);
  }
  if (c.nights.length === 0) errs.push('no nights defined');
  for (const e of c.enemies) {
    if (e.summon && !enemyIds.has(e.summon.enemy)) errs.push(`enemy "${e.id}" summons missing enemy "${e.summon.enemy}"`);
    if (e.summon && e.summon.every <= 0) errs.push(`enemy "${e.id}" has bad summon timing`);
    if (e.frenzyBelow !== undefined && (e.frenzyBelow <= 0 || e.frenzyBelow >= 1)) errs.push(`enemy "${e.id}" frenzyBelow must be between 0 and 1`);
  }
  for (const n of [...c.nights, ...(c.finalNights ?? [])]) {
    if (n.groups.length === 0) errs.push(`night "${n.id}" has no spawn groups`);
    for (const g of n.groups) {
      if (!enemyIds.has(g.enemy)) errs.push(`night "${n.id}" → missing enemy "${g.enemy}"`);
      if (g.count <= 0 || g.every <= 0 || g.start < 0) errs.push(`night "${n.id}" group "${g.enemy}" has bad timing`);
    }
    if (n.alt && (!enemyIds.has(n.alt.with) || !n.groups.some((g) => g.enemy === n.alt!.boss))) errs.push(`night "${n.id}" has a bad alternate boss`);
    for (const p of n.assault?.posts ?? []) {
      if (!enemyIds.has(p.enemy)) errs.push(`night "${n.id}" fort → missing enemy "${p.enemy}"`);
      if (c.enemies.find((e) => e.id === p.enemy)?.boss) errs.push(`night "${n.id}" fort holds a boss`);
    }
    if (n.assault && !(n.assault.fortHp > 0)) errs.push(`night "${n.id}" fort needs a gate`);
  }
  dup('relic', c.relics.map((r) => r.id));
  dup('edict', [...c.edicts, ...(c.assaultEdicts ?? [])].map((e) => e.id));
  for (const r of c.relics) {
    if (spriteKeys && !spriteKeys.has(r.sprite)) errs.push(`relic "${r.id}" → missing sprite "${r.sprite}"`);
    if (!r.effects.length) errs.push(`relic "${r.id}" has no effects`);
    for (const e of r.effects) {
      if (e.type === 'symbolWeight' && !symbolIds.has(e.symbol)) errs.push(`relic "${r.id}" → missing symbol "${e.symbol}"`);
      if (e.type === 'zoneStat' && !(ZONES as readonly string[]).includes(e.zone)) errs.push(`relic "${r.id}" → unknown zone "${e.zone}"`);
      if (e.type === 'roleStat' && !c.units.some((u) => u.role === e.role)) errs.push(`relic "${r.id}" → no unit has role "${e.role}"`);
    }
  }
  for (const p of c.oddPairs ?? []) {
    for (const sym of p.symbols) if (!symbolIds.has(sym)) errs.push(`odd pair "${p.id}" → missing symbol "${sym}"`);
    for (const o of p.options) {
      if ('unit' in o && !c.units.some((u) => u.id === o.unit)) errs.push(`odd pair "${p.id}" → missing unit "${o.unit}"`);
      if ('relic' in o && !c.relics.some((r) => r.id === o.relic)) errs.push(`odd pair "${p.id}" → missing relic "${o.relic}"`);
    }
  }
  if (c.edicts.length === 0) errs.push('no edicts defined');
  for (const e of [...c.edicts, ...(c.assaultEdicts ?? [])]) {
    if (spriteKeys && !spriteKeys.has(e.sprite)) errs.push(`edict "${e.id}" → missing sprite "${e.sprite}"`);
    if (e.assault && !(c.assaultEdicts ?? []).some((a) => a.id === e.assault)) errs.push(`edict "${e.id}" → missing assault edict "${e.assault}"`);
  }
  const b = c.balance;
  for (const [sym, n] of Object.entries(b.startingPool)) {
    if (!symbolIds.has(sym)) errs.push(`startingPool → missing symbol "${sym}"`);
    if (n < 0) errs.push(`startingPool "${sym}" is negative`);
  }
  if (b.sellValue.length <= b.maxTier) errs.push('balance.sellValue needs an entry for every tier');
  const poolSize = Object.values(b.startingPool).reduce((a, n) => a + n, 0);
  if (poolSize < b.minPoolSize) errs.push(`startingPool has ${poolSize} symbols, below minPoolSize ${b.minPoolSize}`);
  if (b.coinPay.length !== 3) errs.push('balance.coinPay needs three tiers');
  dup('item', c.items.map((i) => i.id));
  for (const it of c.items) {
    if (!(it.price > 0)) errs.push(`item "${it.id}" needs a price`);
    if (spriteKeys && !spriteKeys.has(it.sprite)) errs.push(`item "${it.id}" → missing sprite "${it.sprite}"`);
  }
  if (c.items.length < c.balance.itemOffers) errs.push('fewer items than the Pazar stall shows');
  dup('ruler', (c.rulers ?? []).map((r) => r.id));
  const relicIds = new Set(c.relics.map((r) => r.id));
  for (const r of c.rulers ?? []) {
    if (r.core && !relicIds.has(r.core)) errs.push(`ruler "${r.id}" → missing relic "${r.core}"`);
    for (const sym of Object.keys(r.pool ?? {})) if (!symbolIds.has(sym)) errs.push(`ruler "${r.id}" → missing symbol "${sym}"`);
  }
  return errs;
}
