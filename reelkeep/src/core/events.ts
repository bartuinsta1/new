// The event network. Core logic emits these; the renderer, audio, analytics
// and tests listen. Listeners never change game state — they only react.

import type { Rune, Tumble } from './reel';
import type { EdictId, EnemyId, Formation, Phase, RelicId, Slot, SymbolId, UnitId } from './types';

export type GameEvent =
  | { type: 'spun'; grid: SymbolId[]; cost: number; forced: boolean; fate?: SymbolId; sealed: number[]; runes: Rune[]; tumbles: Tumble[]; storm: boolean }
  /** Dürtme: column `col` stepped down one, `grid` is the grid right after the step, then it tumbled */
  | { type: 'nudged'; col: number; grid: SymbolId[]; gilded: boolean[]; tumbles: Tumble[]; out: SymbolId; left: number }
  | { type: 'korChanged'; kor: number; delta: number; reason: 'near' | 'assault' | 'boss' | 'act' | 'buy' | 'sell' | 'reroll' | 'relic' }
  | { type: 'gearBought'; id: string; lvl: number }
  | { type: 'gearSold'; id: string; refund: number }
  | { type: 'reelCore'; core: 'mirror' | 'sticky' | 'piggyBroke' | 'echo'; col?: number; gold?: number }
  | { type: 'piggyChanged'; piggy: number; at: number }
  | { type: 'lordAwakes'; chains: number }
  | { type: 'lordLocked'; cells: number[] }
  | { type: 'lordChainBroken'; left: number; count: number }
  | { type: 'dieStolen' }
  | { type: 'lordSpun'; eid: number; enemy: string; count: number }
  | { type: 'lordSlain' }
  /** Son Direniş: the king refused to fall (once a run) */
  | { type: 'lastStand'; hp: number }
  /** Öç: the fallen king's night begins, or has been survived */
  | { type: 'revengeNight'; night: number }
  | { type: 'avenged'; night: number }
  | { type: 'dieThrown'; face: number; symbol: SymbolId }
  | { type: 'streakBonus'; streak: number; gold: number }
  | { type: 'gambled'; won: boolean; stake: number; wager: number }
  /** a symbol won this spin: its points (tumbles summed), the omen runes that multiplied them */
  | { type: 'symbolWon'; symbol: SymbolId; points: number; mult: number; runes: number[] }
  /** a rune whose omen did not win fades; a big one (×5+) feeds the curse */
  | { type: 'runeFizzled'; cell: number; omen: SymbolId; mult: number; curse: boolean }
  | { type: 'stormStarted'; spins: number }
  | { type: 'oddOffered'; pair: string }
  | { type: 'oddPicked'; pair: string; index: number }
  | { type: 'stormExtended'; spins: number; left: number }
  | { type: 'stormEnded'; mult: number }
  | { type: 'unitSummoned'; uid: number; def: UnitId; tier: number; source: 'grid' | 'odd' }
  | { type: 'unitAutoSold'; def: UnitId; tier: number; gold: number }
  | { type: 'unitMerged'; uid: number; def: UnitId; tier: number; consumed: number[] }
  | { type: 'unitAbsorbed'; uid: number; from: number; mode: 'trait' | 'level' | 'fuse'; lvl: number; trait?: string; traitLv?: number; combo?: string }
  | { type: 'promotionOffered'; uid: number; options: string[] }
  | { type: 'unitPromoted'; uid: number; cls: string }
  | { type: 'unitPlaced'; uid: number; from: Slot; to: Slot }
  | { type: 'unitSold'; uid: number; gold: number }
  | { type: 'goldChanged'; gold: number; delta: number; reason: string }
  | { type: 'curseChanged'; curse: number }
  | { type: 'sealChanged'; seal: number; max: number }
  | { type: 'phaseChanged'; phase: Phase; night: number }
  | { type: 'enemySpawned'; eid: number; def: EnemyId }
  | { type: 'unitAttacked'; uid: number; eid: number; damage: number; blocked?: boolean }
  | { type: 'unitHealed'; uid: number; target: number; amount: number }
  | { type: 'enemyAttacked'; eid: number; target: 'unit' | 'gate' | 'king'; uid?: number; damage: number }
  | { type: 'unitFell'; uid: number }
  | { type: 'enemyDied'; eid: number; def: EnemyId; bounty: number; x: number; z: number }
  | { type: 'enemyKnocked'; eid: number; dx: number }
  | { type: 'unitStunned'; uid: number; seconds: number }
  | { type: 'unitRevived'; uid: number }
  | { type: 'assaultStarted'; fortHp: number }
  | { type: 'fortHit'; uid: number; damage: number; fortHp: number }
  | { type: 'assaultWave'; wave: number; waves: number; count: number }
  | { type: 'assaultWaveBroken'; wave: number }
  | { type: 'fortFallen'; treasury: number }
  | { type: 'fortSpoils'; grade: number }
  | { type: 'formationSet'; formation: Formation }
  | { type: 'assaultFailed'; captured: number[]; kingDamage: number }
  | { type: 'kingDefied' }
  | { type: 'enemyExploded'; eid: number; x: number; z: number; radius: number }
  | { type: 'enemyStole'; eid: number; gold: number }
  | { type: 'enemyBlinked'; eid: number }
  | { type: 'enemySurfaced'; eid: number }
  | { type: 'enemyRaised'; eid: number; count: number }
  | { type: 'enemySplit'; eid: number; count: number }
  | { type: 'enemyBombarded'; eid: number; x: number; z: number }
  | { type: 'curseHexed'; eid: number; curse: number }
  | { type: 'gateBroken' }
  | { type: 'enemiesEnraged' }
  | { type: 'bossSummoned'; eid: number; count: number }
  | { type: 'auraPulse'; eid: number; damage: number; hits: number }
  | { type: 'bossFrenzy'; eid: number }
  | { type: 'kingDamaged'; hp: number; damage: number }
  | { type: 'enemyLeaked'; eid: number; def: EnemyId; damage: number }
  | { type: 'nightWon'; night: number; reward: number }
  | { type: 'offersRolled'; offers: { symbol: SymbolId; price: number }[] }
  | { type: 'forgeBought'; symbol: SymbolId; price: number }
  | { type: 'itemBought'; item: string; uid: number; price: number; replaced?: string }
  | { type: 'itemsRolled'; items: string[] }
  | { type: 'forgeRemoved'; symbol: SymbolId; cost: number }
  | { type: 'forgeGilded'; symbol: SymbolId; cost: number }
  | { type: 'relicsOffered'; choices: RelicId[] }
  | { type: 'relicGained'; relic: RelicId }
  | { type: 'treasureRolled'; reels: string[]; golden: boolean; gem: 'common' | 'rare' | 'legendary'; reroll: boolean }
  | { type: 'treasureTaken'; reward: string; copies: number }
  | { type: 'houseHit'; index: number; hp: number; eid: number }
  | { type: 'houseBuilt'; index: number }
  | { type: 'houseRepaired'; index: number; hp: number }
  | { type: 'buildingsOffered'; choices: string[] }
  | { type: 'buildingBuilt'; building: string }
  | { type: 'scenariosOffered'; choices: string[]; act: number }
  | { type: 'scenarioChosen'; scenario: string }
  | { type: 'scenarioDone'; scenario: string; gold: number }
  | { type: 'convoyPassed'; gold: number }
  | { type: 'vigilKept'; kept: boolean }
  | { type: 'edictUsed'; edict: EdictId }
  | { type: 'edictChanged'; edict: EdictId; price: number }
  | { type: 'commandRejected'; command: string; error: string };

export type EventType = GameEvent['type'];
type Listener<T extends EventType> = (e: Extract<GameEvent, { type: T }>) => void;
type AnyListener = (e: GameEvent) => void;

export class EventBus {
  private listeners = new Map<string, Set<AnyListener>>();

  on<T extends EventType>(type: T, fn: Listener<T>): () => void {
    return this.add(type, fn as AnyListener);
  }

  onAny(fn: AnyListener): () => void {
    return this.add('*', fn);
  }

  emit(e: GameEvent): void {
    this.listeners.get(e.type)?.forEach((fn) => fn(e));
    this.listeners.get('*')?.forEach((fn) => fn(e));
  }

  private add(key: string, fn: AnyListener): () => void {
    let set = this.listeners.get(key);
    if (!set) this.listeners.set(key, (set = new Set()));
    set.add(fn);
    return () => set!.delete(fn);
  }
}
