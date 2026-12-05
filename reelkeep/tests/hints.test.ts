import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { HINTS, HintTracker } from '../src/render/hints';
import { playRun } from './bot';

describe('first-run hints', () => {
  it('the first hint is to spin; after spinning it never returns', () => {
    const g = new Game(1);
    const t = new HintTracker(new Set());
    expect(t.update(g.state).hint?.id).toBe('spin');
    g.dispatch({ type: 'spin' });
    const r = t.update(g.state);
    expect(r.changed).toBe(true);
    expect(t.seen.has('spin')).toBe(true);
    expect(r.hint?.id).not.toBe('spin');
  });

  it('during a full bot run most hints get shown and retired, without crashing', () => {
    const t = new HintTracker(new Set());
    const g = playRun(7, 20000, true, (game) => game.bus.onAny(() => t.update(game.state)));
    t.update(g.state);
    for (const id of ['spin', 'place', 'forge', 'relic']) expect(t.seen.has(id), id).toBe(true);
    expect(HINTS.length).toBe(new Set(HINTS.map((h) => h.id)).size);
  });
});
