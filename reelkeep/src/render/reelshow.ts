// The Curse Storm reel's performance. The game resolves a spin instantly
// (state, replays and saves stay deterministic); this module only *reveals* it
// over time:
//
//   the old grid drops away and the new one falls in column by column → if a
//   storm is one crown away, the last column brakes and shakes (anticipation)
//   → the king's Curse Runes strike the grid with lightning, each showing its
//   omen → winners glow, burst, and the survivors tumble down while new
//   symbols drop in, as many times as the chain runs → runes whose omen won
//   fly into its tally (×N), the others crack and fade → summoned units fly to
//   the bench, coins to the purse. During a storm the frame burns violet.
//
// Cosmetic only: reads events, never touches game state.

import { comfort } from '../app/prefs';
import type { Game } from '../core/game';
import type { CueId } from '../audio/cues';
import { CELLS, COLS, ROWS, type Rune, type Tumble } from '../core/reel';
import { portrait, icon } from './art';
import { sprite } from './draw';
import { INFO, REEL, reelCellRect, type Rect } from './layout';
import { quip } from './quips';
import { diamond, shadowText, U, uiFont } from './ui';
import { T as tx } from '../i18n/index';

const PITCH = REEL.cell + REEL.gap;
const GRID_W = COLS * PITCH - REEL.gap;
const GRID_H = ROWS * PITCH - REEL.gap;
const SYM = 13; // symbol sprite size inside a cell
const OUT = 0.05; // the reel lurches before it runs
const COL_LAG = 0.1; // each column stops a little after the one before
const FALL = 0.42; // how long the first column spins
const SETTLE = 0.34; // a stopped column rocks back and forth (git gel) for this long
const STRIP = 1100; // px/s the symbols race past while spinning
const TEASE = 0.7; // extra time the last column brakes when a storm is one crown away
const STRIKE_GAP = 0.22;
const GLOW = 0.34; // winners glow
const BURST = 0.14; // then burst
const DROP = 0.32; // then everything above falls
const DIE_FLY = 0.55;
const NUDGE = 0.32; // a nudged column slides one step

interface Flight { uid: number; from: Rect; at: number; dur: number; to: { x: number; y: number } | null; key: string; landed: boolean }
interface Coin { from: { x: number; y: number }; at: number; dur: number; value: number; landed: boolean }
interface Won { symbol: string; points: number; mult: number; runes: number[] }
interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string; g?: number; size?: number; star?: boolean }

export class ReelShow {
  /** seconds since the last spin */
  t = 999;
  private tumbles: Tumble[] = [];
  private runes: Rune[] = [];
  private sealed: number[] = [];
  private prevGrid: string[] = [];
  private won: Won[] = [];
  private fizzled: { cell: number; curse: boolean }[] = [];
  private storm = false;
  private stormMult = 0;
  private stormLeft = 0;
  private stormBegins = false;
  private tease = false;
  /** the column a nudge is sliding (-1 = a full spin) */
  private nudgeCol = -1;
  private nudgeOut = '';
  /** reel cores this spin: the mirrored column, the held column, lines to say */
  private mirrorCol = -1;
  private heldCol = -1;
  private coreLines: string[] = [];
  private near: { symbol: string; cells: number[] } | null = null;
  // timeline (seconds from spin start)
  private landed = 0; // every column has landed
  private strikeAt: number[] = [];
  private tumbleAt: number[] = []; // start of each tumble's glow (one per tumble with wins)
  private tallyAt = 0;
  private flights: Flight[] = [];
  private coins: Coin[] = [];
  private sparks: Spark[] = [];
  private pendingGold = 0;
  private landedGold = 0;
  private cues: { at: number; cue: CueId; done?: boolean }[] = [];
  private events: { at: number; f: () => void; done?: boolean }[] = [];
  private collecting = false;
  private curse = false;
  private sealUp = false;
  private lastWinner = '';
  private repeat = 0;
  streak = 0;
  heat = 0;
  /** x shake of the whole reel (near miss, storm) */
  shake = 0;
  /** a win's glow over the grid, 1 → 0 */
  private winGlow = 0;
  private winPower = 0;
  jackpot = 0;
  play: (cue: CueId) => void = () => {};
  flash: (color: string, text: string) => void = () => {};
  say: (text: string) => void = () => {};
  kick: () => void = () => {};
  /** true when a 3D world performs the throw and calls dieLand(); otherwise the die "lands" at once */
  externalDie = false;
  // Kader Zarı: seconds since the face left the die and started flying to the grid
  private dieFly = 999;
  private dieFrom = { x: 380, y: 120 };
  private dieWait = -1;
  private dieSym = '';

  constructor(private game: Game, private benchPos: (uid: number) => { x: number; y: number } | null) {
    const bus = game.bus;
    bus.on('spun', (e) => {
      this.begin();
      this.tumbles = e.tumbles;
      this.runes = e.runes;
      this.sealed = e.sealed;
      this.storm = e.storm;
      this.nudgeCol = -1;
    });
    bus.on('nudged', (e) => {
      this.begin();
      this.tumbles = [{ grid: e.grid, gilded: e.gilded, wins: e.tumbles[0]?.wins ?? [] }, ...e.tumbles.slice(1)];
      this.runes = [];
      this.sealed = [];
      this.storm = false;
      this.nudgeCol = e.col;
      this.nudgeOut = e.out;
    });
    bus.on('phaseChanged', (e) => { if (e.phase === 'day') this.streak = 0; });
    bus.on('dieThrown', (e) => { this.dieSym = e.symbol; this.dieWait = 0; this.dieFly = 999; });
    bus.on('symbolWon', (e) => { if (this.collecting) this.won.push({ symbol: e.symbol, points: e.points, mult: e.mult, runes: e.runes }); });
    bus.on('runeFizzled', (e) => { if (this.collecting) this.fizzled.push({ cell: e.cell, curse: e.curse }); });
    bus.on('stormStarted', () => { if (this.collecting) this.stormBegins = true; });
    bus.on('reelCore', (e) => {
      if (!this.collecting) return;
      if (e.core === 'mirror') { this.mirrorCol = e.col ?? COLS - 1; this.coreLines.push(tx('Ayna Makara: son sütun ilkini yansıttı.')); }
      else if (e.core === 'sticky') this.heldCol = e.col ?? -1;
      else if (e.core === 'piggyBroke') this.coreLines.push(tx('Kumbara kırıldı: +{0} altın!', e.gold));
      else if (e.core === 'echo') this.coreLines.push(tx('Yankı Aynası: iki eksik de sayılır. +1 Kor'));
    });
    bus.on('unitSummoned', (e) => {
      if (!this.collecting) return;
      const symId = this.game.reg.content.symbols.find((s) => s.unit === e.def || s.lineUnit === e.def)?.id ?? '';
      this.flights.push({ uid: e.uid, from: reelCellRect(this.cellOf(symId)), at: 0, dur: 0.55, to: null, key: this.game.reg.unit(e.def).sprite, landed: false });
    });
    bus.on('goldChanged', (e) => {
      if (!this.collecting || e.delta <= 0 || e.reason !== 'coins') return;
      this.pendingGold += e.delta;
    });
    bus.on('curseChanged', () => { if (this.collecting) this.curse = true; });
    bus.on('sealChanged', (e) => { if (this.collecting) this.sealUp = e.seal > 0; });
  }

  /** Cues the reel plays itself, in time with the reveal: the instant ones are held back meanwhile. */
  holds(cue: CueId): boolean {
    return this.collecting || (this.busy() && (cue === 'line' || cue === 'cluster' || cue === 'summon' || cue === 'coin' || cue === 'curse' || cue === 'seal' || cue === 'jackpot'));
  }

  busy() { return this.t < this.end(); }
  /** Seconds until the final grid stands (0 once revealed). */
  revealIn() { return Math.max(0, this.tallyAt - this.t); }

  /** The die settled at this scene point: its face flies to the reel. */
  dieLand(p: { x: number; y: number }) {
    this.dieFrom = { ...p };
    this.dieWait = -1;
    this.dieFly = 0;
  }
  /** The fate symbol is on its way or waiting above the grid. */
  private fateShown() { return this.dieWait < 0 && this.dieFly > DIE_FLY; }
  private end() { return this.tallyAt + 0.25 + Math.min(this.flights.length, 6) * 0.12 + 1.1; }
  /** uids still in the air: the bench hides them until they land */
  hidden(uid: number) { return this.flights.some((f) => f.uid === uid && !f.landed); }
  /** Gold as the purse shows it: winnings roll in as the coins land. */
  gold(real: number) { return real - this.pendingGold + this.landedGold; }

  private begin() {
    for (const f of this.flights) f.landed = true;
    this.prevGrid = [...this.game.state.grid];
    this.t = 0;
    this.won = []; this.fizzled = []; this.flights = []; this.coins = [];
    this.pendingGold = 0; this.landedGold = 0; this.cues = []; this.events = [];
    this.curse = false; this.sealUp = false; this.jackpot = 0; this.stormBegins = false; this.near = null;
    this.mirrorCol = -1; this.heldCol = -1; this.coreLines = [];
    this.collecting = true;
    queueMicrotask(() => this.plan());
  }

  /** The last cell a symbol showed on before it burst (or any cell showing it). */
  private cellOf(symbol: string): number {
    for (let k = this.tumbles.length - 1; k >= 0; k--) {
      const w = this.tumbles[k]!.wins.find((x) => x.symbol === symbol);
      if (w) return w.cells[Math.floor(w.cells.length / 2)]!;
    }
    const i = this.game.state.grid.indexOf(symbol);
    return i >= 0 ? i : Math.floor(CELLS / 2);
  }

  /** Everything the spin produced is known now: lay out the timeline. */
  private plan() {
    this.collecting = false;
    const reg = this.game.reg;
    const b = this.game.balance;
    const first = this.tumbles[0]?.grid ?? this.game.state.grid;
    // anticipation: a storm is one crown away once the first five columns have landed
    const crownsEarly = first.filter((s, i) => s === 'crown' && i % COLS < COLS - 1).length;
    this.tease = this.nudgeCol < 0 && !this.storm && crownsEarly === b.stormCrowns - 1;
    if (this.nudgeCol >= 0) {
      const c = this.nudgeCol;
      this.landed = NUDGE + SETTLE * 0.6;
      this.at(NUDGE, () => { this.thud(c); this.shake = Math.max(this.shake, 0.12); });
    } else {
      this.landed = OUT + (COLS - 1) * COL_LAG + FALL + (this.tease ? TEASE : 0) + SETTLE * 0.6;
      for (let c = 0; c < COLS; c++) {
        this.cue(this.colLand(c), 'reelStop');
        this.at(this.colLand(c), () => this.thud(c));
      }
    }
    if (this.tease) this.cue(OUT + (COLS - 2) * COL_LAG + FALL, 'tease');

    // the king's runes strike, one after another
    this.strikeAt = this.runes.map((_, j) => this.landed + 0.08 + j * STRIKE_GAP);
    this.strikeAt.forEach((at) => { this.cue(at, 'curse'); this.at(at, () => { this.kick(); this.shake = Math.max(this.shake, 0.18); }); });
    let t = this.landed + 0.12 + this.runes.length * STRIKE_GAP;

    // tumbles
    this.tumbleAt = [];
    this.tumbles.forEach((tb, k) => {
      if (!tb.wins.length) return;
      this.tumbleAt.push(t);
      this.cue(t, k === 0 ? 'cluster' : 'line');
      this.at(t + GLOW, () => {
        for (const w of tb.wins) for (const c of w.cells) this.burstCell(c, w.symbol);
      });
      t += GLOW + BURST + DROP;
    });
    this.tallyAt = t + 0.08;
    const T = this.tallyAt;
    // reel cores: the mirrored column flashes as it lands, the cores speak after the tally
    if (this.mirrorCol >= 0) {
      const c = this.mirrorCol;
      this.at(this.colLand(c), () => {
        const cx = REEL.x + c * PITCH + REEL.cell / 2;
        for (let k = 0; k < 14; k++) this.ember(cx + (Math.random() - 0.5) * REEL.cell, REEL.y + Math.random() * GRID_H, k % 2 ? '#c89cf0' : '#e8f4ff', -30, 0.7, 1.8);
      });
    }
    this.coreLines.forEach((line, k) => this.at(T + 0.3 + k * 0.9, () => this.say(line)));
    // a good spin: the cabinet spits sparks, more for bigger wins
    const units = this.flights.length, mult = Math.max(0, ...this.won.map((w) => w.mult));
    const power = units + (this.pendingGold > 0 ? 1 : 0) + (mult >= 5 ? 3 : mult > 1 ? 1 : 0) + Math.max(0, this.tumbleAt.length - 1) + (this.stormBegins ? 4 : 0);
    if (power > 0) this.at(T, () => this.celebrate(power));

    // runes that won fly into their omen's tally; the others crack
    const wonRunes = this.won.flatMap((w) => w.runes);
    if (wonRunes.length) this.cue(T, 'jackpot');
    this.fizzled.forEach((f, j) => this.at(T + 0.25 + j * 0.12, () => {
      const r = reelCellRect(f.cell);
      for (let i = 0; i < 8; i++) this.spark(r.x + r.w / 2, r.y + r.h / 2, f.curse ? '#c42638' : '#6f6474');
    }));
    if (this.fizzled.some((f) => f.curse)) this.cue(T + 0.25, 'curse');
    else if (this.curse) this.cue(T + 0.2, 'curse');

    // coins: a handful of flyers from the coin cells, worth a share of the win
    if (this.pendingGold > 0) {
      const g = this.game.state.grid;
      const cells = g.map((s, i) => (reg.symbol(s).kind === 'gold' ? i : -1)).filter((i) => i >= 0);
      const src = cells.length ? cells : [Math.floor(CELLS / 2)];
      const n = Math.min(12, Math.max(4, Math.ceil(this.pendingGold / 2)));
      let left = this.pendingGold;
      for (let k = 0; k < n; k++) {
        const value = k === n - 1 ? left : Math.floor(this.pendingGold / n);
        left -= value;
        const r = reelCellRect(src[k % src.length]!);
        this.coins.push({ from: { x: r.x + r.w / 2, y: r.y + r.h / 2 }, at: T + 0.1 + k * 0.05, dur: 0.45, value, landed: false });
      }
    }
    // summons leave once the tally is up
    this.flights.forEach((f, k) => { f.at = T + 0.25 + Math.min(k, 6) * 0.12; });
    if (this.sealUp && !this.won.length) this.cue(T, 'seal');

    // streak (same rule as the core: spins that summon)
    const summoned = this.flights.length > 0;
    this.streak = summoned ? this.streak + 1 : 0;

    // storm bookkeeping (the counter shown above the grid)
    const st = this.game.state.storm;
    this.at(T, () => {
      this.stormMult = st?.mult ?? 0;
      this.stormLeft = st?.left ?? 0;
    });
    if (this.stormBegins) {
      this.at(T + 0.1, () => {
        this.jackpot = 1; this.shake = 0.5; this.kick();
        this.flash('#9a5cd0', tx('LANET FIRTINASI! {0} bedava çevirme.', b.stormSpins));
      });
      this.cue(T + 0.1, 'jackpot');
    }

    // near miss: a unit symbol one short of its win
    if (!this.won.length) {
      const last = this.game.state.grid;
      const counts = new Map<string, number[]>();
      last.forEach((s, i) => { if (reg.symbol(s).kind === 'unit') counts.set(s, [...(counts.get(s) ?? []), i]); });
      for (const [s, cells] of counts) {
        if (cells.length === this.game.need(s) - 1) {
          this.near = { symbol: s, cells };
          const hinted = this.game.nudgeHints().length > 0;
          this.at(T + 0.05, () => { this.shake = Math.max(this.shake, 0.3); this.say(hinted ? tx('1 eksik! Parlayan sütunu dürt, {0} tamamlansın.{1}', reg.symbol(s).name, this.storm ? '' : tx(' +1 Kor')) : tx('Kıl payı! Bir {0} daha...{1}', reg.symbol(s).name, this.storm ? '' : tx(' +1 Kor'))); });
          this.cue(T + 0.05, 'nearMiss');
          break;
        }
      }
    }

    // the Lord of the Reel comments (at most one line a spin, not every spin)
    const top = [...this.won].sort((a, c) => c.mult - a.mult)[0];
    const unitWin = this.won.find((w) => reg.symbol(w.symbol).kind === 'unit');
    if (unitWin && unitWin.symbol === this.lastWinner) this.repeat++; else this.repeat = 0;
    this.lastWinner = unitWin?.symbol ?? '';
    const chains = this.tumbleAt.length;
    let line = '';
    if (this.stormBegins) line = quip('storm');
    else if (top && top.mult >= 10) line = quip('big', { m: top.mult });
    else if (chains >= 3) line = quip('chain');
    else if (this.fizzled.some((f) => f.curse) && Math.random() < 0.7) line = quip('fizzle');
    else if (this.repeat >= 2 && unitWin && Math.random() < 0.6) line = quip('repeat', { u: reg.unit(reg.symbol(unitWin.symbol).unit!).name });
    else if (!this.won.length && !this.near && Math.random() < 0.18) line = quip('empty');
    if (line) this.at(T + 0.5, () => this.say(tx('Efendi: {0}', line)));
  }

  private cue(at: number, cue: CueId) { this.cues.push({ at, cue }); }
  private at(at: number, f: () => void) { this.events.push({ at, f }); }
  private colLand(c: number) { return OUT + c * COL_LAG + FALL + (this.tease && c === COLS - 1 ? TEASE : 0); }

  /** A column slams to a stop: a puff of cursed dust under it. */
  private thud(c: number) {
    const cx = REEL.x + c * PITCH + REEL.cell / 2, by = REEL.y + GRID_H;
    for (let k = 0; k < 5; k++) this.ember(cx + (Math.random() - 0.5) * REEL.cell, by - 1, k % 2 ? '#8b6aa8' : '#c9b8e0', -10 - Math.random() * 20, 0.35, 1.4);
  }

  /** Curse embers: small, slow, floating up (negative gravity) */
  private ember(x: number, y: number, color: string, vy = -18, life = 0.9, size = 1.2) {
    this.sparks.push({ x, y, vx: (Math.random() - 0.5) * 10, vy, age: 0, life: life * (0.7 + Math.random() * 0.6), color, g: -12, size });
  }

  /** A win: sparks burst from the cabinet, a ring for the big ones. */
  private celebrate(power: number) {
    const cx = REEL.x + GRID_W / 2, cy = REEL.y + GRID_H / 2;
    const n = Math.min(90, 16 + power * 10);
    this.winGlow = 1; this.winPower = Math.min(10, power);
    const gold = ['#e9b949', '#fff2b0', '#f3e9d2'];
    const curse = ['#b07cf0', '#e0394a', '#c89cf0'];
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, sp = 20 + Math.random() * (30 + power * 5);
      const col = (k % 3 === 0 ? curse : gold)[k % 3]!;
      this.sparks.push({ x: cx + Math.cos(a) * 14, y: cy + Math.sin(a) * 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, age: 0, life: 0.8 + Math.random() * 0.7, color: col, size: 2 + Math.random() * 1.8, g: 70, star: k % 4 === 0 });
    }
    if (power >= 4) {
      // a ring of fire around the frame
      for (let k = 0; k < 40; k++) {
        const u = k / 40;
        const per = 2 * (GRID_W + GRID_H);
        let d = u * per, px: number, py: number;
        if (d < GRID_W) { px = REEL.x + d; py = REEL.y - 2; }
        else if ((d -= GRID_W) < GRID_H) { px = REEL.x + GRID_W + 1; py = REEL.y + d; }
        else if ((d -= GRID_H) < GRID_W) { px = REEL.x + GRID_W - d; py = REEL.y + GRID_H + 1; }
        else { d -= GRID_W; px = REEL.x - 2; py = REEL.y + GRID_H - d; }
        this.ember(px, py, k % 2 ? '#b07cf0' : '#ffd36b', -25 - Math.random() * 25, 0.8, 1.8);
      }
      this.shake = Math.max(this.shake, 0.25);
    }
  }

  private burstCell(i: number, symbol: string) {
    const r = reelCellRect(i);
    const kind = this.game.reg.symbol(symbol).kind;
    const colors = kind === 'gold' ? ['#e9b949', '#fff2b0'] : kind === 'curse' ? ['#e0394a', '#7a1f2a'] : ['#f3e9d2', '#e9b949', '#b07cf0'];
    for (let k = 0; k < 9; k++) this.spark(r.x + r.w / 2, r.y + r.h / 2, colors[k % colors.length]!);
  }

  private spark(x: number, y: number, color: string) {
    const a = Math.random() * Math.PI * 2, sp = 20 + Math.random() * 40;
    this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, age: 0, life: 0.35 + Math.random() * 0.25, color });
  }

  update(dt: number) {
    this.t += dt;
    this.dieFly += dt;
    if (this.dieWait >= 0) {
      this.dieWait += dt;
      // no 3D world (or it never answered): land in place
      if (!this.externalDie || this.dieWait > 2.5) this.dieLand({ x: 392, y: 128 });
    }
    for (const c of this.cues) if (!c.done && this.t >= c.at) { c.done = true; this.play(c.cue); }
    for (const e of this.events) if (!e.done && this.t >= e.at) { e.done = true; e.f(); }
    for (const f of this.flights) {
      if (!f.landed && this.t >= f.at && !f.to) f.to = this.benchPos(f.uid);
      if (!f.landed && this.t >= f.at + f.dur) { f.landed = true; this.play('summon'); }
    }
    for (const c of this.coins) {
      if (!c.landed && this.t >= c.at + c.dur) { c.landed = true; this.landedGold += c.value; this.play('coin'); }
    }
    // spinning columns throw curse embers from their edges; at rest the cabinet smoulders
    if (this.t < this.landed) {
      for (let c = 0; c < COLS; c++) {
        if (this.t > this.colLand(c) || this.t < OUT) continue;
        if (Math.random() < dt * 22) {
          const ex = REEL.x + c * PITCH + Math.random() * REEL.cell;
          this.ember(ex, Math.random() < 0.5 ? REEL.y : REEL.y + GRID_H, Math.random() < 0.5 ? '#b07cf0' : '#7be0a0', -20 - Math.random() * 25, 0.6, 1.3);
        }
      }
    } else if (Math.random() < dt * (this.game.state.storm ? 9 : 2.2)) {
      this.ember(REEL.x + Math.random() * GRID_W, REEL.y + GRID_H, this.game.state.storm ? '#c89cf0' : '#6a4a8a', -8 - Math.random() * 8, 1.6, 1);
    }
    for (const s of this.sparks) { s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += (s.g ?? 140) * dt; }
    this.sparks = this.sparks.filter((s) => s.age < s.life);
    if (this.t > this.end()) {
      for (const f of this.flights) f.landed = true;
      this.landedGold = this.pendingGold;
      const st = this.game.state.storm;
      this.stormMult = st?.mult ?? 0; this.stormLeft = st?.left ?? 0;
    }
    this.shake = Math.max(0, this.shake - dt);
    this.winGlow = Math.max(0, this.winGlow - dt * 1.6);
    this.jackpot = Math.max(0, this.jackpot - dt * 0.7);
    const target = Math.min(5, this.streak) + (this.game.state.storm ? 3 : 0);
    this.heat += (target - this.heat) * Math.min(1, dt * 2);
  }

  // ---------------- drawing ----------------

  /** Which tumble is on screen at time t, and how far into it (glow → burst → drop). */
  private stage(): { k: number; phase: 'fall' | 'glow' | 'burst' | 'drop' | 'still'; u: number } {
    if (this.t < this.landed) return { k: 0, phase: 'fall', u: 0 };
    const withWins = this.tumbles.map((tb, k) => (tb.wins.length ? k : -1)).filter((k) => k >= 0);
    for (let j = 0; j < this.tumbleAt.length; j++) {
      const s = this.tumbleAt[j]!, k = withWins[j]!;
      const dt = this.t - s;
      if (dt < 0) return { k, phase: 'still', u: 0 };
      if (dt < GLOW) return { k, phase: 'glow', u: dt / GLOW };
      if (dt < GLOW + BURST) return { k, phase: 'burst', u: (dt - GLOW) / BURST };
      if (dt < GLOW + BURST + DROP) return { k, phase: 'drop', u: (dt - GLOW - BURST) / DROP };
    }
    return { k: Math.max(0, this.tumbles.length - 1), phase: 'still', u: 0 };
  }

  /**
   * The cursed slot machine's cabinet (instead of a plain panel): an iron-banded box with
   * rivets, skulls at the corners, chains swaying down its sides, a violet curse glow that
   * breathes (and flares while the reels run), and the Lord of the Reel's eye on top, which
   * follows the spinning column.
   */
  drawCabinet(x: CanvasRenderingContext2D, r: Rect, time: number) {
    const spinning = this.t < this.landed;
    const storm = !!this.game.state.storm;
    x.save();
    // body
    const g = x.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, storm ? '#2a1438' : '#1f1226'); g.addColorStop(1, '#0a070c');
    x.fillStyle = U.ink; x.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
    x.fillStyle = g; x.fillRect(r.x, r.y, r.w, r.h);
    // iron band with rivets
    x.strokeStyle = '#3b3346'; x.lineWidth = 2;
    x.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    x.fillStyle = '#8b8599';
    for (let px = r.x + 6; px < r.x + r.w - 3; px += 12) { x.fillRect(px, r.y + 0.5, 1, 1); x.fillRect(px, r.y + r.h - 1.5, 1, 1); }
    for (let py = r.y + 8; py < r.y + r.h - 3; py += 12) { x.fillRect(r.x + 0.5, py, 1, 1); x.fillRect(r.x + r.w - 1.5, py, 1, 1); }
    // the curse breathes in the gaps; it flares while the reels run
    const breath = 0.35 + 0.25 * Math.sin(time * 2.2) + (spinning ? 0.35 : 0) + (storm ? 0.25 : 0);
    x.shadowColor = storm ? '#c89cf0' : '#9a5cd0'; x.shadowBlur = 6 + breath * 6;
    x.strokeStyle = `rgba(154,92,208,${Math.min(1, breath)})`; x.lineWidth = 1;
    x.strokeRect(r.x + 2.5, r.y + 2.5, r.w - 5, r.h - 5);
    x.shadowBlur = 0;
    // chains down both sides, swaying
    for (const side of [0, 1]) {
      const cx = side ? r.x + r.w + 1.5 : r.x - 1.5;
      for (let k = 0; k < 9; k++) {
        const yy = r.y + 6 + k * 10;
        const sway = Math.sin(time * 2 + k * 0.6 + side) * (0.6 + k * 0.1) * (spinning ? 2 : 1);
        x.strokeStyle = k % 2 ? '#6f6a7d' : '#8b8599'; x.lineWidth = 1;
        x.beginPath();
        if (k % 2) x.ellipse(cx + sway, yy, 1.2, 3, 0, 0, Math.PI * 2);
        else x.ellipse(cx + sway, yy, 0.6, 3, 0, 0, Math.PI * 2);
        x.stroke();
      }
    }
    // little skulls at the corners
    const skull = (sx: number, sy: number) => {
      x.fillStyle = '#e8dcc0';
      x.beginPath(); x.arc(sx, sy, 3, 0, Math.PI * 2); x.fill();
      x.fillRect(sx - 2, sy + 1.5, 4, 2.2);
      x.fillStyle = U.ink;
      x.fillRect(sx - 2, sy - 0.8, 1.4, 1.4); x.fillRect(sx + 0.6, sy - 0.8, 1.4, 1.4);
      x.fillRect(sx - 1, sy + 2.5, 0.6, 1.2); x.fillRect(sx + 0.4, sy + 2.5, 0.6, 1.2);
      // their eyes glow when the curse flares
      if (spinning || storm) { x.fillStyle = storm ? '#c89cf0' : '#e0394a'; x.fillRect(sx - 1.7, sy - 0.5, 0.8, 0.8); x.fillRect(sx + 0.9, sy - 0.5, 0.8, 0.8); }
    };
    skull(r.x + 3, r.y + 3); skull(r.x + r.w - 3, r.y + 3); skull(r.x + 3, r.y + r.h - 4); skull(r.x + r.w - 3, r.y + r.h - 4);
    // the Lord of the Reel's eye on top: blinks, and watches the running column
    const peekOn = this.peekShown();
    const ex = r.x + r.w / 2, ey = r.y - 1 - (peekOn ? 4 : 0);
    const blink = (time % 5.3) < 0.12;
    x.fillStyle = U.ink; x.beginPath(); x.ellipse(ex, ey, 9, 4.2, 0, 0, Math.PI * 2); x.fill();
    if (!blink) {
      x.fillStyle = '#efe3c8'; x.beginPath(); x.ellipse(ex, ey, 7.5, 3, 0, 0, Math.PI * 2); x.fill();
      let look = Math.sin(time * 0.7) * 2.5;
      if (spinning) { const c = Math.min(COLS - 1, Math.max(0, Math.floor((this.t - OUT) / COL_LAG))); look = (c / (COLS - 1) - 0.5) * 9; }
      x.fillStyle = storm ? '#9a5cd0' : '#c42638';
      x.beginPath(); x.arc(ex + look, ey, 2.4, 0, Math.PI * 2); x.fill();
      x.fillStyle = U.ink; x.fillRect(ex + look - 0.5, ey - 1.8, 1, 3.6);
    } else { x.strokeStyle = '#efe3c8'; x.beginPath(); x.moveTo(ex - 7, ey); x.lineTo(ex + 7, ey); x.stroke(); }
    // tiny horns
    x.fillStyle = '#3b3346';
    x.beginPath(); x.moveTo(ex - 9, ey - 1); x.lineTo(ex - 13, ey - 6); x.lineTo(ex - 7, ey - 3); x.fill();
    x.beginPath(); x.moveTo(ex + 9, ey - 1); x.lineTo(ex + 13, ey - 6); x.lineTo(ex + 7, ey - 3); x.fill();
    x.restore();
  }

  /** The grid. Called inside the bottom panel. */
  /** The Dürtme peek is on screen: an empty spin is fully revealed and a nudge is left. */
  peekShown() {
    const st = this.game.state;
    return !!st.nudgePeek && (st.nudges ?? 0) > 0 && st.phase === 'day' && !this.busy();
  }

  /**
   * Dürtme: the symbol waiting above each column, small and ghostly; columns whose nudge wins
   * at once burn gold ("1 eksik!"), the hovered one lights up.
   */
  private drawPeek(x: CanvasRenderingContext2D, time: number, sx: number, hover: number) {
    const st = this.game.state;
    if (!this.peekShown()) return;
    const hints = new Set(this.game.nudgeHints());
    const pulse = 0.5 + 0.5 * Math.sin(time * 6);
    for (let c = 0; c < COLS; c++) {
      const cx = REEL.x + c * PITCH + sx;
      const hot = hints.has(c), on = hover === c;
      if (hot || on) {
        x.fillStyle = hot ? `rgba(255,214,110,${0.12 + 0.12 * pulse})` : 'rgba(243,233,210,0.1)';
        x.fillRect(cx, REEL.y, REEL.cell, GRID_H);
        x.strokeStyle = hot ? `rgba(255,214,110,${0.55 + 0.4 * pulse})` : 'rgba(243,233,210,0.5)';
        x.strokeRect(cx + 0.5, REEL.y + 0.5, REEL.cell - 1, GRID_H - 1);
      }
      // the waiting symbol in a little slot above the column
      const py = REEL.y - 10 + (on ? Math.sin(time * 12) * 0.6 : 0);
      x.fillStyle = 'rgba(10,7,12,0.85)'; x.fillRect(cx + 2, py - 1, REEL.cell - 4, 10);
      x.save();
      x.globalAlpha = hot || on ? 1 : 0.6;
      sprite(x, this.game.reg.symbol(st.nudgePeek![c]!).sprite, cx + REEL.cell / 2 - 4, py, 8, 8);
      x.restore();
      x.fillStyle = hot ? U.gold : 'rgba(243,233,210,0.5)';
      x.beginPath(); x.moveTo(cx + REEL.cell / 2 - 2, py + 9.5); x.lineTo(cx + REEL.cell / 2 + 2, py + 9.5); x.lineTo(cx + REEL.cell / 2, py + 11.5); x.fill();
    }
    if (this.won.length && this.t < this.end() + 1.5) return; // the tally is still on that line
    const label = hints.size ? tx('1 EKSİK! parlayanı dürt') : tx('DÜRT: sütun seç ({0})', st.nudges);
    shadowText(x, label, REEL.x + GRID_W / 2 + sx, REEL.y + GRID_H + 9, hints.size ? U.gold : U.cream, uiFont(5, 800), 'center');
  }

  drawReel(x: CanvasRenderingContext2D, time: number, hover = -1) {
    const st = this.game.state;
    const sx = this.shake > 0 ? Math.sin(time * 70) * 1.8 * comfort.shake * Math.min(1, this.shake / 0.4) : 0;
    const frame = { x: REEL.x - 2 + sx, y: REEL.y - 2, w: GRID_W + 4, h: GRID_H + 4 };
    const stormNow = !!st.storm || (this.storm && this.busy());
    // streak heat, or the storm's violet burn
    if (this.heat > 0.05) {
      x.save();
      const violet = stormNow;
      x.shadowColor = violet ? `rgba(170,90,230,${Math.min(0.9, this.heat * 0.2)})` : `rgba(255,${Math.round(140 - this.heat * 20)},60,${Math.min(0.9, this.heat * 0.22)})`;
      x.shadowBlur = 5 + this.heat * 2.5 + (violet ? Math.sin(time * 6) * 2 : 0);
      x.strokeStyle = violet ? `rgba(170,90,230,${Math.min(1, this.heat * 0.25)})` : `rgba(224,57,74,${Math.min(1, this.heat * 0.25)})`;
      x.lineWidth = 2;
      x.strokeRect(frame.x + 0.5, frame.y + 0.5, frame.w - 1, frame.h - 1);
      x.restore();
    }
    if (this.jackpot > 0) {
      x.save();
      x.globalAlpha = Math.min(1, this.jackpot * 1.4);
      x.translate(frame.x + frame.w / 2, frame.y + frame.h / 2);
      x.rotate(time * 1.5);
      for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.fillStyle = i % 2 ? 'rgba(170,90,230,0.3)' : 'rgba(255,240,180,0.18)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(80, -10); x.lineTo(80, 10); x.closePath(); x.fill(); }
      x.restore();
    }
    // cell beds
    x.fillStyle = U.ink;
    x.fillRect(frame.x + 1, frame.y + 1, frame.w - 2, frame.h - 2);
    for (let i = 0; i < CELLS; i++) {
      const r = reelCellRect(i);
      x.fillStyle = U.slot; x.fillRect(r.x + sx, r.y, r.w, r.h);
    }

    x.save();
    x.beginPath(); x.rect(REEL.x - 1 + sx, REEL.y - 1, GRID_W + 2, GRID_H + 2); x.clip();
    const sg = this.stage();
    const seen = this.t < 900; // before the first spin, show the state's grid at rest
    if (!seen) this.drawCells(x, st.grid, st.gridGilded, sx, () => 0);
    else if (sg.phase === 'fall') this.drawFall(x, sx, time);
    else {
      const tb = this.tumbles[sg.k] ?? { grid: st.grid, gilded: st.gridGilded, wins: [] };
      if (sg.phase === 'drop') this.drawDrop(x, sg.k, sg.u, sx);
      else {
        const winCells = new Set(sg.phase === 'still' ? [] : tb.wins.flatMap((w) => w.cells));
        this.drawCells(x, tb.grid, tb.gilded, sx, (i) => {
          if (!winCells.has(i)) return 0;
          return sg.phase === 'glow' ? 1 + 0.25 * Math.sin(sg.u * Math.PI) : -sg.u; // negative = bursting
        });
      }
      // near miss: the cells of the symbol that was one short pulse red
      if (this.near && this.t > this.tallyAt) {
        const a = Math.max(0, 0.6 - (this.t - this.tallyAt) / 2);
        for (const c of this.near.cells) { const r = reelCellRect(c); x.strokeStyle = `rgba(224,57,74,${a})`; x.lineWidth = 1.2; x.strokeRect(r.x + 0.5 + sx, r.y + 0.5, r.w - 1, r.h - 1); }
        x.lineWidth = 1;
      }
    }
    x.restore();

    // sealed cells (the die's face): a gold dashed ring while the first grid shows
    if (seen && this.sealed.length && this.t >= this.landed && this.t < this.tallyAt + 0.6) {
      x.save();
      x.strokeStyle = U.gold; x.lineWidth = 1; x.setLineDash([2, 1.5]); x.lineDashOffset = -time * 8;
      for (const c of this.sealed) { const r = reelCellRect(c); x.strokeRect(r.x + 0.5 + sx, r.y + 0.5, r.w - 1, r.h - 1); }
      x.restore();
    }

    this.drawRunes(x, time, sx);
    this.drawPeek(x, time, sx, hover);

    // above the grid: storm counter, or the fate waiting for the next spin, or the streak
    const head = { x: frame.x + frame.w / 2, y: REEL.y - 3 };
    const fate = st.fate;
    if (st.storm || (stormNow && this.stormLeft > 0)) {
      const left = this.t > this.tallyAt ? (st.storm?.left ?? 0) : this.stormLeft;
      const mult = this.t > this.tallyAt ? (st.storm?.mult ?? 0) : this.stormMult;
      // split around the Lord's eye in the middle of the frame: count on its left, multiplier on its right
      shadowText(x, tx('FIRTINA {0} kaldı{1}', left, ''), head.x - 15, head.y, '#c89cf0', uiFont(6, 800), 'right');
      if (mult) shadowText(x, `×${mult}`, head.x + 15, head.y, '#c89cf0', uiFont(6, 800), 'left');
    } else if (fate && this.fateShown() && !this.busy()) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5);
      x.save();
      x.globalAlpha = 0.75 + 0.25 * pulse;
      sprite(x, this.game.reg.symbol(fate).sprite, head.x - 22, head.y - 8, 9, 9);
      shadowText(x, tx('×{0} mühürlü', this.game.balance.fateCells), head.x - 11, head.y, U.gold, uiFont(6, 800));
      x.restore();
    } else if (this.streak >= 2 && this.t > this.tallyAt) {
      const a = Math.min(1, (this.t - this.tallyAt) * 4);
      x.save(); x.globalAlpha = a;
      shadowText(x, tx('SERİ ×{0}', this.streak), head.x + 15, head.y, this.streak >= 4 ? U.redHi : U.gold, uiFont(6, 800), 'left');
      x.restore();
    }

    // tally: what this spin won, with its multiplier (below the grid)
    if (this.t > this.tallyAt && this.t < this.end() + 1.5) {
      const fade = this.t > this.end() + 1 ? Math.max(0, (this.end() + 1.5 - this.t) / 0.5) : 1;
      x.save(); x.globalAlpha = fade;
      let px = REEL.x + sx;
      const py = REEL.y + GRID_H + 3;
      for (const w of this.won.slice(0, 4)) {
        const k = Math.min(1, (this.t - this.tallyAt) / 0.2);
        sprite(x, this.game.reg.symbol(w.symbol).sprite, px, py, 8, 8);
        const label = this.game.reg.symbol(w.symbol).kind === 'gold' ? `+${w.points}` : w.mult > 1 ? `×${w.mult}` : `${w.points}`;
        shadowText(x, label, px + 9, py + 7, w.mult > 1 ? '#ff6a7a' : U.cream, uiFont(5 + (w.mult > 1 ? k : 0), 800));
        px += 13 + label.length * 4;
      }
      x.restore();
    }
  }

  /** Cells at rest; `pop(i)` > 0 enlarges (glow), < 0 shrinks toward bursting. */
  private drawCells(x: CanvasRenderingContext2D, grid: readonly string[], gilded: readonly boolean[], sx: number, pop: (i: number) => number) {
    for (let i = 0; i < CELLS; i++) {
      const s = grid[i];
      if (!s) continue;
      const r = reelCellRect(i);
      const p = pop(i);
      if (p > 0) { x.fillStyle = 'rgba(233,185,73,0.35)'; x.fillRect(r.x + sx, r.y, r.w, r.h); }
      this.drawSym(x, s, !!gilded[i], r.x + sx, r.y, p > 0 ? p : 1 + p, p < 0 ? 1 + p : 1);
    }
  }

  private drawSym(x: CanvasRenderingContext2D, id: string, gilded: boolean, cx: number, cy: number, scale = 1, alpha = 1) {
    const sym = this.game.reg.symbol(id);
    const sz = SYM * scale;
    if (sym.kind === 'curse') { x.fillStyle = 'rgba(196,38,56,0.22)'; x.fillRect(cx, cy, REEL.cell, REEL.cell); }
    if (sym.kind === 'lock') { x.fillStyle = 'rgba(10,6,14,0.55)'; x.fillRect(cx, cy, REEL.cell, REEL.cell); }
    x.save();
    x.globalAlpha *= alpha;
    sprite(x, sym.sprite, cx + REEL.cell / 2 - sz / 2, cy + REEL.cell / 2 - sz / 2, sz, sz);
    x.restore();
    if (gilded) { x.strokeStyle = U.gold; x.lineWidth = 1; x.strokeRect(cx + 0.5, cy + 0.5, REEL.cell - 1, REEL.cell - 1); }
  }

  /**
   * The reels run: each column races past as a blurred strip, then slams to a stop and
   * rocks back and forth (git gel) before it settles. The last column brakes when a storm
   * is one crown away.
   */
  private drawFall(x: CanvasRenderingContext2D, sx: number, time: number) {
    const first = this.tumbles[0];
    if (!first) return;
    if (this.nudgeCol >= 0) {
      // Dürtme: only one column moves, a single heavy step down, then rocks into place
      for (let c = 0; c < COLS; c++) {
        const cx = REEL.x + c * PITCH + sx;
        let dy = 0;
        if (c === this.nudgeCol) {
          if (this.t < NUDGE) { const u = this.t / NUDGE; dy = -PITCH * (1 - u * u); }
          else { const st = this.t - NUDGE; dy = st < SETTLE ? 4 * Math.exp(-st * 9) * Math.cos(st * 30) : 0; }
          if (this.t < NUDGE) this.drawSym(x, this.nudgeOut, false, cx, REEL.y + ROWS * PITCH + dy, 1, 1 - this.t / NUDGE);
        }
        for (let r = 0; r < ROWS; r++) { const i = r * COLS + c; this.drawSym(x, first.grid[i]!, !!first.gilded[i], cx, REEL.y + r * PITCH + dy); }
        if (c === this.nudgeCol && this.t < NUDGE + 0.12) {
          x.fillStyle = `rgba(255,214,110,${0.3 * (1 - Math.max(0, this.t - NUDGE) / 0.12)})`;
          x.fillRect(cx, REEL.y, REEL.cell, GRID_H);
        }
      }
      return;
    }
    const pool = Object.keys(this.game.state.pool).filter((k) => (this.game.state.pool[k] ?? 0) > 0);
    for (let c = 0; c < COLS; c++) {
      const land = this.colLand(c);
      if (c === this.heldCol) {
        // Yapışkan Sütun: it never left; chains glint on it while the others run
        const cx0 = REEL.x + c * PITCH + sx;
        for (let r = 0; r < ROWS; r++) { const i = r * COLS + c; this.drawSym(x, first.grid[i]!, !!first.gilded[i], cx0, REEL.y + r * PITCH); }
        x.strokeStyle = `rgba(233,185,73,${0.5 + 0.3 * Math.sin(time * 10)})`;
        x.strokeRect(cx0 + 0.5, REEL.y + 0.5, REEL.cell - 1, GRID_H - 1);
        continue;
      }
      const teasing = this.tease && c === COLS - 1 && this.t < land;
      const cx = REEL.x + c * PITCH + sx + (teasing ? Math.sin(time * 90) * 1 : 0);
      if (this.t < land) {
        // the strip: speeds up from the lurch, slows a little before it stops
        const run = Math.max(0, this.t - OUT);
        const left = land - this.t;
        const speed = STRIP * Math.min(1, run / 0.12) * (teasing ? 0.45 + 0.4 * Math.min(1, left / TEASE) : Math.min(1, 0.35 + left * 3));
        const off = (run * speed + c * 37) % PITCH;
        const base = Math.floor((run * speed) / PITCH);
        if (this.t < OUT) {
          // the lurch: the old grid jumps up a hair before it runs
          for (let r = 0; r < ROWS; r++) { const sId = this.prevGrid[r * COLS + c]; if (sId) this.drawSym(x, sId, false, cx, REEL.y + r * PITCH - (this.t / OUT) * 3); }
          continue;
        }
        x.save();
        x.globalAlpha = 0.85;
        for (let r = -1; r <= ROWS; r++) {
          const idx = Math.abs((base - r) * 7 + c * 13) % Math.max(1, pool.length);
          const id = pool[idx] ?? first.grid[c]!;
          const yy = REEL.y + r * PITCH + off;
          // motion blur: the symbol, plus two faded copies trailing above it
          this.drawSym(x, id, false, cx, yy - 6, 1, 0.18);
          this.drawSym(x, id, false, cx, yy - 3, 1, 0.3);
          this.drawSym(x, id, false, cx, yy, 1, 0.9);
        }
        x.restore();
        // the running column glows with the curse
        const glow = teasing ? 0.3 + 0.25 * Math.sin(time * 20) : 0.12 + 0.06 * Math.sin(time * 30 + c);
        x.fillStyle = `rgba(170,90,230,${glow})`;
        x.fillRect(cx, REEL.y, REEL.cell, GRID_H);
        // speed lines
        x.fillStyle = 'rgba(243,233,210,0.18)';
        x.fillRect(cx + 2, REEL.y, 1, GRID_H);
        x.fillRect(cx + REEL.cell - 3, REEL.y, 1, GRID_H);
        continue;
      }
      // stopped: overshoot past its place, swing back, smaller each time (git gel)
      const st = this.t - land;
      const swing = st < SETTLE ? 7 * Math.exp(-st * 9) * Math.cos(st * 30) : 0;
      for (let r = 0; r < ROWS; r++) {
        const i = r * COLS + c;
        this.drawSym(x, first.grid[i]!, !!first.gilded[i], cx, REEL.y + r * PITCH + swing);
      }
      if (c === this.mirrorCol && st < 0.6) { x.fillStyle = `rgba(200,156,240,${0.35 * (1 - st / 0.6)})`; x.fillRect(cx, REEL.y, REEL.cell, GRID_H); }
      // the stop flashes the column white for a blink
      if (st < 0.1) { x.fillStyle = `rgba(255,240,220,${0.35 * (1 - st / 0.1)})`; x.fillRect(cx, REEL.y, REEL.cell, GRID_H); }
    }
  }

  /** Burst cells are empty; survivors slide down, new symbols drop in from above. */
  private drawDrop(x: CanvasRenderingContext2D, k: number, u: number, sx: number) {
    const from = this.tumbles[k]!;
    const to = this.tumbles[k + 1];
    if (!to) return;
    const burst = new Set(from.wins.flatMap((w) => w.cells));
    const e = u * u; // gravity
    for (let c = 0; c < COLS; c++) {
      const keep: number[] = [];
      for (let r = 0; r < ROWS; r++) if (!burst.has(r * COLS + c)) keep.push(r);
      const fresh = ROWS - keep.length;
      for (let r = 0; r < ROWS; r++) {
        const i = r * COLS + c;
        // where this final cell's symbol came from (row, can be above the grid)
        const fromRow = r < fresh ? r - fresh : keep[r - fresh]!;
        const y = REEL.y + (fromRow + (r - fromRow) * e) * PITCH;
        this.drawSym(x, to.grid[i]!, !!to.gilded[i], REEL.x + c * PITCH + sx, y);
      }
    }
  }

  /** Curse Runes: a lightning strike, then a red seal on the cell with its omen and ×N. */
  private drawRunes(x: CanvasRenderingContext2D, time: number, sx: number) {
    if (!this.runes.length || this.t > this.end()) return;
    const wonCells = new Set(this.won.flatMap((w) => w.runes));
    this.runes.forEach((rn, j) => {
      const at = this.strikeAt[j] ?? 0;
      if (this.t < at) return;
      const r = reelCellRect(rn.cell);
      const cx = r.x + r.w / 2 + sx, cy = r.y + r.h / 2;
      const since = this.t - at;
      // lightning from the top of the screen down into the cell
      if (since < 0.18) {
        x.save();
        x.globalAlpha = 1 - since / 0.18;
        x.strokeStyle = '#ffd0d6'; x.lineWidth = 1.6; x.shadowColor = '#e0394a'; x.shadowBlur = 6;
        x.beginPath(); x.moveTo(cx + 10, 0);
        for (let yy = 20; yy < cy; yy += 18) x.lineTo(cx + Math.sin(yy * 1.7 + j * 3) * 7, yy);
        x.lineTo(cx, cy); x.stroke();
        x.restore();
      }
      let alpha = 1, scale = Math.min(1, since / 0.12) * (since < 0.3 ? 1 + 0.4 * Math.sin((since / 0.3) * Math.PI) : 1);
      let dx = 0, dy = 0;
      if (this.t > this.tallyAt) {
        const v = (this.t - this.tallyAt) / 0.35;
        if (wonCells.has(rn.cell)) {
          // flies into the tally below the grid
          const e = Math.min(1, v) ** 2;
          dx = (REEL.x + 10 - cx) * e; dy = (REEL.y + GRID_H + 7 - cy) * e;
          alpha = v > 1 ? 0 : 1;
        } else {
          // cracks and fades
          alpha = Math.max(0, 1 - v);
          scale *= 1 + 0.3 * Math.min(1, v);
        }
      }
      if (alpha <= 0) return;
      x.save();
      x.globalAlpha = alpha;
      x.translate(cx + dx, cy + dy);
      x.scale(scale, scale);
      const pulse = 0.5 + 0.5 * Math.sin(time * 8 + j);
      x.fillStyle = `rgba(196,38,56,${0.75 + 0.2 * pulse})`;
      x.strokeStyle = U.ink; x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, -8); x.lineTo(8, 0); x.lineTo(0, 8); x.lineTo(-8, 0); x.closePath(); x.fill(); x.stroke();
      sprite(x, this.game.reg.symbol(rn.omen).sprite, -4.5, -6, 9, 9);
      x.restore();
      x.save();
      x.globalAlpha = alpha;
      shadowText(x, `×${rn.mult}`, cx + dx, cy + dy + 7, rn.mult >= 10 ? '#fff2b0' : '#ffd0d6', uiFont(rn.mult >= 10 ? 6 : 5, 900), 'center');
      x.restore();
    });
  }

  /** Flying coins, units and sparks, above everything else on the panel. */
  drawFlyers(x: CanvasRenderingContext2D, time: number) {
    const purse = { x: INFO.x + 5, y: 181 };
    if (this.winGlow > 0) {
      // the cabinet blazes for a moment: gold light over the grid, a pulse around the frame
      const g = this.winGlow, cx = REEL.x + GRID_W / 2, cy = REEL.y + GRID_H / 2;
      x.save();
      x.globalCompositeOperation = 'lighter';
      const rg = x.createRadialGradient(cx, cy, 4, cx, cy, GRID_W * (0.5 + (1 - g) * 0.4));
      rg.addColorStop(0, `rgba(255,214,110,${0.45 * g})`);
      rg.addColorStop(0.6, `rgba(176,124,240,${0.22 * g})`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = rg;
      x.fillRect(REEL.x - 20, REEL.y - 20, GRID_W + 40, GRID_H + 40);
      x.globalAlpha = g;
      x.strokeStyle = '#ffd36b';
      const o = 2 + (1 - g) * (3 + this.winPower * 0.6);
      x.strokeRect(REEL.x - o, REEL.y - o, GRID_W + o * 2, GRID_H + o * 2);
      x.restore();
    }
    for (const s of this.sparks) {
      const a = 1 - s.age / s.life;
      const z = (s.size ?? 1.6) * (s.g !== undefined && s.g < 0 ? 0.6 + a * 0.6 : 1);
      x.globalAlpha = a;
      x.fillStyle = s.color;
      x.fillRect(s.x - z / 2, s.y - z / 2, z, z);
      if (s.star) {
        // a four-point twinkle
        const L = z * (1.5 + Math.sin(s.age * 30) * 0.8);
        x.fillRect(s.x - L, s.y - 0.5, L * 2, 1);
        x.fillRect(s.x - 0.5, s.y - L, 1, L * 2);
      }
      if (z > 1.5) { x.globalAlpha = a * 0.3; x.fillRect(s.x - z, s.y - z, z * 2, z * 2); }
    }
    x.globalAlpha = 1;
    if (this.dieFly < DIE_FLY && this.dieSym) {
      // the die's face flies from the courtyard down to the top of the grid
      const tx = REEL.x + GRID_W / 2, ty = REEL.y - 6;
      const u = this.dieFly / DIE_FLY;
      const e = u * u * (3 - 2 * u);
      const px = this.dieFrom.x + (tx - this.dieFrom.x) * e;
      const py = this.dieFrom.y + (ty - this.dieFrom.y) * e - Math.sin(u * Math.PI) * 30;
      for (let j = 1; j <= 5; j++) {
        const ub = Math.max(0, u - j * 0.05), eb = ub * ub * (3 - 2 * ub);
        diamond(x, this.dieFrom.x + (tx - this.dieFrom.x) * eb, this.dieFrom.y + (ty - this.dieFrom.y) * eb - Math.sin(ub * Math.PI) * 30, 2.6 - j * 0.4, j % 2 ? U.gold : U.cream);
      }
      const s = 22 - 8 * u;
      x.save();
      x.translate(px, py); x.rotate((1 - u) * Math.PI * 2);
      x.fillStyle = U.cream; x.beginPath(); x.roundRect(-s / 2 - 2, -s / 2 - 2, s + 4, s + 4, 4); x.fill();
      x.strokeStyle = U.gold; x.lineWidth = 1.5; x.stroke();
      sprite(x, this.game.reg.symbol(this.dieSym).sprite, -s / 2, -s / 2, s, s);
      x.restore();
    }
    for (const c of this.coins) {
      if (c.landed || this.t < c.at) continue;
      const u = Math.min(1, (this.t - c.at) / c.dur);
      const e = u * u * (3 - 2 * u);
      const px = c.from.x + (purse.x - c.from.x) * e;
      const py = c.from.y + (purse.y - c.from.y) * e - Math.sin(u * Math.PI) * 18;
      const w = 7 * Math.abs(Math.cos(time * 14 + c.at * 40)) + 1.5;
      sprite(x, 'ui.coin', px - w / 2, py - 3.5, w, 7);
    }
    for (const f of this.flights) {
      if (f.landed || this.t < f.at) continue;
      const to = f.to ?? { x: f.from.x, y: f.from.y + 40 };
      const u = Math.min(1, (this.t - f.at) / f.dur);
      const e = 1 - (1 - u) ** 3;
      const sx = f.from.x + f.from.w / 2, sy = f.from.y + f.from.h / 2;
      const tx = to.x + 6, ty = to.y + 14;
      const px = sx + (tx - sx) * e;
      const py = sy + (ty - sy) * e - Math.sin(u * Math.PI) * 26;
      const k = 0.6 + 0.6 * Math.sin(u * Math.PI) + 0.4 * u;
      x.save();
      for (let j = 1; j <= 4; j++) {
        const ub = Math.max(0, u - j * 0.06);
        const eb = 1 - (1 - ub) ** 3;
        diamond(x, sx + (tx - sx) * eb, sy + (ty - sy) * eb - Math.sin(ub * Math.PI) * 26, 2.2 - j * 0.4, j % 2 ? U.gold : U.cream);
      }
      x.translate(px, py);
      x.rotate(Math.sin(u * Math.PI * 2) * 0.35);
      x.imageSmoothingEnabled = true;
      const img = icon(f.key) ? portrait(f.key) : null;
      if (img) x.drawImage(img, -14 * k, -16 * k, 28 * k, 32 * k);
      x.restore();
    }
  }
}
