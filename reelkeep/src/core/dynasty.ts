// Hanedan (dynasty): meta-progression that outlives a single run.
// Pure functions over a plain JSON object; the render layer stores it in
// localStorage. A run only learns about the dynasty through RunOptions, which
// are part of the bug report, so replays stay exact.

import type { Content, RelicId, RulerDef, RunState, SymbolId, UnitId } from './types';
import { T } from '../i18n/index';

export const DYNASTY_VERSION = 1;

/** Vasiyet: what one king leaves to the next. Applied once, when the heir's run starts. */
export interface Legacy {
  /** Emektar: a soldier that outlived its king */
  unit?: { def: UnitId; lvl: number; trait?: { id: string; lv: number }; vet: number };
  relic?: RelicId;
  gold?: number;
  kor?: number;
  /** Öç: the night the king fell; the heir fights it with the ancestors behind them */
  revenge?: number;
}

/** Özel Sefer: the player's own rules. Such a run earns no glory and leaves no testament. */
export interface CustomRules { enemyHp: number; enemyAtk: number; gold: number; king: number; relics: number }
export const CUSTOM_DEFAULT: CustomRules = { enemyHp: 1, enemyAtk: 1, gold: 0, king: 0, relics: 0 };
export const CUSTOM_LIMITS: Record<keyof CustomRules, { min: number; max: number; step: number }> = {
  enemyHp: { min: 0.5, max: 3, step: 0.25 },
  enemyAtk: { min: 0.5, max: 3, step: 0.25 },
  gold: { min: -5, max: 60, step: 5 },
  king: { min: -8, max: 20, step: 2 },
  relics: { min: 0, max: 5, step: 1 },
};
/** Any stored value → rules inside the limits. */
export function loadCustom(raw: unknown): CustomRules {
  const out = { ...CUSTOM_DEFAULT };
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  for (const k of Object.keys(out) as (keyof CustomRules)[]) {
    const v = r[k], l = CUSTOM_LIMITS[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.max(l.min, Math.min(l.max, v));
  }
  return out;
}

export interface Dynasty {
  /** the last king's testament, waiting for the next run */
  legacy: Legacy | null;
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
  /** Kader Zarı: six faces, handed from ruler to heir. */
  die: SymbolId[];
  /** the ruler picked for the next run (RulerDef id) */
  pick: string;
  /** chains of the pact broken: one per won run, five opens the final */
  chains: number;
  /** the next run marches on the Lord of the Reel (needs five chains) */
  final: boolean;
  /** rulers who slew the Lord (each opens its own epilogue card) */
  slainBy: string[];
  /** times the Lord fell: each fall ends the story and binds the pact again, harder (Kâbus) */
  cycle: number;
  /** Kâbus ladder: highest step opened (0..LADDER.length) and the step picked for the next run */
  ladder: number;
  ladderPick: number;
}

/**
 * The Kâbus ladder: ten steps past Kâbus, each adding one curse on top of the
 * ones below it. A won run on the highest open step opens the next.
 */
export const LADDER: { name: string; desc: string }[] = [
  { name: T('Kalın Deri'), desc: T('Düşman canı +%10.') },
  { name: T('Yoksul Hazine'), desc: T('3 altın eksik başlarsın.') },
  { name: T('Keskin Kılıç'), desc: T('Düşman saldırısı +%10.') },
  { name: T('Dev Efendiler'), desc: T('Bossların canı +%25.') },
  { name: T('Pahalı Pazar'), desc: T('Pazar eşyaları %25 daha pahalı.') },
  { name: T('Yorgun Kral'), desc: T('Kralın canı 2 eksik.') },
  { name: T('Çürük Kapı'), desc: T('Kapının canı %20 eksik.') },
  { name: T('Kalabalık Gece'), desc: T('Her düşman bölüğüne bir asker daha katılır.') },
  { name: T('Kara Büyü'), desc: T('Düşman canı +%15 daha.') },
  { name: T('Çarkın Gazabı'), desc: T('Düşman saldırısı +%15, kralın canı 2 eksik daha.') },
];

/** The combined effect of ladder steps 1..level. */
export function ladderMods(level: number) {
  const on = (k: number) => level >= k;
  return {
    hp: (on(1) ? 1.1 : 1) * (on(9) ? 1.15 : 1),
    atk: (on(3) ? 1.1 : 1) * (on(10) ? 1.15 : 1),
    boss: on(4) ? 1.25 : 1,
    gold: on(2) ? -3 : 0,
    price: on(5) ? 1.25 : 1,
    king: (on(6) ? -2 : 0) + (on(10) ? -2 : 0),
    gate: on(7) ? 0.8 : 1,
    extra: on(8) ? 1 : 0,
    glory: 1 + 0.1 * level,
  };
}

export const PACT_CHAINS = 5;

/** The first ruler's die: mostly humble faces, one crown, one skull. */
export const DEFAULT_DIE: SymbolId[] = ['coin', 'coin', 'shield', 'spear', 'skull', 'crown'];
export const DIE_FACES = 6;

/** What a new run starts with. Recorded in the bug report. */
export type Difficulty = 'easy' | 'normal' | 'hard' | 'nightmare';
export const DIFFICULTIES: Record<Difficulty, { name: string; hp: number; atk: number; glory: number }> = {
  easy: { name: T('Kolay'), hp: 0.8, atk: 0.8, glory: 0.5 },
  normal: { name: T('Normal'), hp: 1, atk: 1, glory: 1 },
  hard: { name: T('Zor'), hp: 1.2, atk: 1.2, glory: 1.5 },
  nightmare: { name: T('Kâbus'), hp: 1.45, atk: 1.35, glory: 2 },
};
export const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard', 'nightmare'];

/** Difficulties this dynasty may choose: Kâbus opens once the Lord has fallen. */
export function difficultiesOpen(d: Pick<Dynasty, 'cycle'>): Difficulty[] {
  return DIFFICULTY_ORDER.filter((k) => k !== 'nightmare' || d.cycle > 0);
}

export interface RunOptions {
  difficulty?: Difficulty;
  heirloom?: RelicId;
  bonusGold?: number;
  /** The die this ruler inherited (default DEFAULT_DIE). */
  die?: SymbolId[];
  /** the ruler on the throne (RulerDef id; default berengar) */
  ruler?: string;
  /** the final run: a fourth act against the Lord of the Reel */
  final?: boolean;
  /** the first run: rigged opening spins for the tutorial */
  tutorial?: boolean;
  /** demo build: the run is the first act only (no final, no endless) */
  demo?: boolean;
  /** Kâbus ladder step (1..10), only on Kâbus */
  ladder?: number;
  /** a shared seeded run ('d:2026-12-17' daily, 'w:2026-51' weekly): no dynasty perks, same for everyone */
  seeded?: string;
  /** what the last king left (Vasiyet) */
  legacy?: Legacy;
  /** Özel Sefer: the player's own rules */
  custom?: CustomRules;
}

export const DYNASTY_RULES = {
  gloryPerNight: 1,
  gloryPerAct: 5, // bonus for each completed act (every 5 nights)
  gloryVictory: 10,
  gloryPerEndlessNight: 2,
  vaultBase: 8,
  vaultStep: 4,
  /** with this many relics the price has to stop climbing */
  vaultMax: 24,
  gloryRevenge: 5,
  treasuryGold: 3,
  treasuryMax: 3,
  treasuryBase: 10,
  treasuryStep: 10,
  actLength: 5,
};

export function newDynasty(): Dynasty {
  return { version: DYNASTY_VERSION, glory: 0, totalGlory: 0, ruler: 1, runs: 0, wins: 0, bestNight: 0, vault: [], treasury: 0, difficulty: 'normal', die: [...DEFAULT_DIE], pick: 'berengar', chains: 0, final: false, slainBy: [], cycle: 0, ladder: 0, ladderPick: 0, legacy: null };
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
  d.cycle = num(r.cycle) ?? 0;
  d.ladder = Math.min(LADDER.length, num(r.ladder) ?? 0);
  d.ladderPick = Math.min(d.ladder, num(r.ladderPick) ?? 0);
  d.difficulty = r.difficulty && r.difficulty in DIFFICULTIES && difficultiesOpen(d).includes(r.difficulty) ? r.difficulty : 'normal';
  const syms = new Set(content.symbols.map((x) => x.id));
  if (Array.isArray(r.die) && r.die.length === DIE_FACES && r.die.every((f) => typeof f === 'string' && syms.has(f))) d.die = [...r.die];
  d.chains = Math.min(PACT_CHAINS, num(r.chains) ?? 0);
  d.final = r.final === true && d.chains >= PACT_CHAINS;
  const rulerIds = new Set((content.rulers ?? []).map((x) => x.id));
  d.slainBy = Array.isArray(r.slainBy) ? [...new Set(r.slainBy.filter((id): id is string => typeof id === 'string' && rulerIds.has(id)))] : [];
  if (typeof r.pick === 'string' && content.rulers?.some((x) => x.id === r.pick)) d.pick = r.pick;
  if (!rulerOpen(d, content.rulers?.find((x) => x.id === d.pick))) d.pick = 'berengar';
  const known = new Set(vaultRelics(content).map((x) => x.id));
  d.legacy = loadLegacy(r.legacy, content);
  d.vault = Array.isArray(r.vault) ? [...new Set(r.vault.filter((id): id is string => typeof id === 'string' && known.has(id)))] : [];
  return d;
}

function loadLegacy(raw: unknown, content: Content): Legacy | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Legacy;
  const int = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 1 ? Math.min(max, Math.floor(v)) : undefined);
  const out: Legacy = {};
  if (int(r.gold, 99)) out.gold = int(r.gold, 99)!;
  if (int(r.kor, 20)) out.kor = int(r.kor, 20)!;
  if (int(r.revenge, 99)) out.revenge = int(r.revenge, 99)!;
  if (typeof r.relic === 'string' && content.relics.some((x) => x.id === r.relic)) out.relic = r.relic;
  if (r.unit && typeof r.unit === 'object' && content.units.some((u) => u.id === r.unit!.def)) {
    const t = r.unit.trait;
    out.unit = { def: r.unit.def, lvl: int(r.unit.lvl, 5) ?? 1, vet: int(r.unit.vet, 99) ?? 1, ...(t && content.traits?.some((q) => q.id === t.id) ? { trait: { id: t.id, lv: int(t.lv, 2) ?? 1 } } : {}) };
  }
  return Object.keys(out).length ? out : null;
}

/** Nights fully survived in this run. */
export function nightsSurvived(s: RunState): number {
  return Math.max(0, s.night - 1);
}

/** Total glory a run is worth so far (call again later and pay the difference). */
export function gloryFor(s: RunState, totalNights: number, difficulty: Difficulty = 'normal', ladder = 0): number {
  const R = DYNASTY_RULES;
  const survived = nightsSurvived(s);
  const campaign = Math.min(survived, totalNights);
  const endless = Math.max(0, survived - totalNights);
  const won = survived >= totalNights;
  const base = campaign * R.gloryPerNight + Math.floor(campaign / R.actLength) * R.gloryPerAct + (won ? R.gloryVictory : 0) + endless * R.gloryPerEndlessNight + (s.avenged ? R.gloryRevenge : 0);
  return Math.floor(base * DIFFICULTIES[difficulty].glory * ladderMods(ladder).glory);
}

/** Credit a finished (or paused-at-victory) run. `already` is glory credited earlier for the same run. */
export function recordRun(d: Dynasty, s: RunState, totalNights: number, already = 0, difficulty: Difficulty = 'normal', ruler?: string, ladder = 0): { dynasty: Dynasty; earned: number } {
  const total = gloryFor(s, totalNights, difficulty, ladder);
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
      die: [...d.die],
      // a won run breaks one chain of the pact; slaying the Lord is remembered per ruler
      // slaying the Lord ends the story: the pact binds again with all its chains, and Kâbus begins
      chains: s.lordSlain && first ? 0 : first && won ? Math.min(PACT_CHAINS, d.chains + 1) : d.chains,
      final: s.lordSlain ? false : d.final,
      cycle: s.lordSlain && first ? d.cycle + 1 : d.cycle,
      difficulty: s.lordSlain && first ? 'nightmare' : d.difficulty,
      // a won Kâbus run on the highest open step opens the next one
      ladder: first && won && difficulty === 'nightmare' && ladder >= d.ladder ? Math.min(LADDER.length, d.ladder + 1) : d.ladder,
      ladderPick: d.ladderPick,
      slainBy: s.lordSlain && ruler && !d.slainBy.includes(ruler) ? [...d.slainBy, ruler] : [...d.slainBy],
    },
  };
}

export function vaultCost(d: Dynasty): number {
  return Math.min(DYNASTY_RULES.vaultMax, DYNASTY_RULES.vaultBase + DYNASTY_RULES.vaultStep * d.vault.length);
}

/** What the family vault can hold: every relic, but no village building. */
export const vaultRelics = (content: Content) => content.relics.filter((r) => !r.building);

/** Relics not yet in the vault, in content order: the next one unlocked is the first. */
export function lockedRelics(d: Dynasty, content: Content): RelicId[] {
  return vaultRelics(content).map((r) => r.id).filter((id) => !d.vault.includes(id));
}

export function unlockRelic(d: Dynasty, content: Content): Dynasty | string {
  const next = lockedRelics(d, content)[0];
  if (!next) return T('Hazinede açılacak rölik kalmadı.');
  const cost = vaultCost(d);
  if (d.glory < cost) return T('Yetersiz şan ({0} gerekli).', cost);
  return { ...d, glory: d.glory - cost, vault: [...d.vault, next] };
}

export function treasuryCost(d: Dynasty): number {
  return DYNASTY_RULES.treasuryBase + DYNASTY_RULES.treasuryStep * d.treasury;
}

export function upgradeTreasury(d: Dynasty): Dynasty | string {
  if (d.treasury >= DYNASTY_RULES.treasuryMax) return T('Hazine en üst seviyede.');
  const cost = treasuryCost(d);
  if (d.glory < cost) return T('Yetersiz şan ({0} gerekli).', cost);
  return { ...d, glory: d.glory - cost, treasury: d.treasury + 1 };
}

/** Options for the next run from the dynasty and the chosen heirloom. */
export function runOptions(d: Dynasty, heirloom?: RelicId): RunOptions {
  const o: RunOptions = {};
  if (heirloom && d.vault.includes(heirloom)) o.heirloom = heirloom;
  if (d.treasury) o.bonusGold = d.treasury * DYNASTY_RULES.treasuryGold;
  if (d.difficulty !== 'normal') o.difficulty = d.difficulty;
  if (d.difficulty === 'nightmare' && d.ladderPick > 0) o.ladder = d.ladderPick;
  if (d.die.join() !== DEFAULT_DIE.join()) o.die = [...d.die];
  o.ruler = d.pick;
  if (d.final && d.chains >= PACT_CHAINS) o.final = true;
  if (d.legacy) o.legacy = structuredClone(d.legacy);
  return o;
}

/** Has the dynasty earned this ruler? */
export function rulerOpen(d: Dynasty, r: RulerDef | undefined): boolean {
  if (!r) return false;
  const u = r.unlock;
  return !u || ((u.wins === undefined || d.wins >= u.wins) && (u.night === undefined || d.bestNight + 1 >= u.night));
}

/** Rulers that a finished run just opened (were locked before, open after). */
export function newlyOpened(before: Dynasty, after: Dynasty, content: Content): RulerDef[] {
  return (content.rulers ?? []).filter((r) => !rulerOpen(before, r) && rulerOpen(after, r));
}

const NAMES = [T('Aldric'), T('Berengar'), T('Cedric'), T('Edmund'), T('Godfrey'), T('Leofric'), T('Osric'), T('Roderic'), T('Theobald'), T('Wulfric')];
const ROMAN = ['I', T('II'), T('III'), T('IV'), 'V', T('VI'), T('VII'), T('VIII'), T('IX'), 'X'];
/** Flavor: "II. Berengar" style ruler title from the ruler count. */
export function rulerName(d: Dynasty, content?: Content): string {
  const i = d.ruler - 1;
  const picked = content?.rulers?.find((r) => r.id === d.pick)?.name;
  if (picked) return `${ROMAN[i] ?? i + 1}. ${picked}`;
  const name = NAMES[i % NAMES.length]!;
  const nth = Math.floor(i / NAMES.length);
  return `${ROMAN[nth] ?? nth + 1}. ${name}`;
}

// ---------- Kader Zarı inheritance ----------

/** How much a face is worth when choosing which one the heir replaces (skull is worst). */
export function faceValue(id: SymbolId, content: Content): number {
  const s = content.symbols.find((x) => x.id === id);
  if (!s || s.kind === 'curse') return -1;
  return s.price ?? 0;
}

/** The face an engraving replaces: the weakest, leftmost on ties. */
export function weakestFace(die: SymbolId[], content: Content): number {
  let best = 0;
  die.forEach((f, i) => { if (faceValue(f, content) < faceValue(die[best]!, content)) best = i; });
  return best;
}

/**
 * What a dying ruler may carve into the die for the heir: the three symbols the
 * reel held most of this run (no curses), strongest first on ties.
 */
export function inheritOffers(s: RunState, content: Content): SymbolId[] {
  return Object.entries(s.pool)
    .filter(([id, n]) => n > 0 && content.symbols.find((x) => x.id === id)?.kind !== 'curse')
    .sort((a, b) => b[1] - a[1] || faceValue(b[0], content) - faceValue(a[0], content) || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([id]) => id);
}

/** Carve `symbol` over the weakest face. */
export function engraveDie(d: Dynasty, symbol: SymbolId, content: Content): Dynasty {
  const die = [...d.die];
  die[weakestFace(die, content)] = symbol;
  return { ...d, die };
}

// ---------- Vasiyet: the testament ----------

export type Testament = { kind: 'veteran'; unit: NonNullable<Legacy['unit']> } | { kind: 'relic'; relic: RelicId } | { kind: 'gold'; gold: number } | { kind: 'kor'; kor: number };

/** The veteran keeps what it learned, but not its stars. */
const VET_LVL = 3;

/**
 * The three things a king can leave: the soldier who fought hardest, the finest relic won in this
 * run (not one it began with), or the purse. Without a soldier or a relic, embers take the place.
 */
export function testaments(s: RunState, o: RunOptions, content: Content): Testament[] {
  const out: Testament[] = [];
  const dmg = s.stats.dmg ?? {};
  const best = [...s.units].sort((a, b) => (dmg[b.uid] ?? 0) - (dmg[a.uid] ?? 0) || b.tier - a.tier || a.uid - b.uid)[0];
  if (best) {
    const t = [...(best.traits ?? [])].sort((a, b) => b.lv - a.lv)[0];
    out.push({ kind: 'veteran', unit: { def: best.def, lvl: Math.max(2, Math.min(VET_LVL, best.lvl ?? 1)), vet: (best.vet ?? 0) + 1, ...(t ? { trait: { id: t.id, lv: Math.min(2, t.lv + 1) } } : {}) } });
  }
  const began = new Set([o.heirloom, o.legacy?.relic, content.rulers?.find((r) => r.id === o.ruler)?.core]);
  const rank = (id: RelicId) => ['common', 'rare', 'legendary'].indexOf(content.relics.find((r) => r.id === id)?.rarity ?? 'common');
  const relic = s.relics.map((id, i) => ({ id, i })).filter(({ id }) => !began.has(id) && !content.relics.find((r) => r.id === id)?.odd)
    .sort((a, b) => rank(b.id) - rank(a.id) || b.i - a.i)[0];
  if (relic) out.push({ kind: 'relic', relic: relic.id });
  out.push({ kind: 'gold', gold: testamentGold(s) });
  if (out.length < 3) out.push({ kind: 'kor', kor: 3 });
  return out;
}

const testamentGold = (s: RunState) => Math.min(15, 4 + s.night);

/** The night to avenge: only a king felled inside the campaign leaves one. */
export function revengeNight(s: RunState, totalNights: number): number | undefined {
  return s.phase === 'defeat' && !s.endless && s.night <= totalNights ? s.night : undefined;
}

/** Seal the testament (null: the purse goes to the heir by custom). */
export function bequeath(d: Dynasty, t: Testament | null, s: RunState, totalNights: number): Dynasty {
  const l: Legacy = {};
  if (!t) l.gold = testamentGold(s);
  else if (t.kind === 'veteran') l.unit = t.unit;
  else if (t.kind === 'relic') l.relic = t.relic;
  else if (t.kind === 'gold') l.gold = t.gold;
  else l.kor = t.kor;
  const night = revengeNight(s, totalNights);
  if (night) l.revenge = night;
  return { ...d, legacy: l };
}

export interface Goal { kind: 'relic' | 'ruler' | 'chain' | 'record'; have: number; need: number; id?: string }

/** What this dynasty is close to: shown when a king falls, nearest first. */
export function nextGoals(d: Dynasty, content: Content): Goal[] {
  const out: Goal[] = [];
  if (lockedRelics(d, content).length) out.push({ kind: 'relic', have: Math.min(d.glory, vaultCost(d)), need: vaultCost(d) });
  if (d.chains < PACT_CHAINS) out.push({ kind: 'chain', have: d.chains, need: PACT_CHAINS });
  for (const r of content.rulers ?? []) {
    if (rulerOpen(d, r)) continue;
    if (r.unlock?.night !== undefined && d.bestNight + 1 < r.unlock.night) out.push({ kind: 'ruler', id: r.id, have: d.bestNight + 1, need: r.unlock.night });
    else if (r.unlock?.wins !== undefined) out.push({ kind: 'ruler', id: r.id, have: d.wins, need: r.unlock.wins });
  }
  return out.sort((a, b) => b.have / b.need - a.have / a.need);
}

// ---------- shared seeded runs (daily / weekly) ----------

/** FNV-1a: a stable seed from a string. */
export function seedOf(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % 1e9;
}

/** The day key (UTC) and its ISO week key. */
export function dayKey(now: Date): string { return now.toISOString().slice(0, 10); }
export function weekKey(now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y = d.getUTCFullYear();
  const week = Math.ceil(((d.getTime() - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${String(week).padStart(2, '0')}`;
}

/**
 * Options of a seeded run: the same for every player that day or week. The
 * ruler rotates with the seed; the weekly run is fought on Zor.
 */
export function seededOptions(kind: 'daily' | 'weekly', now: Date, content: Content): { seed: number; options: RunOptions } {
  const key = kind === 'daily' ? `d:${dayKey(now)}` : `w:${weekKey(now)}`;
  const seed = seedOf(`reelkeep:${key}`);
  const rulers = content.rulers ?? [];
  const o: RunOptions = { seeded: key };
  if (rulers.length) o.ruler = rulers[seed % rulers.length]!.id;
  if (kind === 'weekly') o.difficulty = 'hard';
  return { seed, options: o };
}
