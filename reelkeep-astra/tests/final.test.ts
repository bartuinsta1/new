import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT } from '../src/core/data/content';
import { loadDynasty, newDynasty, PACT_CHAINS, recordRun, runOptions } from '../src/core/dynasty';
import { FINAL_CHAINS, Game } from '../src/core/game';

const toNight = (g: Game, n: number) => {
  g.state.night = n;
  (g as unknown as { beginDay: () => void }).beginDay();
};
const shields = (n: number) => Array.from({ length: 30 }, (_, i) => (i < n ? 'shield' : ['coin', 'bow', 'spear', 'cross', 'potion'][i % 5]!));

describe('final: Çarkın Efendisi', () => {
  it('the final run has a fourth act of five nights', () => {
    const plain = new Game(1);
    const g = new Game(1, DEFAULT_CONTENT, { final: true });
    expect(g.totalNights()).toBe(plain.totalNights() + 5);
    expect(g.nights().at(-1)!.groups.some((x) => x.enemy === 'reel_lord')).toBe(true);
  });

  it('the Lord wakes with his chains and throws chain cells into the reel', () => {
    const g = new Game(2, DEFAULT_CONTENT, { final: true });
    const seen: string[] = [];
    g.bus.on('lordAwakes', () => seen.push('awake'));
    g.bus.on('lordLocked', (e) => seen.push(`locked${e.cells.length}`));
    toNight(g, 16);
    expect(g.state.lordChains).toBe(FINAL_CHAINS);
    g.state.gold = 99;
    expect(g.dispatch({ type: 'spin' }).ok).toBe(true);
    expect(seen).toEqual(['awake', 'locked2']);
  });

  it('chain cells never win and never curse', () => {
    const g = new Game(3, DEFAULT_CONTENT, { final: true });
    toNight(g, 16);
    g.state.rig = [{ grid: Array.from({ length: 30 }, (_, i) => (i < 12 ? 'chain' : ['coin', 'bow', 'spear', 'cross', 'potion', 'sword'][i % 6]!)) }];
    const units = g.state.units.length;
    g.dispatch({ type: 'spin' });
    expect(g.state.curse).toBe(0);
    expect(g.state.units.length).toBe(units);
  });

  it('a win of ten or more breaks one chain per spin', () => {
    const g = new Game(4, DEFAULT_CONTENT, { final: true });
    toNight(g, 16);
    g.state.gold = 99;
    g.state.rig = [{ grid: shields(10) }, { grid: shields(9) }];
    const broke: number[] = [];
    g.bus.on('lordChainBroken', (e) => broke.push(e.left));
    g.dispatch({ type: 'spin' });
    g.dispatch({ type: 'spin' });
    expect(broke).toEqual([FINAL_CHAINS - 1]);
  });

  it('the Lord steals the die on the second day', () => {
    const g = new Game(5, DEFAULT_CONTENT, { final: true });
    toNight(g, 17);
    expect(g.state.dieThrown).toBe(true);
    expect(g.dispatch({ type: 'throwDie' }).ok).toBe(false);
  });

  it('a normal run has no chains and no Lord', () => {
    const g = new Game(6);
    toNight(g, 15);
    expect(g.state.lordChains).toBeUndefined();
    expect(DEFAULT_CONTENT.symbols.find((s) => s.id === 'chain')!.kind).toBe('lock');
  });

  it('the dynasty: wins break chains, five open the final, slaying is remembered', () => {
    const g = new Game(7);
    g.state.night = g.totalNights() + 1;
    let d = newDynasty();
    d = recordRun(d, g.state, g.totalNights()).dynasty;
    expect(d.chains).toBe(1);
    d = { ...d, chains: PACT_CHAINS, final: true, pick: 'berengar' };
    expect(runOptions(d).final).toBe(true);
    const f = new Game(8, DEFAULT_CONTENT, { final: true });
    f.state.night = f.totalNights() + 1;
    f.state.lordSlain = true;
    const after = recordRun(d, f.state, f.totalNights(), 0, 'normal', 'berengar').dynasty;
    expect(after.slainBy).toEqual(['berengar']);
    expect(after.final).toBe(false);
    expect(loadDynasty({ chains: 3, final: true }, DEFAULT_CONTENT).final).toBe(false);
    expect(loadDynasty(after, DEFAULT_CONTENT).slainBy).toEqual(['berengar']);
  });

  it('a final run replays exactly', () => {
    const g = new Game(9, DEFAULT_CONTENT, { final: true });
    g.dispatch({ type: 'spin' });
    g.dispatch({ type: 'spin' });
    expect(Game.replay(g.bugReport()).state.grid).toEqual(g.state.grid);
  });

  it('slaying the Lord ends the story and opens Kâbus with the chains bound again', () => {
    const d = { ...newDynasty(), chains: PACT_CHAINS, final: true };
    const f = new Game(9, DEFAULT_CONTENT, { final: true });
    f.state.night = f.totalNights() + 1;
    f.state.lordSlain = true;
    const after = recordRun(d, f.state, f.totalNights(), 0, 'normal', 'berengar').dynasty;
    expect(after.chains).toBe(0);
    expect(after.final).toBe(false);
    expect(after.cycle).toBe(1);
    expect(after.difficulty).toBe('nightmare');
    expect(loadDynasty(after, DEFAULT_CONTENT).difficulty).toBe('nightmare');
    expect(loadDynasty({ ...after, cycle: 0 }, DEFAULT_CONTENT).difficulty).toBe('normal');
    // the Lord's fall is not the end of the road: the player may ride on
    f.state.phase = 'victory';
    expect(f.dispatch({ type: 'continueEndless' }).ok).toBe(true);
  });
});
