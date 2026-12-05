import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT as C } from '../src/core/data/content';
import { enemyInfo, nightPreview, sortPreview, symbolInfo, unitInfo } from '../src/core/describe';
import { Game } from '../src/core/game';

describe('descriptions (tooltips)', () => {
  const g = new Game(1);

  it('every unit, enemy and symbol has a readable description', () => {
    for (const u of C.units) {
      const info = unitInfo(g, { uid: 1, def: u.id, tier: 2, slot: 'gate', hp: 10, cd: 0, alive: true });
      expect(info.title).toBe(u.name);
      expect(info.lines.join(' ')).not.toMatch(/undefined|NaN/);
    }
    for (const e of C.enemies) expect(enemyInfo(g, e.id).lines.join(' ')).not.toMatch(/undefined|NaN/);
    for (const s of C.symbols) expect(symbolInfo(g, s.id).lines.join(' ')).not.toMatch(/undefined|NaN/);
  });

  it('melee on the wall is flagged as useless; bosses list their mechanics', () => {
    const wall = unitInfo(g, { uid: 1, def: 'knight', tier: 1, slot: 'wall', hp: 10, cd: 0, alive: true });
    expect(wall.lines.join(' ')).toContain('savaşamaz');
    expect(enemyInfo(g, 'plague_mother').lines.join(' ')).toContain('Zehir');
    expect(enemyInfo(g, 'baron').lines.join(' ')).toContain('takviye');
    expect(enemyInfo(g, 'black_knight').lines.join(' ')).toContain('çılgına');
  });

  it('night preview sums groups and puts the boss first', () => {
    const rows = sortPreview(g, nightPreview(C.nights[4]));
    expect(rows[0]!.enemy).toBe('baron');
    const total = C.nights[4]!.groups.reduce((a, gr) => a + gr.count, 0);
    expect(rows.reduce((a, r) => a + r.count, 0)).toBe(total);
  });
});
