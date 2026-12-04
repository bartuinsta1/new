import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import type { NightDef } from '../src/core/types';
import { contentWith } from './helpers';

const oneRaider: NightDef[] = [{ id: 't', name: 't', groups: [{ enemy: 'raider', count: 1, start: 0, every: 1 }] }];
const oneRam: NightDef[] = [{ id: 't', name: 't', groups: [{ enemy: 'ram', count: 1, start: 0, every: 1 }] }];

function runNight(g: Game, maxTicks = 5000) {
  let t = 0;
  while (g.state.phase === 'night' && t < maxTicks) {
    g.dispatch({ type: 'advance', ticks: 10 });
    t += 10;
  }
}

describe('night combat', () => {
  it('an undefended gate gets hit, then the night ends when the raider dies or the king falls', () => {
    const g = new Game(1, contentWith({ gateHp: 20, kingHp: 3 }, { nights: oneRaider }));
    g.dispatch({ type: 'startNight' });
    runNight(g);
    // nobody kills the raider → gate breaks → king dies
    expect(g.state.gateHp).toBe(0);
    expect(g.state.phase).toBe('defeat');
  });

  it('archers on the wall kill a raider before it reaches the gate', () => {
    const g = new Game(1, contentWith({ startingPool: { bow: 1 }, startGold: 100 }, { nights: oneRaider }));
    g.dispatch({ type: 'spin' });
    for (const u of [...g.state.units]) g.dispatch({ type: 'place', uid: u.uid, slot: 'wall' });
    const gate = g.state.gateHp;
    g.dispatch({ type: 'startNight' });
    runNight(g);
    expect(g.state.phase).toBe('victory');
    expect(g.state.gateHp).toBeGreaterThanOrEqual(gate);
    expect(g.state.stats.kills).toBe(1);
  });

  it('siege enemies ignore gate defenders and hit the gate', () => {
    const g = new Game(1, contentWith({ startingPool: { shield: 1 }, startGold: 100 }, { nights: oneRam }));
    g.dispatch({ type: 'spin' });
    const guard = g.state.units[0]!;
    g.dispatch({ type: 'place', uid: guard.uid, slot: 'gate' });
    let gateHits = 0;
    let unitHits = 0;
    g.bus.on('enemyAttacked', (e) => (e.target === 'gate' ? gateHits++ : e.target === 'unit' ? unitHits++ : 0));
    g.dispatch({ type: 'startNight' });
    runNight(g);
    expect(gateHits).toBeGreaterThan(0);
    expect(unitHits).toBe(0);
  });

  it('winning a night pays gold, repairs the gate and resets curse', () => {
    const g = new Game(1, contentWith({ startingPool: { bow: 1 }, startGold: 100 }, { nights: [oneRaider[0]!, { ...oneRaider[0]!, id: 't2' }] }));
    g.dispatch({ type: 'spin' });
    for (const u of [...g.state.units]) g.dispatch({ type: 'place', uid: u.uid, slot: 'wall' });
    g.state.curse = 3;
    const gold = g.state.gold;
    g.dispatch({ type: 'startNight' });
    runNight(g);
    expect(g.state.phase).toBe('day');
    expect(g.state.night).toBe(2);
    expect(g.state.curse).toBe(0);
    expect(g.state.gold).toBeGreaterThan(gold);
  });

  it('commands outside their phase are rejected', () => {
    const g = new Game(1);
    expect(g.dispatch({ type: 'advance', ticks: 1 }).ok).toBe(false);
    g.dispatch({ type: 'startNight' });
    expect(g.dispatch({ type: 'spin' }).ok).toBe(false);
    expect(g.dispatch({ type: 'startNight' }).ok).toBe(false);
  });
});
