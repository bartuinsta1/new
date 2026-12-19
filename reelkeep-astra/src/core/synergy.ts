// Synergy tags (TFT-like): every unit carries two tags. Two, four or six different
// kinds of unit of a tag standing in the castle (the bench does not count) switch on its bonus.
// Pure helpers: Game and combat fold the result into each unit's def.

import type { Registry } from './registry';
import type { UnitDef, UnitInstance } from './types';
import { pct, T } from '../i18n/index';

export type Tag = 'demir' | 'avci' | 'kutsal' | 'kusatma' | 'soylu' | 'halk' | 'lanetli';
export const TAG_ORDER: Tag[] = ['demir', 'avci', 'kutsal', 'kusatma', 'soylu', 'halk', 'lanetli'];
export const TAG_STEPS = [2, 4, 6] as const;

export const TAGS: Record<Tag, { name: string; color: string; steps: [string, string, string] }> = {
  demir: { name: T('Demir'), color: '#b8bccb', steps: [T('Demir birimler +%15 can'), T('+%35 can'), T('+%60 can, kapı %30 az hasar alır')] },
  avci: { name: T('Avcı'), color: '#7ad66a', steps: [T('Avcılar %15 hızlı vurur'), T('%30 hızlı'), T('%45 hızlı, atış bir düşmana daha işler')] },
  kutsal: { name: T('Kutsal'), color: '#fff2b0', steps: [T('İyileştirme +%25'), '+' + pct(50), T('+%75, düşen kutsal birim gecede bir kez dirilir')] },
  kusatma: { name: T('Kuşatma'), color: '#ff9a3a', steps: [T('Alan hasarı +%25'), '+' + pct(50), T('+%70, patlamalar %50 geniş')] },
  soylu: { name: T('Soylu'), color: '#f2c84b', steps: [T('Soylular +%10 can ve saldırı'), '+' + pct(20), '+' + pct(35)] },
  halk: { name: T('Halk'), color: '#d9a27a', steps: [T('Çevirme 1 altın ucuz'), T('Şafakta +2 altın vergi'), T('Herkes +%15 saldırı')] },
  lanetli: { name: T('Lanetli'), color: '#b06aff', steps: [T('Lanetliler lanet başına +%3 saldırı'), '+' + pct(5), T('+%8, lanet düşmanları güçlendirmez')] },
};

export type Synergy = Record<Tag, number>;
export const NO_SYNERGY: Synergy = { demir: 0, avci: 0, kutsal: 0, kusatma: 0, soylu: 0, halk: 0, lanetli: 0 };

/** How many different units of each tag stand in the castle (the militia counts Halk twice). */
export function tagCounts(units: readonly UnitInstance[], reg: Registry): Synergy {
  const c: Synergy = { ...NO_SYNERGY };
  const seen = new Set<string>();
  for (const u of units) {
    // each kind of unit counts once, like a set to collect: five spearmen are one spearman
    if (u.slot === 'bench' || seen.has(u.def)) continue;
    seen.add(u.def);
    for (const t of reg.unit(u.def).tags ?? []) c[t]++;
  }
  return c;
}

/** Bonus level 0-3 for a tag count. */
export const levelOf = (n: number) => (n >= 6 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0);

export function synergy(units: readonly UnitInstance[], reg: Registry): Synergy {
  const c = tagCounts(units, reg);
  const lv = { ...NO_SYNERGY };
  for (const t of TAG_ORDER) lv[t] = levelOf(c[t]);
  return lv;
}

/** Fold the active bonuses into one unit's def. */
export function withSynergy(def: UnitDef, lv: Synergy): UnitDef {
  const has = (t: Tag) => (def.tags ?? []).includes(t) && lv[t] > 0;
  let hp = def.hp, atk = def.atk, cooldown = def.cooldown, splash = def.splash, pierce = def.pierce, curseAtk = def.curseAtk;
  if (has('demir')) hp *= 1 + [0, 0.15, 0.35, 0.6][lv.demir]!;
  if (has('avci')) {
    cooldown = Math.max(4, Math.round(cooldown * (1 - [0, 0.15, 0.3, 0.45][lv.avci]!)));
    if (lv.avci >= 3 && def.role === 'ranged') pierce = (pierce ?? 1) + 1;
  }
  if (has('kutsal') && def.role === 'healer') atk *= 1 + [0, 0.25, 0.5, 0.75][lv.kutsal]!;
  if (has('kusatma') && def.role === 'splash') {
    atk *= 1 + [0, 0.25, 0.5, 0.7][lv.kusatma]!;
    if (lv.kusatma >= 3 && splash) splash = Math.round(splash * 1.5);
  }
  if (has('soylu')) { const k = 1 + [0, 0.1, 0.2, 0.35][lv.soylu]!; hp *= k; atk *= k; }
  if (has('lanetli')) curseAtk = (curseAtk ?? 0) + [0, 0.03, 0.05, 0.08][lv.lanetli]!;
  if (lv.halk >= 3) atk *= 1.15;
  if (hp === def.hp && atk === def.atk && cooldown === def.cooldown && splash === def.splash && pierce === def.pierce && curseAtk === def.curseAtk) return def;
  return { ...def, hp, atk, cooldown, splash, pierce, curseAtk };
}
