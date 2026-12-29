// Sound map: which game event plays which sound. Pure data, no WebAudio, so it
// is tested like content. To change a sound, edit RECIPES; to swap in recorded
// audio files later, keep the cue ids and replace the player in sfx.ts.

import type { GameEvent } from '../core/events';

export type CueId =
  | 'spin' | 'line' | 'cluster' | 'summon' | 'merge' | 'place' | 'sell' | 'coin' | 'curse' | 'seal'
  | 'night' | 'day' | 'victory' | 'defeat' | 'shoot' | 'hit' | 'heal' | 'gateHit' | 'unitFell'
  | 'enemyDied' | 'bossDied' | 'gateBroken' | 'enrage' | 'kingHurt' | 'nightWon' | 'forge' | 'relic'
  | 'relicPick' | 'edict' | 'error' | 'bossHorn' | 'aura' | 'frenzy'
  // played by the reel show (render/reelshow.ts), not by a game event
  | 'reelStop' | 'tease' | 'nearMiss' | 'jackpot'
  | 'boom' | 'die' | 'gambleWon' | 'gambleLost';

/** One tone. Frequencies in Hz, times in seconds from cue start. */
export interface Note {
  f: number;
  t: number;
  d: number;
  wave?: OscillatorType | 'noise';
  v?: number;
  to?: number; // slide target frequency (for noise: the filter's)
  /** noise filter (default bandpass) */
  filt?: BiquadFilterType;
  q?: number;
  /** -1 left … 1 right */
  pan?: number;
  /** share sent to the hall reverb, 0..1 (default 0.15) */
  rev?: number;
}

/** null = this event is silent (too frequent or not worth a sound). */
export function cueFor(e: GameEvent, isBoss: (def: string) => boolean): CueId | null {
  switch (e.type) {
    case 'spun': return 'spin';
    case 'nudged': return 'reelStop';
    case 'reelCore': return e.core === 'piggyBroke' ? 'coin' : null;
    case 'piggyChanged': return null;
    case 'lordAwakes': return 'bossHorn';
    case 'lordLocked': return null;
    case 'formationSet': return 'place';
    case 'fortSpoils': return null;
    case 'lordChainBroken': return 'gateBroken';
    case 'dieStolen': return 'curse';
    case 'lordSpun': return 'jackpot';
    case 'lordSlain': return 'victory';
    case 'lastStand': return 'gateBroken';
    case 'revengeNight': return 'bossHorn';
    case 'avenged': return 'jackpot';
    case 'korChanged': return e.delta > 0 ? 'coin' : null;
    case 'gearBought': return 'forge';
    case 'gearSold': return 'sell';
    case 'dieThrown': return 'die';
    case 'streakBonus': return 'line';
    case 'gambled': return e.won ? 'gambleWon' : 'gambleLost';
    case 'symbolWon': return e.mult > 1 ? 'line' : 'cluster';
    case 'runeFizzled': return 'curse';
    case 'stormStarted': case 'stormExtended': return 'jackpot';
    case 'stormEnded': return null;
    case 'enemyKnocked': case 'enemyRaised': case 'enemySplit': case 'enemySurfaced': case 'enemyBlinked': return null;
    case 'unitStunned': return 'hit';
    case 'unitRevived': return 'relicPick';
    case 'assaultStarted': return 'night';
    case 'fortHit': return null;
    case 'assaultWave': case 'assaultWaveBroken': return null;
    case 'fortFallen': return 'gateBroken';
    case 'assaultFailed': return 'kingHurt';
    case 'kingDefied': return null;
    case 'enemyExploded': return 'boom';
    case 'enemyBombarded': return 'gateHit';
    case 'enemyStole': return 'sell';
    case 'curseHexed': return 'curse';
    case 'oddOffered': return 'relic';
    case 'oddPicked': return 'relicPick';
    case 'unitSummoned': return 'summon';
    case 'unitAutoSold': return 'sell';
    case 'unitMerged': return 'merge';
    case 'unitAbsorbed': return 'merge';
    case 'promotionOffered': return 'relic';
    case 'unitPromoted': return 'relicPick';
    case 'unitPlaced': return 'place';
    case 'unitSold': return 'sell';
    case 'goldChanged': return e.delta > 0 && e.reason !== 'bounty' && e.reason !== 'sell' ? 'coin' : null;
    case 'curseChanged': return e.curse > 0 ? 'curse' : null;
    case 'sealChanged': return e.seal > 0 ? 'seal' : null;
    case 'phaseChanged':
      return e.phase === 'night' ? 'night' : e.phase === 'day' ? 'day' : e.phase === 'victory' ? 'victory' : 'defeat';
    case 'enemySpawned': return null;
    case 'unitAttacked': return 'shoot';
    case 'unitHealed': return 'heal';
    case 'enemyAttacked': return e.target === 'gate' ? 'gateHit' : 'hit';
    case 'unitFell': return 'unitFell';
    case 'enemyDied': return isBoss(e.def) ? 'bossDied' : 'enemyDied';
    case 'gateBroken': return 'gateBroken';
    case 'enemiesEnraged': return 'enrage';
    case 'bossSummoned': return 'bossHorn';
    case 'auraPulse': return 'aura';
    case 'bossFrenzy': return 'frenzy';
    case 'kingDamaged': return 'kingHurt';
    case 'enemyLeaked': return null; // kingDamaged already plays
    case 'nightWon': return 'nightWon';
    case 'offersRolled': case 'itemsRolled': return null;
    case 'itemBought': return 'forge';
    case 'forgeBought': case 'forgeRemoved': case 'forgeGilded': return 'forge';
    case 'relicsOffered': return 'relic';
    case 'relicGained': return 'relicPick';
    case 'treasureRolled': return 'relic';
    case 'treasureTaken': return 'relicPick';
    case 'houseHit': return 'boom';
    case 'houseBuilt': return 'relicPick';
    case 'houseRepaired': return 'relicPick';
    case 'buildingsOffered': return 'relic';
    case 'buildingBuilt': return 'relicPick';
    case 'scenariosOffered': return 'relic';
    case 'scenarioChosen': return 'relicPick';
    case 'scenarioDone': return 'relicPick';
    case 'convoyPassed': return 'relicPick';
    case 'vigilKept': return 'relicPick';
    case 'edictUsed': return 'edict';
    case 'edictChanged': return 'place';
    case 'commandRejected': return 'error';
  }
}

/** Minimum seconds between two plays of the same cue (combat fires many events). */
export const COOLDOWN: Partial<Record<CueId, number>> = {
  reelStop: 0.04, boom: 0.15, shoot: 0.07, hit: 0.09, gateHit: 0.12, heal: 0.25, enemyDied: 0.06, coin: 0.05, curse: 0.1, error: 0.2, place: 0.05,
};

// notes: C4 262, D4 294, E4 330, G4 392, A4 440, C5 523, E5 659, G5 784, C6 1047
export const RECIPES: Record<CueId, Note[]> = {
  spin: [0, 1, 2, 3, 4].map((i) => ({ f: 600 + i * 90, t: i * 0.035, d: 0.03, wave: 'square' as const, v: 0.05 })),
  line: [{ f: 523, t: 0, d: 0.08, wave: 'square', v: 0.08 }, { f: 659, t: 0.07, d: 0.08, wave: 'square', v: 0.08 }, { f: 784, t: 0.14, d: 0.16, wave: 'square', v: 0.08 }],
  cluster: [{ f: 392, t: 0, d: 0.07, wave: 'triangle', v: 0.12 }, { f: 523, t: 0.06, d: 0.12, wave: 'triangle', v: 0.12 }],
  summon: [{ f: 220, t: 0, d: 0.15, wave: 'triangle', v: 0.12, to: 440 }],
  merge: [{ f: 523, t: 0, d: 0.06, wave: 'square', v: 0.07 }, { f: 784, t: 0.05, d: 0.06, wave: 'square', v: 0.07 }, { f: 1047, t: 0.1, d: 0.2, wave: 'triangle', v: 0.1 }],
  place: [{ f: 900, to: 300, t: 0, d: 0.05, wave: 'noise', v: 0.06 }, { f: 160, t: 0, d: 0.07, wave: 'sine', v: 0.12, to: 95 }],
  sell: [{ f: 880, t: 0, d: 0.05, wave: 'square', v: 0.05 }, { f: 660, t: 0.05, d: 0.07, wave: 'square', v: 0.05 }],
  coin: [{ f: 1320, t: 0, d: 0.04, wave: 'square', v: 0.04 }, { f: 1760, t: 0.04, d: 0.08, wave: 'square', v: 0.04 }],
  curse: [{ f: 140, t: 0, d: 0.3, wave: 'sawtooth', v: 0.06, to: 90 }],
  seal: [{ f: 440, t: 0, d: 0.06, wave: 'triangle', v: 0.06 }],
  night: [{ f: 147, t: 0, d: 0.5, wave: 'sawtooth', v: 0.07 }, { f: 196, t: 0.25, d: 0.7, wave: 'sawtooth', v: 0.06 }],
  day: [{ f: 392, t: 0, d: 0.12, wave: 'triangle', v: 0.08 }, { f: 523, t: 0.12, d: 0.25, wave: 'triangle', v: 0.08 }],
  victory: [262, 330, 392, 523, 659, 784].map((f, i) => ({ f, t: i * 0.11, d: i === 5 ? 0.6 : 0.12, wave: 'square' as const, v: 0.07 })),
  defeat: [{ f: 294, t: 0, d: 0.35, wave: 'triangle', v: 0.1 }, { f: 262, t: 0.35, d: 0.35, wave: 'triangle', v: 0.1 }, { f: 196, t: 0.7, d: 0.9, wave: 'triangle', v: 0.1 }],
  shoot: [{ f: 2400, to: 700, t: 0, d: 0.09, wave: 'noise', q: 1.4, v: 0.05, rev: 0.05 }],
  hit: [{ f: 3200, t: 0, d: 0.05, wave: 'noise', filt: 'highpass', v: 0.05 }, { f: 1870, t: 0, d: 0.12, wave: 'triangle', v: 0.025, to: 1820 }, { f: 2490, t: 0, d: 0.09, wave: 'triangle', v: 0.018 }, { f: 150, t: 0, d: 0.07, wave: 'sine', v: 0.08, to: 80 }],
  heal: [{ f: 660, t: 0, d: 0.12, wave: 'sine', v: 0.05, to: 880 }],
  gateHit: [{ f: 260, to: 90, t: 0, d: 0.22, wave: 'noise', filt: 'lowpass', v: 0.16 }, { f: 72, t: 0, d: 0.2, wave: 'sine', v: 0.16, to: 42 }, { f: 520, t: 0.01, d: 0.06, wave: 'noise', v: 0.05 }],
  unitFell: [{ f: 330, t: 0, d: 0.3, wave: 'triangle', v: 0.09, to: 110 }, { f: 120, t: 0.12, d: 0.15, wave: 'sine', v: 0.1, to: 55 }],
  enemyDied: [{ f: 140, t: 0, d: 0.12, wave: 'sine', v: 0.1, to: 60 }, { f: 700, to: 250, t: 0, d: 0.1, wave: 'noise', v: 0.05 }],
  bossDied: [{ f: 110, t: 0, d: 0.6, wave: 'noise', v: 0.15 }, { f: 523, t: 0.2, d: 0.15, wave: 'square', v: 0.08 }, { f: 784, t: 0.35, d: 0.4, wave: 'square', v: 0.08 }],
  gateBroken: [{ f: 400, to: 60, t: 0, d: 1.1, wave: 'noise', filt: 'lowpass', v: 0.22, rev: 0.4 }, { f: 70, t: 0, d: 0.9, wave: 'sine', v: 0.2, to: 28 }, { f: 1300, t: 0.05, d: 0.25, wave: 'noise', v: 0.06 }, { f: 900, t: 0.18, d: 0.2, wave: 'noise', v: 0.05 }],
  enrage: [{ f: 110, t: 0, d: 0.4, wave: 'sawtooth', v: 0.08, to: 220 }, { f: 116, t: 0, d: 0.4, wave: 'sawtooth', v: 0.08, to: 233 }],
  kingHurt: [{ f: 220, t: 0, d: 0.2, wave: 'square', v: 0.1, to: 110 }, { f: 60, t: 0, d: 0.3, wave: 'noise', v: 0.12 }],
  nightWon: [{ f: 392, t: 0, d: 0.1, wave: 'square', v: 0.07 }, { f: 523, t: 0.1, d: 0.1, wave: 'square', v: 0.07 }, { f: 659, t: 0.2, d: 0.35, wave: 'square', v: 0.07 }],
  forge: [{ f: 3000, t: 0, d: 0.04, wave: 'noise', filt: 'highpass', v: 0.1 }, { f: 1568, t: 0, d: 0.5, wave: 'triangle', v: 0.05, rev: 0.35 }, { f: 2350, t: 0, d: 0.35, wave: 'sine', v: 0.03 }],
  relic: [{ f: 784, t: 0, d: 0.2, wave: 'sine', v: 0.06 }, { f: 988, t: 0.1, d: 0.3, wave: 'sine', v: 0.06 }],
  relicPick: [{ f: 523, t: 0, d: 0.1, wave: 'sine', v: 0.08 }, { f: 784, t: 0.08, d: 0.1, wave: 'sine', v: 0.08 }, { f: 1047, t: 0.16, d: 0.4, wave: 'sine', v: 0.08 }],
  edict: [{ f: 294, t: 0, d: 0.25, wave: 'sawtooth', v: 0.06 }, { f: 392, t: 0.2, d: 0.4, wave: 'sawtooth', v: 0.06 }],
  error: [{ f: 130, t: 0, d: 0.12, wave: 'square', v: 0.05 }],
  bossHorn: [{ f: 110, t: 0, d: 0.5, wave: 'sawtooth', v: 0.07 }, { f: 147, t: 0.3, d: 0.6, wave: 'sawtooth', v: 0.07 }],
  aura: [{ f: 200, t: 0, d: 0.4, wave: 'noise', v: 0.06 }, { f: 98, t: 0, d: 0.4, wave: 'sine', v: 0.06, to: 82 }],
  reelStop: [{ f: 1400, t: 0, d: 0.03, wave: 'noise', v: 0.08 }, { f: 260, to: 120, t: 0, d: 0.06, wave: 'noise', filt: 'lowpass', v: 0.09 }, { f: 130, t: 0, d: 0.06, wave: 'triangle', v: 0.09, to: 90 }],
  tease: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ f: 330 + i * 40, t: i * 0.075, d: 0.06, wave: 'square' as const, v: 0.035 + i * 0.004 })),
  nearMiss: [{ f: 330, t: 0, d: 0.12, wave: 'triangle', v: 0.09, to: 300 }, { f: 247, t: 0.13, d: 0.3, wave: 'triangle', v: 0.09, to: 196 }],
  jackpot: [523, 659, 784, 1047, 784, 1047, 1319].map((f, i) => ({ f, t: i * 0.07, d: i === 6 ? 0.5 : 0.08, wave: 'square' as const, v: 0.07 })),
  boom: [{ f: 900, to: 70, t: 0, d: 0.9, wave: 'noise', filt: 'lowpass', v: 0.22, rev: 0.35 }, { f: 90, t: 0, d: 0.6, wave: 'sine', v: 0.2, to: 32 }, { f: 2600, t: 0, d: 0.08, wave: 'noise', filt: 'highpass', v: 0.07 }],
  die: [0, 0.07, 0.15, 0.2].map((t, i) => ({ f: 1300 - i * 150, t, d: 0.035, wave: 'noise' as const, q: 3, v: 0.11 - i * 0.02, pan: (i % 2 ? 0.2 : -0.2) })),
  gambleWon: [{ f: 1975, t: 0, d: 0.05, wave: 'triangle', v: 0.06 }, { f: 2637, t: 0.06, d: 0.25, wave: 'triangle', v: 0.06, rev: 0.4 }, { f: 1319, t: 0.06, d: 0.3, wave: 'sine', v: 0.05 }],
  gambleLost: [{ f: 330, t: 0, d: 0.18, wave: 'triangle', v: 0.08, to: 220 }, { f: 160, t: 0.1, d: 0.2, wave: 'sine', v: 0.08, to: 90 }],
  frenzy: [{ f: 82, t: 0, d: 0.6, wave: 'sawtooth', v: 0.1, to: 196 }, { f: 400, t: 0.1, d: 0.4, wave: 'noise', v: 0.1 }],
};
