import { describe, expect, it } from 'vitest';
import { cueFor, RECIPES, type CueId } from '../src/audio/cues';
import { playRun } from './bot';

describe('sound map', () => {
  it('every recipe is a playable list of notes', () => {
    for (const [cue, notes] of Object.entries(RECIPES)) {
      expect(notes.length, cue).toBeGreaterThan(0);
      for (const n of notes) {
        expect(n.f, cue).toBeGreaterThan(0);
        expect(n.d, cue).toBeGreaterThan(0);
        expect(n.t, cue).toBeGreaterThanOrEqual(0);
        expect(n.v ?? 0.08, cue).toBeLessThanOrEqual(0.25); // nothing deafening
      }
    }
  });

  it('a full run maps events to known cues, and key moments are not silent', () => {
    const heard = new Set<CueId>();
    const g = playRun(7, 20000, true, (game) =>
      game.bus.onAny((e) => {
        const c = cueFor(e, (id) => !!game.reg.content.enemies.find((x) => x.id === id)?.boss);
        if (c) { expect(RECIPES[c]).toBeDefined(); heard.add(c); }
      }),
    );
    expect(g.state.phase === 'victory' || g.state.phase === 'defeat').toBe(true);
    for (const c of ['spin', 'summon', 'night', 'enemyDied', 'nightWon'] as CueId[]) expect(heard.has(c), c).toBe(true);
  });
});
