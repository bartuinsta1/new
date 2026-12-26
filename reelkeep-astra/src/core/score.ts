// The score of a run: one number to beat, the same rule everywhere (seeded runs, history, share text).

import { DIFFICULTIES, ladderMods, nightsSurvived, type RunOptions } from './dynasty';
import type { RunState } from './types';

export interface ScorePart { id: 'nights' | 'kills' | 'merges' | 'king' | 'village' | 'gold' | 'crown' | 'lord' | 'revenge'; points: number }

export function scoreParts(s: RunState, totalNights: number): ScorePart[] {
  const nights = nightsSurvived(s);
  const parts: ScorePart[] = [
    { id: 'nights', points: nights * 200 },
    { id: 'kills', points: s.stats.kills * 5 },
    { id: 'merges', points: s.stats.merges * 10 },
  ];
  if (nights >= totalNights) {
    // what still stands counts only for a king who won
    parts.push({ id: 'crown', points: 2000 }, { id: 'king', points: s.kingHp * 40 }, { id: 'village', points: s.houses.filter((h) => h > 0).length * 25 }, { id: 'gold', points: Math.min(100, s.gold) * 2 });
  }
  if (s.lordSlain) parts.push({ id: 'lord', points: 3000 });
  if (s.avenged) parts.push({ id: 'revenge', points: 300 });
  return parts.filter((p) => p.points > 0);
}

export function scoreOf(s: RunState, totalNights: number, o: RunOptions = {}): number {
  const k = DIFFICULTIES[o.difficulty ?? 'normal'].glory * ladderMods(o.ladder ?? 0).glory;
  return Math.round(scoreParts(s, totalNights).reduce((a, p) => a + p.points, 0) * k);
}
