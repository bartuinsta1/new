// Every Turkish source string (src/i18n/source.json, refreshed by scripts/i18n-extract.mjs)
// has a translation in every language, and each keeps the source's {n} placeholders.
import { describe, expect, it } from 'vitest';
import source from '../src/i18n/source.json';
import en from '../src/i18n/en.json';
import de from '../src/i18n/de.json';
import ja from '../src/i18n/ja.json';
import zh from '../src/i18n/zh.json';
import ko from '../src/i18n/ko.json';
import ru from '../src/i18n/ru.json';
import es from '../src/i18n/es.json';
import pt from '../src/i18n/pt.json';
import { breakLines, charWidth, key, setLangForTests, T } from '../src/i18n/index';

const src = source as Record<string, string>;
const ph = (s: string) => [...new Set(s.match(/\{\d+\}/g) ?? [])].sort().join(',');

describe('i18n', () => {
  for (const [name, dict] of Object.entries({ en, de, ja, zh, ko, ru, es, pt }) as [string, Record<string, string>][]) {
    it(`${name} covers every source string with matching placeholders`, () => {
      const missing = Object.keys(src).filter((k) => !dict[k]);
      expect(missing).toEqual([]);
      const bad = Object.keys(src).filter((k) => ph(src[k]!) !== ph(dict[k]!));
      expect(bad).toEqual([]);
    });
  }
  it('keys are the hash of the Turkish text', () => {
    for (const [k, v] of Object.entries(src)) expect(key(v)).toBe(k);
  });
  it('T translates and fills placeholders', () => {
    setLangForTests('en');
    expect(T('Can {0}/{1}', 3, 9)).toBe('HP 3/9');
    setLangForTests('tr');
    expect(T('Can {0}/{1}', 3, 9)).toBe('Can 3/9');
  });
  it('breaks lines on words, and never exceeds the width', () => {
    const lines = breakLines('one two three four five six', 9, (s) => s.length);
    expect(lines.every((l) => l.length <= 9)).toBe(true);
    expect(lines.join(' ')).toBe('one two three four five six');
    expect(charWidth('城門')).toBe(4);
  });
});
