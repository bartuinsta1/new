// Localisation. Turkish is the source language: every player-facing string in the code is
// written in Turkish and wrapped in T(). The other languages are dictionaries keyed by a short
// hash of that Turkish text (see scripts/i18n-extract.mjs), so the source stays readable and a
// changed sentence simply falls back to Turkish until it is translated again.
//
// The language is fixed for the page's lifetime: content tables call T() when their module is
// evaluated, so switching language saves the choice and reloads.

import en from './en.json';
import de from './de.json';
import ja from './ja.json';
import zh from './zh.json';
import ko from './ko.json';
import ru from './ru.json';
import es from './es.json';
import pt from './pt.json';

export type Lang = 'tr' | 'en' | 'de' | 'ja' | 'zh' | 'ko' | 'ru' | 'es' | 'pt';
export const LANGS: { id: Lang; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'zh', name: '简体中文' },
  { id: 'tr', name: 'Türkçe' },
  { id: 'de', name: 'Deutsch' },
  { id: 'ja', name: '日本語' },
  { id: 'ko', name: '한국어' },
  { id: 'ru', name: 'Русский' },
  { id: 'es', name: 'Español' },
  { id: 'pt', name: 'Português (BR)' },
];
const DICTS: Record<Lang, Record<string, string> | null> = { tr: null, en, de, ja, zh, ko, ru, es, pt };
export const LANG_KEY = 'reelkeep.lang';

function detect(): Lang {
  const ok = (l: unknown): l is Lang => typeof l === 'string' && l in DICTS;
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null;
    if (ok(q)) return q;
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(LANG_KEY) : null;
    if (ok(saved)) return saved;
  } catch { /* storage blocked */ }
  // a real page starts in English until the player picks another language from the menu
  if (typeof document !== 'undefined') return 'en';
  return 'tr'; // tests and tools
}

export let lang: Lang = detect();
let dict = DICTS[lang];

/** Tests only: switch the lookup table without reloading. */
export function setLangForTests(l: Lang) { lang = l; dict = DICTS[l]; }

/** Persist a language choice; the caller reloads the page. */
export function chooseLang(l: Lang) {
  try { localStorage.setItem(LANG_KEY, l); } catch { /* ignore */ }
  try { (window as unknown as { reelkeepSave?: { write(k: string, v: string): void } }).reelkeepSave?.write(LANG_KEY, l); } catch { /* browser */ }
}

/** FNV-1a, base36: the dictionary key of a Turkish source string. */
export function key(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

const memo = new Map<string, string>();
/** Translate a Turkish source string; {0}, {1}… are filled from args. */
export function T(src: string, ...args: unknown[]): string {
  let s = src;
  if (dict) {
    let hit = memo.get(src);
    if (hit === undefined) { hit = dict[key(src)] ?? src; memo.set(src, hit); }
    s = hit;
  }
  return args.length ? s.replace(/\{(\d+)\}/g, (_, i) => String(args[Number(i)] ?? '')) : s;
}

/** A percentage written the local way: Turkish puts the sign first (%50), the others after (50%). */
export const pct = (n: number | string): string => (lang === 'tr' ? `%${n}` : `${n}%`);

/** CJK text has no spaces: wrap it per character instead of per word. */
export const cjk = lang === 'ja' || lang === 'zh';

/** Per-language font fallbacks after the display face (which has no CJK glyphs). */
export function fontStack(face: string): string {
  if (lang === 'ja') return `${face}, "Hiragino Sans", "Yu Gothic UI", "Yu Gothic", Meiryo, "Noto Sans JP", "Noto Sans CJK JP", "WenQuanYi Zen Hei", sans-serif`;
  if (lang === 'zh') return `${face}, "PingFang SC", "Microsoft YaHei", "Noto Sans SC", "Noto Sans CJK SC", "Source Han Sans SC", "WenQuanYi Zen Hei", sans-serif`;
  if (lang === 'ko') return `${face}, "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "NanumGothic", sans-serif`;
  // Grenze has no Cyrillic: Vollkorn (bundled) is the closest sturdy old-style face
  if (lang === 'ru') return `${face}, "Vollkorn", Georgia, serif`;
  return `${face}, Georgia, serif`;
}

/** Upper-casing that respects Turkish dotted/dotless i only when the game is in Turkish. */
export const upper = (s: string) => s.toLocaleUpperCase(lang === 'tr' ? 'tr-TR' : lang);

// ---------- line breaking ----------
/** Closing punctuation never starts a line; opening punctuation never ends one. */
const NO_START = /^[、。，．！？：；）」』】〉》”’…ー々ゃゅょっャュョッぁぃぅぇぉァィゥェォ,.!?:;)\]]/;
/** Break units: words for spaced scripts, characters (with Latin runs kept whole) for CJK. */
function units(text: string): { toks: string[]; sep: string } {
  if (!cjk) return { toks: text.split(' '), sep: ' ' };
  const raw = text.match(/[\x21-\x7E -ɏ]+ ?| +|[\s\S]/g) ?? [];
  const toks: string[] = [];
  for (const t of raw) {
    if (toks.length && NO_START.test(t)) toks[toks.length - 1] += t;
    else if (toks.length && /[「『（【〈《“‘(]$/.test(toks[toks.length - 1]!)) toks[toks.length - 1] += t;
    else toks.push(t);
  }
  return { toks, sep: '' };
}
/** Greedy line breaking against any width measure (canvas measureText or a character count). */
export function breakLines(text: string, maxW: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const { toks, sep } = units(para);
    let cur = '';
    for (const w of toks) {
      const t = cur ? cur + sep + w : w;
      if (measure(t.trimEnd()) > maxW && cur) { out.push(cur.trimEnd()); cur = w.trimStart(); } else cur = t;
    }
    if (cur) out.push(cur.trimEnd());
  }
  return out;
}
/** Character-count width where a CJK glyph counts as two Latin letters. */
export const charWidth = (s: string) => { let n = 0; for (const ch of s) n += /[⺀-￯]/.test(ch) ? 2 : 1; return n; };
/** Lower-casing for mid-sentence use; German keeps its capitalised nouns. */
export const lower = (s: string) => (lang === 'de' ? s : s.toLocaleLowerCase(lang === 'tr' ? 'tr-TR' : lang));
