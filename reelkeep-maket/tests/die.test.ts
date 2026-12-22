import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT as C } from '../src/core/data/content';
import { DEFAULT_DIE, engraveDie, inheritOffers, loadDynasty, newDynasty, runOptions, weakestFace } from '../src/core/dynasty';
import { Game } from '../src/core/game';

describe('Kader Zarı (the ruler\'s die)', () => {
  it('lands on one of its faces and that symbol is sealed into four cells of the next spin', () => {
    for (let seed = 1; seed < 30; seed++) {
      const g = new Game(seed);
      g.state.gold = 99;
      const seen: string[] = [];
      g.bus.on('dieThrown', (e) => seen.push(e.symbol));
      expect(g.dispatch({ type: 'throwDie' }).ok).toBe(true);
      const face = g.state.fate!;
      expect(seen).toEqual([face]);
      expect(DEFAULT_DIE).toContain(face);
      let spunFate: string | undefined;
      let sealed: string[] = [];
      g.bus.on('spun', (e) => { spunFate = e.fate; sealed = e.sealed.map((i) => e.grid[i]!); });
      g.dispatch({ type: 'spin' });
      expect(sealed).toEqual([face, face, face, face]);
      expect(spunFate).toBe(face);
      expect(g.state.fate).toBeNull();
    }
  });

  it('is thrown once per day, only in daylight, and not while its fate is pending', () => {
    const g = new Game(7);
    g.state.gold = 99;
    expect(g.dispatch({ type: 'throwDie' }).ok).toBe(true);
    expect(g.dispatch({ type: 'throwDie' }).ok).toBe(false); // fate pending
    g.dispatch({ type: 'spin' });
    expect(g.dispatch({ type: 'throwDie' }).ok).toBe(false); // already thrown today
    g.dispatch({ type: 'startNight' });
    expect(g.dispatch({ type: 'throwDie' }).ok).toBe(false);
    g.dispatch({ type: 'advance', ticks: 100000 });
    if (g.state.phase === 'day') expect(g.dispatch({ type: 'throwDie' }).ok).toBe(true);
  });

  it('replays exactly from the command log', () => {
    const g = new Game(42, C, { die: ['crown', 'crown', 'crown', 'crown', 'crown', 'crown'] });
    g.state.gold = 99;
    g.dispatch({ type: 'throwDie' });
    g.dispatch({ type: 'spin' });
    const r = Game.replay(g.bugReport());
    expect(r.state.grid).toEqual(g.state.grid);
    expect(r.state.grid).toHaveLength(30);
  });

  it('is inherited: the heir carves a symbol over the weakest face', () => {
    let d = newDynasty();
    expect(d.die).toEqual(DEFAULT_DIE);
    expect(weakestFace(d.die, C)).toBe(d.die.indexOf('skull'));
    d = engraveDie(d, 'sword', C);
    expect(d.die).not.toContain('skull');
    expect(d.die.filter((f) => f === 'sword')).toHaveLength(1);
    expect(runOptions(d).die).toEqual(d.die);
    expect(runOptions(newDynasty()).die).toBeUndefined();
    // survives a save round-trip; garbage falls back to the default die
    expect(loadDynasty(JSON.parse(JSON.stringify(d)), C).die).toEqual(d.die);
    expect(loadDynasty({ die: ['nope'] }, C).die).toEqual(DEFAULT_DIE);
  });

  it('offers the heir the symbols the reel held most, never a curse', () => {
    const s = new Game(3).state;
    s.pool = { skull: 9, shield: 5, coin: 4, bow: 4, crown: 1 };
    expect(inheritOffers(s, C)).toEqual(['shield', 'coin', 'bow']);
  });
});
