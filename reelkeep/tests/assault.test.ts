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
});
