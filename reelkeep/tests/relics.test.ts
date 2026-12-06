import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { Game } from '../src/core/game';
import { createRegistry, validateContent } from '../src/core/registry';
import { modifiers } from '../src/core/relics';
import type { NightDef } from '../src/core/types';
import { contentWith } from './helpers';

const reg = createRegistry(DEFAULT_CONTENT);
const runnerNights = (n: number): NightDef[] =>
  Array.from({ length: n }, (_, i) => ({ id: `r${i}`, name: 'r', groups: [{ enemy: 'runner', count: 1, start: 0, every: 1 }] }));

/** A game that wins its first night instantly thanks to a planted tier-3 archer. */
function afterFirstNight(extra = {}) {
  const g = new Game(3, contentWith({ startGold: 50, ...extra }, { nights: runnerNights(3) }));
  g.state.units.push({ uid: 900, def: 'archer', tier: 3, slot: 'wall', hp: 999, cd: 0, alive: true });
  g.dispatch({ type: 'startNight' });
  for (let i = 0; i < 100 && g.state.phase === 'night'; i++) g.dispatch({ type: 'advance', ticks: 10 });
  g.state.buildingChoices = []; // the village's building pick is tested in village.test.ts
  return g;
}

describe('relics', () => {
  it('modifiers fold every effect type', () => {
    const m = modifiers(['saint_bone', 'archer_seal', 'treasury', 'scales', 'oracle_die', 'iron_hinge', 'throne_shield', 'holy_water', 'rosary'], reg);
    expect(m.symbolWeight.cross).toBe(1.5);
    expect(m.zone.wall?.atk).toBeCloseTo(0.3);
    expect(m.role.healer?.atk).toBeCloseTo(0.6);
    expect(m.dawnGold).toBe(5);
    expect(m.spinDiscount).toBe(1);
    expect(m.sealMax).toBe(-1);
    expect(m.gateHp).toBeCloseTo(0.5);
    expect(m.kingHp).toBe(6);
    expect(m.curseWard).toBeCloseTo(0.5);
  });

  it('validator catches a relic pointing at a missing symbol', () => {
    const bad = { ...DEFAULT_CONTENT, relics: [{ id: 'x', name: 'x', desc: '', effects: [{ type: 'symbolWeight' as const, symbol: 'dragon', weight: 2 }], sprite: 'relic.die' }] };
    expect(validateContent(bad).join()).toContain('missing symbol "dragon"');
  });

  it('a chest relic reward offers relics and blocks spinning until one is chosen', () => {
    const g = afterFirstNight();
    expect(g.state.phase).toBe('day');
    g.state.treasure!.reels = ['relic', 'gold', 'heal'];
    expect(g.dispatch({ type: 'takeTreasure', index: 0 }).ok).toBe(true);
    expect(g.state.relicChoices).toHaveLength(DEFAULT_CONTENT.balance.relicChoices);
    expect(g.dispatch({ type: 'spin' }).ok).toBe(false);
    expect(g.dispatch({ type: 'startNight' }).ok).toBe(false);
    const pick = g.state.relicChoices[1]!;
    expect(g.dispatch({ type: 'chooseRelic', index: 1 }).ok).toBe(true);
    expect(g.state.relics).toEqual([pick]);
    expect(g.state.relicChoices).toEqual([]);
    expect(g.dispatch({ type: 'spin' }).ok).toBe(true);
  });

  it('never offers a relic you already own', () => {
    const g = afterFirstNight();
    g.state.treasure!.reels = ['relic', 'gold', 'heal'];
    g.dispatch({ type: 'takeTreasure', index: 0 });
    const owned = g.state.relicChoices[0]!;
    g.dispatch({ type: 'chooseRelic', index: 0 });
    g.dispatch({ type: 'startNight' });
    for (let i = 0; i < 100 && g.state.phase === 'night'; i++) g.dispatch({ type: 'advance', ticks: 10 });
    g.state.treasure!.reels = ['relic', 'relic', 'gold'];
    g.dispatch({ type: 'takeTreasure', index: 0 });
    expect(g.state.relicChoices.length).toBeGreaterThan(0);
    expect(g.state.relicChoices).not.toContain(owned);
  });

  it('gate and king relics raise the maximum and the current value', () => {
    const g = new Game(1);
    g.state.relicChoices = ['iron_hinge', 'throne_shield'];
    const gate = g.state.gateHp;
    g.dispatch({ type: 'chooseRelic', index: 0 });
    expect(g.gateMax()).toBe(Math.round(DEFAULT_CONTENT.balance.gateHp * 1.5));
    expect(g.state.gateHp).toBe(gate + g.gateMax() - DEFAULT_CONTENT.balance.gateHp);
    g.state.relicChoices = ['throne_shield'];
    g.dispatch({ type: 'chooseRelic', index: 0 });
    expect(g.kingMax()).toBe(DEFAULT_CONTENT.balance.kingHp + 6);
    expect(g.state.kingHp).toBe(g.kingMax());
  });

  it('scales make spinning cheaper, never below 1', () => {
    const g = new Game(1, contentWith({ spinBaseCost: 1 }));
    g.state.relics = ['scales'];
    expect(g.spinCost()).toBe(1);
  });

  it('archer seal boosts wall archers only', () => {
    const g = new Game(1);
    const wall = { uid: 1, def: 'archer', tier: 1, slot: 'wall' as const, hp: 1, cd: 0, alive: true };
    const court = { ...wall, uid: 2, slot: 'courtyard' as const };
    const before = [g.unitStats(wall).atk, g.unitStats(court).atk];
    g.state.relics = ['archer_seal'];
    expect(g.unitStats(wall).atk).toBeGreaterThan(before[0]!);
    expect(g.unitStats(court).atk).toBe(before[1]);
  });

  it('treasury pays gold at dawn', () => {
    const a = afterFirstNight();
    const b = new Game(3, contentWith({ startGold: 50 }, { nights: runnerNights(3) }));
    b.state.relics = ['treasury'];
    b.state.units.push({ uid: 900, def: 'archer', tier: 3, slot: 'wall', hp: 999, cd: 0, alive: true });
    b.dispatch({ type: 'startNight' });
    for (let i = 0; i < 100 && b.state.phase === 'night'; i++) b.dispatch({ type: 'advance', ticks: 10 });
    expect(b.state.gold - a.state.gold).toBe(5);
  });
});

describe('royal edicts', () => {
  function nightWith(edict: string) {
    const g = new Game(1, contentWith({}, { nights: [{ id: 'x', name: 'x', groups: [{ enemy: 'raider', count: 6, start: 0, every: 0.5 }] }] }));
    g.state.edict = edict;
    g.dispatch({ type: 'startNight' });
    return g;
  }

  it('can be used once per night, and only at night', () => {
    const day = new Game(1);
    expect(day.dispatch({ type: 'edict' }).ok).toBe(false);
    const g = nightWith('repair');
    expect(g.dispatch({ type: 'edict' }).ok).toBe(true);
    expect(g.dispatch({ type: 'edict' }).ok).toBe(false);
  });

  it('boiling oil hurts enemies at the gate, not far away', () => {
    const g = nightWith('oil');
    g.dispatch({ type: 'advance', ticks: 200 }); // let raiders reach the gate
    const near = g.state.enemies.filter((e) => e.x > 150).map((e) => ({ eid: e.eid, hp: e.hp }));
    const far = g.state.enemies.filter((e) => e.x < 100).map((e) => ({ eid: e.eid, hp: e.hp }));
    expect(near.length).toBeGreaterThan(0);
    g.dispatch({ type: 'edict' });
    for (const n of near) {
      const e = g.state.enemies.find((x) => x.eid === n.eid);
      if (e) expect(e.hp).toBe(n.hp - 70);
    }
    for (const f of far) expect(g.state.enemies.find((x) => x.eid === f.eid)?.hp).toBe(f.hp);
  });

  it('carpenters rebuild a broken gate', () => {
    const g = nightWith('repair');
    g.state.gateHp = 0;
    g.dispatch({ type: 'edict' });
    expect(g.state.gateHp).toBe(Math.round(g.gateMax() * 0.5));
  });

  it('rally buffs attack for a while, then wears off', () => {
    const g = nightWith('rally');
    g.state.units.push({ uid: 900, def: 'archer', tier: 1, slot: 'wall', hp: 1, cd: 0, alive: true });
    const hits: number[] = [];
    g.bus.on('unitAttacked', (e) => hits.push(e.damage));
    g.dispatch({ type: 'advance', ticks: 110 }); // raiders walk into bow range first
    g.dispatch({ type: 'edict' });
    expect(g.unit(900)!.hp).toBe(g.unitStats(g.unit(900)!).maxHp);
    g.dispatch({ type: 'advance', ticks: 300 });
    expect(Math.max(...hits)).toBeGreaterThan(Math.min(...hits));
  });
});

describe('banners and extra slots', () => {
  it('a bannerman lifts attack of allies in the same zone, war banner doubles it', () => {
    const g = new Game(1);
    g.state.units.push({ uid: 900, def: 'spearman', tier: 1, slot: 'gate', hp: 1, cd: 0, alive: true });
    const base = g.unitStats(g.unit(900)!).atk;
    g.state.units.push({ uid: 901, def: 'bannerman', tier: 2, slot: 'gate', hp: 1, cd: 0, alive: true });
    const lifted = g.unitStats(g.unit(900)!).atk;
    expect(lifted).toBe(Math.round(base * 1.3));
    g.state.units.push({ uid: 902, def: 'archer', tier: 1, slot: 'wall', hp: 1, cd: 0, alive: true });
    expect(g.unitStats(g.unit(902)!).atk).toBe(g.unitStats({ ...g.unit(902)!, slot: 'wall' }).atk); // other zone: no lift
    g.state.relics.push('war_banner');
    expect(g.unitStats(g.unit(900)!).atk).toBe(Math.round(base * 1.6));
  });

  it('tower annex adds a tower slot that can be filled', () => {
    const g = new Game(1);
    expect(g.slotCapacity('tower')).toBe(2);
    g.state.relics.push('tower_annex');
    expect(g.slotCapacity('tower')).toBe(3);
    for (let i = 0; i < 3; i++) g.state.units.push({ uid: 950 + i, def: 'archer', tier: 1, slot: 'bench', hp: 1, cd: 0, alive: true });
    for (let i = 0; i < 3; i++) expect(g.dispatch({ type: 'place', uid: 950 + i, slot: 'tower' }).ok).toBe(true);
  });
});
