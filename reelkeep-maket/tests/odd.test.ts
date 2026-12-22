import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { contentWith } from './helpers';

describe('Tuhaf Birleşimler (odd pairings)', () => {
  it('two unrelated symbols winning in one spin offer a pick of two odd rewards, once per run', () => {
    // a pool of only bows and crowns: both win on nearly every spin
    const g = new Game(4, contentWith({ startingPool: { bow: 3, crown: 3 }, startGold: 500 }));
    let offered = 0;
    g.bus.on('oddOffered', () => offered++);
    for (let i = 0; i < 6 && !g.state.oddChoice; i++) g.dispatch({ type: 'spin' });
    expect(g.state.oddChoice).toBe('bow_crown');
    // the choice blocks spinning and nightfall until it is made
    expect(g.dispatch({ type: 'spin' }).ok).toBe(false);
    expect(g.dispatch({ type: 'startNight' }).ok).toBe(false);
    expect(g.dispatch({ type: 'pickOdd', index: 5 }).ok).toBe(false);
    expect(g.dispatch({ type: 'pickOdd', index: 1 }).ok).toBe(true);
    expect(g.state.units.some((u) => u.def === 'princess')).toBe(true);
    g.state.storm = null;
    for (let i = 0; i < 6; i++) g.dispatch({ type: 'spin' });
    expect(offered).toBe(1); // never offered twice
  });

  it('a relic option is granted as a relic, and odd relics never show at dawn', () => {
    const g = new Game(1, contentWith({ startGold: 50 }));
    g.state.oddChoice = 'shield_coin';
    const gate = g.gateMax();
    expect(g.dispatch({ type: 'pickOdd', index: 1 }).ok).toBe(true);
    expect(g.state.relics).toContain('golden_gate');
    expect(g.gateMax()).toBeGreaterThan(gate);
    for (let seed = 1; seed < 60; seed++) expect(new Game(seed).state.relicChoices).not.toContain('golden_gate');
  });

  it('odd quirks: curse lifts the heretic, kills grow the ghoul, the poet lifts every zone', () => {
    const g = new Game(1);
    g.state.units.push({ uid: 900, def: 'heretic', tier: 1, slot: 'wall', hp: 30, cd: 0, alive: true });
    const calm = g.unitStats(g.unit(900)!).atk;
    g.state.curse = 5;
    expect(g.unitStats(g.unit(900)!).atk).toBeGreaterThan(calm);
    g.state.units.push({ uid: 901, def: 'vain_ghoul', tier: 1, slot: 'gate', hp: 80, cd: 0, alive: true });
    const before = g.unitStats(g.unit(901)!).atk;
    g.unit(901)!.kills = 4;
    expect(g.unitStats(g.unit(901)!).atk).toBeGreaterThan(before);
    const wallAtk = g.unitStats(g.unit(900)!).atk;
    g.state.units.push({ uid: 902, def: 'poet', tier: 1, slot: 'courtyard', hp: 40, cd: 0, alive: true });
    expect(g.unitStats(g.unit(900)!).atk).toBeGreaterThan(wallAtk);
  });
});
