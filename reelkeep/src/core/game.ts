// Game: the hub of the network. Holds RunState, validates and applies Commands,
// emits Events, and records a command log so any run can be replayed exactly.
//
//   UI/input ──Command──▶ Game.dispatch ──mutates──▶ RunState
//                               │
//                               └──Event──▶ EventBus ──▶ renderer / audio / tests

import { collectDead, stepNight, TICKS_PER_SECOND } from './combat';
import { DEFAULT_CONTENT } from './data/content';
import { DEFAULT_DIE, DIE_FACES, DIFFICULTIES, type RunOptions } from './dynasty';
import { EventBus } from './events';
import { gildBlocker, gildCost, removeBlocker, removeCost, rollOffers } from './forge';
import { evaluateGrid, forceLine, rollGrid } from './reel';
import { createRegistry, type Registry } from './registry';
import { gateMax, kingMax, modifiers, rollRelicChoices, type Modifiers } from './relics';
import { Rng } from './rng';
import type { Command, CommandResult, Content, NightDef, PendingSpawn, RunState, Slot, UnitInstance } from './types';
import { effectiveStats, findMerge, slotCapacity, slotCount, zoneAura } from './units';

export const SAVE_VERSION = 1;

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
    const pool = { ...b.startingPool };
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
      spinsToday: 0,
      pool,
      gilded: {},
      grid: first.grid,
      gridGilded: first.gilded,
      offers: [],
      forgeRemoves: 0,
      forgeGilds: 0,
      relics: [],
      relicChoices: [],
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
      pending: [],
      tick: 0,
      nextUid: 1,
      stats: { spins: 0, summons: 0, kills: 0, merges: 0 },
    };
    this.state.offers = rollOffers(this.rng, this.reg);
    this.state.edict = this.rng.pick(content.edicts).id;
    // Hanedan: heirloom relic and treasury gold (rng-free, so the seed's rolls are unchanged)
    if (options.bonusGold) this.state.gold += options.bonusGold;
    if (options.die) {
      if (options.die.length !== DIE_FACES) throw new Error('A die has six faces');
      options.die.forEach((f) => this.reg.symbol(f)); // throws on unknown id
      this.state.die = [...options.die];
    }
    if (options.heirloom) {
      this.reg.relic(options.heirloom); // throws on unknown id
      this.state.relics.push(options.heirloom);
      this.state.gateHp = this.gateMax();
      this.state.kingHp = this.kingMax();
    }
    this.state.rngState = this.rng.state;
  }

  // ---------- queries ----------

  get balance() {
    return this.reg.content.balance;
  }

  spinCost(): number {
    const b = this.balance;
    const raw = b.spinBaseCost + Math.floor(b.spinCostPerNight * (this.state.night - 1)) + Math.floor(this.state.spinsToday / b.spinCostStepEvery);
    return Math.max(1, raw - this.mods().spinDiscount);
  }

  /** All relic effects folded together. */
  mods(): Modifiers {
    return modifiers(this.state.relics, this.reg);
  }

  sealMax(): number {
    return Math.max(1, this.balance.sealMax + this.mods().sealMax);
  }

  gateMax(): number {
    return gateMax(this.reg, this.mods());
  }

  kingMax(): number {
    return kingMax(this.reg, this.mods());
  }

  /** Stats as they fight right now: zone, relics and banner auras included. */
  unitStats(u: UnitInstance) {
    const m = this.mods();
    const st = effectiveStats(this.reg.unit(u.def), u.tier, u.slot, this.balance, m);
    const aura = zoneAura(this.state.units, u.slot, this.reg, m);
    return aura ? { ...st, atk: Math.round(st.atk * (1 + aura)) } : st;
  }

  /** Gold earned at dawn for gold saved now. */
  interest(): number {
    return Math.min(this.balance.interestMax, Math.floor(this.state.gold / this.balance.interestPer));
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
  nightDef(): NightDef | undefined {
    const nights = this.reg.content.nights;
    const s = this.state;
    if (s.night <= nights.length) return nights[s.night - 1];
    if (!s.endless) return undefined;
    // endless: replay the last act's nights in a loop, getting tougher every night
    const lastAct = nights[nights.length - 1]!.act ?? 1;
    const pool = nights.filter((n) => (n.act ?? 1) === lastAct);
    const k = s.night - nights.length; // 1, 2, 3...
    const base = pool[(k - 1) % pool.length]!;
    return {
      ...base,
      id: `endless-${k}`,
      name: `Sonsuz Gece ${k}`,
      act: lastAct + 1,
      hpMult: (base.hpMult ?? 1) * (1 + this.balance.endlessGrowth * k),
    };
  }

  totalNights(): number {
    return this.reg.content.nights.length;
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
    const blockedByChoice = ['spin', 'startNight', 'forgeBuy', 'forgeRemove', 'forgeGild'];
    if (s.relicChoices.length && blockedByChoice.includes(cmd.type)) return fail('Önce bir rölik seç.');
    switch (cmd.type) {
      case 'chooseRelic': {
        if (s.phase !== 'day') return fail('Rölik sadece gündüz seçilir.');
        const id = s.relicChoices[cmd.index];
        if (!id) return fail('Böyle bir rölik seçeneği yok.');
        const before = { gate: this.gateMax(), king: this.kingMax() };
        s.relics.push(id);
        s.relicChoices = [];
        s.gateHp += this.gateMax() - before.gate;
        s.kingHp += this.kingMax() - before.king;
        for (const u of s.units) u.hp = this.unitStats(u).maxHp;
        this.bus.emit({ type: 'relicGained', relic: id });
        return OK;
      }
      case 'continueEndless':
        if (s.phase !== 'victory') return fail('Sonsuz mod sadece zaferden sonra açılır.');
        s.endless = true;
        this.beginDay();
        return OK;
      case 'edict':
        if (s.phase !== 'night') return fail('Ferman sadece gece okunur.');
        if (s.edictUsed) return fail('Bu gecenin fermanı okundu.');
        this.useEdict();
        return OK;
      case 'throwDie': {
        if (s.phase !== 'day') return fail('Zar sadece gündüz atılır.');
        if (s.fate) return fail('Zarın hükmü bekliyor: önce çevir.');
        if (s.dieThrown) return fail('Zar bugün atıldı.');
        const face = this.rng.int(s.die.length);
        s.dieThrown = true;
        s.fate = s.die[face]!;
        this.bus.emit({ type: 'dieThrown', face, symbol: s.fate });
        return OK;
      }
      case 'gamble': {
        if (s.phase !== 'day') return fail('Kumar sadece gündüz oynanır.');
        if (s.wager <= 0) return fail('Katlanacak kazanç yok: önce kazanan bir çevirme.');
        if (s.gold < s.wager) return fail('Yeterli altın yok.');
        const stake = s.wager;
        const won = this.rng.int(2) === 0;
        this.addGold(won ? stake : -stake, 'gamble');
        s.gambles = won ? s.gambles + 1 : 0;
        s.wager = won && s.gambles < GAMBLE_MAX ? stake * 2 : 0;
        if (!won || s.wager === 0) s.gambles = 0;
        this.bus.emit({ type: 'gambled', won, stake, wager: s.wager });
        return OK;
      }
      case 'spin':
        if (s.phase !== 'day') return fail('Sadece gündüz çevrilebilir.');
        if (s.gold < this.spinCost()) return fail('Yeterli altın yok.');
        this.spin();
        return OK;
      case 'place':
        return this.place(cmd.uid, cmd.slot);
      case 'sell': {
        if (s.phase !== 'day') return fail('Sadece gündüz satılabilir.');
        const u = this.unit(cmd.uid);
        if (!u) return fail('Birim bulunamadı.');
        const gold = this.balance.sellValue[u.tier] ?? 0;
        s.units = s.units.filter((x) => x !== u);
        this.addGold(gold, 'sell');
        this.bus.emit({ type: 'unitSold', uid: u.uid, gold });
        return OK;
      }
      case 'startNight':
        if (s.phase !== 'day') return fail('Gece zaten başladı.');
        this.startNight();
        return OK;
      case 'forgeBuy': {
        if (s.phase !== 'day') return fail('Demirci sadece gündüz çalışır.');
        const offer = s.offers[cmd.index];
        if (!offer) return fail('Bu teklif artık yok.');
        if (s.gold < offer.price) return fail('Yeterli altın yok.');
        this.addGold(-offer.price, 'forge');
        s.pool[offer.symbol] = (s.pool[offer.symbol] ?? 0) + 1;
        s.offers = s.offers.filter((_, i) => i !== cmd.index);
        this.bus.emit({ type: 'forgeBought', symbol: offer.symbol, price: offer.price });
        return OK;
      }
      case 'forgeRemove': {
        if (s.phase !== 'day') return fail('Demirci sadece gündüz çalışır.');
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
        if (s.phase !== 'day') return fail('Demirci sadece gündüz çalışır.');
        if (!s.pool[cmd.symbol]) return fail('Çarkta bu sembol yok.');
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
        if (s.phase !== 'night') return fail('Gece değil.');
        if (!Number.isInteger(cmd.ticks) || cmd.ticks <= 0) return fail('Geçersiz tick sayısı.');
        for (let i = 0; i < cmd.ticks && s.phase === 'night'; i++) this.tick();
        return OK;
    }
  }

  private spin(): void {
    const s = this.state;
    const b = this.balance;
    const cost = this.spinCost();
    this.addGold(-cost, 'spin');
    const goldBefore = s.gold;
    s.stats.spins++;
    s.spinsToday++;

    const roll = rollGrid(this.rng, s.pool, s.gilded);
    // Kader Zarı: the thrown face takes the centre cell (it sits on four lines)
    const fate = s.fate ?? undefined;
    if (fate) {
      roll.grid[4] = fate;
      roll.gilded[4] = false;
      s.fate = null;
    }
    const forced = s.seal >= this.sealMax();
    if (forced) forceLine(this.rng, roll, s.pool, this.reg);
    s.grid = roll.grid;
    s.gridGilded = roll.gilded;
    this.bus.emit({ type: 'spun', grid: [...roll.grid], cost, forced, ...(fate ? { fate } : {}) });

    const ev = evaluateGrid(roll.grid, roll.gilded, b.gildWeight, this.mods().symbolWeight);
    let summoned = 0;

    for (const { line, symbol } of ev.lines) {
      this.bus.emit({ type: 'lineWon', line: [...line], symbol });
      const sym = this.reg.symbol(symbol);
      if (sym.kind === 'gold') this.addGold(b.coinLineGold, 'coinLine');
      else if (sym.lineUnit) summoned += this.summon(sym.lineUnit, 1, 'line');
      else if (sym.unit) summoned += this.summon(sym.unit, b.lineTier, 'line');
    }

    for (const [symbol, count] of Object.entries(ev.counts)) {
      const sym = this.reg.symbol(symbol);
      if (sym.kind === 'gold') this.addGold(b.coinGold * count, 'coins');
      if (sym.kind === 'curse') {
        s.curse += count;
        this.bus.emit({ type: 'curseChanged', curse: s.curse });
      }
      if (sym.kind === 'unit' && sym.unit && count >= b.clusterSize) {
        this.bus.emit({ type: 'clusterWon', symbol, count });
        for (let i = 0; i < Math.floor(count / b.clusterSize); i++) summoned += this.summon(sym.unit, 1, 'cluster');
      }
    }

    // hot streak: every winning spin in a row pays a little extra
    s.streak = ev.lines.length ? s.streak + 1 : 0;
    if (s.streak >= 2) {
      const bonus = Math.min(s.streak - 1, STREAK_CAP);
      this.addGold(bonus, 'streak');
      this.bus.emit({ type: 'streakBonus', streak: s.streak, gold: bonus });
    }
    s.wager = Math.max(0, s.gold - goldBefore);
    s.gambles = 0;
    s.seal = summoned > 0 || forced ? 0 : Math.min(this.sealMax(), s.seal + 1);
    this.bus.emit({ type: 'sealChanged', seal: s.seal, max: this.sealMax() });
  }

  /** Adds a unit to the bench, merges, and auto-sells if the bench overflows. Returns 1 if a unit was gained. */
  private summon(defId: string, tier: number, source: 'line' | 'cluster'): number {
    const s = this.state;
    const def = this.reg.unit(defId);
    const u: UnitInstance = {
      uid: s.nextUid++,
      def: def.id,
      tier,
      slot: 'bench',
      hp: 0,
      cd: 0,
      alive: true,
    };
    u.hp = this.unitStats(u).maxHp;
    s.units.push(u);
    s.stats.summons++;
    this.bus.emit({ type: 'unitSummoned', uid: u.uid, def: u.def, tier, source });
    this.resolveMerges();

    if (slotCount(s, 'bench') > this.balance.benchSize) {
      // still overflowing after merges: sell the newest bench unit
      const newest = s.units.filter((x) => x.slot === 'bench').sort((a, c) => c.uid - a.uid)[0]!;
      // overflow is lost (no gold), otherwise a full bench turns spinning into a money printer
      s.units = s.units.filter((x) => x !== newest);
      this.bus.emit({ type: 'unitAutoSold', def: newest.def, tier: newest.tier, gold: 0 });
      return 0;
    }
    return 1;
  }

  private resolveMerges(): void {
    const s = this.state;
    for (let m = findMerge(s.units, this.balance.maxTier); m; m = findMerge(s.units, this.balance.maxTier)) {
      const consumed = new Set(m.consume);
      s.units = s.units.filter((u) => !consumed.has(u));
      m.keep.tier++;
      m.keep.hp = this.unitStats(m.keep).maxHp;
      s.stats.merges++;
      this.bus.emit({
        type: 'unitMerged',
        uid: m.keep.uid,
        def: m.keep.def,
        tier: m.keep.tier,
        consumed: m.consume.map((u) => u.uid),
      });
    }
  }

  private place(uid: number, slot: Slot): CommandResult {
    const s = this.state;
    if (s.phase !== 'day') return fail('Birimler sadece gündüz yerleştirilir.');
    const u = this.unit(uid);
    if (!u) return fail('Birim bulunamadı.');
    if (u.slot === slot) return OK;
    if (slotCount(s, slot) >= this.slotCapacity(slot)) return fail('Bu bölge dolu.');
    const from = u.slot;
    u.slot = slot;
    u.hp = this.unitStats(u).maxHp;
    this.bus.emit({ type: 'unitPlaced', uid, from, to: slot });
    return OK;
  }

  private startNight(): void {
    const s = this.state;
    const night = this.nightDef();
    if (!night) throw new Error(`No night ${s.night}`);
    const pending: PendingSpawn[] = [];
    for (const g of night.groups) {
      for (let i = 0; i < g.count; i++) {
        pending.push({ enemy: g.enemy, atTick: Math.round((g.start + i * g.every) * TICKS_PER_SECOND), hpMult: (night.hpMult ?? 1) * this.balance.difficulty * DIFFICULTIES[this.options.difficulty ?? 'normal'].hp });
      }
    }
    pending.sort((a, c) => a.atTick - c.atTick);
    s.pending = pending;
    s.enemies = [];
    s.tick = 0;
    s.edictUsed = false;
    s.buff = { atk: 0, untilTick: 0 };
    for (const u of s.units) {
      u.alive = true;
      u.cd = 0;
      u.hp = this.unitStats(u).maxHp;
    }
    s.phase = 'night';
    this.bus.emit({ type: 'phaseChanged', phase: 'night', night: s.night });

    // curse upkeep: cursed units drain the king at nightfall
    const upkeep = s.units
      .filter((u) => u.slot !== 'bench')
      .reduce((sum, u) => sum + (this.reg.unit(u.def).upkeepKingDamage ?? 0), 0);
    if (upkeep > 0) this.damageKing(upkeep);
  }

  private tick(): void {
    const s = this.state;
    const r = stepNight(s, this.reg, this.bus, this.mods());
    if (r.kingDead || s.kingHp <= 0) return this.endRun('defeat');
    if (r.nightOver) this.endNight();
  }

  private endNight(): void {
    const s = this.state;
    const b = this.balance;
    const reward = b.nightRewardBase + b.nightRewardPerNight * s.night;
    // interest on gold kept through the night: saving is a real choice against spinning
    const interest = this.interest();
    if (interest) this.addGold(interest, 'interest');
    this.bus.emit({ type: 'nightWon', night: s.night, reward });
    this.addGold(reward, 'nightReward');
    const dawnGold = this.mods().dawnGold;
    if (dawnGold) this.addGold(dawnGold, 'relic');
    const gmax = this.gateMax();
    s.gateHp = Math.min(gmax, s.gateHp + Math.round(gmax * b.gateRepairPerDay));
    s.curse = 0;
    this.bus.emit({ type: 'curseChanged', curse: 0 });
    for (const u of s.units) {
      u.alive = true;
      u.hp = this.unitStats(u).maxHp;
    }
    s.pending = [];
    s.enemies = [];
    s.night++;
    s.spinsToday = 0;
    if (s.night > this.totalNights() && !s.endless) return this.endRun('victory');
    this.beginDay();
  }

  private beginDay(): void {
    const s = this.state;
    const b = this.balance;
    s.phase = 'day';
    s.dieThrown = false;
    s.streak = 0;
    s.offers = rollOffers(this.rng, this.reg);
    this.bus.emit({ type: 'offersRolled', offers: s.offers.map((o) => ({ ...o })) });
    s.relicChoices = rollRelicChoices(this.rng, this.reg, s.relics, b.relicChoices);
    if (s.relicChoices.length) this.bus.emit({ type: 'relicsOffered', choices: [...s.relicChoices] });
    this.bus.emit({ type: 'phaseChanged', phase: 'day', night: s.night });
  }

  private useEdict(): void {
    const s = this.state;
    const def = this.reg.edict(s.edict);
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
      collectDead(s, this.reg, this.bus);
    } else {
      const max = this.gateMax();
      s.gateHp = Math.min(max, s.gateHp + Math.round(max * e.fraction));
    }
  }

  private damageKing(dmg: number): void {
    const s = this.state;
    s.kingHp = Math.max(0, s.kingHp - dmg);
    this.bus.emit({ type: 'kingDamaged', hp: s.kingHp, damage: dmg });
    if (s.kingHp === 0) this.endRun('defeat');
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
/** Most extra gold a hot streak pays per spin. */
const STREAK_CAP = 4;
/** Double-or-nothing can be won this many times in a row before the pot is banked. */
const GAMBLE_MAX = 3;
function fail(error: string): CommandResult {
  return { ok: false, error };
}
