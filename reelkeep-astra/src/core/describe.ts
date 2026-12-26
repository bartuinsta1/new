// Plain-language descriptions of units, enemies, symbols and the coming night.
// Pure: the renderer shows these as tooltips, tests check them. Turkish copy.

import { TAGS } from './synergy';
import { XP_AT, xpOf } from './units';
import type { Game } from './game';
import type { EnemyId, NightDef, SymbolId, UnitInstance, UnitRole, ZoneId } from './types';
import { ZONES } from './types';
import { pct, T } from '../i18n/index';

export const ZONE_NAMES: Record<ZoneId, string> = { wall: T('Sur'), gate: T('Kapı'), courtyard: T('Avlu'), tower: T('Kule') };
const ROLE_NAMES: Record<UnitRole, string> = { melee: T('Yakın dövüş'), ranged: T('Menzilli'), healer: T('Şifacı'), splash: T('Alan hasarı'), support: T('Destek') };
const STAT_NAMES = { hp: T('can'), atk: T('saldırı'), range: T('menzil') } as const;

export interface Info {
  title: string;
  lines: string[];
  color?: 'gold' | 'red' | 'green';
}

/** "+30% saldırı" style text for a zone bonus. */
function bonusText(b: Partial<Record<'hp' | 'atk' | 'range', number>>): string {
  return (Object.entries(b) as ['hp' | 'atk' | 'range', number][])
    .map(([k, v]) => (k === 'range' ? `+${v} ${STAT_NAMES[k]}` : `+${pct(Math.round(v * 100))} ${STAT_NAMES[k]}`))
    .join(', ');
}

export function unitInfo(g: Game, u: UnitInstance): Info {
  const def = g.reg.unit(u.def);
  const st = g.unitStats(u);
  const lines: string[] = [];
  const cls = u.cls ? g.reg.content.classes?.find((c) => c.id === u.cls) : undefined;
  const lvl = u.lvl ?? 1;
  const next = XP_AT[lvl];
  lines.push(T('Sv.{0}{1}{2}', lvl, next !== undefined ? T(' ({0}/{1} XP)', xpOf(u), next) : T(' · en yüksek'), cls ? ` · ${cls.name} (${cls.tag})` : ''));
  lines.push(`${ROLE_NAMES[def.role]} · ${'★'.repeat(u.tier)}${def.hero ? T(' · kahraman') : ''}${def.tags ? ' · ' + [...new Set(def.tags)].map((t) => TAGS[t].name).join(', ') : ''}`);
  const perSec = (10 / st.cooldown).toFixed(1);
  const verb = def.role === 'healer' ? T('iyileştirme') : T('hasar');
  if (def.role === 'support') {
    lines.push(T('Can {0}/{1} · saldırmaz', Math.max(0, Math.round(u.hp)), st.maxHp));
    lines.push(T('Aynı bölgedeki birimlere +%{0} saldırı.', Math.round((def.aura ?? 0) * u.tier * (1 + g.mods().auraBoost) * 100)));
  } else lines.push(T('Can {0}/{1} · {2} {3} (sn\'de {4})', Math.max(0, Math.round(u.hp)), st.maxHp, verb, st.atk, perSec));
  if (def.role === 'ranged' || def.role === 'splash') lines.push(T('Menzil {0}{1}', st.range, def.splash ? T(' · alan {0}', def.splash) : ''));
  const bonuses = ZONES.filter((z) => def.zoneBonus[z]).map((z) => `${ZONE_NAMES[z]}: ${bonusText(def.zoneBonus[z]!)}`);
  if (bonuses.length) lines.push(T('Güçlü: {0}', bonuses.join(' · ')));
  if (def.role === 'melee') lines.push(T('Sadece kapıda ve avluda savaşır.'));
  if (def.upkeepKingDamage) lines.push(T('Her gece krala {0} hasar verir (lanet bedeli).', def.upkeepKingDamage));
  if (def.auraAll) lines.push(T('Etkisi her bölgeye ulaşır.'));
  if (def.killGrow && u.kills) lines.push(T('Öldürdüğü: {0} (+%{1} saldırı)', Math.min(10, u.kills), Math.round(def.killGrow * Math.min(10, u.kills) * 100)));
  if (u.vet) lines.push(T('Emektar: bu onun {0}. kralı.', u.vet + 1));
  if (def.quirk) lines.push(def.quirk);
  for (const t of u.traits ?? []) {
    const d = g.reg.content.traits?.find((x) => x.id === t.id);
    if (d) lines.push(T('İz: {0}{1}: {2}{3}', d.name, t.lv > 1 ? T(' II') : '', d.desc, t.lv > 1 ? T(' (iki kat)') : ''));
  }
  if (cls) lines.push(T('Sınıf: {0}', cls.desc));
  if (u.item) { const it = g.reg.item(u.item); lines.push(T('Eşya: {0}: {1}', it.name, it.desc)); }

  if (u.slot !== 'bench' && !st.active) lines.push(T('Burada savaşamaz!'));
  if (u.slot === 'bench') lines.push(T('Yedekte: savaşmaz.'));
  lines.push(T('Satış: {0} altın', (g.balance.sellValue[u.tier] ?? 0) + (u.item ? Math.floor(g.reg.item(u.item).price / 2) : 0)));
  return { title: def.name, lines, color: !u.alive ? 'red' : undefined };
}

export function enemyTraits(g: Game, id: EnemyId): string[] {
  const d = g.reg.enemy(id);
  const t: string[] = [];
  if (d.boss) t.push(T('BOSS'));
  if (d.siege) t.push(T('Kuşatma: muhafızları yok sayar, kapıya vurur.'));
  if (d.ranged) t.push(T('Menzilli: sur ve kule birimlerini uzaktan vurur.'));
  if (d.armor) t.push(T('Zırh {0}: her vuruştan {1} hasar düşer.', d.armor, d.armor));
  if (d.heal) t.push(T('Şifacı: yakındaki düşmanları {0} iyileştirir.', d.heal));
  if (d.aura) t.push(T('Zehir: kapı ve avludaki herkese {0} hasar.', d.aura));
  if (d.summon) t.push(T('Her {0} sn takviye {1} çağırır.', d.summon.every, g.reg.enemy(d.summon.enemy).name));
  if (d.frenzyBelow) t.push(T('Canı %{0} altına inince çılgına döner.', Math.round(d.frenzyBelow * 100)));
  if (d.lore) t.push(d.lore);
  return t;
}

export function enemyInfo(g: Game, id: EnemyId, hp?: number, maxHp?: number): Info {
  const d = g.reg.enemy(id);
  const lines = [
    T('{0} · saldırı {1} · hız {2}', hp !== undefined ? T('Can {0}/{1}', Math.max(0, Math.ceil(hp)), maxHp) : T('Can {0}', d.hp), d.atk, d.speed),
    T('Krala {0} hasar · ödül {1} altın', d.kingDamage, d.bounty),
    ...enemyTraits(g, id),
  ];
  return { title: d.name, lines, color: d.boss ? 'red' : undefined };
}

export function symbolInfo(g: Game, id: SymbolId): Info {
  const sym = g.reg.symbol(id);
  const b = g.balance;
  const count = g.state.pool[id] ?? 0;
  const gild = g.state.gilded[id] ?? 0;
  const lines: string[] = [];
  if (sym.kind === 'unit' && sym.unit) {
    const n = g.need(id);
    lines.push(T('{0}+ tane: {1} çağırır.', n, g.reg.unit(sym.unit).name));
    lines.push(T('{0}+ daha güçlü, {1}+ tane ★2. Rünler katlar.', n + 2, n + 4));
    if (id === 'crown') lines.push(T('{0}+ taç: Lanet Fırtınası ({1} bedava çevirme).', b.stormCrowns, b.stormSpins));
  } else if (sym.kind === 'gold') {
    lines.push(T('{0}+ tane: {1} altın ({2} / {3} / {4}+).', b.coinCount, b.coinPay.join(' / '), b.coinCount, b.coinCount + 2, b.coinCount + 4));
  } else {
    lines.push(T('Patlamaz. {0}+ tane: lanet, düşmanlar güçlenir.', b.skullCount));
    if (sym.lineUnit) lines.push(T('{0}+ tane: {1} uyanır.', b.winCount, g.reg.unit(sym.lineUnit).name));
  }
  lines.push(T('Çarkta {0} tane{1}.', count, gild ? T(' ({0} varaklı)', gild) : ''));
  return { title: sym.name, lines, color: sym.kind === 'curse' ? 'red' : sym.kind === 'gold' ? 'gold' : undefined };
}

export interface PreviewRow { enemy: EnemyId; count: number }

/** What comes tonight, biggest threat (boss) first, then by count. */
export function nightPreview(night: NightDef | undefined): PreviewRow[] {
  if (!night) return [];
  const m = new Map<EnemyId, number>();
  for (const p of night.assault?.posts ?? []) m.set(p.enemy, (m.get(p.enemy) ?? 0) + p.count);
  for (const gr of night.groups) m.set(gr.enemy, (m.get(gr.enemy) ?? 0) + gr.count);
  return [...m.entries()].map(([enemy, count]) => ({ enemy, count }));
}

/** Raiders seen on no earlier night of this run's road: tonight's lesson. */
export function newcomers(g: Game, nightIndex: number): Set<EnemyId> {
  const seen = new Set<EnemyId>();
  const nights = g.reg.content.nights;
  for (let i = 0; i < Math.min(nightIndex, nights.length); i++) {
    for (const gr of nights[i]!.groups) seen.add(gr.enemy);
    for (const p of nights[i]!.assault?.posts ?? []) seen.add(p.enemy);
  }
  const out = new Set<EnemyId>();
  for (const e of [...(nights[nightIndex]?.groups ?? []).map((g) => g.enemy), ...(nights[nightIndex]?.assault?.posts ?? []).map((p) => p.enemy)]) if (!seen.has(e) && e !== 'raider') out.add(e);
  return out;
}

export function sortPreview(g: Game, rows: PreviewRow[], fresh: Set<EnemyId> = new Set()): PreviewRow[] {
  return [...rows].sort((a, b) => Number(!!g.reg.enemy(b.enemy).boss) - Number(!!g.reg.enemy(a.enemy).boss)
    || Number(fresh.has(b.enemy)) - Number(fresh.has(a.enemy)) || b.count - a.count);
}
