import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { contentWith } from './helpers';
import type { NightDef } from '../src/core/types';

const fort = (fortHp: number): NightDef[] => [{
  id: 'a1', name: 'Hücum: Deneme', act: 1, groups: [{ enemy: 'raider', count: 1, start: 30, every: 1 }],
  assault: { fortHp, treasury: 25, posts: [{ enemy: 'raider', count: 1, post: 'gate' }, { enemy: 'crossbow', count: 1, post: 'wall' }] },
}, { id: 't2', name: 'Sonra', act: 1, groups: [{ enemy: 'raider', count: 1, start: 1, every: 1 }] }];

function army(g: Game) {
  for (let i = 0; i < 20 && g.state.units.length < 5; i++) g.dispatch({ type: 'spin' });
  for (const u of [...g.state.units]) g.dispatch({ type: 'place', uid: u.uid, slot: 'gate' }) || g.dispatch({ type: 'place', uid: u.uid, slot: 'wall' });
  for (const u of [...g.state.units]) if (u.slot === 'bench') g.dispatch({ type: 'place', uid: u.uid, slot: 'wall' });
}
const run = (g: Game) => { for (let t = 0; t < 3000 && g.state.phase === 'night'; t++) g.dispatch({ type: 'advance', ticks: 1 }); };

describe('Hücum', () => {
  it('the army storms a weak fort and takes its treasury', () => {
    const g = new Game(2, contentWith({ startGold: 300, startingPool: { shield: 3, bow: 3 } }, { nights: fort(80) }));
    army(g);
    let fell = 0, treasury = 0;
    g.bus.on('fortFallen', (e) => { fell++; treasury = e.treasury; });
    g.dispatch({ type: 'startNight' });
    expect(g.state.assault).toBeTruthy();
    expect(g.state.units.filter((u) => u.slot !== 'bench').every((u) => u.x !== undefined)).toBe(true);
    run(g);
    expect(fell).toBe(1);
    expect(treasury).toBe(25);
    expect(g.state.phase).toBe('day');
    expect(g.state.night).toBe(2);
    expect(g.state.units.every((u) => u.x === undefined)).toBe(true);
  });

  it('a failed march never kills the king, but the fallen are captured', () => {
    const g = new Game(3, contentWith({ startGold: 300, startingPool: { bow: 1 } }, { nights: fort(1e7) }));
    g.dispatch({ type: 'spin' });
    for (const u of [...g.state.units]) g.dispatch({ type: 'place', uid: u.uid, slot: 'wall' });
    g.state.kingHp = 2;
    let defied = 0;
    g.bus.on('kingDefied', () => defied++);
    g.dispatch({ type: 'startNight' });
    run(g);
    expect(defied).toBe(1);
    expect(g.state.kingHp).toBe(1);
    expect(g.state.phase).toBe('day');
  });

  it('a fallen fort opens its strongroom: a relic choice at dawn, before the chest', () => {
    const g = new Game(2, contentWith({ startGold: 300, startingPool: { shield: 3, bow: 3 } }, { nights: fort(80) }));
    army(g);
    let spoils = -1;
    g.bus.on('fortSpoils', (e) => { spoils = e.grade; });
    g.dispatch({ type: 'startNight' });
    run(g);
    expect(spoils).toBe(0);
    expect(g.state.relicChoices.length).toBeGreaterThan(0);
    expect(g.state.fortSpoils).toBeUndefined();
    expect(g.dispatch({ type: 'takeTreasure', index: 0 }).ok).toBe(false);
    expect(g.dispatch({ type: 'chooseRelic', index: 0 }).ok).toBe(true);
    expect(g.dispatch({ type: 'takeTreasure', index: 0 }).ok).toBe(true);
  });

  it('the march order is chosen by day and changes how the army fights', () => {
    const play = (f?: 'wall' | 'storm' | 'siege') => {
      const g = new Game(2, contentWith({ startGold: 300, startingPool: { shield: 3, bow: 3 } }, { nights: fort(1e7) }));
      army(g);
      if (f) expect(g.dispatch({ type: 'formation', id: f }).ok).toBe(true);
      let hit = 0, ticks = 0;
      g.bus.on('fortHit', (e) => { hit += e.damage; });
      g.dispatch({ type: 'startNight' });
      for (; ticks < 3000 && g.state.phase === 'night' && !hit; ticks++) g.dispatch({ type: 'advance', ticks: 1 });
      return { g, ticks };
    };
    const wall = play(), storm = play('storm');
    expect(storm.g.state.formation).toBe('storm');
    expect(storm.ticks).toBeLessThan(wall.ticks); // they run
    const g = new Game(1, contentWith({ startGold: 300 }, { nights: fort(80) }));
    expect(g.dispatch({ type: 'formation', id: 'nope' as never }).ok).toBe(false);
    g.dispatch({ type: 'startNight' });
    expect(g.dispatch({ type: 'formation', id: 'siege' }).ok).toBe(false); // not at night
  });

  it('the fort answers with announced reinforcement waves while it stands', () => {
    const g = new Game(2, contentWith({ startGold: 300, startingPool: { shield: 3, bow: 3 } }, { nights: fort(1e7) }));
    army(g);
    const waves: number[] = [];
    g.bus.on('assaultWave', (e) => { waves.push(e.wave); expect(e.count).toBeLessThanOrEqual(4); });
    g.dispatch({ type: 'startNight' });
    expect(g.state.assault!.waves).toBeGreaterThanOrEqual(5);
    expect(g.state.pending.every((p) => p.wave)).toBe(true);
    run(g);
    expect(waves.length).toBeGreaterThanOrEqual(5);
    expect(waves).toEqual([...waves].sort((a, b) => a - b));
  });

  it('a fallen gate sends no more waves, and a cracked one sends weaker defenders', async () => {
    const { waveHp } = await import('../src/core/assault');
    expect(waveHp(100, 100)).toBe(1);
    expect(waveHp(0, 100)).toBeCloseTo(0.6);
    const g = new Game(2, contentWith({ startGold: 300, startingPool: { shield: 3, bow: 3 } }, { nights: fort(1e7) }));
    army(g);
    g.dispatch({ type: 'startNight' });
    g.dispatch({ type: 'advance', ticks: g.state.pending[0]!.atTick - 1 });
    let spawned = 0;
    g.bus.on('enemySpawned', () => spawned++);
    g.state.assault!.fortHp = 0;
    g.dispatch({ type: 'advance', ticks: 5 });
    expect(spawned).toBe(0);
  });

  it('on a Hücum night the edict is read as its marching counterpart', () => {
    const g = new Game(2, contentWith({ startGold: 300, startingPool: { shield: 3, bow: 3 } }, { nights: fort(1e7) }));
    army(g);
    g.state.edict = 'oil';
    expect(g.edictDef().id).toBe('volley'); // shown by day before the march, too
    g.state.edict = 'repair';
    g.dispatch({ type: 'startNight' });
    const a = g.state.assault!;
    let used = '';
    g.bus.on('edictUsed', (e) => { used = e.edict; });
    expect(g.dispatch({ type: 'edict' }).ok).toBe(true);
    expect(used).toBe('ram');
    expect(a.fortHp).toBe(a.fortMax - Math.round(a.fortMax * 0.2));
  });
});

