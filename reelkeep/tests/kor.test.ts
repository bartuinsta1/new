import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { createRegistry } from '../src/core/registry';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { wornDef } from '../src/core/units';

const reg = createRegistry(DEFAULT_CONTENT);

function fresh(seed = 9): Game {
  const g = new Game(seed);
  g.state.scenarioChoices = [];
  g.state.relicChoices = [];
  g.state.treasure = null;
  return g;
}

describe('Kor and the Kor stall', () => {
  it('buying levels a gear piece; the price climbs and stops at the top', () => {
    const g = fresh();
    g.state.kor = 100;
    expect(g.gearPrice('iron_fist')).toBe(3);
    expect(g.dispatch({ type: 'buyGear', id: 'iron_fist' }).ok).toBe(true);
    expect(g.state.kor).toBe(97);
    expect(g.gearPrice('iron_fist')).toBe(5);
    g.dispatch({ type: 'buyGear', id: 'iron_fist' });
    g.dispatch({ type: 'buyGear', id: 'iron_fist' });
    expect(g.state.armyGear!.iron_fist).toBe(3);
    expect(g.gearPrice('iron_fist')).toBeUndefined();
    expect(g.dispatch({ type: 'buyGear', id: 'iron_fist' }).ok).toBe(false);
  });

  it('gear works through the modifiers: Demir Yumruk lifts every placed unit', () => {
    const g = fresh();
    g.state.units = [{ uid: 1, def: 'archer', tier: 1, slot: 'wall', hp: 1, cd: 0, alive: true, lvl: 1 }];
    const before = g.unitStats(g.state.units[0]!).atk;
    g.state.kor = 20;
    for (let k = 0; k < 3; k++) g.dispatch({ type: 'buyGear', id: 'iron_fist' });
    expect(g.unitStats(g.state.units[0]!).atk).toBeGreaterThan(before);
    expect(wornDef(reg, g.state.units[0]!)).toBeDefined();
  });

  it('Kader Eli gives one more Dürtme a day', () => {
    const g = fresh();
    g.state.kor = 10;
    g.dispatch({ type: 'buyGear', id: 'fate_hand' });
    (g as unknown as { beginDay: () => void }).beginDay();
    expect(g.state.nudges).toBe(g.balance.nudgesPerDay + 1);
  });

  it('selling gives half back and removes the gear', () => {
    const g = fresh();
    g.state.kor = 8;
    g.dispatch({ type: 'buyGear', id: 'iron_fist' });
    g.dispatch({ type: 'buyGear', id: 'iron_fist' });
    expect(g.state.kor).toBe(0);
    expect(g.dispatch({ type: 'sellGear', id: 'iron_fist' }).ok).toBe(true);
    expect(g.state.kor).toBe(4);
    expect(g.state.armyGear!.iron_fist).toBeUndefined();
  });

  it('not enough Kor is refused; a relic reroll costs 1', () => {
    const g = fresh();
    g.state.kor = 0;
    expect(g.dispatch({ type: 'buyGear', id: 'shield_oil' }).ok).toBe(false);
    (g as unknown as { offerRelics: (n: number) => void }).offerRelics(0);
    expect(g.dispatch({ type: 'korReroll' }).ok).toBe(false);
    g.state.kor = 1;
    expect(g.dispatch({ type: 'korReroll' }).ok).toBe(true);
    expect(g.state.kor).toBe(0);
    expect(g.state.relicChoices.length).toBeGreaterThan(0);
  });

  it('near misses leave Kor over a day of spins', () => {
    const g = fresh(21);
    g.state.gold = 2000;
    for (let i = 0; i < 60; i++) { g.dispatch({ type: 'spin' }); g.state.relicChoices = []; g.state.oddChoice = null; g.state.promotion = null; }
    expect(g.state.kor).toBeGreaterThan(0);
  });
});
