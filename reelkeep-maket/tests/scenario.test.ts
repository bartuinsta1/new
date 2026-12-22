import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { Game } from '../src/core/game';
import { createRegistry } from '../src/core/registry';
import { rollScenarios, scenarioSpeed } from '../src/core/scenario';
import type { NightDef } from '../src/core/types';
import { contentWith } from './helpers';

const reg = createRegistry(DEFAULT_CONTENT);
const nights = (acts: number[]): NightDef[] =>
  acts.map((act, i) => ({ id: `s${i}`, name: 's', act, groups: [{ enemy: 'runner', count: 2, start: 0, every: 2 }] }));

function play(g: Game) {
  g.state.treasure = null; g.state.relicChoices = []; g.state.buildingChoices = [];
  g.dispatch({ type: 'startNight' });
  for (let i = 0; i < 3000 && g.state.phase === 'night'; i++) g.dispatch({ type: 'advance', ticks: 10 });
}
const archer = (g: Game) => g.state.units.push({ uid: 900, def: 'archer', tier: 3, slot: 'wall', hp: 9999, cd: 0, alive: true });

describe('Kuşatma senaryoları', () => {
  it('act I offers the plain raid and one more; other acts offer two of three', () => {
    for (let seed = 1; seed < 30; seed++) {
      const a = rollScenarios(reg, seed, 1);
      expect(a[0]).toBe('raid');
      expect(a).toHaveLength(2);
      const b = rollScenarios(reg, seed, 2);
      expect(new Set(b).size).toBe(2);
      for (const id of b) expect(reg.content.scenarios!.find((x) => x.id === id)!.act).toBe(2);
    }
  });

  it('a run starts with a choice; starting the night unchosen takes the first', () => {
    const g = new Game(5);
    expect(g.state.scenarioChoices).toHaveLength(2);
    expect(g.dispatch({ type: 'spin' }).ok).toBe(true);
    g.dispatch({ type: 'startNight' });
    expect(g.state.scenario).toBe('raid');
  });

  it('choosing sets the scenario and its effects fold into the modifiers', () => {
    const g = new Game(5);
    g.state.scenarioChoices = ['fog', 'bell'];
    expect(g.dispatch({ type: 'chooseScenario', index: 0 }).ok).toBe(true);
    expect(g.scenario()?.id).toBe('fog');
    expect(g.mods().role.healer?.atk).toBeCloseTo(0.5);
  });

  it('a new act pays the old scenario and offers the next', () => {
    const g = new Game(3, contentWith({ startGold: 0 }, { nights: nights([1, 2, 2]) }));
    archer(g);
    g.dispatch({ type: 'chooseScenario', index: 0 }); // raid: +15 gold at act end
    play(g);
    expect(g.state.scenario).toBeNull();
    expect(g.state.scenarioAct).toBe(2);
    expect(g.state.scenarioChoices).toHaveLength(2);
  });

  it('Son Nöbet: an unhurt king turns the chest golden, a hurt one loses it', () => {
    const g = new Game(3, contentWith({}, { nights: nights([3, 3, 3]) }));
    archer(g);
    g.state.scenarioChoices = ['vigil'];
    g.dispatch({ type: 'chooseScenario', index: 0 });
    play(g);
    expect(g.state.treasure?.golden).toBe(true);
    g.state.gateHp = 0;
    g.state.units = [];
    play(g);
    expect(g.state.treasure).toBeNull();
  });

  it('Çan Kulesi quickens enemies over the night, up to the cap', () => {
    const bell = reg.content.scenarios!.find((x) => x.id === 'bell')!;
    expect(scenarioSpeed(bell, 0)).toBe(1);
    expect(scenarioSpeed(bell, 30)).toBeGreaterThan(1.1);
    expect(scenarioSpeed(bell, 999)).toBeCloseTo(1.4);
  });

  it('Demir Yürüyüş halves the first wound', () => {
    const g = new Game(3, contentWith({}, { nights: nights([3, 3]) }));
    g.state.scenarioChoices = ['iron'];
    g.dispatch({ type: 'chooseScenario', index: 0 });
    g.state.units.push({ uid: 901, def: 'archer', tier: 1, slot: 'wall', hp: 999, cd: 0, alive: true });
    const hits: number[] = [];
    g.bus.on('unitAttacked', (e) => hits.push(e.damage));
    g.dispatch({ type: 'startNight' });
    for (let i = 0; i < 400 && hits.length < 2; i++) g.dispatch({ type: 'advance', ticks: 5 });
    expect(hits[0]).toBeLessThan(hits[1]!);
  });
});
