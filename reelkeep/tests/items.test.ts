import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { contentWith } from './helpers';

function armed(seed = 3) {
  const g = new Game(seed, contentWith({ startGold: 400 }));
  for (let i = 0; i < 12 && g.state.units.length < 3; i++) {
    g.dispatch({ type: 'spin' });
    if (g.state.oddChoice) g.dispatch({ type: 'pickOdd', index: 0 });
    while (g.state.storm) g.dispatch({ type: 'spin' });
  }
  return g;
}

describe('Pazar items', () => {
  it('the stall shows four different items every day', () => {
    const g = new Game(1, DEFAULT_CONTENT);
    expect(g.state.itemOffers).toHaveLength(4);
    expect(new Set(g.state.itemOffers).size).toBe(4);
  });

  it('buying an item puts it on the unit, costs gold and lifts its stats', () => {
    const g = armed();
    const u = g.state.units.find((x) => g.reg.unit(x.def).role !== 'support')!;
    g.state.itemOffers = ['whetstone', 'mail', 'boots', 'frost'];
    const atk = g.unitStats(u).atk, hp = g.unitStats(u).maxHp, gold = g.state.gold;
    expect(g.dispatch({ type: 'buyItem', index: 0, uid: u.uid }).ok).toBe(true);
    expect(u.item).toBe('whetstone');
    expect(g.state.gold).toBe(gold - g.itemPrice('whetstone'));
    expect(g.unitStats(u).atk).toBeGreaterThan(atk);
    expect(g.dispatch({ type: 'buyItem', index: 0, uid: u.uid }).ok).toBe(true); // mail replaces it
    expect(u.item).toBe('mail');
    expect(g.unitStats(u).maxHp).toBeGreaterThan(hp);
    expect(g.state.itemOffers).toEqual(['boots', 'frost']);
  });

  it('gear for archers cannot go on a melee unit', () => {
    const g = armed();
    const u = g.state.units.find((x) => g.reg.unit(x.def).role === 'melee');
    if (!u) return;
    g.state.itemOffers = ['fork'];
    expect(g.dispatch({ type: 'buyItem', index: 0, uid: u.uid }).ok).toBe(false);
  });

  it('restocking the stall costs more each time in a day', () => {
    const g = armed();
    const c1 = g.rerollCost();
    expect(g.dispatch({ type: 'rerollItems' }).ok).toBe(true);
    expect(g.rerollCost()).toBe(c1 + 1);
  });

  it('items cost more in later acts', () => {
    const g = new Game(1, DEFAULT_CONTENT);
    const p1 = g.itemPrice('chalice');
    g.state.night = 11;
    expect(g.itemPrice('chalice')).toBeGreaterThan(p1);
  });
});
