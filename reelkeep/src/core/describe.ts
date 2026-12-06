// Plain-language descriptions of units, enemies, symbols and the coming night.
// Pure: the renderer shows these as tooltips, tests check them. Turkish copy.

import { TAGS } from './synergy';
import { XP_AT, xpOf } from './units';
import type { Game } from './game';
import type { EnemyId, NightDef, SymbolId, UnitInstance, UnitRole, ZoneId } from './types';
import { ZONES } from './types';

export const ZONE_NAMES: Record<ZoneId, string> = { wall: 'Sur', gate: 'Kapı', courtyard: 'Avlu', tower: 'Kule' };
const ROLE_NAMES: Record<UnitRole, string> = { melee: 'Yakın dövüş', ranged: 'Menzilli', healer: 'Şifacı', splash: 'Alan hasarı', support: 'Destek' };
const STAT_NAMES = { hp: 'can', atk: 'saldırı', range: 'menzil' } as const;

export interface Info {
  title: string;
  lines: string[];
  color?: 'gold' | 'red' | 'green';
}

/** "+30% saldırı" style text for a zone bonus. */
function bonusText(b: Partial<Record<'hp' | 'atk' | 'range', number>>): string {
  return (Object.entries(b) as ['hp' | 'atk' | 'range', number][])
    .map(([k, v]) => (k === 'range' ? `+${v} ${STAT_NAMES[k]}` : `+%${Math.round(v * 100)} ${STAT_NAMES[k]}`))
    .join(', ');
}

export function unitInfo(g: Game, u: UnitInstance): Info {
  const def = g.reg.unit(u.def);
  const st = g.unitStats(u);
  const lines: string[] = [];
  const cls = u.cls ? g.reg.content.classes?.find((c) => c.id === u.cls) : undefined;
  const lvl = u.lvl ?? 1;
  const next = XP_AT[lvl];
  lines.push(`Sv.${lvl}${next !== undefined ? ` (${xpOf(u)}/${next} XP)` : ' · en yüksek'}${cls ? ` · ${cls.name} (${cls.tag})` : ''}`);
  lines.push(`${ROLE_NAMES[def.role]} · ${'★'.repeat(u.tier)}${def.hero ? ' · kahraman' : ''}${def.tags ? ' · ' + [...new Set(def.tags)].map((t) => TAGS[t].name).join(', ') : ''}`);
  const perSec = (10 / st.cooldown).toFixed(1);
  const verb = def.role === 'healer' ? 'iyileştirme' : 'hasar';
  if (def.role === 'support') {
    lines.push(`Can ${Math.max(0, Math.round(u.hp))}/${st.maxHp} · saldırmaz`);
    lines.push(`Aynı bölgedeki birimlere +%${Math.round((def.aura ?? 0) * u.tier * (1 + g.mods().auraBoost) * 100)} saldırı.`);
  } else lines.push(`Can ${Math.max(0, Math.round(u.hp))}/${st.maxHp} · ${verb} ${st.atk} (sn'de ${perSec})`);
  if (def.role === 'ranged' || def.role === 'splash') lines.push(`Menzil ${st.range}${def.splash ? ` · alan ${def.splash}` : ''}`);
  const bonuses = ZONES.filter((z) => def.zoneBonus[z]).map((z) => `${ZONE_NAMES[z]}: ${bonusText(def.zoneBonus[z]!)}`);
  if (bonuses.length) lines.push(`Güçlü: ${bonuses.join(' · ')}`);
  if (def.role === 'melee') lines.push('Sadece kapıda ve avluda savaşır.');
  if (def.upkeepKingDamage) lines.push(`Her gece krala ${def.upkeepKingDamage} hasar verir (lanet bedeli).`);
  if (def.auraAll) lines.push('Etkisi her bölgeye ulaşır.');
  if (def.killGrow && u.kills) lines.push(`Öldürdüğü: ${Math.min(10, u.kills)} (+%${Math.round(def.killGrow * Math.min(10, u.kills) * 100)} saldırı)`);
  if (def.quirk) lines.push(def.quirk);
  for (const t of u.traits ?? []) {
    const d = g.reg.content.traits?.find((x) => x.id === t.id);
    if (d) lines.push(`İz: ${d.name}${t.lv > 1 ? ' II' : ''}: ${d.desc}${t.lv > 1 ? ' (iki kat)' : ''}`);
  }
  if (cls) lines.push(`Sınıf: ${cls.desc}`);
  if (u.item) { const it = g.reg.item(u.item); lines.push(`Eşya: ${it.name}: ${it.desc}`); }

  if (u.slot !== 'bench' && !st.active) lines.push('Burada savaşamaz!');
  if (u.slot === 'bench') lines.push('Yedekte: savaşmaz.');
  lines.push(`Satış: ${(g.balance.sellValue[u.tier] ?? 0) + (u.item ? Math.floor(g.reg.item(u.item).price / 2) : 0)} altın`);
  return { title: def.name, lines, color: !u.alive ? 'red' : undefined };
}

export function enemyTraits(g: Game, id: EnemyId): string[] {
  const d = g.reg.enemy(id);
  const t: string[] = [];
  if (d.boss) t.push('BOSS');
  if (d.siege) t.push('Kuşatma: muhafızları yok sayar, kapıya vurur.');
  if (d.ranged) t.push('Menzilli: sur ve kule birimlerini uzaktan vurur.');
  if (d.armor) t.push(`Zırh ${d.armor}: her vuruştan ${d.armor} hasar düşer.`);
  if (d.heal) t.push(`Şifacı: yakındaki düşmanları ${d.heal} iyileştirir.`);
  if (d.aura) t.push(`Zehir: kapı ve avludaki herkese ${d.aura} hasar.`);
  if (d.summon) t.push(`Her ${d.summon.every} sn takviye ${g.reg.enemy(d.summon.enemy).name} çağırır.`);
  if (d.frenzyBelow) t.push(`Canı %${Math.round(d.frenzyBelow * 100)} altına inince çılgına döner.`);
  if (d.lore) t.push(d.lore);
  return t;
}

export function enemyInfo(g: Game, id: EnemyId, hp?: number, maxHp?: number): Info {
  const d = g.reg.enemy(id);
  const lines = [
    `${hp !== undefined ? `Can ${Math.max(0, Math.ceil(hp))}/${maxHp}` : `Can ${d.hp}`} · saldırı ${d.atk} · hız ${d.speed}`,
    `Krala ${d.kingDamage} hasar · ödül ${d.bounty} altın`,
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
    lines.push(`${n}+ tane: ${g.reg.unit(sym.unit).name} çağırır.`);
    lines.push(`${n + 2}+ daha güçlü, ${n + 4}+ tane ★2. Rünler katlar.`);
    if (id === 'crown') lines.push(`${b.stormCrowns}+ taç: Lanet Fırtınası (${b.stormSpins} bedava çevirme).`);
  } else if (sym.kind === 'gold') {
    lines.push(`${b.coinCount}+ tane: ${b.coinPay.join(' / ')} altın (${b.coinCount} / ${b.coinCount + 2} / ${b.coinCount + 4}+).`);
  } else {
    lines.push(`Patlamaz. ${b.skullCount}+ tane: lanet, düşmanlar güçlenir.`);
    if (sym.lineUnit) lines.push(`${b.winCount}+ tane: ${g.reg.unit(sym.lineUnit).name} uyanır.`);
  }
  lines.push(`Çarkta ${count} tane${gild ? ` (${gild} varaklı)` : ''}.`);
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
