// The Fate Reel's performance. The game resolves a spin instantly (state,
// replays and saves stay deterministic); this module only *reveals* it over
// time, slot-machine style:
//
//   columns stop one by one → if the first two columns already line up, the
//   last one slows, shakes and glows (anticipation) → winning lines light up
//   one after another → coins fly to the purse and the counter rolls up →
//   summoned units fly from their cells to the bench → a near miss shakes the
//   reel. Consecutive winning spins heat the reel up (streak).
//
// Cosmetic only: reads events, never touches game state.

import type { Game } from '../core/game';
import type { CueId } from '../audio/cues';
import { LINES } from '../core/reel';
import { portrait, icon } from './art';
import { sprite } from './draw';
import { INFO, REEL, reelCellRect, type Rect } from './layout';
import { diamond, shadowText, U, uiFont } from './ui';

const PITCH = REEL.cell + REEL.gap;
const STOP = [0.42, 0.64, 0.86];
const TEASE = 0.6;
const LINE_GAP = 0.3;
const SPIN_SPEED = 540; // px/s
const DIE_FLY = 0.55;

interface Flight { uid: number; from: Rect; at: number; dur: number; to: { x: number; y: number } | null; key: string; landed: boolean }
interface Coin { from: { x: number; y: number }; at: number; dur: number; value: number; landed: boolean }

export class ReelShow {
  /** seconds since the last spin */
  t = 999;
  private stops = [...STOP];
  private teaseCol = -1;
  private lines: { cells: readonly number[]; symbol: string }[] = [];
  private clusters: { symbol: string; count: number }[] = [];
  private near: { cells: readonly number[]; odd: number } | null = null;
  private flights: Flight[] = [];
  private coins: Coin[] = [];
  private pendingGold = 0;
  private landedGold = 0;
  private cues: { at: number; cue: CueId; done?: boolean }[] = [];
  private events: { at: number; f: () => void; done?: boolean }[] = [];
  private collecting = false;
  private curse = false;
  private sealUp = false;
  streak = 0;
  heat = 0;
  /** x shake of the whole reel (near miss, jackpot) */
  shake = 0;
  jackpot = 0;
  play: (cue: CueId) => void = () => {};
  flash: (color: string, text: string) => void = () => {};
  say: (text: string) => void = () => {};
  kick: () => void = () => {};
  /** true when a 3D world performs the throw and calls dieLand(); otherwise the die "lands" at once */
  externalDie = false;
  // Kader Zarı: seconds since the face left the die and started flying to the centre cell
  private dieFly = 999;
  private dieFrom = { x: 380, y: 120 };
  private dieWait = -1;
  private dieSym = '';
  private fateSpin = '';

  constructor(private game: Game, private benchPos: (uid: number) => { x: number; y: number } | null) {
    const bus = game.bus;
    bus.on('spun', (e) => { this.begin(); this.fateSpin = e.fate ?? ''; });
    bus.on('phaseChanged', (e) => { if (e.phase === 'day') this.streak = 0; });
    bus.on('dieThrown', (e) => { this.dieSym = e.symbol; this.dieWait = 0; this.dieFly = 999; });
    bus.on('lineWon', (e) => { if (this.collecting) this.lines.push({ cells: e.line, symbol: e.symbol }); });
    bus.on('clusterWon', (e) => { if (this.collecting) this.clusters.push({ symbol: e.symbol, count: e.count }); });
    bus.on('unitSummoned', (e) => {
      if (!this.collecting) return;
      // fly from a cell showing that unit's symbol (the line/cluster that made it)
      const g = this.game.state.grid;
      const symId = this.game.reg.content.symbols.find((s) => s.unit === e.def || s.lineUnit === e.def)?.id;
      const used = new Set(this.flights.map((f) => `${f.from.x},${f.from.y}`));
      let cell = g.findIndex((s, i) => s === symId && !used.has(`${reelCellRect(i).x},${reelCellRect(i).y}`));
      if (cell < 0) cell = g.findIndex((s) => s === symId);
      this.flights.push({ uid: e.uid, from: reelCellRect(Math.max(0, cell)), at: 0, dur: 0.55, to: null, key: this.game.reg.unit(e.def).sprite, landed: false });
    });
    bus.on('goldChanged', (e) => {
      if (!this.collecting || e.delta <= 0 || (e.reason !== 'coins' && e.reason !== 'coinLine')) return;
      this.pendingGold += e.delta;
    });
    bus.on('curseChanged', () => { if (this.collecting) this.curse = true; });
    bus.on('sealChanged', (e) => { if (this.collecting) this.sealUp = e.seal > 0; });
  }

  /** Cues the reel plays itself, in time with the reveal: the instant ones are held back meanwhile. */
  holds(cue: CueId): boolean {
    return this.collecting || (this.busy() && (cue === 'line' || cue === 'cluster' || cue === 'summon' || cue === 'coin' || cue === 'curse' || cue === 'seal'));
  }

  busy() { return this.t < this.end(); }
  /** Seconds until the last column stops (0 once revealed). */
  revealIn() { return Math.max(0, this.reveal() - this.t); }

  /** The die settled at this scene point: its face flies to the reel. */
  dieLand(p: { x: number; y: number }) {
    this.dieFrom = { ...p };
    this.dieWait = -1;
    this.dieFly = 0;
  }
  /** The fate symbol is on its way or waiting: the centre cell shows it. */
  private fateShown() { return this.dieWait < 0 && this.dieFly > DIE_FLY; }
  private reveal() { return this.stops[2]! + 0.1; }
  private end() { return this.reveal() + this.lines.length * LINE_GAP + 1.3; }
  /** uids still in the air: the bench hides them until they land */
  hidden(uid: number) { return this.flights.some((f) => f.uid === uid && !f.landed); }
  /** Gold as the purse shows it: winnings roll in as the coins land. */
  gold(real: number) { return real - this.pendingGold + this.landedGold; }

  private begin() {
    // finish anything still in flight from a previous spin
    for (const f of this.flights) f.landed = true;
    this.t = 0;
    this.stops = [...STOP];
    this.teaseCol = -1;
    this.lines = []; this.clusters = []; this.near = null; this.flights = []; this.coins = [];
    this.pendingGold = 0; this.landedGold = 0; this.cues = []; this.events = [];
    this.curse = false; this.sealUp = false; this.jackpot = 0;
    this.collecting = true;
    queueMicrotask(() => this.plan());
  }

  /** Everything the spin produced is known now: lay out the timeline. */
  private plan() {
    this.collecting = false;
    const g = this.game.state.grid;
    const reg = this.game.reg;
    // anticipation: a line whose first two cells (left columns) already match
    const pays = (s: string) => reg.symbol(s).kind !== 'curse';
    const teasing = LINES.some(([a, b]) => a % 3 === 0 && b % 3 === 1 && g[a] === g[b] && pays(g[a]!));
    if (teasing) { this.teaseCol = 2; this.stops[2] = STOP[2]! + TEASE; this.cue(STOP[1]! + 0.05, 'tease'); }
    STOP.forEach((_, c) => this.cue(this.stops[c]!, 'reelStop'));
    const R = this.reveal();
    const won = this.lines.length > 0 || this.clusters.length > 0;
    this.streak = this.lines.length > 0 ? this.streak + 1 : 0; // same rule as the core's streak bonus

    this.lines.forEach((l, i) => {
      const at = R + i * LINE_GAP;
      this.cue(at, 'line');
      const sym = reg.symbol(l.symbol);
      if (l.symbol === 'crown') { this.at(at, () => { this.jackpot = 1; this.shake = 0.5; this.kick(); this.flash('#f2d45c', 'TAÇ ÜÇLÜSÜ! Kahraman geldi.'); }); this.cue(at + 0.05, 'jackpot'); }
      if (l.symbol === 'skull') this.at(at, () => { this.shake = 0.4; this.flash('#8e2b2b', 'Lanet hattı: Lanetli Şövalye uyandı.'); });
      if (sym.kind === 'gold') this.at(at, () => this.kick());
    });
    const afterLines = R + this.lines.length * LINE_GAP;
    if (this.clusters.length) this.cue(afterLines, 'cluster');
    // coins: one flyer per gold cell, worth a share of the winnings
    if (this.pendingGold > 0) {
      const cells = g.map((s, i) => (reg.symbol(s).kind === 'gold' ? i : -1)).filter((i) => i >= 0);
      const src = cells.length ? cells : [4];
      const n = Math.min(14, Math.max(src.length * 2, Math.ceil(this.pendingGold / 2)));
      let left = this.pendingGold;
      for (let k = 0; k < n; k++) {
        const value = k === n - 1 ? left : Math.floor(this.pendingGold / n);
        left -= value;
        const r = reelCellRect(src[k % src.length]!);
        this.coins.push({ from: { x: r.x + r.w / 2, y: r.y + r.h / 2 }, at: R + 0.05 + k * 0.05, dur: 0.45, value, landed: false });
      }
    }
    // summons leave their cells once their line has lit up
    this.flights.forEach((f, k) => { f.at = R + Math.min(k, this.lines.length) * LINE_GAP + 0.15; });
    if (this.curse) this.cue(afterLines, 'curse');
    if (this.sealUp && !won) this.cue(R, 'seal');
    // near miss: two of a line match and the third is anything else
    if (!won) {
      for (const line of LINES) {
        const [a, b, c] = line.map((i) => g[i]!);
        const pair = a === b ? [a, c, 2] : b === c ? [b, a, 0] : a === c ? [a, b, 1] : null;
        if (pair && pays(pair[0] as string) && reg.symbol(pair[0] as string).kind === 'unit') {
          this.near = { cells: line, odd: line[pair[2] as number]! };
          this.at(R + 0.05, () => { this.shake = 0.35; this.say('Kıl payı!'); });
          this.cue(R + 0.05, 'nearMiss');
          break;
        }
      }
    }
  }

  private cue(at: number, cue: CueId) { this.cues.push({ at, cue }); }
  private at(at: number, f: () => void) { this.events.push({ at, f }); }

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
    if (this.t > this.end()) { for (const f of this.flights) f.landed = true; this.landedGold = this.pendingGold; }
    this.shake = Math.max(0, this.shake - dt);
    this.jackpot = Math.max(0, this.jackpot - dt * 0.7);
    const target = Math.min(5, this.streak);
    this.heat += (target - this.heat) * Math.min(1, dt * 2);
  }

  // ---------------- drawing ----------------

  /** The 3×3 reel. Called inside the bottom panel. */
  drawReel(x: CanvasRenderingContext2D, time: number) {
    const g = this.game.state.grid;
    const gild = this.game.state.gridGilded;
    const syms = this.game.reg.content.symbols;
    const sx = this.shake > 0 ? Math.sin(time * 70) * 2.2 * (this.shake / 0.5) : 0;
    const frame = { x: REEL.x - 2, y: REEL.y - 2, w: PITCH * 3 + 2, h: PITCH * 3 + 2 };
    // streak heat: the frame glows ember-red
    if (this.heat > 0.05) {
      x.save();
      x.shadowColor = `rgba(255,${Math.round(140 - this.heat * 20)},60,${Math.min(0.9, this.heat * 0.22)})`;
      x.shadowBlur = 6 + this.heat * 3;
      x.strokeStyle = `rgba(224,57,74,${Math.min(1, this.heat * 0.25)})`;
      x.lineWidth = 2;
      x.strokeRect(frame.x + 0.5, frame.y + 0.5, frame.w - 1, frame.h - 1);
      x.restore();
    }
    if (this.jackpot > 0) {
      // gold rays behind the reel
      x.save();
      x.globalAlpha = Math.min(1, this.jackpot * 1.4);
      x.translate(frame.x + frame.w / 2, frame.y + frame.h / 2);
      x.rotate(time * 1.5);
      for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.fillStyle = i % 2 ? 'rgba(233,185,73,0.35)' : 'rgba(255,240,180,0.18)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(80, -10); x.lineTo(80, 10); x.closePath(); x.fill(); }
      x.restore();
    }
    for (let col = 0; col < 3; col++) {
      const stop = this.stops[col]!;
      const spinning = this.t < stop;
      const teasing = spinning && col === this.teaseCol && this.t > STOP[col]! - 0.05;
      const colX = REEL.x + col * PITCH + sx + (teasing ? Math.sin(time * 90) * 1.2 : 0);
      x.save();
      x.beginPath(); x.rect(colX - 1, REEL.y - 1, REEL.cell + 2, PITCH * 3); x.clip();
      for (let row = 0; row < 3; row++) {
        const r = { x: colX, y: REEL.y + row * PITCH, w: REEL.cell, h: REEL.cell };
        x.fillStyle = U.slot; x.fillRect(r.x, r.y, r.w, r.h);
        x.strokeStyle = U.ink; x.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      }
      if (teasing) {
        const pulse = 0.35 + 0.25 * Math.sin(time * 20);
        x.fillStyle = `rgba(224,57,74,${pulse})`;
        x.fillRect(colX, REEL.y, REEL.cell, PITCH * 3 - REEL.gap);
      }
      if (spinning) {
        // the strip scrolls down; a teased column brakes hard before it lands
        const speed = teasing ? SPIN_SPEED * Math.max(0.18, (stop - this.t) / TEASE) : SPIN_SPEED;
        const travel = this.t * SPIN_SPEED * (teasing ? 0.6 : 1) + (teasing ? (this.t - STOP[col]!) * speed : 0);
        const off = travel % PITCH;
        const base = Math.floor(travel / PITCH);
        for (let k = -1; k < 3; k++) {
          const id = syms[Math.abs((base - k) * 7 + col * 5) % syms.length]!.sprite;
          const y = REEL.y + k * PITCH + off;
          x.globalAlpha = 0.35; sprite(x, id, colX + 4, y - 5, 22, 26);
          x.globalAlpha = 0.9; sprite(x, id, colX + 4, y + 4, 22, 22);
        }
        x.globalAlpha = 1;
      } else {
        // landed: a little drop-and-bounce, then the final symbols
        const u = (this.t - stop) / 0.2;
        const dy = u < 1 ? Math.sin(u * Math.PI) * 5 * (1 - u) : 0;
        for (let row = 0; row < 3; row++) {
          const i = row * 3 + col;
          const r = reelCellRect(i);
          const cell = { ...r, x: colX, y: r.y + dy };
          const lit = this.litAt(i);
          const pop = lit >= 0 ? Math.max(0, 1 - (this.t - lit) / 0.25) : 0;
          if (lit >= 0) { x.fillStyle = 'rgba(233,185,73,0.28)'; x.fillRect(cell.x + 1, cell.y + 1, cell.w - 2, cell.h - 2); }
          if (g[i] === 'skull' && this.t > this.reveal()) { x.fillStyle = 'rgba(196,38,56,0.25)'; x.fillRect(cell.x + 1, cell.y + 1, cell.w - 2, cell.h - 2); }
          const k = 1 + 0.35 * pop;
          const s = 22 * k;
          sprite(x, this.game.reg.symbol(g[i]!).sprite, cell.x + 15 - s / 2, cell.y + 15 - s / 2, s, s);
          if (gild[i]) { x.strokeStyle = U.gold; x.lineWidth = 1.5; x.strokeRect(cell.x + 1.5, cell.y + 1.5, cell.w - 3, cell.h - 3); x.lineWidth = 1; }
          if (this.near && this.t > this.reveal()) {
            if (this.near.odd === i) {
              const a = Math.max(0, 1 - (this.t - this.reveal()) / 1.2);
              x.strokeStyle = `rgba(224,57,74,${a})`; x.lineWidth = 2.5;
              x.beginPath(); x.moveTo(cell.x + 6, cell.y + 6); x.lineTo(cell.x + 24, cell.y + 24); x.moveTo(cell.x + 24, cell.y + 6); x.lineTo(cell.x + 6, cell.y + 24); x.stroke();
              x.lineWidth = 1;
            } else if (this.near.cells.includes(i)) {
              const a = Math.max(0, 0.5 - (this.t - this.reveal()) / 2.4);
              x.fillStyle = `rgba(233,185,73,${a})`; x.fillRect(cell.x + 1, cell.y + 1, cell.w - 2, cell.h - 2);
            }
          }
        }
      }
      x.restore();
    }
    // Kader Zarı: the waiting face sits in the centre cell; after the spin a die badge marks it
    const c4 = reelCellRect(4);
    const fate = this.game.state.fate;
    if (fate && this.fateShown() && !this.busy()) {
      const land = Math.max(0, 1 - (this.dieFly - DIE_FLY) / 0.3);
      const pulse = 0.5 + 0.5 * Math.sin(time * 5);
      x.save();
      x.fillStyle = U.slot; x.fillRect(c4.x + 1, c4.y + 1, c4.w - 2, c4.h - 2);
      x.fillStyle = `rgba(233,185,73,${0.18 + 0.15 * pulse})`; x.fillRect(c4.x + 1, c4.y + 1, c4.w - 2, c4.h - 2);
      const s = 22 * (1 + 0.4 * land);
      sprite(x, this.game.reg.symbol(fate).sprite, c4.x + 15 - s / 2, c4.y + 15 - s / 2, s, s);
      x.strokeStyle = U.gold; x.lineWidth = 1.5; x.setLineDash([3, 2]); x.lineDashOffset = -time * 8;
      x.strokeRect(c4.x + 1.5, c4.y + 1.5, c4.w - 3, c4.h - 3);
      x.restore();
      this.dieBadge(x, c4.x + c4.w - 4, c4.y + 4);
    } else if (this.fateSpin && this.t >= this.stops[1]!) this.dieBadge(x, c4.x + c4.w - 4 + sx, c4.y + 4);

    // winning lines: a gold stroke through the cell centres, drawn on in order
    this.lines.forEach((l, i) => {
      const at = this.reveal() + i * LINE_GAP;
      if (this.t < at) return;
      const u = Math.min(1, (this.t - at) / 0.16);
      const fade = this.t > this.end() - 0.4 ? Math.max(0, (this.end() - this.t) / 0.4) : 1;
      const pts = l.cells.map((c) => { const r = reelCellRect(c); return { x: r.x + r.w / 2 + sx, y: r.y + r.h / 2 }; });
      const end = { x: pts[0]!.x + (pts[2]!.x - pts[0]!.x) * u, y: pts[0]!.y + (pts[2]!.y - pts[0]!.y) * u };
      x.save();
      x.globalAlpha = fade;
      x.lineCap = 'round';
      x.strokeStyle = U.ink; x.lineWidth = 5;
      x.beginPath(); x.moveTo(pts[0]!.x, pts[0]!.y); x.lineTo(end.x, end.y); x.stroke();
      x.strokeStyle = l.symbol === 'skull' ? U.red : U.gold; x.lineWidth = 2.5;
      x.beginPath(); x.moveTo(pts[0]!.x, pts[0]!.y); x.lineTo(end.x, end.y); x.stroke();
      for (const p of pts.slice(0, u >= 1 ? 3 : 1)) diamond(x, p.x, p.y - 11, 2.5, U.cream, U.ink, 0.8);
      x.restore();
    });
    // streak label
    if (this.streak >= 2 && this.t > this.reveal()) {
      const a = Math.min(1, (this.t - this.reveal()) * 4);
      x.save(); x.globalAlpha = a;
      shadowText(x, `SERİ ×${this.streak}`, frame.x + frame.w / 2, frame.y - 3, this.streak >= 4 ? U.redHi : U.gold, uiFont(7, 800), 'center');
      x.restore();
    }
  }

  /** Little gold die on a corner of the centre cell: "this one came from the die". */
  private dieBadge(x: CanvasRenderingContext2D, cx: number, cy: number) {
    x.save();
    x.fillStyle = U.ink; x.beginPath(); x.roundRect(cx - 5, cy - 5, 10, 10, 2.5); x.fill();
    x.fillStyle = U.gold; x.beginPath(); x.roundRect(cx - 4, cy - 4, 8, 8, 2); x.fill();
    x.fillStyle = U.ink;
    for (const [px, py] of [[-2, -2], [0, 0], [2, 2]]) { x.beginPath(); x.arc(cx + px!, cy + py!, 0.9, 0, 7); x.fill(); }
    x.restore();
  }

  /** Time cell i lights up (it belongs to a winning line), or -1. */
  private litAt(i: number): number {
    const k = this.lines.findIndex((l) => l.cells.includes(i));
    return k < 0 ? -1 : this.t >= this.reveal() + k * LINE_GAP ? this.reveal() + k * LINE_GAP : -1;
  }

  /** Flying coins and units, above everything else on the panel. */
  drawFlyers(x: CanvasRenderingContext2D, time: number) {
    const purse = { x: INFO.x + 5, y: 181 };
    if (this.dieFly < DIE_FLY && this.dieSym) {
      // the die's face flies from the courtyard down into the reel's centre
      const c4 = reelCellRect(4);
      const u = this.dieFly / DIE_FLY;
      const e = u * u * (3 - 2 * u);
      const tx = c4.x + 15, ty = c4.y + 15;
      const px = this.dieFrom.x + (tx - this.dieFrom.x) * e;
      const py = this.dieFrom.y + (ty - this.dieFrom.y) * e - Math.sin(u * Math.PI) * 30;
      for (let j = 1; j <= 5; j++) {
        const ub = Math.max(0, u - j * 0.05), eb = ub * ub * (3 - 2 * ub);
        diamond(x, this.dieFrom.x + (tx - this.dieFrom.x) * eb, this.dieFrom.y + (ty - this.dieFrom.y) * eb - Math.sin(ub * Math.PI) * 30, 2.6 - j * 0.4, j % 2 ? U.gold : U.cream);
      }
      const s = 26 - 4 * u;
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
      const sx = f.from.x + 15, sy = f.from.y + 15;
      const tx = to.x + 6, ty = to.y + 14;
      const px = sx + (tx - sx) * e;
      const py = sy + (ty - sy) * e - Math.sin(u * Math.PI) * 26;
      const k = 0.6 + 0.6 * Math.sin(u * Math.PI) + 0.4 * u;
      x.save();
      // sparkle trail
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
