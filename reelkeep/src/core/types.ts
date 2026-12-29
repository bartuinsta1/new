// Shared types for the whole game. Core logic, data, renderer and tests all
// speak in these shapes. Nothing here knows about the DOM or about art.

import type { Rune } from './reel';
import type { Treasure } from './treasure';

export type SymbolId = string;
export type UnitId = string;
export type EnemyId = string;
export type ItemId = string;
export type SpriteKey = string;

export const ZONES = ['wall', 'gate', 'courtyard', 'tower'] as const;
export type ZoneId = (typeof ZONES)[number];
/** Where a unit can be: one of the castle zones, or the bench (reserve). */
export type Slot = ZoneId | 'bench';

export type SymbolKind = 'unit' | 'gold' | 'curse' | 'lock';

export interface SymbolDef {
  id: SymbolId;
  name: string;
  kind: SymbolKind;
  /** For kind 'unit': which unit a match summons. */
  unit?: UnitId;
  /** Unit summoned by a curse symbol's win (e.g. skull → revenant). */
  lineUnit?: UnitId;
  /** How many on the grid win; rare symbols need fewer (default balance.winCount). */
  need?: number;
  /** Blacksmith price. Symbols without a price are never offered. */
  price?: number;
  /** Whether the Blacksmith may gild this symbol. */
  gildable?: boolean;
  sprite: SpriteKey;
}

export type UnitRole = 'melee' | 'ranged' | 'healer' | 'splash' | 'support';

export interface ZoneBonus {
  hp?: number; // multiplier added, 0.5 = +50%
  atk?: number;
  range?: number; // flat px added
}

export interface UnitDef {
  id: UnitId;
  name: string;
  role: UnitRole;
  hp: number;
  atk: number; // damage, or heal amount for healers
  range: number; // px; melee units use balance.meleeReach
  cooldown: number; // ticks between actions
  splash?: number; // px radius for splash role
  /** Support role: allies in the same zone get +aura×tier attack (fraction). */
  aura?: number;
  hero?: boolean;
  /** King damage taken at the start of every night while this unit is alive (curse cost). */
  upkeepKingDamage?: number;
  // ---- odd units (Tuhaf Birleşimler): small quirks
  /** attack +this fraction per curse stack */
  curseAtk?: number;
  /** attack +this fraction per enemy it has finished off (kept all run, capped at 10) */
  killGrow?: number;
  /** a hit slows the enemy by this fraction for 3 seconds */
  slow?: number;
  /** a shot hits this many enemies in range */
  pierce?: number;
  /** support aura that lifts every zone, not only its own */
  auraAll?: boolean;
  /** gold taken at dawn while this unit is placed (a usurer's interest) */
  upkeepGold?: number;
  /** a funny line shown under the stats */
  quirk?: string;
  /** a hit pushes the enemy back this many px (bosses shrug it off) */
  knockback?: number;
  /** holy: hurts phantoms */
  holy?: boolean;
  /** odd units are never offered by the reel, only by a pairing */
  odd?: boolean;
  /** synergy tags (two each; the militia counts Halk twice) */
  tags?: import('./synergy').Tag[];
  zoneBonus: Partial<Record<ZoneId, ZoneBonus>>;
  sprite: SpriteKey;
}

/** Gear sold at the Pazar: worn by one unit, it bends how that unit fights. */
/** The stat patch an item, an İz (trait) or a class lays on a unit. */
export interface GearPatch {
  hp?: number;
  atk?: number;
  range?: number;
  haste?: number;
  slow?: number;
  knockback?: number;
  holy?: boolean;
  pierce?: number;
  lifesteal?: number;
  thorns?: number;
  ward?: boolean;
  bounty?: number;
  /** heals this fraction of its full hp every second */
  regen?: number;
  /** finishes non-bosses under this share of hp */
  execute?: number;
  /** attack bonus while under half hp */
  fury?: number;
}

/** İz: a small ability a unit is born with; inherited through Emdirme, it stacks to II. */
export interface TraitDef extends GearPatch {
  id: string;
  name: string;
  desc: string;
  /** only units of these roles roll or can take it (all if omitted) */
  roles?: UnitRole[];
}

/** Kaynaşma sınıfı: two units of different roles fused (Emdirme 'fuse'); keyed by the role pair. */
export interface ComboDef extends GearPatch {
  id: string;
  name: string;
  tag: string;
  roles: [UnitRole, UnitRole];
  desc: string;
}

/** Sınıf: what a unit becomes at level 5 (two choices per role). */
export interface ClassDef extends GearPatch {
  id: string;
  name: string;
  /** one-word style tag shown under the name */
  tag: string;
  role: UnitRole;
  desc: string;
  /** support: aura multiplied by this */
  auraMult?: number;
  /** support: the aura lifts every zone */
  auraAll?: boolean;
  /** attack +this fraction per kill (capped like killGrow) */
  killGrow?: number;
}

export interface ItemDef {
  id: ItemId;
  name: string;
  desc: string;
  price: number;
  sprite: SpriteKey;
  /** only these roles can make use of it (all if omitted) */
  roles?: UnitRole[];
  /** fractions added to base hp / attack, px added to range, fraction taken off cooldown */
  hp?: number;
  atk?: number;
  range?: number;
  haste?: number;
  slow?: number;
  knockback?: number;
  holy?: boolean;
  pierce?: number;
  /** heals this fraction of the damage it deals */
  lifesteal?: number;
  /** melee attackers take this fraction of the damage they deal back */
  thorns?: number;
  /** shrugs off stuns and poison */
  ward?: boolean;
  /** extra gold for each enemy it finishes off */
  bounty?: number;
  regen?: number;
  execute?: number;
  fury?: number;
}

export interface EnemyDef {
  id: EnemyId;
  name: string;
  hp: number;
  atk: number;
  speed: number; // px per second
  cooldown: number; // ticks
  bounty: number; // gold on kill
  kingDamage: number; // king hp lost per hit on the king
  /** Siege enemies hit the gate even when defenders stand in front of it. */
  siege?: boolean;
  boss?: boolean;
  /** Shoots from this many px before the gate, targeting wall then tower defenders. */
  ranged?: number;
  /** Heals nearby enemies by this much on every pulse. */
  heal?: number;
  /** Flat damage removed from every defender hit (min 1 damage). */
  armor?: number;
  /** Boss: calls reinforcements every `every` seconds while alive. */
  summon?: { enemy: EnemyId; every: number; /** the Lord's own reel: each summon takes the next of these, `count` of them */ reel?: EnemyId[]; count?: number };
  /** the Lord of the Reel: each of his unbroken chains takes this share off every blow */
  chainWard?: number;
  /** Boss: every pulse, damages all defenders standing at the gate and in the courtyard. */
  aura?: number;
  /** Boss: below this share of hp, attack doubles and speed rises by half (once). */
  frenzyBelow?: number;
  // ---- Savaş 2.0 behaviours
  /** flies over the gate: fights wall and tower defenders, then the king */
  fly?: boolean;
  /** digs under the walls (untargetable) and surfaces in the courtyard */
  burrow?: boolean;
  /** blows up on its first blow: damage to the gate (or target) and every defender in radius */
  explode?: { damage: number; radius: number };
  /** climbs over unseen and steals this much gold from the king instead of hurting him */
  steal?: number;
  /** a shield wall: enemies just behind it in its lane take this much less from ranged shots */
  shieldWall?: number;
  /** raises fallen raiders as `enemy` every `every` seconds (at most 2 at once) */
  raise?: { enemy: EnemyId; every: number };
  /** nearby enemies (radius px) get +atk fraction and +speed fraction */
  rally?: { radius: number; atk: number; speed: number };
  /** attack and speed rise up to +this fraction as hp drops */
  berserk?: number;
  /** each blow stuns the defender for this many seconds */
  stun?: number;
  /** while alive, adds 1 curse every this many seconds */
  hex?: number;
  /** stops this far out and lobs stones (splash radius px) at the gate and wall */
  bombard?: { range: number; splash: number };
  /** arrows and bolts pass through it (only melee, splash and holy units hurt it) */
  phantom?: boolean;
  /** hp regained per second */
  regen?: number;
  /** after reaching the gate it vanishes and reappears in the courtyard (once) */
  blink?: boolean;
  /** on death breaks into `count` of `enemy` */
  split?: { enemy: EnemyId; count: number };
  /** its first blow deals this many times its attack */
  charge?: number;
  /** while alive every enemy walks this fraction faster */
  drums?: number;
  /** its blows poison: the defender loses this much hp per second for 4 seconds */
  poison?: number;
  /** a pack: switches lanes toward the weakest defender */
  flank?: boolean;
  /** a few words for the bestiary (funny, short) */
  lore?: string;
  sprite: SpriteKey;
}

export interface SpawnGroup {
  enemy: EnemyId;
  count: number;
  start: number; // seconds after night start
  every: number; // seconds between spawns
}

/** A fort to storm: its gate, who holds it, and what it pays. */
export interface AssaultDef {
  fortHp: number;
  /** defenders at their posts when the army arrives */
  posts: { enemy: EnemyId; count: number; post: 'gate' | 'wall' }[];
  /** gold in the fort's treasury */
  treasury: number;
}

export interface NightDef {
  id: string;
  name: string;
  /** an alternate boss: on some seeds `with` (and `name`) replace `boss` for this night */
  alt?: { boss: EnemyId; with: EnemyId; name: string };
  /** Act number (default 1). */
  act?: number;
  /** Enemy hp multiplier for this night (default 1). */
  hpMult?: number;
  /** Enemy attack multiplier (default: grows with hpMult, see Balance.atkPerHp). */
  atkMult?: number;
  /** Hücum: this night the army marches on the region lord's fort instead of defending */
  assault?: AssaultDef;
  /** a line about the night shown at dusk */
  lore?: string;
  /** final act: the Lord throws this many chain cells into every spin of the day before */
  lordLocks?: number;
  /** final act: the Lord steals the die on the day before this night */
  lordStealsDie?: boolean;
  groups: SpawnGroup[];
}

export interface Balance {
  /** enemies left of this x (beyond every defender's reach) walk approachSprint times faster */
  approachX?: number;
  approachSprint?: number;
  startGold: number;
  spinBaseCost: number;
  spinCostPerNight: number; // added per night (floored), e.g. 0.5 = +1 every two nights
  spinCostStepEvery: number; // cost +1 after this many spins in the same day
  nudgesPerDay: number; // Dürtme: push one column one step after an empty spin
  korAssault: number; // Kor for a fort taken
  korBoss: number; // Kor for an act's last night
  nightRewardBase: number;
  nightRewardPerNight: number;
  kingHp: number;
  gateHp: number;
  gateRepairPerDay: number; // fraction of max hp repaired each day
  gateBlock: number;
  difficulty: number;
  interestPer: number; // +1 gold at dawn for every this much gold saved
  interestMax: number; // global enemy hp multiplier (Normal = this; easy/hard scale it) // enemies one gate guard can hold; the rest hit the gate
  sealMax: number;
  benchSize: number;
  zoneCapacity: Record<ZoneId, number>;
  zoneX: Record<ZoneId, number>; // castle layout along the 1D battle line
  kingX: number;
  spawnX: number;
  meleeReach: number;
  tierMultiplier: number; // hp/atk multiplier per tier above 1
  maxTier: number;
  sellValue: number[]; // index = tier
  winCount: number; // this many of one symbol anywhere on the grid wins
  coinCount: number; // coins win with fewer: this many anywhere
  coinPay: number[]; // gold for a coin win of coinCount / +2 / +4 or more
  skullCount: number; // this many skulls on the final grid bring their curse (2, +1 per extra skull)
  summonCap: number; // most units one symbol can summon in a spin
  fateCells: number; // cells the thrown die's face is sealed into
  stormCrowns: number; // crowns on a fresh grid that start a Curse Storm
  stormSpins: number; // free spins a storm gives
  stormRetrigger: number; // crowns during a storm that add more spins
  stormExtra: number;
  curseHpPerStack: number; // enemy hp multiplier added per curse stack
  startingPool: Record<SymbolId, number>;
  forgeOffers: number; // symbols offered by the Blacksmith each day
  forgeRemoveBase: number;
  forgeRemoveStep: number; // removal gets this much pricier every time
  forgeGildBase: number;
  forgeGildStep: number;
  gildWeight: number; // a gilded symbol counts as this many toward a win
  minPoolSize: number; // the reel never holds fewer symbols than this
  relicChoices: number; // relics offered after each night
  itemOffers: number; // items on the Pazar stall each day
  itemPriceAct: number; // item prices grow by this fraction every act
  itemReroll: number; // gold to restock the stall
  atkPerHp: number;
  assaultKingDamage: number;
  houseStart: number; // houses the village starts with
  houseMax: number; // the village never grows past this
  houseRepair: number; // gold per hp point to mend a house
  taxHouses: number; // every this many standing houses pay 1 gold at dawn
  buildingEvery: number; // a building choice each time the village reaches a multiple of this // what a failed Hücum costs the king (never his last heart) // a night's enemy attack grows by this share of its hp multiplier above 1
  endlessGrowth: number; // extra enemy hp per endless night
  healRadius: number; // px around a healer enemy
  /** Anti-stall: after this many seconds enemies grow stronger every second, so no night lasts forever. */
  enrageAfter: number;
  enragePerSecond: number; // extra enemy damage fraction per second past enrageAfter
}

export type RelicId = string;
export type EdictId = string;
export type UnitStat = 'atk' | 'hp' | 'range';

/** Relic effects are data. relics.ts folds them into one Modifiers object. */
export type RelicEffect =
  | { type: 'symbolWeight'; symbol: SymbolId; weight: number } // this symbol counts as `weight` for clusters/coins
  | { type: 'zoneStat'; zone: ZoneId; stat: UnitStat; amount: number } // atk/hp: +fraction, range: +px
  | { type: 'roleStat'; role: UnitRole; stat: UnitStat; amount: number }
  | { type: 'dawnGold'; amount: number }
  | { type: 'spinDiscount'; amount: number }
  | { type: 'sealMax'; amount: number } // added to balance.sealMax (negative = faster)
  | { type: 'gateHp'; amount: number } // +fraction of max gate hp
  | { type: 'kingHp'; amount: number } // +max king hp
  | { type: 'curseWard'; amount: number } // fraction of curse hp bonus ignored (0..1)
  | { type: 'zoneCapacity'; zone: ZoneId; amount: number } // extra slots in a zone
  | { type: 'auraBoost'; amount: number } // support auras ×(1+amount)
  | { type: 'nudges'; amount: number } // extra Dürtme a day
  // reel cores: relics that change the reel's math
  | { type: 'mirrorReel' } // the day's first winless roll: column 6 copies column 1
  | { type: 'piggyBank'; per: number; at: number; pay: number } // each spin drops `per` in; at `at` it breaks for `pay`
  | { type: 'echoKor' } // an empty spin with need-2 of a unit symbol also gives Kor
  | { type: 'stickyNudge' } // a nudged column holds through the next spin
  | { type: 'curseAtk'; amount: number } // every unit: attack +amount per curse stack
  // rules a relic bends: the reel and the purse
  | { type: 'freeSpins'; amount: number } // the day's first spins cost nothing
  | { type: 'skullGold'; amount: number } // a spin whose skulls bring a curse also pays
  | { type: 'sealGift'; gold: number; kor: number } // the Fate Seal pays when it breaks
  | { type: 'streakCap'; amount: number }
  | { type: 'mergeGold'; amount: number }
  | { type: 'gambleSafe' } // a lost stake gives half back
  | { type: 'calmRunes' } // fizzled runes feed no curse
  | { type: 'dieThrows'; amount: number }
  | { type: 'itemDiscount'; amount: number } // fraction off the Pazar
  | { type: 'interestMax'; amount: number }
  | { type: 'stormSpins'; amount: number }
  | { type: 'nthStar'; n: number } // every n-th soldier from the reel arrives one star higher
  | { type: 'dawnKor'; amount: number }
  | { type: 'dawnHeal'; amount: number } // the king heals after a won night
  | { type: 'benchXp'; amount: number } // the bench trains: XP at dawn
  | { type: 'fallenGold'; amount: number } // gold at dawn for each soldier that fell
  // rules a relic bends: the battle
  | { type: 'allStat'; stat: UnitStat; amount: number }
  | { type: 'haste'; amount: number }
  | { type: 'killGold'; every: number }
  | { type: 'duskAtk'; amount: number; seconds: number } // attack in the night's opening seconds
  | { type: 'gateBrokenAtk'; amount: number }
  | { type: 'gateThorns'; amount: number } // gate attackers take this multiple of their blow
  | { type: 'execute'; below: number } // non-bosses under this share of hp die at the touch
  | { type: 'nthHit'; n: number; mult: number }
  | { type: 'phoenix'; count: number } // the night's first fallen rise at half hp
  | { type: 'chillShots'; slow: number }
  | { type: 'vamp'; role: UnitRole; amount: number }
  | { type: 'loneWolf'; amount: number } // a unit alone in its zone
  | { type: 'bossSlayer'; amount: number }
  | { type: 'starAtk'; amount: number } // attack per star above the first
  | { type: 'relicAtk'; amount: number } // attack per relic owned
  | { type: 'goldAtk'; per: number; max: number } // +1% attack per `per` gold held
  | { type: 'houseAtk'; amount: number }; // attack per standing house

/** A ruler the player picks on the title screen: a starting reel, a passive and a core. */
export interface RulerDef {
  id: string;
  name: string;
  title: string;
  /** one line: how the ruler plays */
  style: string;
  /** the passive, as the player reads it */
  passive: string;
  /** dynasty progress that unlocks the ruler (none = open from the start) */
  unlock?: { wins?: number; night?: number };
  unlockText?: string;
  /** added to the starting reel pool */
  pool?: Partial<Record<SymbolId, number>>;
  effects: RelicEffect[];
  /** a relic the ruler starts with */
  core?: RelicId;
  startGold?: number;
  /** katla this many times in a row (default 3) */
  gambleMax?: number;
  /** Kader Zarı throws a day (default 1) */
  dieThrows?: number;
  look: SpriteKey;
  /** the ruler's own epilogue line, shown the first time they slay the Lord */
  epilogue?: string;
}

/** An army-wide gear piece from the Kor stall. Its effects stack once per level. */
export interface ArmyGearDef {
  id: string;
  name: string;
  desc: string;
  /** Kor for level 1, 2, 3 */
  costs: number[];
  effects: RelicEffect[];
  sprite: SpriteKey;
}

export interface RelicDef {
  id: RelicId;
  name: string;
  desc: string;
  effects: RelicEffect[];
  sprite: SpriteKey;
  /** only granted by an odd pairing, never offered at dawn */
  odd?: boolean;
  /** a village building (chosen as the village grows), never offered as a relic */
  building?: boolean;
  /** Hazine Sandığı rarity; missing = common */
  rarity?: 'common' | 'rare' | 'legendary';
}

/** Two unrelated symbols that won in the same spin: pick one of two odd rewards. */
export interface OddPairDef {
  id: string;
  symbols: [SymbolId, SymbolId];
  /** the Lord of the Reel's comment */
  line: string;
  options: [OddOption, OddOption];
}
export type OddOption = { unit: UnitId } | { relic: RelicId };

export type EdictEffect =
  | { type: 'rally'; atk: number; seconds: number } // full heal + atk buff
  | { type: 'oil'; damage: number; reach: number } // damage every enemy within `reach` px of the gate
  | { type: 'repair'; fraction: number } // restore gate hp (also rebuilds a broken gate)
  | { type: 'volley'; damage: number } // Hücum: damage every living fort defender
  | { type: 'ram'; fraction: number } // Hücum: the fort's gate loses this share of its max hp
  | { type: 'frost'; slow: number; seconds: number } // every enemy slowed
  | { type: 'stun'; seconds: number } // every enemy stunned (bosses for half as long)
  | { type: 'gold'; base: number; perNight: number } // gold now
  | { type: 'warcry'; atk: number; seconds: number }; // attack buff without the heal, longer

export interface EdictDef {
  id: EdictId;
  name: string;
  desc: string;
  effect: EdictEffect;
  sprite: SpriteKey;
  /** what this edict becomes on a Hücum night (an id in content.assaultEdicts) */
  assault?: EdictId;
}

/** A siege scenario: chosen at the start of an act; a goal, a rule and a reward. */
export interface ScenarioDef {
  id: string;
  act: number;
  name: string;
  goal: string;
  rule: string;
  reward: string;
  sprite: SpriteKey;
  /** relic-like effects while the scenario runs (e.g. fog shortens bows) */
  effects?: RelicEffect[];
  /** enemy hp multiplier */
  enemyHp?: number;
  /** enemy speed bonus (0.1 = +10%) */
  enemySpeed?: number;
  /** enemies quicken as the night goes on: + this share per second, up to speedRampMax */
  speedRamp?: number;
  speedRampMax?: number;
  /** spawn gaps multiplied by this (single file) */
  spread?: number;
  /** each enemy's first wound is halved */
  armor?: boolean;
  /** a house catches fire at every defence dusk */
  burnHouse?: boolean;
  /** village tax multiplier */
  taxMult?: number;
  /** king unhurt tonight → golden chest; hurt → no chest */
  vigil?: boolean;
  /** a defence night won with the gate above half → +1 house and gold */
  convoy?: number;
  /** chest rerolls are free */
  freeReroll?: boolean;
  /** Pazar item price multiplier */
  itemPrice?: number;
  /** every chest reward counts one copy more */
  chestBoost?: boolean;
  /** paid when the act is done */
  actGold?: number;
  /** a relic pick when the act is done (grade as in rollRelicChoices) */
  actRelic?: number;
}

export interface Content {
  scenarios?: ScenarioDef[];
  symbols: SymbolDef[];
  units: UnitDef[];
  enemies: EnemyDef[];
  nights: NightDef[];
  relics: RelicDef[];
  oddPairs: OddPairDef[];
  edicts: EdictDef[];
  /** edicts read while storming a fort: each defence edict names its counterpart */
  assaultEdicts?: EdictDef[];
  items: ItemDef[];
  traits?: TraitDef[];
  /** Kor tezgâhı: army-wide gear bought with Kor, levelled by buying again */
  armyGear?: ArmyGearDef[];
  rulers?: RulerDef[];
  /** the fourth act of the final run (Çarkın Efendisi) */
  finalNights?: NightDef[];
  classes?: ClassDef[];
  combos?: ComboDef[];
  balance: Balance;
}

// ---------- runtime state ----------

export type Phase = 'day' | 'night' | 'victory' | 'defeat';

export interface UnitInstance {
  uid: number;
  def: UnitId;
  tier: number;
  slot: Slot;
  hp: number;
  cd: number; // ticks until next action
  alive: boolean; // false = fell this night; revives at dawn
  /** enemies finished off (units that grow on kills) */
  kills?: number;
  /** the Pazar item it wears */
  item?: ItemId;
  /** level 1..5 (Emdirme raises it); missing = 1 */
  lvl?: number;
  /** Emdirme XP (sets the level) */
  xp?: number;
  /** İz: inherited abilities, each at level I or II */
  traits?: { id: string; lv: number }[];
  /** chosen class at level 5 */
  cls?: string;
  /** fused class from Emdirme of a unit with another role */
  combo?: string;
  /** Emektar: how many kings it has served (carried over by a testament) */
  vet?: number;
  /** blows struck (relics that count hits) */
  hits?: number;
  /** already rose again tonight (Kutsal 6) */
  revived?: boolean;
  /** Hücum: where it stands on the march */
  x?: number;
  /** tick until which it cannot act (stunned by an ogre) */
  stunUntil?: number;
  /** poison: hp lost per tick, until tick */
  poison?: { perTick: number; until: number };
}

export interface EnemyInstance {
  /** Hücum: the reinforcement wave it came out with */
  wave?: number;
  eid: number;
  /** Demir Yürüyüş: the first wound already glanced off */
  dented?: boolean;
  def: EnemyId;
  x: number;
  hp: number;
  maxHp: number;
  cd: number;
  frenzy?: boolean;
  /** tick until which the enemy is slowed, and by how much */
  slowUntil?: number;
  slowBy?: number;
  /** depth on the field, -1 (near) .. 1 (far): the battle is 2D on a 3D stage */
  z: number;
  /** tick until which it cannot act or move (stunned, knocked down) */
  stunUntil?: number;
  /** under the ground (burrowers), not targetable */
  under?: boolean;
  /** attack multiplier from the night and difficulty */
  pow?: number;
  /** Hücum: holds a post at the fort (gate guards may sally out a little) */
  post?: 'gate' | 'wall';
  /** has used its one-off trick (blink, charge) */
  used?: boolean;
  /** gold it carries off (thieves) */
  loot?: number;
}

export interface PendingSpawn {
  enemy: EnemyId;
  atTick: number;
  hpMult: number;
  /** how hard it hits, against its base attack */
  atkMult?: number;
  /** Hücum: which reinforcement wave this defender belongs to (1-based) */
  wave?: number;
}

export interface ForgeOffer {
  symbol: SymbolId;
  price: number;
}

export interface RunStats {
  spins: number;
  summons: number;
  kills: number;
  merges: number;
  /** damage dealt per unit uid (end-of-run summary) */
  dmg?: Record<number, number>;
}

export interface RunState {
  seed: number;
  rngState: number;
  phase: Phase;
  night: number; // 1-based index into content.nights
  /** the final run: the Lord's chains still unbroken (set when the fourth act begins) */
  lordChains?: number;
  /** Son Direniş: the king has already refused to fall once this run */
  lastStand?: boolean;
  /** Öç: the night that felled the last king was survived */
  avenged?: boolean;
  /** Anka: soldiers that may still rise tonight */
  phoenix?: number;
  /** the final run was won: the Lord is slain */
  lordSlain?: boolean;
  gold: number;
  kingHp: number;
  gateHp: number;
  curse: number;
  seal: number;
  spinsToday: number;
  pool: Record<SymbolId, number>;
  /** How many of each pool symbol are gilded (always <= pool count). */
  gilded: Record<SymbolId, number>;
  grid: SymbolId[]; // 6×5 cells, row-major (the grid as the last spin left it)
  gridGilded: boolean[];
  /** Curse Runes still lying on the grid from the last spin */
  runes: Rune[];
  /** Curse Storm: free spins left and the multiplier built up so far */
  storm: { left: number; mult: number; extended: number } | null;
  offers: ForgeOffer[];
  /** today's Pazar stall: item ids, sold ones removed */
  itemOffers: ItemId[];
  itemRerolls: number;
  forgeRemoves: number;
  forgeGilds: number;
  relics: RelicId[];
  /** Non-empty = the player must pick one before spinning, forging or starting the night. */
  relicChoices: RelicId[];
  /** An odd pairing waiting for the player's pick (blocks like relicChoices). */
  oddChoice: string | null;
  /** a unit reached level 5: pick its class (blocks like relicChoices) */
  promotion?: { uid: number; options: string[] } | null;
  /** Dürtme left today */
  nudges?: number;
  /** after a spin that summoned nothing: the symbol waiting above each column (a nudge drops it in) */
  nudgePeek?: SymbolId[] | null;
  /** Kor: the second currency (near misses, assaults, bosses) */
  kor?: number;
  /** army gear owned: id → level */
  armyGear?: Record<string, number>;
  /** grade of the relic choice on offer (a Kor reroll keeps it) */
  relicGrade?: number;
  /** Kumbara: gold dropped in so far */
  piggy?: number;
  /** Ayna Makara used today */
  mirrorUsed?: boolean;
  /** Yapışkan Sütun: this column holds through the next spin */
  stickyCol?: number | null;
  /** rigged grids still to come (the tutorial's opening spins) */
  rig?: { grid: SymbolId[]; peek?: SymbolId[] }[];
  /** The village: one entry per house, its hp (2 intact, 1 damaged, 0 burnt). */
  houses: number[];
  /** village buildings standing (relic-like effects) */
  buildings: RelicId[];
  /** Non-empty = the village grew: pick a building (blocks like relicChoices). */
  buildingChoices: RelicId[];
  /** the siege scenario of the current act (null = none) */
  scenario: string | null;
  /** scenarios on offer at the start of an act; the first is taken if the night starts unchosen */
  scenarioChoices: string[];
  /** the act the scenario was chosen for */
  scenarioAct: number;
  /** king hp when the night began (Son Nöbet) */
  nightKingHp: number;
  /** Hazine Sandığı waiting at dawn: take one of its three rewards (blocks like relicChoices). */
  treasure: Treasure | null;
  /** chests opened since the last crown (each makes the next crown likelier) */
  crownPity: number;
  /** a Lanet reward was taken: every reward of the next chest counts one copy more */
  treasureBoost: boolean;
  /** odd pairings already found this run (each shows once) */
  oddsFound: string[];
  edict: EdictId;
  edictUsed: boolean;
  /** times the edict was changed this run (each change costs more) */
  edictChanges?: number;
  /** Kader Zarı: the ruler's six-faced die, one symbol per face (inherited through the dynasty). */
  die: SymbolId[];
  /** The die is thrown at most once per day. */
  dieThrown: boolean;
  /** throws used today (rulers with more than one throw) */
  dieUses?: number;
  /** Face the die landed on, waiting to be set into the reel's centre cell on the next spin. */
  fate: SymbolId | null;
  /** Consecutive spins that won at least one line (resets each dawn). */
  streak: number;
  /** Gold the last spin paid that may be staked on double-or-nothing (0 = nothing to stake). */
  wager: number;
  /** Double-or-nothing wins in a row on the current wager. */
  gambles: number;
  buff: { atk: number; untilTick: number };
  /** After the last act is won the player may keep going; nights beyond content are generated. */
  endless: boolean;
  units: UnitInstance[];
  enemies: EnemyInstance[];
  /** where raiders fell tonight (a necromancer's shopping list) */
  graves: { x: number; z: number }[];
  pending: PendingSpawn[];
  tick: number; // ticks elapsed in the current night
  nextUid: number;
  stats: RunStats;
  /** Hücum in progress: the fort's gate and the time left */
  assault?: { fortHp: number; fortMax: number; ticksLeft: number; wave?: number; waves?: number; nextWaveTick?: number } | null;
  /** How the army marches on a Hücum (chosen by day; kept between forts). */
  formation?: Formation;
  /** A fallen fort's treasury holds a relic: offered at the next dawn (grade). */
  fortSpoils?: number;
}

export type AbsorbMode = 'trait' | 'level' | 'fuse';

export type Formation = 'wall' | 'storm' | 'siege';

// ---------- commands (the only way to change state) ----------

export type Command =
  | { type: 'spin' }
  | { type: 'place'; uid: number; slot: Slot }
  | { type: 'sell'; uid: number }
  | { type: 'startNight' }
  | { type: 'advance'; ticks: number }
  | { type: 'forgeBuy'; index: number }
  | { type: 'buyItem'; index: number; uid: number }
  | { type: 'rerollItems' }
  | { type: 'forgeRemove'; symbol: SymbolId }
  | { type: 'forgeGild'; symbol: SymbolId }
  | { type: 'chooseRelic'; index: number }
  | { type: 'edict' }
  | { type: 'changeEdict' }
  | { type: 'throwDie' }
  | { type: 'gamble' }
  | { type: 'pickOdd'; index: number }
  | { type: 'takeTreasure'; index: number }
  | { type: 'chooseBuilding'; index: number }
  | { type: 'chooseScenario'; index: number }
  | { type: 'repairHouse' }
  | { type: 'rerollTreasure' }
  | { type: 'continueEndless' }
  | { type: 'absorb'; from: number; into: number; mode: AbsorbMode }
  | { type: 'promote'; index: number }
  | { type: 'nudge'; col: number }
  | { type: 'buyGear'; id: string }
  | { type: 'sellGear'; id: string }
  | { type: 'korReroll' }
  | { type: 'formation'; id: Formation };

export type CommandResult = { ok: true } | { ok: false; error: string };
