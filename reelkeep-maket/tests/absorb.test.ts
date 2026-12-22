import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { Game } from '../src/core/game';
import { createRegistry } from '../src/core/registry';
import { gearOf, wornDef } from '../src/core/units';
import type { UnitInstance } from '../src/core/types';

const reg = createRegistry(DEFAULT_CONTENT);

function unit(uid: number, def: string, extra: Partial<UnitInstance> = {}): UnitInstance {
  return { uid, def, tier: 1, slot: 'bench', hp: 1, cd: 0, alive: true, lvl: 1, ...extra };
}

function fresh(): Game {
  const g = new Game(5);
  g.state.units = [];
  g.state.relicChoices = [];
  g.state.treasure = null;
  return g;
}

describe('Emdirme (absorb), İz and Sınıf', () => {
  it('summoned units are born at level 1 with one İz of their role', () => {
    const g = new Game(11);
    g.state.gold = 500;
    for (let i = 0; i < 30 && g.state.units.length === 0; i++) g.dispatch({ type: 'spin' });
    for (const u of g.state.units) {
      expect(u.lvl).toBe(1);
      expect(u.traits).toHaveLength(1);
      const t = DEFAULT_CONTENT.traits!.find((x) => x.id === u.traits![0]!.id)!;
      const role = reg.unit(u.def).role;
      expect(!t.roles || t.roles.includes(role)).toBe(true);
    }
  });

  it("'trait' passes the İz and one level; the victim is gone", () => {
    const g = fresh();
    g.state.units.push(unit(1, 'spearman', { traits: [{ id: 'keen', lv: 1 }] }), unit(2, 'archer', { lvl: 3, traits: [{ id: 'piercing', lv: 1 }] }));
    expect(g.dispatch({ type: 'absorb', from: 1, into: 2, mode: 'trait' }).ok).toBe(true);
    const a = g.unit(2)!;
    expect(a.xp).toBe(4); // level 3 (xp 3) has a second İz slot
    expect(g.unit(1)).toBeUndefined();
    expect(a.traits!.map((t) => t.id)).toEqual(['piercing', 'keen']);
  });

  it("'trait' is refused while the İz slots are full (take its power instead)", () => {
    const g = fresh();
    g.state.units.push(unit(1, 'spearman', { traits: [{ id: 'keen', lv: 1 }] }), unit(2, 'archer', { traits: [{ id: 'piercing', lv: 1 }] }));
    expect(g.dispatch({ type: 'absorb', from: 1, into: 2, mode: 'trait' }).ok).toBe(false);
    expect(g.unit(2)!.lvl).toBe(1);
    expect(g.dispatch({ type: 'absorb', from: 1, into: 2, mode: 'level' }).ok).toBe(true);
  });

  it('the same İz twice rises to II, and a starred victim counts double', () => {
    const g = fresh();
    g.state.units.push(unit(1, 'archer', { tier: 2, traits: [{ id: 'piercing', lv: 1 }] }), unit(2, 'archer', { traits: [{ id: 'piercing', lv: 1 }] }));
    g.dispatch({ type: 'absorb', from: 1, into: 2, mode: 'trait' });
    const a = g.unit(2)!;
    expect(a.xp).toBe(2); // a two-star victim gives double XP
    expect(a.lvl).toBe(2);
    expect(a.traits).toEqual([{ id: 'piercing', lv: 2 }]);
    expect(gearOf(reg, a)!.pierce).toBe(2);
  });

  it("'level' gives two XP; each level adds 8% hp and attack", () => {
    const g = fresh();
    g.state.units.push(unit(1, 'militia'), unit(2, 'shieldbearer'));
    g.dispatch({ type: 'absorb', from: 1, into: 2, mode: 'level' });
    const s = g.unit(2)!;
    expect(s.lvl).toBe(2); // XP 2: level 2 (level 3 needs 3)
    const base = reg.unit('shieldbearer');
    expect(wornDef(reg, s).hp).toBeCloseTo(base.hp * 1.08);
  });

  it('an İz that does not fit the role is refused', () => {
    const g = fresh();
    g.state.units.push(unit(1, 'archer', { traits: [{ id: 'piercing', lv: 1 }] }), unit(2, 'shieldbearer', { lvl: 3, traits: [{ id: 'keen', lv: 1 }] }));
    expect(g.dispatch({ type: 'absorb', from: 1, into: 2, mode: 'trait' }).ok).toBe(false);
    expect(g.unit(1)).toBeDefined();
  });

  it('level 5 offers two classes of the role; picking one applies it and blocks nothing after', () => {
    const g = fresh();
    g.state.units.push(unit(1, 'militia', { tier: 2 }), unit(2, 'archer', { lvl: 4 }));
    g.dispatch({ type: 'absorb', from: 1, into: 2, mode: 'level' });
    expect(g.unit(2)!.lvl).toBe(5);
    expect(g.state.promotion?.options).toEqual(['arbalest', 'ranger']);
    expect(g.dispatch({ type: 'spin' }).ok).toBe(false);
    const before = wornDef(reg, g.unit(2)!).range;
    g.dispatch({ type: 'promote', index: 1 });
    expect(g.unit(2)!.cls).toBe('ranger');
    expect(g.state.promotion).toBeNull();
    expect(wornDef(reg, g.unit(2)!).range).toBe(before + 20);
  });

  it('a merge keeps the best level and gathers İz into free slots', () => {
    const g = fresh();
    g.state.gold = 0;
    g.state.units.push(
      unit(1, 'archer', { lvl: 3, traits: [{ id: 'keen', lv: 1 }] }),
      unit(2, 'archer', { traits: [{ id: 'piercing', lv: 1 }] }),
    );
    // a third archer arrives through summon (any path that calls resolveMerges)
    (g as unknown as { summon: (d: string, t: number, s: string) => number }).summon('archer', 1, 'odd');
    const left = g.state.units.filter((u) => u.def === 'archer');
    expect(left).toHaveLength(1);
    expect(left[0]!.tier).toBe(2);
    expect(left[0]!.lvl).toBe(3);
    expect(left[0]!.traits).toHaveLength(2); // level 3: two slots, filled from the merged copies
    expect(left[0]!.traits!.map((t) => t.id)).toContain('keen');
  });

  it("'fuse' of two roles makes their combo class; same role or twice is refused", () => {
    const g = fresh();
    g.state.units.push(unit(1, 'spearman'), unit(2, 'archer'), unit(3, 'archer'), unit(4, 'spearman'));
    expect(g.dispatch({ type: 'absorb', from: 3, into: 2, mode: 'fuse' }).ok).toBe(false);
    expect(g.dispatch({ type: 'absorb', from: 1, into: 2, mode: 'fuse' }).ok).toBe(true);
    const a = g.unit(2)!;
    expect(a.combo).toBe('pikethrower');
    expect(gearOf(reg, a)?.pierce).toBe(1);
    expect(g.dispatch({ type: 'absorb', from: 4, into: 2, mode: 'fuse' }).ok).toBe(false);
  });

  it('every role pair has exactly one combo', () => {
    const roles = ['melee', 'ranged', 'splash', 'healer', 'support'];
    for (let i = 0; i < roles.length; i++) for (let j = i + 1; j < roles.length; j++) {
      const n = DEFAULT_CONTENT.combos!.filter((c) => c.roles.includes(roles[i] as never) && c.roles.includes(roles[j] as never)).length;
      expect(n).toBe(1);
    }
  });

  it('the edict can be changed by day for rising gold', () => {
    const g = fresh();
    g.state.gold = 20;
    const before = g.state.edict;
    expect(g.dispatch({ type: 'changeEdict' }).ok).toBe(true);
    expect(g.state.edict).not.toBe(before);
    expect(g.state.gold).toBe(18);
    expect(g.dispatch({ type: 'changeEdict' }).ok).toBe(true);
    expect(g.state.gold).toBe(14);
  });
});
