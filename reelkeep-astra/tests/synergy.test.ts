import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { levelOf, synergy, tagCounts, withSynergy } from '../src/core/synergy';
import type { UnitInstance } from '../src/core/types';

const unit = (uid: number, def: string, slot: UnitInstance['slot'] = 'gate'): UnitInstance => ({ uid, def, tier: 1, slot, hp: 1, cd: 0, alive: true });

describe('synergy tags', () => {
  const g = new Game(1, DEFAULT_CONTENT);
  it('every unit carries two tags', () => {
    for (const u of DEFAULT_CONTENT.units) expect(u.tags?.length, u.id).toBe(2);
  });
  it('counts only units standing in the castle; the militia counts Halk twice', () => {
    const c = tagCounts([unit(1, 'militia'), unit(2, 'shieldbearer'), unit(3, 'archer', 'bench')], g.reg);
    expect(c.halk).toBe(3);
    expect(c.demir).toBe(1);
    expect(c.avci).toBe(0);
  });
  it('levels open at 2, 4 and 6', () => {
    expect([1, 2, 3, 4, 5, 6, 9].map(levelOf)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
  it('Demir raises the hp of Demir units only', () => {
    const lv = synergy([unit(1, 'shieldbearer'), unit(2, 'spearman')], g.reg);
    expect(lv.demir).toBe(1);
    expect(withSynergy(g.reg.unit('knight'), lv).hp).toBeCloseTo(80 * 1.15);
    expect(withSynergy(g.reg.unit('archer'), lv).hp).toBe(22);
  });
  it('Halk 2 makes spins one gold cheaper', () => {
    const h = new Game(1, DEFAULT_CONTENT);
    const before = h.spinCost();
    h.state.units.push(unit(900, 'militia'));
    expect(h.spinCost()).toBe(Math.max(1, before - 1));
  });
});
