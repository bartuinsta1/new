// Checks every link in the content network: symbol → unit, night → enemy,
// def → sprite, pool → symbol. A broken reference fails here, not in-game.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { validateContent } from '../src/core/registry';
import { PALETTE, SPRITES } from '../src/render/sprites';

describe('content network', () => {
  it('default content has no broken links (including sprites)', () => {
    expect(validateContent(DEFAULT_CONTENT, new Set(Object.keys(SPRITES)))).toEqual([]);
  });

  it('every sprite only uses palette colours', () => {
    for (const [key, rows] of Object.entries(SPRITES)) {
      for (const row of rows) {
        for (const ch of row) {
          if (ch !== '.') expect(PALETTE[ch], `${key} uses unknown colour "${ch}"`).toBeDefined();
        }
      }
    }
  });

  it('detects a broken symbol → unit link', () => {
    const bad = { ...DEFAULT_CONTENT, symbols: [...DEFAULT_CONTENT.symbols, { id: 'axe', name: 'Balta', kind: 'unit' as const, unit: 'nope', sprite: 'sym.coin' }] };
    expect(validateContent(bad).join()).toContain('missing unit "nope"');
  });

  it('detects a night spawning an unknown enemy', () => {
    const bad = { ...DEFAULT_CONTENT, nights: [{ id: 'x', name: 'x', groups: [{ enemy: 'dragon', count: 1, start: 0, every: 1 }] }] };
    expect(validateContent(bad).join()).toContain('missing enemy "dragon"');
  });
});
