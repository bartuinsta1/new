// What the player has done across runs, beyond the dynasty: a run history,
// the chronicle of things seen, and achievements. Plain JSON in localStorage
// (and Steam Cloud through the desktop wrapper, which syncs localStorage).

import type { Game } from '../core/game';
import { scoreOf } from '../core/score';
import { T } from '../i18n/index';
import { KEYS, load, save } from './storage';

// ---------- run history ----------

export interface RunRecord {
  at: string; // ISO date
  ruler: string; // ruler id
  difficulty: string;
  ladder?: number;
  seeded?: string;
  seed: number;
  night: number;
  total: number;
  won: boolean;
  lordSlain: boolean;
  kills: number;
  spins: number;
  merges: number;
  relics: string[];
  /** the final army, strongest first: def, tier, level */
  army: { def: string; tier: number; lvl: number; cls?: string }[];
  /** the unit that dealt the most damage */
  top: { def: string; dmg: number } | null;
  endless: number;
  /** missing on records from before the score existed */
  score?: number;
  custom?: boolean;
}

export const HISTORY_MAX = 40;

/** Build the record of a finished (or abandoned) run. */
export function runRecord(game: Game): RunRecord {
  const s = game.state;
  const o = game.options;
  const dmg = s.stats.dmg ?? {};
  const units = [...s.units].sort((a, b) => b.tier - a.tier || (b.lvl ?? 1) - (a.lvl ?? 1) || (dmg[b.uid] ?? 0) - (dmg[a.uid] ?? 0));
  let top: RunRecord['top'] = null;
  for (const u of s.units) {
    const d = dmg[u.uid] ?? 0;
    if (d > 0 && (!top || d > top.dmg)) top = { def: u.def, dmg: Math.round(d) };
  }
  return {
    at: new Date().toISOString(),
    ruler: o.ruler ?? 'berengar',
    difficulty: o.difficulty ?? 'normal',
    ...(o.ladder ? { ladder: o.ladder } : {}),
    ...(o.seeded ? { seeded: o.seeded } : {}),
    seed: s.seed,
    night: s.night,
    total: game.totalNights(),
    won: s.phase === 'victory' || (s.endless ?? false),
    lordSlain: !!s.lordSlain,
    kills: s.stats.kills,
    spins: s.stats.spins,
    merges: s.stats.merges,
    relics: [...s.relics],
    army: units.slice(0, 8).map((u) => ({ def: u.def, tier: u.tier, lvl: u.lvl ?? 1, ...(u.cls ? { cls: u.cls } : {}) })),
    top,
    endless: s.endless ? Math.max(0, s.night - game.totalNights()) : 0,
    score: scoreOf(s, game.totalNights(), o),
    ...(o.custom ? { custom: true } : {}),
  };
}

export function loadHistory(): RunRecord[] {
  const h = load<unknown>(KEYS.history, []);
  return Array.isArray(h) ? (h.filter((r) => r && typeof r === 'object' && typeof (r as RunRecord).night === 'number') as RunRecord[]) : [];
}

export function pushHistory(r: RunRecord): RunRecord[] {
  const h = [r, ...loadHistory()].slice(0, HISTORY_MAX);
  save(KEYS.history, h);
  return h;
}

// ---------- seeded runs: best result per day / week ----------

export interface SeededScore { score: number; night: number; won: boolean; at: string }
export interface SeededBest { key: string; night: number; won: boolean; plays: number; scores?: SeededScore[] }
export const SEEDED_TABLE = 5;

export function loadSeeded(): Record<string, SeededBest> {
  const r = load<Record<string, SeededBest>>(KEYS.daily, {});
  return r && typeof r === 'object' ? r : {};
}

/** Note a finished seeded run; true when its score tops the table. */
export function recordSeeded(key: string, r: SeededScore): boolean {
  const all = loadSeeded();
  const old = all[key];
  const before = Array.isArray(old?.scores) ? old.scores : [];
  const scores = [...before, r].sort((a, b) => b.score - a.score).slice(0, SEEDED_TABLE);
  all[key] = { key, night: Math.max(old?.night ?? 0, r.night), won: (old?.won ?? false) || r.won, plays: (old?.plays ?? 0) + 1, scores };
  // keep the last 30 entries
  const keep = Object.values(all).sort((a, b) => (a.key < b.key ? 1 : -1)).slice(0, 30);
  save(KEYS.daily, Object.fromEntries(keep.map((e) => [e.key, e])));
  return before.length > 0 && scores[0] === r;
}

/** Best score of ordinary runs; true when `score` beats an earlier one. */
export function recordBest(score: number): boolean {
  const old = load<number>(KEYS.best, 0);
  if (score > old) save(KEYS.best, score);
  return old > 0 && score > old;
}

/** A result to paste to friends: same seed, so anyone can answer it. */
export function shareText(key: string, r: { score: number; night: number; won: boolean }, total: number): string {
  const nights = Array.from({ length: total }, (_, i) => (i < r.night ? '🟨' : i === r.night && !r.won ? '🟥' : '⬛'));
  const rows: string[] = [];
  for (let i = 0; i < nights.length; i += 5) rows.push(nights.slice(i, i + 5).join(''));
  const name = key.startsWith('d:') ? T('Günün Seferi') : T('Haftanın Seferi');
  return [`Reelkeep · ${name} · ${key.slice(2)}`, ...rows, `${r.won ? '👑 ' : '💀 '}${T('{0} puan', r.score)}`].join('\n');
}

// ---------- chronicle: everything the player has met ----------

export interface Codex { units: string[]; enemies: string[]; relics: string[]; classes: string[]; symbols: string[] }

export function loadCodex(): Codex {
  const c = load<Partial<Codex>>(KEYS.codex, {});
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  return { units: arr(c.units), enemies: arr(c.enemies), relics: arr(c.relics), classes: arr(c.classes), symbols: arr(c.symbols) };
}

/** Listen to a game and note every new thing seen; saves when something new appears. */
export function trackCodex(game: Game, codex: Codex, onNew?: (kind: keyof Codex, id: string) => void): () => void {
  const sets = Object.fromEntries((Object.keys(codex) as (keyof Codex)[]).map((k) => [k, new Set(codex[k])])) as Record<keyof Codex, Set<string>>;
  let dirty = false;
  const note = (k: keyof Codex, id: string | undefined) => {
    if (!id || sets[k].has(id)) return;
    sets[k].add(id);
    codex[k].push(id);
    dirty = true;
    onNew?.(k, id);
  };
  for (const u of game.state.units) note('units', u.def);
  for (const r of game.state.relics) note('relics', r);
  for (const id of game.state.grid) note('symbols', id);
  const off = game.bus.onAny((e) => {
    switch (e.type) {
      case 'unitSummoned': note('units', e.def); break;
      case 'enemySpawned': note('enemies', e.def); break;
      case 'relicGained': note('relics', e.relic); break;
      case 'unitPromoted': note('classes', e.cls); break;
      case 'unitAbsorbed': if (e.combo) note('classes', e.combo); break;
      case 'spun': for (const id of e.grid) note('symbols', id); break;
      case 'phaseChanged': if (dirty) { save(KEYS.codex, codex); dirty = false; } break;
    }
  });
  return () => { if (dirty) save(KEYS.codex, codex); off(); };
}
