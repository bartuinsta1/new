// Hanedan (dynasty): meta-progression that outlives a single run.
// Pure functions over a plain JSON object; the render layer stores it in
// localStorage. A run only learns about the dynasty through RunOptions, which
// are part of the bug report, so replays stay exact.

import type { Content, RelicId, RunState } from './types';

export const DYNASTY_VERSION = 1;

export interface Dynasty {
  version: number;
  glory: number; // spendable Şan
  totalGlory: number;
  ruler: number; // how many rulers have sat on the throne
  runs: number;
  wins: number;
  bestNight: number;
  vault: RelicId[]; // relics the family owns; one can be taken as an heirloom
  treasury: number; // level: each gives +treasuryGold starting gold
  difficulty: Difficulty; // last chosen
}

/** What a new run starts with. Recorded in the bug report. */
export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTIES: Record<Difficulty, { name: string; hp: number; glory: number }> = {
  easy: { name: 'Kolay', hp: 0.8, glory: 0.5 },
  normal: { name: 'Normal', hp: 1, glory: 1 },
  hard: { name: 'Zor', hp: 1.25, glory: 1.5 },
};
export const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard'];

export interface RunOptions {
  difficulty?: Difficulty;
  heirloom?: RelicId;
  bonusGold?: number;
}

export const DYNASTY_RULES = {
  gloryPerNight: 1,
  gloryPerAct: 5, // bonus for each completed act (every 5 nights)
  gloryVictory: 10,
  gloryPerEndlessNight: 2,
  vaultBase: 8,
  vaultStep: 4,
  treasuryGold: 3,
  treasuryMax: 3,
  treasuryBase: 10,
  treasuryStep: 10,
  actLength: 5,
};

export function newDynasty(): Dynasty {
  return { version: DYNASTY_VERSION, glory: 0, totalGlory: 0, ruler: 1, runs: 0, wins: 0, bestNight: 0, vault: [], treasury: 0, difficulty: 'normal' };
}

/** Accept anything (old save, garbage) and return a valid dynasty. */
export function loadDynasty(raw: unknown, content: Content): Dynasty {
  const d = newDynasty();
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<Dynasty>;
  const num = (v: unknown, min = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= min ? Math.floor(v) : undefined);
  d.glory = num(r.glory) ?? 0;
  d.totalGlory = num(r.totalGlory) ?? d.glory;
  d.ruler = num(r.ruler, 1) ?? 1;
  d.runs = num(r.runs) ?? 0;
  d.wins = num(r.wins) ?? 0;
  d.bestNight = num(r.bestNight) ?? 0;
  d.treasury = Math.min(DYNASTY_RULES.treasuryMax, num(r.treasury) ?? 0);
  d.difficulty = r.difficulty && r.difficulty in DIFFICULTIES ? r.difficulty : 'normal';
  const known = new Set(content.relics.map((x) => x.id));
  d.vault = Array.isArray(r.vault) ? [...new Set(r.vault.filter((id): id is string => typeof id === 'string' && known.has(id)))] : [];
  return d;
}

/** Nights fully survived in this run. */
export function nightsSurvived(s: RunState): number {
  return Math.max(0, s.night - 1);
}

/** Total glory a run is worth so far (call again later and pay the difference). */
export function gloryFor(s: RunState, totalNights: number, difficulty: Difficulty = 'normal'): number {
  const R = DYNASTY_RULES;
  const survived = nightsSurvived(s);
  const campaign = Math.min(survived, totalNights);
  const endless = Math.max(0, survived - totalNights);
  const won = survived >= totalNights;
  const base = campaign * R.gloryPerNight + Math.floor(campaign / R.actLength) * R.gloryPerAct + (won ? R.gloryVictory : 0) + endless * R.gloryPerEndlessNight;
  return Math.floor(base * DIFFICULTIES[difficulty].glory);
}

/** Credit a finished (or paused-at-victory) run. `already` is glory credited earlier for the same run. */
export function recordRun(d: Dynasty, s: RunState, totalNights: number, already = 0, difficulty: Difficulty = 'normal'): { dynasty: Dynasty; earned: number } {
  const total = gloryFor(s, totalNights, difficulty);
  const earned = Math.max(0, total - already);
  const first = already === 0;
  const won = nightsSurvived(s) >= totalNights;
  return {
    earned,
    dynasty: {
      ...d,
      glory: d.glory + earned,
      totalGlory: d.totalGlory + earned,
      runs: d.runs + (first ? 1 : 0),
      wins: d.wins + (first && won ? 1 : 0),
      ruler: d.ruler + (first ? 1 : 0),
      bestNight: Math.max(d.bestNight, nightsSurvived(s)),
      vault: [...d.vault],
    },
  };
}

export function vaultCost(d: Dynasty): number {
  return DYNASTY_RULES.vaultBase + DYNASTY_RULES.vaultStep * d.vault.length;
}

/** Relics not yet in the vault, in content order: the next one unlocked is the first. */
export function lockedRelics(d: Dynasty, content: Content): RelicId[] {
  return content.relics.map((r) => r.id).filter((id) => !d.vault.includes(id));
}

export function unlockRelic(d: Dynasty, content: Content): Dynasty | string {
  const next = lockedRelics(d, content)[0];
  if (!next) return 'Hazinede açılacak rölik kalmadı.';
  const cost = vaultCost(d);
  if (d.glory < cost) return `Yetersiz şan (${cost} gerekli).`;
  return { ...d, glory: d.glory - cost, vault: [...d.vault, next] };
}

export function treasuryCost(d: Dynasty): number {
  return DYNASTY_RULES.treasuryBase + DYNASTY_RULES.treasuryStep * d.treasury;
}

export function upgradeTreasury(d: Dynasty): Dynasty | string {
  if (d.treasury >= DYNASTY_RULES.treasuryMax) return 'Hazine en üst seviyede.';
  const cost = treasuryCost(d);
  if (d.glory < cost) return `Yetersiz şan (${cost} gerekli).`;
  return { ...d, glory: d.glory - cost, treasury: d.treasury + 1 };
}

/** Options for the next run from the dynasty and the chosen heirloom. */
export function runOptions(d: Dynasty, heirloom?: RelicId): RunOptions {
  const o: RunOptions = {};
  if (heirloom && d.vault.includes(heirloom)) o.heirloom = heirloom;
  if (d.treasury) o.bonusGold = d.treasury * DYNASTY_RULES.treasuryGold;
  if (d.difficulty !== 'normal') o.difficulty = d.difficulty;
  return o;
}

const NAMES = ['Aldric', 'Berengar', 'Cedric', 'Edmund', 'Godfrey', 'Leofric', 'Osric', 'Roderic', 'Theobald', 'Wulfric'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** Flavor: "II. Berengar" style ruler title from the ruler count. */
export function rulerName(d: Dynasty): string {
  const i = d.ruler - 1;
  const name = NAMES[i % NAMES.length]!;
  const nth = Math.floor(i / NAMES.length);
  return `${ROMAN[nth] ?? nth + 1}. ${name}`;
}
