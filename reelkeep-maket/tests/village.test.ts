import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { Game } from '../src/core/game';
import { createRegistry } from '../src/core/registry';
import { rollRelicChoices } from '../src/core/relics';
import { Rng } from '../src/core/rng';
import type { NightDef } from '../src/core/types';
import { contentWith } from './helpers';

const reg = createRegistry(DEFAULT_CONTENT);
const nights = (n: number, enemy = 'runner'): NightDef[] =>
  Array.from({ length: n }, (_, i) => ({ id: `v${i}`, name: 'v', groups: [{ enemy, count: 1, start: 0, every: 1 }] }));

function winNight(g: Game) {
  g.state.treasure = null;
  g.state.relicChoices = [];
  g.state.buildingChoices = [];
  g.dispatch({ type: 'startNight' });
  for (let i = 0; i < 2000 && g.state.phase === 'night'; i++) g.dispatch({ type: 'advance', ticks: 10 });
}

describe('village (Köy)', () => {
  it('starts with three houses and grows one per won night, paying tax', () => {
    const g = new Game(3, contentWith({ startGold: 0 }, { nights: nights(5) }));
    g.state.units.push({ uid: 900, def: 'archer', tier: 3, slot: 'wall', hp: 9999, cd: 0, alive: true });
    expect(g.state.houses).toEqual([2, 2, 2]);
    winNight(g);
    expect(g.state.houses).toHaveLength(4);
  });

  it('a leaking raider torches the newest standing house and still hits the king', () => {
    const g = new Game(3, contentWith({}, { nights: nights(3) }));
    g.state.gateHp = 0;
    g.state.houses = [2, 2, 2];
    const king = g.state.kingHp;
    g.dispatch({ type: 'startNight' });
    for (let i = 0; i < 2000 && g.state.phase === 'night'; i++) g.dispatch({ type: 'advance', ticks: 10 });
    expect(g.state.kingHp).toBeLessThan(king);
    expect(g.state.houses.slice(0, 3)).toEqual([2, 2, 1]);
  });

  it('repair mends the worst house first for gold', () => {
    const g = new Game(1);
    g.state.houses = [2, 0, 1];
    g.state.gold = 10;
    expect(g.dispatch({ type: 'repairHouse' }).ok).toBe(true);
    expect(g.state.houses).toEqual([2, 1, 1]);
    expect(g.state.gold).toBe(10 - DEFAULT_CONTENT.balance.houseRepair);
    g.state.houses = [2, 2];
    expect(g.dispatch({ type: 'repairHouse' }).ok).toBe(false);
  });

  it('every few houses the village offers a building; it blocks spinning and folds into the modifiers', () => {
    const g = new Game(3, contentWith({ startGold: 50 }, { nights: nights(6) }));
    g.state.units.push({ uid: 900, def: 'archer', tier: 3, slot: 'wall', hp: 9999, cd: 0, alive: true });
    while (g.state.houses.length % DEFAULT_CONTENT.balance.buildingEvery !== 0 && g.state.phase === 'day') winNight(g);
    expect(g.state.buildingChoices).toHaveLength(3);
    g.state.treasure = null;
    expect(g.dispatch({ type: 'spin' }).ok).toBe(false);
    g.state.buildingChoices = ['bld_tavern'];
    const cost = g.spinCost();
    expect(g.dispatch({ type: 'chooseBuilding', index: 0 }).ok).toBe(true);
    expect(g.state.buildings).toEqual(['bld_tavern']);
    expect(g.spinCost()).toBe(Math.max(1, cost - 1));
  });

  it('buildings are never offered as relics', () => {
    for (let seed = 1; seed < 40; seed++) {
      for (const id of rollRelicChoices(new Rng(seed), reg, [], 3)) expect(reg.relic(id).building).toBeFalsy();
    }
  });
});
