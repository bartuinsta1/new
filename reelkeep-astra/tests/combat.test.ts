import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import type { NightDef } from '../src/core/types';
import { playRun } from './bot';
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
  it('an undefended gate breaks; the raider leaks: one blow to the king, then it is gone', () => {
    const g = new Game(1, contentWith({ gateHp: 20, kingHp: 3 }, { nights: oneRaider }));
    let broke = false, leaks = 0;
    g.bus.on('gateBroken', () => (broke = true));
    g.bus.on('enemyLeaked', () => leaks++);
    g.dispatch({ type: 'startNight' });
    runNight(g);
    expect(broke).toBe(true);
    expect(leaks).toBe(1);
    expect(g.state.kingHp).toBe(2);
    expect(g.state.phase).toBe('victory'); // the only night survived, barely
  });

  it('enough leaks kill the king', () => {
    const many: NightDef[] = [{ id: 'm', name: 'm', groups: [{ enemy: 'raider', count: 5, start: 0, every: 1 }] }];
    const g = new Game(1, contentWith({ gateHp: 20, kingHp: 3 }, { nights: many }));
    g.dispatch({ type: 'startNight' });
    g.state.lastStand = true; // the one refusal to fall is already spent (see legacy.test.ts)
    runNight(g);
    expect(g.state.kingHp).toBe(0);
    expect(g.state.phase).toBe('defeat');
  });

  it('each gate guard holds two enemies; the rest batter the gate', () => {
    const crowd: NightDef[] = [{ id: 'c', name: 'c', groups: [{ enemy: 'brute', count: 4, start: 0, every: 0.1 }] }];
    const g = new Game(1, contentWith({}, { nights: crowd }));
    g.state.units.push({ uid: 900, def: 'shieldbearer', tier: 3, slot: 'gate', hp: 1, cd: 0, alive: true });
    let gateHits = 0, guardHits = 0;
    g.bus.on('enemyAttacked', (e) => (e.target === 'gate' ? gateHits++ : e.target === 'unit' ? guardHits++ : 0));
    g.dispatch({ type: 'startNight' });
    g.dispatch({ type: 'advance', ticks: 400 });
    expect(guardHits).toBeGreaterThan(0);
    expect(gateHits).toBeGreaterThan(0);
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

  it('crossbows shoot wall defenders from range, and walk to the gate when the walls are empty', () => {
    const night = [{ id: 'c', name: 'c', groups: [{ enemy: 'crossbow', count: 1, start: 0, every: 1 }] }];
    const g = new Game(1, contentWith({}, { nights: night }));
    g.state.units.push({ uid: 900, def: 'knight', tier: 1, slot: 'wall', hp: 1, cd: 0, alive: true });
    g.dispatch({ type: 'startNight' });
    g.unit(900)!.hp = 1; // startNight heals to full; make it fragile
    let shotFrom = -1;
    g.bus.on('enemyAttacked', (e) => { if (e.target === 'unit' && shotFrom < 0) shotFrom = g.state.enemies[0]!.x; });
    g.dispatch({ type: 'advance', ticks: 300 });
    expect(shotFrom).toBeGreaterThan(0);
    expect(shotFrom).toBeLessThan(g.balance.zoneX.gate - 50); // shot from range
    expect(g.unit(900)!.alive).toBe(false);
    g.dispatch({ type: 'advance', ticks: 150 });
    expect(g.state.enemies[0]!.x).toBeGreaterThan(g.balance.zoneX.gate - 10); // walked in
  });

  it('regression: crossbows + healers can no longer stall a night forever (seed 95)', () => {
    const g = playRun(95, 20000, false);
    expect(['victory', 'defeat']).toContain(g.state.phase);
  }, 60000);

  it('enemies enrage after the time limit so every night ends', () => {
    const night = [{ id: 'e', name: 'e', groups: [{ enemy: 'raider', count: 1, start: 0, every: 1 }] }];
    const g = new Game(1, contentWith({ enrageAfter: 5 }, { nights: night }));
    // an unkillable wall of healed shieldbearers would stall forever without enrage
    g.state.units.push({ uid: 901, def: 'shieldbearer', tier: 3, slot: 'gate', hp: 1, cd: 0, alive: true });
    g.state.units.push({ uid: 902, def: 'priest', tier: 3, slot: 'courtyard', hp: 1, cd: 0, alive: true });
    g.state.units.push({ uid: 903, def: 'priest', tier: 3, slot: 'courtyard', hp: 1, cd: 0, alive: true });
    let enraged = false;
    g.bus.on('enemiesEnraged', () => (enraged = true));
    g.dispatch({ type: 'startNight' });
    for (let i = 0; i < 500 && g.state.phase === 'night'; i++) g.dispatch({ type: 'advance', ticks: 50 });
    expect(enraged).toBe(true);
    expect(g.state.phase).not.toBe('night');
  });
});
