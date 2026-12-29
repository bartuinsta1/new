// The passing of the crown: testaments, the revenge night, the last stand, custom rules, scores.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT as C } from '../src/core/data/content';
import { bequeath, CUSTOM_LIMITS, loadCustom, loadDynasty, newDynasty, nextGoals, recordRun, revengeNight, runOptions, testaments, vaultCost, type Legacy } from '../src/core/dynasty';
import { Game } from '../src/core/game';
import { scoreOf, scoreParts } from '../src/core/score';
import type { NightDef } from '../src/core/types';
import { playRun } from './bot';
import { contentWith, runNight } from './helpers';

const crowd: NightDef[] = [{ id: 'm', name: 'm', groups: [{ enemy: 'raider', count: 6, start: 0, every: 1 }] }];
const withLegacy = (legacy: Legacy, content = C) => new Game(3, content, { legacy });

describe('testaments', () => {
  it('a fallen king offers three different things, and each reaches the heir', () => {
    let kinds = new Set<string>();
    for (const seed of [2, 5, 9]) {
      const g = playRun(seed);
      const offers = testaments(g.state, g.options, C);
      expect(offers).toHaveLength(3);
      expect(new Set(offers.map((o) => o.kind)).size).toBe(3);
      for (const o of offers) {
        kinds = kinds.add(o.kind);
        const d = loadDynasty(JSON.parse(JSON.stringify(bequeath(newDynasty(), o, g.state, g.totalNights()))), C);
        const plain = new Game(3, C, runOptions(newDynasty()));
        const heir = new Game(3, C, runOptions(d));
        if (o.kind === 'veteran') {
          const u = heir.state.units.find((q) => q.vet);
          expect(u?.def).toBe(o.unit.def);
          expect(u!.lvl).toBeGreaterThanOrEqual(2);
          expect(heir.state.units.length).toBe(plain.state.units.length + 1);
        } else if (o.kind === 'relic') expect(heir.state.relics).toContain(o.relic);
        else if (o.kind === 'gold') expect(heir.state.gold).toBe(plain.state.gold + o.gold);
        else expect(heir.state.kor).toBe((plain.state.kor ?? 0) + o.kor);
      }
    }
    expect(kinds.has('veteran') && kinds.has('relic') && kinds.has('gold')).toBe(true);
  });

  it('junk in the save never becomes a legacy', () => {
    for (const bad of [5, 'x', {}, { gold: -4 }, { unit: { def: 'dragon' } }, { relic: 'nope' }]) expect(loadDynasty({ ...newDynasty(), legacy: bad }, C).legacy).toBeNull();
    expect(loadDynasty({ ...newDynasty(), legacy: { gold: 9999 } }, C).legacy!.gold).toBe(99);
  });

  it('a run with a legacy replays exactly', () => {
    const o = { legacy: { unit: { def: 'knight', lvl: 3, vet: 2 }, relic: 'hourglass', gold: 6, revenge: 2 } };
    const g = playRun(11, undefined, undefined, undefined, undefined, o);
    expect(Game.replay(JSON.parse(JSON.stringify(g.bugReport()))).state).toEqual(g.state);
  });
});

describe('revenge night', () => {
  it('only a king who fell inside the campaign leaves one', () => {
    const g = new Game(1, C);
    g.state.night = 4;
    expect(revengeNight(g.state, 15)).toBeUndefined();
    g.state.phase = 'defeat';
    expect(revengeNight(g.state, 15)).toBe(4);
    g.state.endless = true;
    expect(revengeNight(g.state, 15)).toBeUndefined();
  });

  it('strengthens the army that night; winning it pays glory and a relic', () => {
    const c = contentWith({}, { nights: [{ id: 'a', name: 'a', groups: [{ enemy: 'raider', count: 1, start: 0, every: 1 }] }, ...crowd] });
    const g = withLegacy({ revenge: 1 }, c), plain = new Game(3, c);
    for (const q of [g, plain]) {
      q.state.units.push({ uid: 900, def: 'knight', tier: 3, slot: 'gate', hp: 400, cd: 0, alive: true });
      q.dispatch({ type: 'startNight' });
    }
    const atk = (q: Game) => q.unitStats(q.unit(900)!).atk;
    expect(atk(g)).toBeGreaterThan(atk(plain));
    let told = 0;
    g.bus.on('avenged', () => told++);
    runNight(g);
    expect(g.state.avenged).toBe(true);
    expect(told).toBe(1);
    expect(g.state.relicChoices.length).toBeGreaterThan(0);
    const e = recordRun(newDynasty(), g.state, 15).earned;
    g.state.avenged = false;
    expect(e).toBe(recordRun(newDynasty(), g.state, 15).earned + 5);
  });
});

describe('last stand', () => {
  const content = contentWith({ gateHp: 20, kingHp: 3 }, { nights: crowd });
  it('the king refuses to fall once, never twice', () => {
    const g = new Game(1, content);
    let stands = 0;
    g.bus.on('lastStand', () => stands++);
    g.dispatch({ type: 'startNight' });
    runNight(g);
    expect(stands).toBe(1);
    expect(g.state.phase).toBe('defeat');
  });
  it('Kâbus grants none', () => {
    const g = new Game(1, content, { difficulty: 'nightmare' });
    let stands = 0;
    g.bus.on('lastStand', () => stands++);
    g.dispatch({ type: 'startNight' });
    runNight(g);
    expect(stands).toBe(0);
    expect(g.state.phase).toBe('defeat');
  });
});

describe('custom rules', () => {
  it('bend the run and stay inside their limits', () => {
    const base = new Game(4, C), g = new Game(4, C, { custom: loadCustom({ enemyHp: 2, gold: 20, king: 6, relics: 3 }) });
    expect(g.state.gold).toBe(base.state.gold + 20);
    expect(g.kingMax()).toBe(base.kingMax() + 6);
    expect(g.state.relics.length).toBe(base.state.relics.length + 3);
    const wild = loadCustom({ enemyHp: 99, relics: -4, gold: 'x' });
    expect(wild.enemyHp).toBe(CUSTOM_LIMITS.enemyHp.max);
    expect(wild.relics).toBe(0);
    expect(wild.gold).toBe(0);
  });
});

describe('score', () => {
  it('grows with nights, counts the castle only on a win, and scales with difficulty', () => {
    const s = new Game(1, C).state;
    s.night = 6; s.stats.kills = 100;
    expect(scoreOf(s, 15)).toBe(5 * 200 + 500);
    expect(scoreParts(s, 15).some((p) => p.id === 'crown')).toBe(false);
    s.night = 16;
    expect(scoreParts(s, 15).some((p) => p.id === 'crown')).toBe(true);
    expect(scoreOf(s, 15, { difficulty: 'nightmare' })).toBeGreaterThan(scoreOf(s, 15));
  });
});

describe('goals', () => {
  it('put the nearest first and never exceed their need', () => {
    const d = { ...newDynasty(), glory: 500 };
    const g = nextGoals(d, C);
    expect(g[0]).toMatchObject({ kind: 'relic', have: vaultCost(d) });
    for (const q of g) expect(q.have).toBeLessThanOrEqual(q.need);
  });
});
