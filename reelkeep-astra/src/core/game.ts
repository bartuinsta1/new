// Game: the hub of the network. Holds RunState, validates and applies Commands,
// emits Events, and records a command log so any run can be replayed exactly.
//
//   UI/input ──Command──▶ Game.dispatch ──mutates──▶ RunState
//                               │
//                               └──Event──▶ EventBus ──▶ renderer / audio / tests

import { collectDead, stepNight, TICKS_PER_SECOND } from './combat';
import { DEFAULT_CONTENT } from './data/content';
import { TUTORIAL_KOR, TUTORIAL_RIG } from './data/tutorial';
import { DEFAULT_DIE, DIE_FACES, DIFFICULTIES, ladderMods, type CustomRules, type Legacy, type RunOptions } from './dynasty';
import { EventBus, type GameEvent } from './events';
import { gildBlocker, gildCost, removeBlocker, removeCost, rollItems, rollOffers } from './forge';
import { assaultWaves, setupAssault, stepAssault } from './assault';
import { cascade, COLS, coinPay, countGrid, findWins, ROWS, dropRunes, pointsToTiers, rollGrid, stamp, winPoints } from './reel';
import { createRegistry, type Registry } from './registry';
import { gateMax, kingMax, modifiers, situational, rollBuildingChoices, rollRelicChoices, type Modifiers } from './relics';
import { Rng } from './rng';
import { rollScenarios, scenarioOf } from './scenario';
import { copies, gem, goldFor, rerollPrice, rollReels, type Treasure, type TreasureSym } from './treasure';
import type { AbsorbMode, Command, CommandResult, Content, EdictDef, Formation, NightDef, RelicEffect, PendingSpawn, RulerDef, RunState, ScenarioDef, Slot, UnitInstance } from './types';
import { synergy, type Synergy } from './synergy';
import { effectiveStats, findMerge, wornDef, slotCapacity, slotCount, zoneAura, MAX_LVL, traitSlots, levelFor, xpOf, comboFor } from './units';
import { T } from '../i18n/index';

/** 2: Hücum nights no longer stand off, so a version 1 log past the first fort replays differently. */
export const SAVE_VERSION = 2;

export interface BugReport {
  version: number;
  seed: number;
  options?: RunOptions;
  log: Command[];
}

export class Game {
  readonly bus = new EventBus();
  readonly reg: Registry;
  readonly log: Command[] = [];
  state: RunState;
  private rng: Rng;
  readonly options: RunOptions;

  constructor(seed: number, content: Content = DEFAULT_CONTENT, options: RunOptions = {}) {
    this.options = { ...options };
    this.reg = createRegistry(content);
    this.rng = new Rng(seed);
    const b = content.balance;
    const ruler = options.ruler ? content.rulers?.find((r) => r.id === options.ruler) : undefined;
    if (options.ruler && !ruler) throw new Error(`Unknown ruler: ${options.ruler}`);
    const pool = { ...b.startingPool };
    for (const [id, n] of Object.entries(ruler?.pool ?? {})) pool[id] = (pool[id] ?? 0) + (n ?? 0);
    const first = rollGrid(this.rng, pool);
    this.state = {
      seed,
      rngState: 0,
      phase: 'day',
      night: 1,
      gold: b.startGold,
      kingHp: b.kingHp,
      gateHp: b.gateHp,
      curse: 0,
      seal: 0,
      nudges: b.nudgesPerDay,
      nudgePeek: null,
      kor: 0,
      armyGear: {},
      spinsToday: 0,
      pool,
      gilded: {},
      grid: first.grid,
      gridGilded: first.gilded,
      runes: [],
      storm: null,
      offers: [],
      itemOffers: [],
      itemRerolls: 0,
      forgeRemoves: 0,
      forgeGilds: 0,
      relics: [],
      relicChoices: [],
      oddChoice: null,
      treasure: null,
      scenario: null,
      scenarioChoices: [],
      scenarioAct: 1,
      nightKingHp: b.kingHp,
      houses: Array.from({ length: b.houseStart }, () => 2),
      buildings: [],
      buildingChoices: [],
      crownPity: 0,
      treasureBoost: false,
      oddsFound: [],
      edict: '',
      edictUsed: false,
      die: [...DEFAULT_DIE],
      dieThrown: false,
      fate: null,
      streak: 0,
      wager: 0,
      gambles: 0,
      buff: { atk: 0, untilTick: 0 },
      endless: false,
      units: [],
      enemies: [],
      graves: [],
      pending: [],
      tick: 0,
      nextUid: 1,
      stats: { spins: 0, summons: 0, kills: 0, merges: 0 },
    };
    // per-unit damage for the end-of-run summary (state, so replays rebuild it)
    const hit = (uid: number, n: number) => { if (n > 0) { const d = (this.state.stats.dmg ??= {}); d[uid] = (d[uid] ?? 0) + n; } };
    this.bus.on('unitAttacked', (e) => hit(e.uid, e.damage));
    this.bus.on('fortHit', (e) => hit(e.uid, e.damage));
    if (this.options.tutorial) {
      this.state.rig = TUTORIAL_RIG.map((r) => ({ grid: [...r.grid], ...(r.peek ? { peek: [...r.peek] } : {}) }));
      this.state.kor = TUTORIAL_KOR;
    }
    this.state.offers = rollOffers(this.rng, this.reg);
    this.state.edict = this.rng.pick(content.edicts).id;
    this.state.scenarioAct = this.nightDef()?.act ?? 1;
    this.state.scenarioChoices = rollScenarios(this.reg, seed, this.state.scenarioAct);
    this.state.itemOffers = rollItems(this.rng, this.reg);
    // Hanedan: heirloom relic and treasury gold (rng-free, so the seed's rolls are unchanged)
    if (options.bonusGold) this.state.gold += options.bonusGold;
    if (options.die) {
      if (options.die.length !== DIE_FACES) throw new Error('A die has six faces');
      options.die.forEach((f) => this.reg.symbol(f)); // throws on unknown id
      this.state.die = [...options.die];
    }
    if (ruler) {
      if (ruler.startGold) this.state.gold += ruler.startGold;
      if (ruler.core) { this.reg.relic(ruler.core); this.state.relics.push(ruler.core); }
      this.state.gateHp = this.gateMax();
      this.state.kingHp = this.kingMax();
    }
    if (options.ladder) {
      const L = ladderMods(options.ladder);
      this.state.gold = Math.max(0, this.state.gold + L.gold);
      this.state.gateHp = this.gateMax();
      this.state.kingHp = this.kingMax();
    }
    if (options.heirloom && !this.state.relics.includes(options.heirloom)) {
      this.reg.relic(options.heirloom); // throws on unknown id
      this.state.relics.push(options.heirloom);
      this.state.gateHp = this.gateMax();
      this.state.kingHp = this.kingMax();
    }
    if (options.custom) this.applyCustom(options.custom);
    if (options.legacy) this.applyLegacy(options.legacy);
    this.state.rngState = this.rng.state;
  }

  /** Özel Sefer: the player's own rules for the start (enemy rules are read at nightfall). */
  private applyCustom(c: CustomRules): void {
    const s = this.state;
    s.gold = Math.max(0, s.gold + c.gold);
    // relics on the house, from their own rng
    const r = new Rng((s.seed ^ 0x5eed) >>> 0);
    s.relics.push(...rollRelicChoices(r, this.reg, s.relics, c.relics, 0));
    s.gateHp = this.gateMax();
    s.kingHp = this.kingMax();
  }

  /** Vasiyet: what the fallen king left to this one (rng-free). */
  private applyLegacy(l: Legacy): void {
    const s = this.state;
    if (l.gold) s.gold += l.gold;
    if (l.kor) s.kor = (s.kor ?? 0) + l.kor;
    if (l.relic) {
      this.reg.relic(l.relic);
      // the same relic twice does nothing: it is sold for the heir
      if (s.relics.includes(l.relic)) s.gold += LEGACY_SOLD;
      else { s.relics.push(l.relic); s.gateHp = this.gateMax(); s.kingHp = Math.max(1, this.kingMax()); }
    }
    if (l.unit) {
      const def = this.reg.unit(l.unit.def);
      const u: UnitInstance = { uid: s.nextUid++, def: def.id, tier: 1, slot: 'bench', hp: 0, cd: 0, alive: true, lvl: l.unit.lvl, vet: l.unit.vet };
      if (l.unit.trait) u.traits = [{ ...l.unit.trait }];
      u.hp = this.unitStats(u).maxHp;
      s.units.push(u);
    }
  }

  // ---------- queries ----------

  get balance() {
    return this.reg.content.balance;
  }

  spinCost(): number {
    const b = this.balance;
    const m = this.mods();
    if (this.state.spinsToday < m.freeSpins) return 0;
    const raw = b.spinBaseCost + Math.floor(b.spinCostPerNight * (this.state.night - 1)) + Math.floor(this.state.spinsToday / b.spinCostStepEvery);
    return Math.max(1, raw - m.spinDiscount - (this.synergy().halk >= 1 ? 1 : 0));
  }

  /** Which synergy bonuses stand in the castle right now. */
  synergy(): Synergy {
    return synergy(this.state.units, this.reg);
  }

  /** All relic effects folded together. */
  mods(): Modifiers {
    const extra: RelicEffect[] = [...(this.ruler()?.effects ?? []), ...(this.scenario()?.effects ?? []), ...this.gearEffects()];
    if (this.revengeTonight() && this.state.phase === 'night') extra.push({ type: 'allStat', stat: 'atk', amount: REVENGE_ATK });
    return situational(modifiers([...this.state.relics, ...this.state.buildings], this.reg, extra), this.state);
  }

  /** Öç: is this the night that felled the last king? */
  revengeTonight(): boolean {
    return this.options.legacy?.revenge === this.state.night && !this.state.avenged;
  }

  /** The ruler on the throne, if the run was started with one. */
  ruler(): RulerDef | undefined {
    const id = this.options.ruler;
    return id ? this.reg.content.rulers?.find((r) => r.id === id) : undefined;
  }

  /** Kader Zarı throws left today. */
  dieLeft(): number {
    return Math.max(0, (this.ruler()?.dieThrows ?? 1) + this.mods().dieThrows - (this.state.dieUses ?? (this.state.dieThrown ? 1 : 0)));
  }

  /** Army gear from the Kor stall: each level adds the gear's effects once more. */
  private gearEffects(): RelicEffect[] {
    const out: RelicEffect[] = [];
    for (const [id, lvl] of Object.entries(this.state.armyGear ?? {})) {
      const def = this.reg.content.armyGear?.find((d) => d.id === id);
      if (def) for (let k = 0; k < lvl; k++) out.push(...def.effects);
    }
    return out;
  }

  /** Kor for the next level of a gear piece; undefined when it is maxed (or unknown). */
  gearPrice(id: string): number | undefined {
    const def = this.reg.content.armyGear?.find((d) => d.id === id);
    return def?.costs[this.state.armyGear?.[id] ?? 0];
  }

  /** Kor a sold gear piece gives back: half of all it cost. */
  gearRefund(id: string): number {
    const def = this.reg.content.armyGear?.find((d) => d.id === id);
    const lvl = this.state.armyGear?.[id] ?? 0;
    return def ? Math.floor(def.costs.slice(0, lvl).reduce((a, c) => a + c, 0) / 2) : 0;
  }

  private addKor(delta: number, reason: Extract<GameEvent, { type: 'korChanged' }>['reason']): void {
    if (!delta) return;
    this.state.kor = Math.max(0, (this.state.kor ?? 0) + delta);
    this.bus.emit({ type: 'korChanged', kor: this.state.kor, delta, reason });
  }

  /** The siege scenario of this act, if one runs. */
  scenario(): ScenarioDef | undefined {
    return scenarioOf(this.state, this.reg);
  }

  sealMax(): number {
    return Math.max(1, this.balance.sealMax + this.mods().sealMax);
  }

  gateMax(): number {
    const g = gateMax(this.reg, this.mods());
    return this.options.ladder ? Math.max(1, Math.round(g * ladderMods(this.options.ladder).gate)) : g;
  }

  kingMax(): number {
    const k = kingMax(this.reg, this.mods()) + (this.options.custom?.king ?? 0);
    return Math.max(3, this.options.ladder ? k + ladderMods(this.options.ladder).king : k);
  }

  /** Stats as they fight right now: zone, relics and banner auras included. */
  unitStats(u: UnitInstance) {
    const m = this.mods();
    const st = effectiveStats(wornDef(this.reg, u, this.synergy()), u.tier, u.slot, this.balance, m, u, this.state.curse);
    const aura = zoneAura(this.state.units, u.slot, this.reg, m);
    return aura ? { ...st, atk: Math.round(st.atk * (1 + aura)) } : st;
  }

  /** What an item costs today: dearer every act. */
  itemPrice(id: string): number {
    const act = this.nightDef()?.act ?? 3;
    return Math.max(1, Math.round(this.reg.item(id).price * (1 + this.balance.itemPriceAct * (act - 1)) * (this.scenario()?.itemPrice ?? 1) * (1 - Math.min(0.6, this.mods().itemDiscount)) * (this.options.ladder ? ladderMods(this.options.ladder).price : 1)));
  }

  /** Restocking the stall costs a little more each time in a day. */
  rerollCost(): number {
    return this.balance.itemReroll + this.state.itemRerolls;
  }

  /** Gold earned at dawn for gold saved now. */
  interest(): number {
    return Math.min(this.balance.interestMax + this.mods().interestMax, Math.floor(this.state.gold / this.balance.interestPer));
  }

  slotCapacity(slot: Slot): number {
    return slotCapacity(slot, this.balance, this.mods());
  }

  removeCost(): number {
    return removeCost(this.state, this.balance);
  }

  gildCost(): number {
    return gildCost(this.state, this.balance);
  }

  unit(uid: number): UnitInstance | undefined {
    return this.state.units.find((u) => u.uid === uid);
  }

  /** The current night: from content, or generated once the run goes endless. */
  /** The run's nights: the three acts, plus the fourth on the final run. */
  nights(): NightDef[] {
    const c = this.reg.content;
    if (this.options.demo) return c.nights.filter((n) => (n.act ?? 1) === 1);
    return this.options.final ? [...c.nights, ...(c.finalNights ?? [])] : c.nights;
  }

  /** A night with its boss resolved: an act's alternate boss comes on half the seeds. */
  private resolveAlt(n: NightDef | undefined): NightDef | undefined {
    if (!n?.alt) return n;
    const a = n.alt;
    if (((this.state.seed >>> ((n.act ?? 1) * 3)) & 1) === 0) return n;
    return { ...n, name: a.name, groups: n.groups.map((g) => (g.enemy === a.boss ? { ...g, enemy: a.with } : g)) };
  }

  nightDef(): NightDef | undefined {
    const nights = this.nights();
    const s = this.state;
    if (s.night <= nights.length) return this.resolveAlt(nights[s.night - 1]);
    if (!s.endless) return undefined;
    // endless: replay the last act's nights in a loop, getting tougher every night
    // (after the Lord's fall it is the third act's raiders again, as strong as the fourth's)
    const last = nights[nights.length - 1]!;
    const lastAct = last.act ?? 1;
    const camp = this.reg.content.nights;
    const poolAct = this.options.final ? camp[camp.length - 1]!.act ?? 1 : lastAct;
    const pool = (this.options.final ? camp : nights).filter((n) => (n.act ?? 1) === poolAct);
    const k = s.night - nights.length; // 1, 2, 3...
    const raw = pool[(k - 1) % pool.length]!;
    const base = this.options.final ? { ...raw, hpMult: Math.max(raw.hpMult ?? 1, last.hpMult ?? 1) } : raw;
    return {
      ...base,
      id: `endless-${k}`,
      name: T('Sonsuz Gece {0}', k),
      act: lastAct + 1,
      hpMult: (base.hpMult ?? 1) * (1 + this.balance.endlessGrowth * k),
    };
  }

  totalNights(): number {
    return this.nights().length;
  }

  bugReport(): BugReport {
    return { version: SAVE_VERSION, seed: this.state.seed, options: { ...this.options }, log: this.log.map((c) => ({ ...c })) };
  }

  /** Rebuild a game from a seed and command log (bug reports, tests, save files). */
  static replay(report: BugReport, content: Content = DEFAULT_CONTENT): Game {
    const g = new Game(report.seed, content, report.options ?? {});
    for (const cmd of report.log) {
      const r = g.dispatch(cmd);
      if (!r.ok) throw new Error(`Replay diverged at ${JSON.stringify(cmd)}: ${r.error}`);
    }
    return g;
  }

  // ---------- commands ----------

  dispatch(cmd: Command): CommandResult {
    const r = this.apply(cmd);
    // a stake is only open right after the spin that won it
    if (r.ok && cmd.type !== 'gamble' && cmd.type !== 'spin') { this.state.wager = 0; this.state.gambles = 0; }
    if (r.ok) {
      const last = this.log[this.log.length - 1];
      if (cmd.type === 'advance' && last?.type === 'advance') last.ticks += cmd.ticks;
      else this.log.push({ ...cmd });
    } else {
      this.bus.emit({ type: 'commandRejected', command: cmd.type, error: r.error });
    }
    this.state.rngState = this.rng.state;
    return r;
  }

  private apply(cmd: Command): CommandResult {
    const s = this.state;
    const blockedByChoice = ['spin', 'nudge', 'startNight', 'forgeBuy', 'forgeRemove', 'forgeGild', 'buyItem', 'rerollItems'];
    if (s.relicChoices.length && blockedByChoice.includes(cmd.type)) return fail(T('Önce bir rölik seç.'));
    if (s.oddChoice && blockedByChoice.includes(cmd.type)) return fail(T('Önce tuhaf birleşimden birini seç.'));
    if (s.treasure && blockedByChoice.includes(cmd.type)) return fail(T('Önce sandıktan bir ödül al.'));
    if (s.buildingChoices.length && blockedByChoice.includes(cmd.type)) return fail(T('Önce köy için bir bina seç.'));
    if (s.promotion && blockedByChoice.includes(cmd.type)) return fail(T('Önce birimin sınıfını seç.'));
    switch (cmd.type) {
      case 'chooseRelic': {
        if (s.phase !== 'day') return fail(T('Rölik sadece gündüz seçilir.'));
        const id = s.relicChoices[cmd.index];
        if (!id) return fail(T('Böyle bir rölik seçeneği yok.'));
        const before = { gate: this.gateMax(), king: this.kingMax() };
        s.relics.push(id);
        s.relicChoices = [];
        s.gateHp += this.gateMax() - before.gate;
        s.kingHp = Math.max(1, s.kingHp + this.kingMax() - before.king);
        for (const u of s.units) u.hp = this.unitStats(u).maxHp;
        this.bus.emit({ type: 'relicGained', relic: id });
        return OK;
      }
      case 'takeTreasure': {
        const t = s.treasure;
        if (!t || s.phase !== 'day') return fail(T('Açılacak sandık yok.'));
        if (s.relicChoices.length) return fail(T('Önce bir rölik seç.'));
        const sym = t.reels[cmd.index];
        if (!sym) return fail(T('Böyle bir ödül yok.'));
        const n = Math.min(3, copies(t, cmd.index) + (s.treasureBoost ? 1 : 0) + (this.scenario()?.chestBoost ? 1 : 0));
        s.treasure = null;
        s.treasureBoost = false;
        this.giveTreasure(sym, n);
        this.bus.emit({ type: 'treasureTaken', reward: sym, copies: n });
        return OK;
      }
      case 'chooseScenario': {
        if (s.phase !== 'day') return fail(T('Senaryo gündüz seçilir.'));
        const id = s.scenarioChoices[cmd.index];
        if (!id) return fail(T('Böyle bir senaryo yok.'));
        this.pickScenario(id);
        return OK;
      }
      case 'chooseBuilding': {
        if (s.phase !== 'day') return fail(T('Bina sadece gündüz seçilir.'));
        if (s.treasure || s.relicChoices.length) return fail(T('Önce sandığı bitir.'));
        const id = s.buildingChoices[cmd.index];
        if (!id) return fail(T('Böyle bir bina seçeneği yok.'));
        const before = { gate: this.gateMax(), king: this.kingMax() };
        s.buildings.push(id);
        s.buildingChoices = [];
        s.gateHp += this.gateMax() - before.gate;
        s.kingHp += this.kingMax() - before.king;
        for (const u of s.units) u.hp = this.unitStats(u).maxHp;
        this.bus.emit({ type: 'buildingBuilt', building: id });
        return OK;
      }
      case 'repairHouse': {
        if (s.phase !== 'day') return fail(T('Evler gündüz onarılır.'));
        // the worst house first: a burnt one is rebuilt to damaged, then mended
        let i = -1;
        s.houses.forEach((hp, k) => { if (hp < 2 && (i < 0 || hp < s.houses[i]!)) i = k; });
        if (i < 0) return fail(T('Onarılacak ev yok.'));
        const price = this.balance.houseRepair;
        if (s.gold < price) return fail(T('Onarım {0} altın.', price));
        this.addGold(-price, 'repair');
        s.houses[i]!++;
        this.bus.emit({ type: 'houseRepaired', index: i, hp: s.houses[i]! });
        return OK;
      }
      case 'rerollTreasure': {
        const t = s.treasure;
        if (!t || s.phase !== 'day') return fail(T('Açılacak sandık yok.'));
        const price = this.scenario()?.freeReroll ? 0 : rerollPrice(t);
        if (s.gold < price) return fail(T('Yeniden çevirmek {0} altın.', price));
        if (price) this.addGold(-price, 'treasure');
        t.rerolls++;
        this.rollTreasureReels(t, true);
        return OK;
      }
      case 'absorb':
        return this.absorb(cmd.from, cmd.into, cmd.mode);
      case 'promote': {
        const p = s.promotion;
        if (!p) return fail(T('Seçilecek sınıf yok.'));
        const cls = p.options[cmd.index];
        const u = this.unit(p.uid);
        if (!cls || !u) return fail(T('Geçersiz seçim.'));
        u.cls = cls;
        u.hp = this.unitStats(u).maxHp;
        s.promotion = null;
        this.bus.emit({ type: 'unitPromoted', uid: u.uid, cls });
        this.offerPromotion();
        return OK;
      }
      case 'pickOdd': {
        if (!s.oddChoice) return fail(T('Seçilecek tuhaf birleşim yok.'));
        const pair = this.reg.content.oddPairs.find((p) => p.id === s.oddChoice)!;
        const opt = pair.options[cmd.index];
        if (!opt) return fail(T('Böyle bir seçenek yok.'));
        s.oddChoice = null;
        if ('unit' in opt) this.summon(opt.unit, 1, 'odd');
        else {
          const before = { gate: this.gateMax(), king: this.kingMax() };
          s.relics.push(opt.relic);
          s.gateHp += this.gateMax() - before.gate;
          s.kingHp += this.kingMax() - before.king;
          this.bus.emit({ type: 'relicGained', relic: opt.relic });
        }
        this.bus.emit({ type: 'oddPicked', pair: pair.id, index: cmd.index });
        return OK;
      }
      case 'continueEndless':
        if (s.phase !== 'victory') return fail(T('Sonsuz mod sadece zaferden sonra açılır.'));
        if (this.options.demo) return fail(T('Sonsuz mod tam sürümde.'));
        s.endless = true;
        this.beginDay();
        return OK;
      case 'changeEdict': {
        if (s.phase !== 'day') return fail(T('Ferman gündüz değiştirilir.'));
        const price = this.edictChangePrice();
        if (s.gold < price) return fail(T('Fermanı değiştirmek {0} altın.', price));
        const others = this.reg.content.edicts.filter((d) => d.id !== s.edict);
        if (!others.length) return fail(T('Başka ferman yok.'));
        if (price) this.addGold(-price, 'edict');
        s.edict = this.rng.pick(others).id;
        s.edictChanges = (s.edictChanges ?? 0) + 1;
        this.bus.emit({ type: 'edictChanged', edict: s.edict, price });
        return OK;
      }
      case 'edict':
        if (s.phase !== 'night') return fail(T('Ferman sadece gece okunur.'));
        if (s.edictUsed) return fail(T('Bu gecenin fermanı okundu.'));
        this.useEdict();
        return OK;
      case 'throwDie': {
        if (s.phase !== 'day') return fail(T('Zar sadece gündüz atılır.'));
        if (s.fate) return fail(T('Zarın hükmü bekliyor: önce çevir.'));
        if (s.dieThrown) return fail(T('Zar bugün atıldı.'));
        const face = this.rng.int(s.die.length);
        s.dieUses = (s.dieUses ?? 0) + 1;
        s.dieThrown = this.dieLeft() <= 0;
        s.fate = s.die[face]!;
        this.bus.emit({ type: 'dieThrown', face, symbol: s.fate });
        return OK;
      }
      case 'gamble': {
        if (s.phase !== 'day') return fail(T('Kumar sadece gündüz oynanır.'));
        if (s.wager <= 0) return fail(T('Katlanacak kazanç yok: önce kazanan bir çevirme.'));
        if (s.gold < s.wager) return fail(T('Yeterli altın yok.'));
        const stake = s.wager;
        const won = this.rng.int(2) === 0;
        this.addGold(won ? stake : -stake, 'gamble');
        s.gambles = won ? s.gambles + 1 : 0;
        s.wager = won && s.gambles < (this.ruler()?.gambleMax ?? GAMBLE_MAX) ? stake * 2 : 0;
        if (!won || s.wager === 0) s.gambles = 0;
        if (!won && this.mods().gambleSafe) this.addGold(Math.floor(stake / 2), 'relic');
        this.bus.emit({ type: 'gambled', won, stake, wager: s.wager });
        return OK;
      }
      case 'nudge':
        return this.nudge(cmd.col);
      case 'buyGear': {
        if (s.phase !== 'day') return fail(T('Kor tezgâhı sadece gündüz açık.'));
        if (!this.reg.content.armyGear?.some((d) => d.id === cmd.id)) return fail(T('Böyle bir eşya yok.'));
        const price = this.gearPrice(cmd.id);
        if (price === undefined) return fail(T('Bu eşya en üst seviyede.'));
        if ((s.kor ?? 0) < price) return fail(T('Yeterli Kor yok ({0} gerek).', price));
        this.addKor(-price, 'buy');
        const gear = (s.armyGear ??= {});
        gear[cmd.id] = (gear[cmd.id] ?? 0) + 1;
        this.bus.emit({ type: 'gearBought', id: cmd.id, lvl: gear[cmd.id]! });
        return OK;
      }
      case 'sellGear': {
        if (s.phase !== 'day') return fail(T('Kor tezgâhı sadece gündüz açık.'));
        if (!s.armyGear?.[cmd.id]) return fail(T('Bu eşya sende yok.'));
        const refund = this.gearRefund(cmd.id);
        delete s.armyGear[cmd.id];
        this.addKor(refund, 'sell');
        this.bus.emit({ type: 'gearSold', id: cmd.id, refund });
        return OK;
      }
      case 'formation': {
        if (s.phase !== 'day') return fail(T('Düzen gündüz kurulur.'));
        if (!FORMATIONS.includes(cmd.id)) return fail(T('Böyle bir düzen yok.'));
        s.formation = cmd.id;
        this.bus.emit({ type: 'formationSet', formation: cmd.id });
        return OK;
      }
      case 'korReroll': {
        if (s.phase !== 'day' || !s.relicChoices.length) return fail(T('Yeniden çekilecek rölik seçimi yok.'));
        if ((s.kor ?? 0) < 1) return fail(T('1 Kor gerek.'));
        this.addKor(-1, 'reroll');
        this.offerRelics(s.relicGrade ?? 0);
        return OK;
      }
      case 'spin':
        if (s.phase !== 'day') return fail(T('Sadece gündüz çevrilebilir.'));
        if (!s.storm && s.gold < this.spinCost()) return fail(T('Yeterli altın yok.'));
        this.spin();
        return OK;
      case 'place':
        return this.place(cmd.uid, cmd.slot);
      case 'sell': {
        if (s.phase !== 'day') return fail(T('Sadece gündüz satılabilir.'));
        const u = this.unit(cmd.uid);
        if (!u) return fail(T('Birim bulunamadı.'));
        const gold = (this.balance.sellValue[u.tier] ?? 0) + (u.item ? Math.floor(this.reg.item(u.item).price / 2) : 0);
        s.units = s.units.filter((x) => x !== u);
        this.addGold(gold, 'sell');
        this.bus.emit({ type: 'unitSold', uid: u.uid, gold });
        return OK;
      }
      case 'startNight':
        if (s.phase !== 'day') return fail(T('Gece zaten başladı.'));
        if (s.storm) return fail(T('Fırtına dinmeden gece başlamaz: bedava çevirmelerin var.'));
        this.startNight();
        return OK;
      case 'buyItem': {
        if (s.phase !== 'day') return fail(T('Pazar sadece gündüz açık.'));
        const id = s.itemOffers[cmd.index];
        if (!id) return fail(T('Bu eşya artık yok.'));
        if (s.gold < this.itemPrice(id)) return fail(T('Yeterli altın yok.'));
        const u = this.unit(cmd.uid);
        if (!u) return fail(T('Birim bulunamadı.'));
        const it = this.reg.item(id);
        if (it.roles && !it.roles.includes(this.reg.unit(u.def).role)) return fail(T('{0} bunu kullanamaz.', this.reg.unit(u.def).name));
        if (u.item === id) return fail(T('Zaten bunu taşıyor.'));
        const price = this.itemPrice(id);
        if (s.gold < price) return fail(T('Yeterli altın yok.'));
        this.addGold(-price, 'forge');
        const replaced = u.item;
        const before = this.unitStats(u).maxHp;
        u.item = id;
        u.hp = Math.min(this.unitStats(u).maxHp, u.hp + Math.max(0, this.unitStats(u).maxHp - before));
        s.itemOffers = s.itemOffers.filter((_, i) => i !== cmd.index);
        this.bus.emit({ type: 'itemBought', item: id, uid: u.uid, price, ...(replaced ? { replaced } : {}) });
        return OK;
      }
      case 'rerollItems': {
        if (s.phase !== 'day') return fail(T('Pazar sadece gündüz açık.'));
        const cost = this.rerollCost();
        if (s.gold < cost) return fail(T('Yeterli altın yok.'));
        this.addGold(-cost, 'forge');
        s.itemRerolls++;
        s.itemOffers = rollItems(this.rng, this.reg);
        this.bus.emit({ type: 'itemsRolled', items: [...s.itemOffers] });
        return OK;
      }
      case 'forgeBuy': {
        if (s.phase !== 'day') return fail(T('Pazar sadece gündüz açık.'));
        const offer = s.offers[cmd.index];
        if (!offer) return fail(T('Bu teklif artık yok.'));
        if (s.gold < offer.price) return fail(T('Yeterli altın yok.'));
        this.addGold(-offer.price, 'forge');
        s.pool[offer.symbol] = (s.pool[offer.symbol] ?? 0) + 1;
        s.offers = s.offers.filter((_, i) => i !== cmd.index);
        this.bus.emit({ type: 'forgeBought', symbol: offer.symbol, price: offer.price });
        return OK;
      }
      case 'forgeRemove': {
        if (s.phase !== 'day') return fail(T('Pazar sadece gündüz açık.'));
        const why = removeBlocker(s, this.balance, cmd.symbol);
        if (why) return fail(why);
        const cost = this.removeCost();
        this.addGold(-cost, 'forge');
        s.pool[cmd.symbol]! -= 1;
        if (s.gilded[cmd.symbol] !== undefined) s.gilded[cmd.symbol] = Math.min(s.gilded[cmd.symbol]!, s.pool[cmd.symbol]!);
        s.forgeRemoves++;
        this.bus.emit({ type: 'forgeRemoved', symbol: cmd.symbol, cost });
        return OK;
      }
      case 'forgeGild': {
        if (s.phase !== 'day') return fail(T('Pazar sadece gündüz açık.'));
        if (!s.pool[cmd.symbol]) return fail(T('Çarkta bu sembol yok.'));
        const why = gildBlocker(s, this.balance, this.reg, cmd.symbol);
        if (why) return fail(why);
        const cost = this.gildCost();
        this.addGold(-cost, 'forge');
        s.gilded[cmd.symbol] = (s.gilded[cmd.symbol] ?? 0) + 1;
        s.forgeGilds++;
        this.bus.emit({ type: 'forgeGilded', symbol: cmd.symbol, cost });
        return OK;
      }
      case 'advance':
        if (s.phase !== 'night') return fail(T('Gece değil.'));
        if (!Number.isInteger(cmd.ticks) || cmd.ticks <= 0) return fail(T('Geçersiz tick sayısı.'));
        for (let i = 0; i < cmd.ticks && s.phase === 'night'; i++) this.tick();
        return OK;
    }
  }

  private spin(): void {
    const s = this.state;
    const b = this.balance;
    const storm = s.storm;
    const cost = storm ? 0 : this.spinCost();
    if (cost) this.addGold(-cost, 'spin');
    const goldBefore = s.gold;
    s.nudgePeek = null;
    const m = this.mods();
    s.stats.spins++;
    if (!storm) s.spinsToday++;

    // only unit symbols burst and tumble; coins and skulls stay and are counted on the final grid
    const rules = this.reelRules();
    // the tutorial's opening spins are rigged; after them the reel is random
    const rigged = s.rig?.shift();
    if (s.rig && !s.rig.length) delete s.rig;
    const roll = rigged ? { grid: [...rigged.grid], gilded: rigged.grid.map(() => false) } : rollGrid(this.rng, s.pool, s.gilded);
    // Kader Zarı: the thrown face is sealed into a few cells
    const fate = s.fate ?? undefined;
    const sealed = fate ? stamp(this.rng, roll, fate, b.fateCells) : [];
    s.fate = null;
    // final act: the Lord throws chains into the reel (dead cells that never win)
    const locks = rigged ? 0 : this.nightDef()?.lordLocks ?? 0;
    const chained = locks ? stamp(this.rng, roll, 'chain', locks) : [];
    // Fate Seal: after enough empty spins one unit symbol is forced to a win
    const forced = s.seal >= this.sealMax();
    if (forced && m.sealGift) { this.addGold(m.sealGift.gold, 'relic'); this.addKor(m.sealGift.kor, 'relic'); }
    if (forced) {
      const units = this.unitPool();
      if (Object.keys(units).length) {
        const sym = this.rng.weighted(units);
        const have = roll.grid.filter((x) => x === sym).length;
        stamp(this.rng, roll, sym, Math.max(0, this.need(sym) - have));
      }
    }
    // Yapışkan Sütun: the nudged column holds through this spin
    const held = s.stickyCol ?? null;
    s.stickyCol = null;
    if (held !== null && m.sticky) {
      for (let r = 0; r < ROWS; r++) { roll.grid[r * COLS + held] = s.grid[r * COLS + held]!; roll.gilded[r * COLS + held] = s.gridGilded[r * COLS + held]!; }
    }
    // Ayna Makara: the day's first roll that wins nothing gets its last column mirrored from the first
    let mirrored = false;
    if (m.mirror && !s.mirrorUsed && !storm && !findWins(roll.grid, roll.gilded, rules).length) {
      s.mirrorUsed = true;
      mirrored = true;
      for (let r = 0; r < ROWS; r++) { roll.grid[r * COLS + COLS - 1] = roll.grid[r * COLS]!; roll.gilded[r * COLS + COLS - 1] = roll.gilded[r * COLS]!; }
    }
    // the king raises his staff: Curse Runes fall, each showing the omen it can multiply
    const runes = rigged ? [] : dropRunes(this.rng, this.omenPool(), !!storm);
    const crowns = roll.grid.filter((x) => x === 'crown').length;
    const cas = cascade(this.rng, roll, s.pool, s.gilded, rules);
    s.grid = cas.final.grid;
    s.gridGilded = cas.final.gilded;
    s.runes = runes;
    this.bus.emit({
      type: 'spun', grid: [...roll.grid], cost, forced, sealed, runes: runes.map((r) => ({ ...r })),
      tumbles: cas.tumbles, storm: !!storm, ...(fate ? { fate } : {}),
    });
    if (chained.length) this.bus.emit({ type: 'lordLocked', cells: chained });
    if (held !== null && m.sticky) this.bus.emit({ type: 'reelCore', core: 'sticky', col: held });
    if (mirrored) this.bus.emit({ type: 'reelCore', core: 'mirror', col: COLS - 1 });
    // Kumbara: every spin drops a coin in; full, it breaks
    if (m.piggy && !storm) {
      s.piggy = (s.piggy ?? 0) + m.piggy.per;
      if (s.piggy >= m.piggy.at) {
        s.piggy = 0;
        this.addGold(m.piggy.pay, 'relic');
        this.bus.emit({ type: 'reelCore', core: 'piggyBroke', gold: m.piggy.pay });
      }
      this.bus.emit({ type: 'piggyChanged', piggy: s.piggy, at: m.piggy.at });
    }

    // sum each symbol's wins over the tumbles
    const points: Record<string, number> = {};
    const coinCounts: Record<string, number[]> = {};
    for (const t of cas.tumbles) {
      for (const w of t.wins) points[w.symbol] = (points[w.symbol] ?? 0) + winPoints(w.count, this.need(w.symbol));
    }
    const counts = countGrid(s.grid, s.gridGilded, rules);
    for (const [symbol, count] of Object.entries(counts)) {
      if (this.reg.symbol(symbol).kind === 'gold' && count >= b.coinCount) coinCounts[symbol] = [count];
    }
    const won = new Set([...Object.keys(points), ...Object.keys(coinCounts)]);
    let summoned = 0;
    let stormGain = 0;
    for (const symbol of won) {
      const sym = this.reg.symbol(symbol);
      const mine = runes.filter((r) => r.omen === symbol);
      const runeSum = mine.reduce((a, r) => a + r.mult, 0);
      stormGain += runeSum;
      // gold is never multiplied: it buys spins, and multiplied gold would print them
      const mult = sym.kind === 'gold' ? 1 : Math.max(1, (storm?.mult ?? 0) + runeSum);
      const base = sym.kind === 'gold'
        ? coinCounts[symbol]!.reduce((a, c) => a + coinPay(c, b.coinCount, b.coinPay), 0)
        : points[symbol]!;
      this.bus.emit({ type: 'symbolWon', symbol, points: base, mult, runes: mine.map((r) => r.cell) });
      if (sym.kind === 'gold') this.addGold(base * mult, 'coins');
      else if (sym.unit) {
        for (const tier of pointsToTiers(base * mult, b.maxTier, b.summonCap)) summoned += this.summon(sym.unit, tier, 'grid');
      }
    }
    // big runes (×5 and up) whose omen did not come fade and feed the curse
    let curse = 0;
    for (const r of runes) {
      if (won.has(r.omen)) continue;
      if (r.mult >= RUNE_CURSE_FROM && !m.calmRunes) curse++;
      this.bus.emit({ type: 'runeFizzled', cell: r.cell, omen: r.omen, mult: r.mult, curse: r.mult >= RUNE_CURSE_FROM && !m.calmRunes });
    }
    // skulls never burst: enough of them on the final grid bring their curse (and wake the dead)
    for (const [symbol, count] of Object.entries(counts)) {
      const sym = this.reg.symbol(symbol);
      if (sym.kind !== 'curse') continue;
      if (count >= b.skullCount) {
        curse += Math.floor(count) - b.skullCount + 2;
        if (m.skullGold) this.addGold(m.skullGold, 'relic');
      }
      if (count >= b.winCount && sym.lineUnit) {
        this.bus.emit({ type: 'symbolWon', symbol, points: 1, mult: 1, runes: [] });
        summoned += this.summon(sym.lineUnit, 1, 'grid');
      }
    }
    if (curse) {
      s.curse += curse;
      this.bus.emit({ type: 'curseChanged', curse: s.curse });
    }

    // final act: a big win (8 or more of one symbol) breaks one of the Lord's chains
    if (s.lordChains && cas.tumbles.some((t) => t.wins.some((w) => w.count >= FINAL_BREAK_AT))) {
      s.lordChains--;
      this.bus.emit({ type: 'lordChainBroken', left: s.lordChains, count: FINAL_CHAINS - s.lordChains });
    }

    // Tuhaf Birleşimler: two unrelated symbols that both came through in this spin
    const came = new Set(won);
    for (const [symbol, count] of Object.entries(counts)) if (this.reg.symbol(symbol).kind === 'curse' && count >= b.skullCount) came.add(symbol);
    const pair = this.reg.content.oddPairs.find((p) => !s.oddsFound.includes(p.id) && p.symbols.every((x) => came.has(x)));
    if (pair && !s.oddChoice) {
      s.oddChoice = pair.id;
      s.oddsFound.push(pair.id);
      this.bus.emit({ type: 'oddOffered', pair: pair.id });
    }

    // Curse Storm: crowns on a fresh grid start free spins; runes that won build its multiplier
    if (storm) {
      storm.mult = Math.min(STORM_MULT_CAP, storm.mult + stormGain);
      storm.left--;
      if (crowns >= b.stormRetrigger && storm.extended < STORM_RETRIGGERS) {
        storm.extended++;
        storm.left += b.stormExtra;
        this.bus.emit({ type: 'stormExtended', spins: b.stormExtra, left: storm.left });
      }
      if (storm.left <= 0) {
        s.storm = null;
        this.bus.emit({ type: 'stormEnded', mult: storm.mult });
      }
    } else if (crowns >= b.stormCrowns) {
      s.storm = { left: b.stormSpins + m.stormSpins, mult: 0, extended: 0 };
      this.bus.emit({ type: 'stormStarted', spins: s.storm.left });
    }

    // hot streak: every summoning spin in a row pays a little extra
    s.streak = summoned > 0 ? s.streak + 1 : 0;
    if (s.streak >= 2) {
      const bonus = Math.min(s.streak - 1, STREAK_CAP + m.streakCap);
      this.addGold(bonus, 'streak');
      this.bus.emit({ type: 'streakBonus', streak: s.streak, gold: bonus });
    }
    s.wager = Math.max(0, s.gold - goldBefore);
    s.gambles = 0;
    s.seal = summoned > 0 || forced ? 0 : Math.min(this.sealMax(), s.seal + 1);
    this.bus.emit({ type: 'sealChanged', seal: s.seal, max: this.sealMax() });
    // a near miss (a unit symbol one short) leaves an ember of Kor
    if (!summoned && !storm) {
      const short = (k: number) => Object.entries(counts).some(([id, n]) => this.reg.symbol(id).kind === 'unit' && Math.floor(n) === this.need(id) - k);
      if (short(1)) this.addKor(1, 'near');
      // Yankı Aynası: two short counts as well
      else if (m.echoKor && short(2)) { this.addKor(1, 'near'); this.bus.emit({ type: 'reelCore', core: 'echo' }); }
    }
    // Dürtme: an empty spin shows what waits above each column; a nudge drops one in
    if (!summoned && !s.storm && (s.nudges ?? 0) > 0) {
      const r = this.nudgeRng(0);
      s.nudgePeek = rigged?.peek ? [...rigged.peek] : Array.from({ length: COLS }, () => r.weighted(s.pool));
    }
  }

  /** The nudge's own rng (peek and refill), so the run's rolls stay as they were. */
  private nudgeRng(k: number): Rng {
    return new Rng(((this.state.seed * 31337) ^ (this.state.stats.spins * 2654435761) ^ (k * 97)) >>> 0);
  }

  private reelRules() {
    return {
      need: (id: string) => this.need(id),
      gildWeight: this.balance.gildWeight,
      symbolWeight: this.mods().symbolWeight,
      stays: (id: string) => this.reg.symbol(id).kind !== 'unit',
    };
  }

  /** The grid after column `col` steps down one: its bottom symbol falls off, the peek drops in on top. */
  private nudgedGrid(col: number): { grid: string[]; gilded: boolean[] } {
    const s = this.state;
    const grid = [...s.grid], gilded = [...s.gridGilded];
    for (let r = ROWS - 1; r > 0; r--) { grid[r * COLS + col] = grid[(r - 1) * COLS + col]!; gilded[r * COLS + col] = gilded[(r - 1) * COLS + col]!; }
    grid[col] = s.nudgePeek![col]!;
    gilded[col] = false;
    return { grid, gilded };
  }

  /** Columns whose nudge wins at once (the "1 eksik!" hint). Empty when no nudge is open. */
  nudgeHints(): number[] {
    const s = this.state;
    if (!s.nudgePeek || !(s.nudges ?? 0) || s.phase !== 'day') return [];
    const rules = this.reelRules();
    const out: number[] = [];
    for (let c = 0; c < COLS; c++) {
      const g = this.nudgedGrid(c);
      if (findWins(g.grid, g.gilded, rules).length) out.push(c);
    }
    return out;
  }

  /**
   * Dürtme: after an empty spin, push one column down a step. The grid is counted again and
   * tumbles like a spin. Only unit wins (and a coin pile that only now reached its count) pay;
   * the runes still on the grid multiply their omen. Skulls are not counted twice.
   */
  private nudge(col: number): CommandResult {
    const s = this.state;
    if (s.phase !== 'day') return { ok: false, error: T('Sadece gündüz dürtülebilir.') };
    if (!s.nudgePeek) return { ok: false, error: T('Dürtme sadece boş bir çevirmeden sonra açılır.') };
    if (!(s.nudges ?? 0)) return { ok: false, error: T('Bugünkü dürtme hakkın bitti.') };
    if (!Number.isInteger(col) || col < 0 || col >= COLS) return { ok: false, error: T('Böyle bir sütun yok.') };
    const b = this.balance;
    const rules = this.reelRules();
    const before = countGrid(s.grid, s.gridGilded, rules);
    const out = s.grid[(ROWS - 1) * COLS + col]!;
    const start = this.nudgedGrid(col);
    s.nudges = (s.nudges ?? 0) - 1;
    s.nudgePeek = null;
    if (this.mods().sticky) s.stickyCol = col;
    const cas = cascade(this.nudgeRng(1), start, s.pool, s.gilded, rules);
    s.grid = cas.final.grid;
    s.gridGilded = cas.final.gilded;
    this.bus.emit({ type: 'nudged', col, grid: [...start.grid], gilded: [...start.gilded], tumbles: cas.tumbles, out, left: s.nudges });
    const points: Record<string, number> = {};
    for (const t of cas.tumbles) for (const w of t.wins) points[w.symbol] = (points[w.symbol] ?? 0) + winPoints(w.count, this.need(w.symbol));
    const after = countGrid(s.grid, s.gridGilded, rules);
    let summoned = 0;
    for (const [symbol, count] of Object.entries(after)) {
      const sym = this.reg.symbol(symbol);
      if (sym.kind !== 'gold' || count < b.coinCount || (before[symbol] ?? 0) >= b.coinCount) continue;
      const pay = coinPay(count, b.coinCount, b.coinPay);
      this.bus.emit({ type: 'symbolWon', symbol, points: pay, mult: 1, runes: [] });
      this.addGold(pay, 'coins');
    }
    for (const [symbol, pts] of Object.entries(points)) {
      const sym = this.reg.symbol(symbol);
      if (!sym.unit) continue;
      const mine = s.runes.filter((r) => r.omen === symbol);
      const mult = Math.max(1, mine.reduce((a, r) => a + r.mult, 0));
      this.bus.emit({ type: 'symbolWon', symbol, points: pts, mult, runes: mine.map((r) => r.cell) });
      for (const tier of pointsToTiers(pts * mult, b.maxTier, b.summonCap)) summoned += this.summon(sym.unit, tier, 'grid');
    }
    if (summoned) {
      s.seal = 0;
      this.bus.emit({ type: 'sealChanged', seal: s.seal, max: this.sealMax() });
    }
    return OK;
  }

  /** How many of a symbol on the grid win. */
  need(id: string): number {
    const sym = this.reg.symbol(id);
    return sym.kind === 'gold' ? this.balance.coinCount : sym.need ?? this.balance.winCount;
  }

  /** Unit symbols of the pool, weighted by how many the player owns. */
  private unitPool(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [id, n] of Object.entries(this.state.pool)) if (n > 0 && this.reg.symbol(id).kind === 'unit') out[id] = n;
    return out;
  }

  /** What a rune's omen can show: the unit symbols of the pool, weighted by count. */
  private omenPool(): Record<string, number> {
    return this.unitPool();
  }

  /** Adds a unit to the bench, merges, and auto-sells if the bench overflows. Returns 1 if a unit was gained. */
  private summon(defId: string, tier: number, source: 'grid' | 'odd'): number {
    const s = this.state;
    const def = this.reg.unit(defId);
    // Acemi Borusu: every few soldiers one arrives a star higher
    const nth = source === 'grid' ? this.mods().nthStar : 0;
    if (nth && (s.stats.summons + 1) % nth === 0) tier = Math.min(this.balance.maxTier, tier + 1);
    const u: UnitInstance = {
      uid: s.nextUid++,
      def: def.id,
      tier,
      slot: 'bench',
      hp: 0,
      cd: 0,
      alive: true,
      lvl: 1,
    };
    const trait = this.rollTrait(def.role, u.uid);
    if (trait) u.traits = [{ id: trait, lv: 1 }];
    u.hp = this.unitStats(u).maxHp;
    s.units.push(u);
    s.stats.summons++;
    this.bus.emit({ type: 'unitSummoned', uid: u.uid, def: u.def, tier, source });
    this.resolveMerges();

    if (slotCount(s, 'bench') > this.balance.benchSize) {
      // still overflowing after merges: the weakest bench unit leaves (lowest tier, then the one
      // with the most copies, then the oldest). Overflow is lost (no gold), otherwise a full bench
      // turns spinning into a money printer.
      const bench = s.units.filter((x) => x.slot === 'bench');
      const copies = (d: string) => bench.filter((x) => x.def === d).length;
      const gone = [...bench].sort((a, c) => a.tier - c.tier || copies(c.def) - copies(a.def) || a.uid - c.uid)[0]!;
      s.units = s.units.filter((x) => x !== gone);
      this.bus.emit({ type: 'unitAutoSold', def: gone.def, tier: gone.tier, gold: 0 });
      return gone === u ? 0 : 1;
    }
    return 1;
  }

  private resolveMerges(): void {
    const s = this.state;
    for (let m = findMerge(s.units, this.balance.maxTier); m; m = findMerge(s.units, this.balance.maxTier)) {
      const consumed = new Set(m.consume);
      s.units = s.units.filter((u) => !consumed.has(u));
      // the kept unit keeps its gear; with none, it takes the first one the others wore
      if (!m.keep.item) { const worn = m.consume.find((u) => u.item); if (worn) m.keep.item = worn.item; }
      m.keep.tier++;
      const vet = Math.max(m.keep.vet ?? 0, ...m.consume.map((u) => u.vet ?? 0));
      if (vet) m.keep.vet = vet;
      // the kept unit takes the best level and every İz that fits
      m.keep.xp = Math.max(xpOf(m.keep), ...m.consume.map((u) => xpOf(u)));
      m.keep.lvl = levelFor(m.keep.xp);
      for (const c of m.consume) for (const t of c.traits ?? []) this.learnTrait(m.keep, t.id, t.lv, false);
      m.keep.hp = this.unitStats(m.keep).maxHp;
      s.stats.merges++;
      const tip = this.mods().mergeGold;
      if (tip) this.addGold(tip, 'relic');
      this.bus.emit({
        type: 'unitMerged',
        uid: m.keep.uid,
        def: m.keep.def,
        tier: m.keep.tier,
        consumed: m.consume.map((u) => u.uid),
      });
    }
    this.offerPromotion();
  }

  /** A new unit's İz: drawn from its role's pool on its own little rng (the run's rolls stay unchanged). */
  private rollTrait(role: string, uid: number): string | null {
    const pool = (this.reg.content.traits ?? []).filter((t) => !t.roles || t.roles.includes(role as never));
    if (!pool.length) return null;
    const r = new Rng(((this.state.seed * 7919) ^ (uid * 104729)) >>> 0);
    return r.pick(pool).id;
  }

  /**
   * Teach a unit an İz: the same İz again rises to II; a new one takes a free slot, or slot
   * `replace` when given. Returns false when there is no room (and `force` is off).
   */
  private learnTrait(u: UnitInstance, id: string, lv: number, force: boolean, replace?: number): boolean {
    const list = (u.traits ??= []);
    const have = list.find((t) => t.id === id);
    if (have) { have.lv = Math.min(2, have.lv + lv); return true; }
    if (list.length < traitSlots(u.lvl ?? 1)) { list.push({ id, lv: Math.min(2, lv) }); return true; }
    if (replace !== undefined && list[replace]) { list[replace] = { id, lv: Math.min(2, lv) }; return true; }
    return force;
  }

  /**
   * What an Emdirme would do, without doing it: the level reached and the İz passed on,
   * or why it cannot happen. The UI shows this on its two buttons.
   */
  absorbPlan(fromId: number, intoId: number, mode: AbsorbMode): { error: string } | { lvl: number; xp: number; trait?: { id: string; lv: number }; combo?: string } {
    const s = this.state;
    if (s.phase !== 'day') return { error: T('Emdirme sadece gündüz yapılır.') };
    if (fromId === intoId) return { error: T('Birim kendini ememez.') };
    const from = this.unit(fromId), into = this.unit(intoId);
    if (!from || !into) return { error: T('Birim bulunamadı.') };
    const cur = into.lvl ?? 1;
    const xp = xpOf(into) + (mode === 'level' ? 2 : 1) * from.tier;
    const lvl = levelFor(xp);
    if (mode === 'fuse') {
      const ra = this.reg.unit(into.def).role, rb = this.reg.unit(from.def).role;
      if (ra === rb) return { error: T('Kaynaşma için farklı türde iki birim gerekir.') };
      if (into.combo) return { error: T('Bu birim zaten kaynaşmış.') };
      const c = comboFor(this.reg, ra, rb);
      return c ? { lvl, xp, combo: c.id } : { error: T('Bu ikili kaynaşmaz.') };
    }
    if (mode === 'level') return cur >= MAX_LVL ? { error: T('Zaten en yüksek seviyede.') } : { lvl, xp };
    const t = [...(from.traits ?? [])].sort((a, b) => b.lv - a.lv)[0];
    if (!t) return { error: T('Bu birimin izi yok.') };
    const def = this.reg.content.traits?.find((x) => x.id === t.id);
    if (def?.roles && !def.roles.includes(this.reg.unit(into.def).role)) return { error: T('{0} bu birime işlemez.', def.name) };
    const have = into.traits?.find((x) => x.id === t.id);
    if (have) return { lvl, xp, trait: { id: t.id, lv: Math.min(2, have.lv + t.lv) } };
    if ((into.traits?.length ?? 0) >= traitSlots(lvl)) return { error: T('İz yuvaları dolu.') };
    return { lvl, xp, trait: { id: t.id, lv: Math.min(2, t.lv) } };
  }

  /**
   * Emdirme: `from` is given up into `into`. 'trait' passes on its best İz and one level,
   * 'level' passes on two levels, 'fuse' (different roles) makes a fused class and one level.
   * A starred victim counts that many times.
   */
  private absorb(fromId: number, intoId: number, mode: AbsorbMode): CommandResult {
    const s = this.state;
    const plan = this.absorbPlan(fromId, intoId, mode);
    if ('error' in plan) return fail(plan.error);
    const from = this.unit(fromId)!, into = this.unit(intoId)!;
    into.lvl = plan.lvl;
    into.xp = plan.xp;
    if (plan.trait) {
      const list = (into.traits ??= []);
      const have = list.find((x) => x.id === plan.trait!.id);
      if (have) have.lv = plan.trait.lv;
      else list.push({ ...plan.trait });
    }
    if (plan.combo) into.combo = plan.combo;
    s.units = s.units.filter((u) => u !== from);
    if (from.vet) into.vet = Math.max(into.vet ?? 0, from.vet);
    if (!into.item && from.item) into.item = from.item;
    into.hp = this.unitStats(into).maxHp;
    this.bus.emit({ type: 'unitAbsorbed', uid: into.uid, from: fromId, mode, lvl: plan.lvl, ...(plan.trait ? { trait: plan.trait.id, traitLv: plan.trait.lv } : {}), ...(plan.combo ? { combo: plan.combo } : {}) });
    this.offerPromotion();
    return OK;
  }

  /** The first level-5 unit without a class gets its two choices (one at a time). */
  private offerPromotion(): void {
    const s = this.state;
    if (s.promotion) return;
    for (const u of s.units) {
      if ((u.lvl ?? 1) < MAX_LVL || u.cls) continue;
      const role = this.reg.unit(u.def).role;
      const options = (this.reg.content.classes ?? []).filter((c) => c.role === role).map((c) => c.id);
      if (!options.length) continue;
      s.promotion = { uid: u.uid, options };
      this.bus.emit({ type: 'promotionOffered', uid: u.uid, options });
      return;
    }
  }

  private place(uid: number, slot: Slot): CommandResult {
    const s = this.state;
    if (s.phase !== 'day') return fail(T('Birimler sadece gündüz yerleştirilir.'));
    const u = this.unit(uid);
    if (!u) return fail(T('Birim bulunamadı.'));
    if (u.slot === slot) return OK;
    if (slotCount(s, slot) >= this.slotCapacity(slot)) return fail(T('Bu bölge dolu.'));
    const from = u.slot;
    u.slot = slot;
    u.hp = this.unitStats(u).maxHp;
    this.bus.emit({ type: 'unitPlaced', uid, from, to: slot });
    return OK;
  }

  private startNight(): void {
    const s = this.state;
    s.nudgePeek = null;
    const night = this.nightDef();
    if (!night) throw new Error(`No night ${s.night}`);
    if (s.scenarioChoices.length) this.pickScenario(s.scenarioChoices[0]!);
    const sc = this.scenario();
    const pending: PendingSpawn[] = [];
    const L = ladderMods(this.options.ladder ?? 0);
    const hpMult = (night.hpMult ?? 1) * this.balance.difficulty * DIFFICULTIES[this.options.difficulty ?? 'normal'].hp * (sc?.enemyHp ?? 1) * L.hp * (this.options.custom?.enemyHp ?? 1);
    const atkMult = (night.atkMult ?? 1 + ((night.hpMult ?? 1) - 1) * this.balance.atkPerHp) * DIFFICULTIES[this.options.difficulty ?? 'normal'].atk * L.atk * (this.options.custom?.enemyAtk ?? 1);
    for (const g of night.groups) {
      const boss = this.reg.enemy(g.enemy).boss;
      const n = g.count + (boss ? 0 : L.extra);
      for (let i = 0; i < n; i++) {
        pending.push({ enemy: g.enemy, atTick: Math.round((g.start + i * g.every * (sc?.spread ?? 1)) * TICKS_PER_SECOND), hpMult: boss ? hpMult * L.boss : hpMult, atkMult });
      }
    }
    pending.sort((a, c) => a.atTick - c.atTick);
    // a Hücum night: the fort answers with reinforcement waves instead of the night's groups
    s.pending = night.assault ? assaultWaves(night, hpMult, atkMult) : pending;
    s.enemies = [];
    for (const u of s.units) u.revived = undefined;
    s.graves = [];
    s.tick = 0;
    s.edictUsed = false;
    s.buff = { atk: 0, untilTick: 0 };
    s.phoenix = this.mods().phoenix;
    for (const u of s.units) {
      u.alive = true;
      u.cd = 0;
      u.hp = this.unitStats(u).maxHp;
    }
    s.assault = null;
    s.nightKingHp = s.kingHp;
    if (night.assault) setupAssault(s, this.reg, night, hpMult, atkMult);
    else if (sc?.burnHouse) {
      // Yanan Köprü: the newest standing house catches fire at dusk
      let h = s.houses.length - 1;
      while (h >= 0 && s.houses[h]! <= 0) h--;
      if (h >= 0) { s.houses[h]!--; this.bus.emit({ type: 'houseHit', index: h, hp: s.houses[h]!, eid: -1 }); }
    }
    s.phase = 'night';
    this.bus.emit({ type: 'phaseChanged', phase: 'night', night: s.night });
    if (this.revengeTonight()) this.bus.emit({ type: 'revengeNight', night: s.night });
    const fort = s.assault as RunState['assault'];
    if (fort) this.bus.emit({ type: 'assaultStarted', fortHp: fort.fortHp });

    // curse upkeep: cursed units drain the king at nightfall
    const upkeep = s.units
      .filter((u) => u.slot !== 'bench')
      .reduce((sum, u) => sum + (this.reg.unit(u.def).upkeepKingDamage ?? 0), 0);
    if (upkeep > 0) this.damageKing(upkeep);
  }

  private tick(): void {
    const s = this.state;
    if (s.assault) {
      if (stepAssault(s, this.reg, this.bus, this.mods()).nightOver) this.endAssault();
      return;
    }
    const r = stepNight(s, this.reg, this.bus, this.mods());
    if (r.kingDead || s.kingHp <= 0) return void (this.lastStand() || this.endRun('defeat'));
    if (r.nightOver) this.endNight();
  }

  /** The march is over: the fort fell (treasury, full reward) or the army broke (the fallen are taken). */
  private endAssault(): void {
    const s = this.state;
    const a = s.assault!;
    const night = this.nightDef()!;
    const won = a.fortHp <= 0;
    if (won) {
      this.bus.emit({ type: 'fortFallen', treasury: night.assault!.treasury });
      this.addGold(night.assault!.treasury, 'treasury');
      this.addKor(this.balance.korAssault, 'assault');
      // the lord's own strongroom: a relic, finer the deeper the campaign
      s.fortSpoils = Math.max(0, Math.min(2, (night.act ?? 1) - 1));
    } else {
      // the king charges in to die gloriously; the Reel will not allow it
      const captured = s.units.filter((u) => u.slot !== 'bench' && !u.alive).map((u) => u.uid);
      s.units = s.units.filter((u) => !captured.includes(u.uid));
      const kingDamage = Math.min(this.balance.assaultKingDamage, s.kingHp - 1);
      if (kingDamage > 0) this.damageKing(kingDamage);
      this.bus.emit({ type: 'kingDefied' });
      this.bus.emit({ type: 'assaultFailed', captured, kingDamage });
    }
    s.assault = null;
    for (const u of s.units) u.x = undefined;
    this.endNight(won);
  }

  private endNight(won = true): void {
    const s = this.state;
    const b = this.balance;
    const gateAtDawn = s.gateHp; // before the morning repair (Hasat Konvoyu)
    const reward = won ? b.nightRewardBase + b.nightRewardPerNight * s.night : 0;
    // interest on gold kept through the night: saving is a real choice against spinning
    const interest = this.interest();
    if (interest) this.addGold(interest, 'interest');
    this.bus.emit({ type: 'nightWon', night: s.night, reward });
    const mods = this.mods();
    // Göz Akçesi: the fallen leave their burial coin (they are back by morning, the coin stays)
    if (mods.fallenGold) this.addGold(mods.fallenGold * s.units.filter((u) => u.slot !== 'bench' && !u.alive).length, 'relic');
    if (mods.dawnKor) this.addKor(mods.dawnKor, 'relic');
    if (won && mods.dawnHeal) s.kingHp = Math.min(this.kingMax(), s.kingHp + mods.dawnHeal);
    if (mods.benchXp) {
      for (const u of s.units) if (u.slot === 'bench' && (u.lvl ?? 1) < MAX_LVL) { u.xp = xpOf(u) + mods.benchXp; u.lvl = levelFor(u.xp); }
    }
    // Öç: the night that felled the last king has been survived
    if (won && this.revengeTonight()) {
      s.avenged = true;
      s.fortSpoils = Math.max(s.fortSpoils ?? 0, 1);
      this.bus.emit({ type: 'avenged', night: s.night });
    }
    // the last night of an act (its lord's siege) pays Kor
    const nd = this.nightDef();
    if (won && nd && !nd.assault && s.night <= this.nights().length && this.nights()[s.night]?.act !== nd.act) this.addKor(b.korBoss, 'boss');
    this.addGold(reward, 'nightReward');
    const dawnGold = this.mods().dawnGold;
    if (dawnGold) this.addGold(dawnGold, 'relic');
    if (this.synergy().halk >= 2) this.addGold(2, 'tax');
    // the village pays its tax and, after a won night, grows by a house
    const standing = s.houses.filter((hp) => hp > 0).length;
    const tax = Math.floor(standing / b.taxHouses) * (this.scenario()?.taxMult ?? 1);
    if (won && tax) this.addGold(tax, 'village');
    let grew = false;
    if (won && s.houses.length < b.houseMax) {
      s.houses.push(2);
      this.bus.emit({ type: 'houseBuilt', index: s.houses.length - 1 });
      grew = s.houses.length % b.buildingEvery === 0;
    }
    // odd units that charge interest
    const owed = s.units.filter((u) => u.slot !== 'bench').reduce((n, u) => n + (this.reg.unit(u.def).upkeepGold ?? 0), 0);
    if (owed) this.addGold(-Math.min(s.gold, owed), 'usury');
    const gmax = this.gateMax();
    s.gateHp = Math.min(gmax, s.gateHp + Math.round(gmax * b.gateRepairPerDay));
    s.curse = 0;
    this.bus.emit({ type: 'curseChanged', curse: 0 });
    for (const u of s.units) {
      u.alive = true;
      u.hp = this.unitStats(u).maxHp;
    }
    // a won fort or boss night brings the golden chest (one crown guaranteed)
    const def = this.nightDef();
    let golden = !!def?.assault || !!def?.groups.some((g) => this.reg.enemy(g.enemy).boss);
    let chest = won;
    const sc = this.scenario();
    if (won && sc?.convoy && !def?.assault && gateAtDawn >= gmax * 0.5) {
      // Hasat Konvoyu: the cart got through
      this.addGold(sc.convoy, 'convoy');
      if (s.houses.length < b.houseMax) { s.houses.push(2); this.bus.emit({ type: 'houseBuilt', index: s.houses.length - 1 }); }
      this.bus.emit({ type: 'convoyPassed', gold: sc.convoy });
    }
    if (won && sc?.vigil && !def?.assault) {
      const kept = s.kingHp >= s.nightKingHp;
      if (kept) golden = true; else chest = false;
      this.bus.emit({ type: 'vigilKept', kept });
    }
    s.pending = [];
    s.enemies = [];
    s.night++;
    s.spinsToday = 0;
    if (s.night > this.totalNights() && !s.endless) {
      if (this.options.final) { s.lordSlain = true; this.bus.emit({ type: 'lordSlain' }); }
      return this.endRun('victory');
    }
    this.beginDay(chest ? (golden ? 'golden' : 'plain') : false, grew);
  }

  /** Hazine Sandığı: fill the chest's reels (pity grows until a crown shows). */
  private rollTreasureReels(t: Treasure, reroll: boolean): void {
    const s = this.state;
    t.reels = rollReels(this.rng, s.crownPity, t.golden);
    s.crownPity = t.reels.includes('crown') ? 0 : s.crownPity + 1;
    this.bus.emit({ type: 'treasureRolled', reels: [...t.reels], golden: t.golden, gem: gem(t), reroll });
  }

  private giveTreasure(sym: TreasureSym, n: number): void {
    const s = this.state;
    switch (sym) {
      case 'gold': this.addGold(goldFor(n, this.rng.next()), 'treasure'); break;
      case 'symbol': {
        // more of a soldier already on the reel, so the chest feeds a build
        const pool = this.unitPool();
        const ids = Object.keys(pool);
        const id = ids.length ? this.rng.weighted(pool) : this.rng.pick(this.reg.content.symbols.filter((x) => x.kind === 'unit')).id;
        s.pool[id] = (s.pool[id] ?? 0) + n + 1;
        break;
      }
      case 'unit': {
        const pool = this.unitPool();
        const pickDef = () => {
          const ids = Object.keys(pool);
          const symId = ids.length ? this.rng.weighted(pool) : this.rng.pick(this.reg.content.symbols.filter((x) => x.kind === 'unit')).id;
          return this.reg.symbol(symId).unit!;
        };
        if (n >= 3) this.summon(pickDef(), 2, 'odd');
        else for (let i = 0; i < n; i++) this.summon(pickDef(), 1, 'odd');
        break;
      }
      case 'relic': this.offerRelics(n - 1); break;
      case 'heal':
        s.kingHp = Math.min(this.kingMax(), s.kingHp + 2 * n);
        s.gateHp = this.gateMax();
        break;
      case 'curse':
        s.treasureBoost = true;
        s.curse += 2;
        this.bus.emit({ type: 'curseChanged', curse: s.curse });
        break;
      case 'crown':
        this.addGold(10, 'treasure');
        this.offerRelics(2);
        break;
    }
  }

  private pickScenario(id: string): void {
    const s = this.state;
    s.scenario = id;
    s.scenarioChoices = [];
    s.scenarioAct = this.nightDef()?.act ?? s.scenarioAct;
    this.bus.emit({ type: 'scenarioChosen', scenario: id });
  }

  private offerRelics(grade: number): void {
    const s = this.state;
    s.relicGrade = grade;
    s.relicChoices = rollRelicChoices(this.rng, this.reg, s.relics, this.balance.relicChoices, grade);
    if (s.relicChoices.length) this.bus.emit({ type: 'relicsOffered', choices: [...s.relicChoices] });
  }

  private beginDay(chest: false | 'plain' | 'golden' = false, grew = false): void {
    const s = this.state;
    s.phase = 'day';
    s.dieThrown = false;
    s.dieUses = 0;
    s.streak = 0;
    s.nudges = this.balance.nudgesPerDay + this.mods().nudges;
    this.offerPromotion();
    s.mirrorUsed = false;
    s.stickyCol = null;
    s.nudgePeek = null;
    s.offers = rollOffers(this.rng, this.reg);
    this.bus.emit({ type: 'offersRolled', offers: s.offers.map((o) => ({ ...o })) });
    s.itemOffers = rollItems(this.rng, this.reg);
    s.itemRerolls = 0;
    this.bus.emit({ type: 'itemsRolled', items: [...s.itemOffers] });
    this.bus.emit({ type: 'phaseChanged', phase: 'day', night: s.night });
    if (chest) {
      s.treasure = { reels: [], golden: chest === 'golden', rerolls: 0 };
      this.rollTreasureReels(s.treasure, false);
    }
    if (s.fortSpoils !== undefined) {
      if (!s.relicChoices.length) this.offerRelics(s.fortSpoils);
      if (s.relicChoices.length) this.bus.emit({ type: 'fortSpoils', grade: s.fortSpoils });
      s.fortSpoils = undefined;
    }
    if (this.nightDef()?.lordLocks && s.lordChains === undefined) {
      s.lordChains = FINAL_CHAINS;
      this.bus.emit({ type: 'lordAwakes', chains: FINAL_CHAINS });
    }
    if (this.nightDef()?.lordStealsDie && !s.endless) {
      s.dieThrown = true;
      this.bus.emit({ type: 'dieStolen' });
    }
    const act = this.nightDef()?.act ?? s.scenarioAct;
    if (act !== s.scenarioAct && !s.endless) {
      // the act is done: pay the scenario's reward, then offer the next act's two
      const done = this.scenario();
      if (done) {
        if (done.actGold) this.addGold(done.actGold, 'scenario');
        if (done.actRelic !== undefined && !s.relicChoices.length) this.offerRelics(done.actRelic);
        this.bus.emit({ type: 'scenarioDone', scenario: done.id, gold: done.actGold ?? 0 });
      }
      s.scenario = null;
      s.scenarioAct = act;
      s.scenarioChoices = rollScenarios(this.reg, s.seed, act);
      if (s.scenarioChoices.length) this.bus.emit({ type: 'scenariosOffered', choices: [...s.scenarioChoices], act });
    }
    if (grew) {
      s.buildingChoices = rollBuildingChoices(this.rng, this.reg, s.buildings, 3);
      if (s.buildingChoices.length) this.bus.emit({ type: 'buildingsOffered', choices: [...s.buildingChoices] });
    }
  }

  /** Changing the edict: 2 gold, then 2 more each time this run. */
  edictChangePrice(): number {
    return 2 + 2 * (this.state.edictChanges ?? 0);
  }

  /** The edict as it reads tonight: on a Hücum night the marching counterpart of the day's edict. */
  edictDef(): EdictDef {
    const s = this.state;
    const def = this.reg.edict(s.edict);
    const march = s.assault || (s.phase === 'day' && this.nightDef()?.assault);
    return march && def.assault ? this.reg.edict(def.assault) : def;
  }

  private useEdict(): void {
    const s = this.state;
    const def = this.edictDef();
    const e = def.effect;
    s.edictUsed = true;
    this.bus.emit({ type: 'edictUsed', edict: def.id });
    if (e.type === 'rally') {
      for (const u of s.units) if (u.alive && u.slot !== 'bench') u.hp = this.unitStats(u).maxHp;
      s.buff = { atk: e.atk, untilTick: s.tick + Math.round(e.seconds * TICKS_PER_SECOND) };
    } else if (e.type === 'oil') {
      const gx = this.balance.zoneX.gate;
      for (const en of s.enemies) {
        if (en.hp > 0 && gx - en.x <= e.reach && en.x <= this.balance.zoneX.courtyard) en.hp -= e.damage;
      }
      collectDead(s, this.reg, this.bus, this.mods());
    } else if (e.type === 'volley') {
      for (const en of s.enemies) if (en.hp > 0) en.hp -= e.damage;
      collectDead(s, this.reg, this.bus, this.mods());
    } else if (e.type === 'warcry') {
      s.buff = { atk: e.atk, untilTick: s.tick + Math.round(e.seconds * TICKS_PER_SECOND) };
    } else if (e.type === 'frost') {
      const until = s.tick + Math.round(e.seconds * TICKS_PER_SECOND);
      for (const en of s.enemies) if (en.hp > 0) { en.slowUntil = Math.max(en.slowUntil ?? 0, until); en.slowBy = Math.max(en.slowBy ?? 0, e.slow); }
    } else if (e.type === 'stun') {
      for (const en of s.enemies) {
        if (en.hp <= 0) continue;
        const sec = this.reg.enemy(en.def).boss ? e.seconds / 2 : e.seconds;
        en.stunUntil = Math.max(en.stunUntil ?? 0, s.tick + Math.round(sec * TICKS_PER_SECOND));
      }
    } else if (e.type === 'gold') {
      this.addGold(e.base + e.perNight * s.night, 'edict');
    } else if (e.type === 'ram') {
      const a = s.assault;
      if (a) {
        const dmg = Math.round(a.fortMax * e.fraction);
        a.fortHp = Math.max(0, a.fortHp - dmg);
        this.bus.emit({ type: 'fortHit', uid: -1, damage: dmg, fortHp: a.fortHp });
      }
    } else if (e.type === 'repair') {
      const max = this.gateMax();
      s.gateHp = Math.min(max, s.gateHp + Math.round(max * e.fraction));
    }
  }

  private damageKing(dmg: number): void {
    const s = this.state;
    s.kingHp = Math.max(0, s.kingHp - dmg);
    this.bus.emit({ type: 'kingDamaged', hp: s.kingHp, damage: dmg });
    if (s.kingHp === 0 && !this.lastStand()) this.endRun('defeat');
  }

  /**
   * Son Direniş: once a run the king refuses to fall. He strikes the ground with the staff, throws
   * the raiders back out of the gate and the army answers with fury. Kâbus grants no such mercy.
   */
  private lastStand(): boolean {
    const s = this.state;
    if (s.lastStand || this.options.difficulty === 'nightmare' || s.phase !== 'night') return false;
    s.lastStand = true;
    s.kingHp = Math.min(this.kingMax(), LAST_STAND_HP);
    const out = this.balance.zoneX.gate - 12;
    for (const e of s.enemies) {
      if (e.hp <= 0 || e.under) continue;
      e.x = Math.min(e.x, out);
      const sec = this.reg.enemy(e.def).boss ? 1.5 : 3;
      e.stunUntil = Math.max(e.stunUntil ?? 0, s.tick + Math.round(sec * TICKS_PER_SECOND));
    }
    s.buff = { atk: 0.5, untilTick: s.tick + 8 * TICKS_PER_SECOND };
    this.bus.emit({ type: 'lastStand', hp: s.kingHp });
    return true;
  }

  private endRun(phase: 'victory' | 'defeat'): void {
    this.state.phase = phase;
    this.bus.emit({ type: 'phaseChanged', phase, night: this.state.night });
  }

  private addGold(delta: number, reason: string): void {
    if (delta === 0) return;
    this.state.gold += delta;
    this.bus.emit({ type: 'goldChanged', gold: this.state.gold, delta, reason });
  }
}

const OK: CommandResult = { ok: true };
/** Öç: the army's attack bonus on the night that felled the last king. */
export const REVENGE_ATK = 0.25;
const LAST_STAND_HP = 3;
/** Gold for a testament relic the heir already owns. */
const LEGACY_SOLD = 6;
/** Most extra gold a hot streak pays per spin. */
const STREAK_CAP = 2;
/** A fizzled rune of this multiplier or more feeds the curse. */
const RUNE_CURSE_FROM = 5;
/** A storm's built-up multiplier stops here. */
const STORM_MULT_CAP = 25;
/** A storm can be extended this many times. */
const STORM_RETRIGGERS = 2;
/** Double-or-nothing can be won this many times in a row before the pot is banked. */
const GAMBLE_MAX = 3;
/** The Lord of the Reel's chains, and the win size that breaks one. */
export const FINAL_CHAINS = 5;
export const FORMATIONS: Formation[] = ['wall', 'storm', 'siege'];
export const FINAL_BREAK_AT = 10;
function fail(error: string): CommandResult {
  return { ok: false, error };
}
