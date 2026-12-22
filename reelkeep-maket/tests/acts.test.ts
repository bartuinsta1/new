import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { DEFAULT_CONTENT as CONTENT } from '../src/core/data/content';
import { contentWith } from './helpers';

const solo = (enemy: string) => [{ id: 's', name: 's', groups: [{ enemy, count: 1, start: 0, every: 1 }] }];

describe('acts, new enemies, endless', () => {
  it('the campaign has 3 acts and 15 nights with a boss closing each act', () => {
    expect(CONTENT.nights.length).toBe(15);
    for (const n of [5, 10, 15]) {
      const night = CONTENT.nights[n - 1]!;
      expect(night.groups.some((gr) => CONTENT.enemies.find((e) => e.id === gr.enemy)?.boss)).toBe(true);
    }
  });

  it('armor reduces every hit but never below 1', () => {
    const g = new Game(1, contentWith({}, { nights: solo('man_at_arms') }));
    g.state.units.push({ uid: 900, def: 'archer', tier: 1, slot: 'wall', hp: 1, cd: 0, alive: true });
    const hits: number[] = [];
    g.bus.on('unitAttacked', (e) => hits.push(e.damage));
    g.dispatch({ type: 'startNight' });
    g.dispatch({ type: 'advance', ticks: 600 });
    expect(hits.length).toBeGreaterThan(0);
    const raw = g.unitStats(g.unit(900)!).atk;
    for (const h of hits) expect(h).toBe(Math.max(1, raw - 4));
  });

  it('shamans heal wounded enemies near them', () => {
    const night = [{ id: 'h', name: 'h', groups: [{ enemy: 'shaman', count: 1, start: 0, every: 1 }, { enemy: 'brute', count: 1, start: 0, every: 1 }] }];
    const g = new Game(1, contentWith({}, { nights: night }));
    g.dispatch({ type: 'startNight' });
    g.dispatch({ type: 'advance', ticks: 2 });
    const brute = g.state.enemies.find((e) => e.def === 'brute')!;
    brute.hp -= 50;
    const before = brute.hp;
    g.dispatch({ type: 'advance', ticks: 60 });
    expect(brute.hp).toBeGreaterThan(before);
  });

  it('after the last night you may continue into endless mode, which keeps getting harder', () => {
    const g = new Game(1, contentWith({}, { nights: solo('raider') }));
    g.state.units.push({ uid: 900, def: 'archer', tier: 3, slot: 'wall', hp: 1, cd: 0, alive: true });
    g.dispatch({ type: 'startNight' });
    for (let i = 0; i < 100 && g.state.phase === 'night'; i++) g.dispatch({ type: 'advance', ticks: 20 });
    expect(g.state.phase).toBe('victory');
    expect(g.dispatch({ type: 'continueEndless' }).ok).toBe(true);
    expect(g.state.endless).toBe(true);
    const a = g.nightDef()!;
    g.state.night += 1;
    const b = g.nightDef()!;
    expect(b.hpMult!).toBeGreaterThan(a.hpMult!);
  });
});
