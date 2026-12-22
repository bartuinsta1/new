import { describe, expect, it } from 'vitest';
import { poolSize, rollOffers } from '../src/core/forge';
import { Game } from '../src/core/game';
import { countGrid, rollGrid } from '../src/core/reel';
import { createRegistry } from '../src/core/registry';
import { Rng } from '../src/core/rng';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { contentWith } from './helpers';

const rich = () => new Game(11, contentWith({ startGold: 200 }));

describe('blacksmith', () => {
  it('offers distinct, priced symbols and never skulls', () => {
    const reg = createRegistry(DEFAULT_CONTENT);
    for (let seed = 1; seed < 50; seed++) {
      const offers = rollOffers(new Rng(seed), reg);
      expect(offers).toHaveLength(DEFAULT_CONTENT.balance.forgeOffers);
      expect(new Set(offers.map((o) => o.symbol)).size).toBe(offers.length);
      for (const o of offers) {
        expect(o.symbol).not.toBe('skull');
        expect(o.price).toBe(reg.symbol(o.symbol).price);
      }
    }
  });

  it('buying adds the symbol to the pool and removes the offer', () => {
    const g = rich();
    const offer = g.state.offers[0]!;
    const before = g.state.pool[offer.symbol] ?? 0;
    const gold = g.state.gold;
    expect(g.dispatch({ type: 'forgeBuy', index: 0 }).ok).toBe(true);
    expect(g.state.pool[offer.symbol]).toBe(before + 1);
    expect(g.state.gold).toBe(gold - offer.price);
    expect(g.state.offers).toHaveLength(DEFAULT_CONTENT.balance.forgeOffers - 1);
    expect(g.dispatch({ type: 'forgeBuy', index: 5 }).ok).toBe(false);
  });

  it('removing a skull lowers the pool, and each removal costs more', () => {
    const g = rich();
    const c1 = g.removeCost();
    g.dispatch({ type: 'forgeRemove', symbol: 'skull' });
    expect(g.state.pool.skull).toBe(DEFAULT_CONTENT.balance.startingPool.skull! - 1);
    expect(g.removeCost()).toBe(c1 + DEFAULT_CONTENT.balance.forgeRemoveStep);
  });

  it('cannot shrink the reel below the minimum', () => {
    const g = new Game(1, contentWith({ startGold: 999, startingPool: { bow: 3, coin: 3 }, minPoolSize: 5 }));
    expect(g.dispatch({ type: 'forgeRemove', symbol: 'bow' }).ok).toBe(true);
    expect(poolSize(g.state.pool)).toBe(5);
    const r = g.dispatch({ type: 'forgeRemove', symbol: 'bow' });
    expect(r.ok).toBe(false);
    expect(g.dispatch({ type: 'forgeRemove', symbol: 'crown' }).ok).toBe(false); // not in pool
  });

  it('gilding is capped by copies owned and refused for skulls', () => {
    const g = new Game(1, contentWith({ startGold: 999, startingPool: { bow: 1, coin: 5, skull: 1 } }));
    expect(g.dispatch({ type: 'forgeGild', symbol: 'bow' }).ok).toBe(true);
    expect(g.dispatch({ type: 'forgeGild', symbol: 'bow' }).ok).toBe(false);
    expect(g.dispatch({ type: 'forgeGild', symbol: 'skull' }).ok).toBe(false);
  });

  it('removing a symbol never leaves more gilded copies than copies', () => {
    const g = new Game(1, contentWith({ startGold: 999, startingPool: { bow: 2, coin: 6 } }));
    g.dispatch({ type: 'forgeGild', symbol: 'bow' });
    g.dispatch({ type: 'forgeGild', symbol: 'bow' });
    g.dispatch({ type: 'forgeRemove', symbol: 'bow' });
    expect(g.state.gilded.bow).toBe(1);
  });

  it('a gilded cell counts double toward a win', () => {
    const counts = countGrid(['bow', 'bow', 'coin', 'coin', 'coin', 'skull', 'skull', 'coin', 'coin'], [true, false], { gildWeight: 2, symbolWeight: {} });
    expect(counts.bow).toBe(3);
  });

  it('fully gilded symbols always roll gilded', () => {
    const roll = rollGrid(new Rng(4), { bow: 2 }, { bow: 2 });
    expect(roll.gilded.every(Boolean)).toBe(true);
  });

  it('new offers appear at dawn; the forge is closed at night', () => {
    const g = new Game(1, contentWith({ startGold: 999 }, { nights: [
      { id: 'a', name: 'a', groups: [{ enemy: 'runner', count: 1, start: 0, every: 1 }] },
      { id: 'b', name: 'b', groups: [{ enemy: 'runner', count: 1, start: 0, every: 1 }] },
    ] }));
    g.dispatch({ type: 'forgeBuy', index: 0 });
    g.dispatch({ type: 'startNight' });
    expect(g.dispatch({ type: 'forgeBuy', index: 0 }).ok).toBe(false);
    // let the runner hit the undefended gate until the night ends? give it archers instead:
    g.state.units.push({ uid: 999, def: 'archer', tier: 3, slot: 'wall', hp: 999, cd: 0, alive: true });
    for (let i = 0; i < 100 && g.state.phase === 'night'; i++) g.dispatch({ type: 'advance', ticks: 10 });
    expect(g.state.phase).toBe('day');
    expect(g.state.offers).toHaveLength(DEFAULT_CONTENT.balance.forgeOffers);
  });
});

describe('interest', () => {
  it('pays +1 per 10 saved gold at dawn, capped', () => {
    const night = [{ id: 'q', name: 'q', groups: [{ enemy: 'raider', count: 1, start: 0, every: 1 }] }, { id: 'q2', name: 'q2', groups: [{ enemy: 'raider', count: 1, start: 0, every: 1 }] }];
    for (const [gold, expected] of [[8, 0], [25, 2], [200, 4]] as const) { // +1 bounty from the raider counts too
      const g = new Game(1, contentWith({}, { nights: night }));
      g.state.units.push({ uid: 900, def: 'archer', tier: 3, slot: 'wall', hp: 1, cd: 0, alive: true });
      g.state.gold = gold;
      let paid = 0;
      g.bus.on('goldChanged', (e) => { if (e.reason === 'interest') paid = e.delta; });
      g.dispatch({ type: 'startNight' });
      for (let i = 0; i < 200 && g.state.phase === 'night'; i++) g.dispatch({ type: 'advance', ticks: 20 });
      expect(paid, `gold ${gold}`).toBe(expected);
    }
  });
});
