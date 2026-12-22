// First-run tutorial. A short guided first day: the screen dims except for the
// thing to press, the royal advisor explains it in one or two lines, and the
// step waits until the player actually does it. Reads state, never changes it
// (all actions go through the normal input → Game.dispatch path).

import type { Game } from '../core/game';
import type { RunState } from '../core/types';
import { portrait } from './art';
import { font } from './draw';
import { BTN_DIE, BTN_FORGE, BTN_NIGHT, BTN_SPIN, FORGE_PANEL, H, inRect, REEL, SCENE_H, W, type Rect } from './layout';
import { diamond, dots, panel, shadowText, U, uiFont } from './ui';
import { T, breakLines } from '../i18n/index';

interface Step {
  id: string;
  /** what the advisor says */
  text: string;
  /** spotlight; null = whole screen dimmed, the plate only */
  target?: (s: RunState) => Rect | null;
  /** step is done when this holds; absent = "click to continue" */
  done?: (s: RunState, g: Game) => boolean;
  /** skip the step entirely when this holds (e.g. no gold left to spin) */
  skip?: (s: RunState, g: Game) => boolean;
  /** clicks outside the spotlight are ignored while this step shows */
  strict?: boolean;
  /** hidden while the reel is still revealing a spin */
  reveal?: boolean;
  /** the Pazar is part of the step: while it is open the spotlight moves onto it */
  shop?: boolean;
  /** pin the advisor's plate: over the reel (bottom left) or at the top */
  plate?: 'corner' | 'top';
}

const benched = (s: RunState) => s.units.some((u) => u.slot === 'bench');
const placed = (s: RunState) => s.units.some((u) => u.slot !== 'bench');
const broke = (s: RunState, g: Game) => s.gold < g.spinCost();
const REEL_RECT: Rect = { x: REEL.x - 3, y: REEL.y - 9, w: 102, h: 96 };

const has = (s: RunState, def: string) => s.units.some((u) => u.def === def);
const NUDGE_COL: Rect = { x: REEL.x - 1, y: REEL.y - 12, w: REEL.cell + 2, h: REEL.rows * (REEL.cell + REEL.gap) + 12 };
const ALL: Rect = { x: 2, y: 20, w: W - 4, h: H - 22 };
/** the castle and the bench together: pick a unit, then its slot */
const ARMY_RECT: Rect = { x: 150, y: 40, w: W - 152, h: H - 44 };

/**
 * The first run's opening spins are rigged (core/data/tutorial.ts): a Kalkancı, an Okçu, then a
 * Mızrak one short with a Mızrak waiting above the first column. The steps follow that script,
 * and every step skips itself when the run went another way.
 */
const STEPS: Step[] = [
  { id: 'hello', text: T('Hükümdarım! Yağmacılar her gece gelir. Kaleyi Kader Çarkı ile savunacağız: gündüz çevir ve diz, gece askerler savaşır.') },
  { id: 'scenario', text: T('Her perde bir kuşatma kuralıyla başlar. Birini seç.'), target: () => ({ x: 4, y: 36, w: W - 8, h: SCENE_H - 40 }), done: (s) => !s.scenarioChoices.length, skip: (s) => !s.scenarioChoices.length },
  { id: 'spin', text: T('Kolu çek: çarkı çevir. Her çevirme biraz altın ister. (Boşluk tuşu da olur.)'), target: () => BTN_SPIN, done: (s) => s.stats.spins > 0, strict: true },
  { id: 'reel', text: T('Sekiz Kalkan geldi: bir Kalkancı çağrıldı! Hat yok: ızgaranın her yerinde 8 aynı asker sembolü (nadirlerde 7) o askeri çağırır. Kazananlar patlar, yenileri düşer.'), target: () => REEL_RECT, reveal: true },
  { id: 'place', text: T('Kalkancıya tıkla, sonra kalede KAPI yuvasına tıkla. Kalkancı kapıyı tutar.'), target: () => ARMY_RECT, plate: 'corner', done: (s) => placed(s), skip: (s) => !benched(s) && !placed(s) },
  { id: 'spin2', text: T('Bir daha çevir.'), target: () => BTN_SPIN, done: (s) => s.stats.spins > 1, skip: broke, strict: true },
  { id: 'archer', text: T('Bir Okçu! Onu SUR\'a koy: okçular surdan uzağa atar. Altın sembolleri para, kafatasları lanet getirir.'), target: () => ARMY_RECT, plate: 'corner', done: (s) => s.units.some((u) => u.def === 'archer' && u.slot !== 'bench'), skip: (s) => !has(s, 'archer'), reveal: true },
  { id: 'spin3', text: T('Bir kez daha.'), target: () => BTN_SPIN, done: (s) => s.stats.spins > 2, skip: broke, strict: true },
  { id: 'nudge', text: T('1 EKSİK! Yedi Mızrak var, sekiz gerek. Sütunların üstünde bekleyen sembollere bak: ilk sütunda bir Mızrak bekliyor. O sütuna tıkla, bir adım insin. (Günde 1 Dürtme.)'), target: () => NUDGE_COL, done: (s) => !s.nudgePeek, skip: (s) => !s.nudgePeek && (s.nudges ?? 0) > 0, strict: true, reveal: true },
  { id: 'absorb', text: T('EMDİRME: Okçuya tıkla, EMDİR (E) tuşuna bas, sonra Mızrakçıya tıkla ve GÜCÜNÜ AL de. Mızrakçı Okçuya katılır, Okçu seviye atlar. Farklı türde ikisi KAYNAŞ ile yeni bir sınıf doğurur.'), target: () => ALL, plate: 'corner', done: (s) => s.units.some((u) => (u.xp ?? 0) > 0), skip: (s) => !has(s, 'spearman') || !has(s, 'archer'), reveal: true },
  { id: 'kor', text: T('Kıl payı sana KOR verdi. PAZAR\'ı aç, KOR sekmesinden Okçu Kılavuzu\'nu al: tüm okçular güçlenir. Kor; Hücum ve perde sonlarında da gelir.'), target: () => BTN_FORGE, done: (s) => Object.keys(s.armyGear ?? {}).length > 0, skip: (s) => (s.kor ?? 0) < 2 && !Object.keys(s.armyGear ?? {}).length, shop: true },
  { id: 'die', text: T('Bu senin Kader Zarın. Günde bir kez at: çıkan sembol bir sonraki çevirmede ızgaraya 4 kez mühürlenir.'), target: () => BTN_DIE, done: (s) => s.dieThrown, strict: true },
  { id: 'fate', text: T('Dört mühürlü sembol kazanmayı kolaylaştırır. Şimdi çevir ve zarın işini gör.'), target: () => BTN_SPIN, done: (s) => !s.fate, skip: broke },
  { id: 'night', text: T('Hazırsan geceyi başlat. Gece askerler kendi savaşır; sen yalnız Ferman okursun.'), target: () => BTN_NIGHT, done: (s) => s.phase !== 'day', strict: true },
  { id: 'edict', text: T('Zor anda FERMAN: her gece bir kez. Şafak sökünce rölik seçip yeni güne başlarsın. Artık kendi başınasın, hükümdarım!'), target: () => BTN_NIGHT },
];

export class Tutorial {
  private i = 0;
  private t = 0;
  active: boolean;
  /** advisor portrait (the court priest) */
  private face = portrait('unit.priest');
  /** the reel is revealing a spin / the Pazar is open (set by the main loop) */
  private busy = false;
  forgeOpen = false;

  constructor(done: boolean, private onFinish: () => void) {
    this.active = !done;
  }

  get step(): Step | null { return this.active ? STEPS[this.i] ?? null : null; }

  /** "Click to continue" steps freeze the night so nothing happens behind the plate. */
  get modal() { const s = this.step; return !!s && !s.done; }

  update(dt: number, g: Game, busy: boolean) {
    if (!this.active) return;
    this.t += dt;
    this.busy = busy;
    const s = g.state;
    if (s.phase === 'victory' || s.phase === 'defeat') return this.finish();
    // advance past finished or impossible steps; wait for the reel show before judging a spin
    for (let k = 0; k < STEPS.length && this.active; k++) {
      const st = STEPS[this.i];
      if (!st) return this.finish();
      if (st.skip?.(s, g) || (st.done && !busy && st.done(s, g))) this.next();
      else break;
    }
  }

  private next() {
    this.i++;
    this.t = 0;
    if (this.i >= STEPS.length) this.finish();
  }

  finish() {
    if (!this.active) return;
    this.active = false;
    this.onFinish();
  }

  /** Returns true when the click was used by the tutorial (and must not reach the game). */
  click(px: number, py: number, g: Game): boolean {
    const st = this.step;
    if (!st) return false;
    if (inRect(SKIP, px, py)) { this.finish(); return true; }
    if (st.reveal && this.busy) return false;
    const r = this.spot(st, g);
    if (!st.done) { if (this.t > 0.25) this.next(); return true; }
    if (st.strict && r && !inRect(r, px, py)) return true;
    return false;
  }

  /** Enter / Space continue a "click to continue" step. */
  key(k: string): boolean {
    const st = this.step;
    if (!st) return false;
    if (k === 'Escape') { this.finish(); return true; }
    if (!st.done && (k === 'Enter' || k === ' ')) { this.next(); return true; }
    return false;
  }

  private spot(st: Step, g: Game): Rect | null {
    if (st.shop && this.forgeOpen) return FORGE_PANEL;
    return st.target?.(g.state) ?? null;
  }

  draw(x: CanvasRenderingContext2D, g: Game, time: number) {
    const st = this.step;
    if (!st) return;
    if (st.reveal && this.busy) return;
    const r = this.spot(st, g);
    const a = Math.min(1, this.t * 4);
    // dim everything but the spotlight
    x.save();
    x.globalAlpha = a;
    x.fillStyle = 'rgba(8,5,10,0.62)';
    x.beginPath();
    x.rect(0, 0, W, H);
    if (r) x.roundRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 4);
    x.fill('evenodd');
    if (r) {
      // marching gold frame + a bobbing pointer
      x.strokeStyle = U.gold; x.lineWidth = 1.5; x.setLineDash([4, 3]); x.lineDashOffset = -time * 14;
      x.beginPath(); x.roundRect(r.x - 3.5, r.y - 3.5, r.w + 7, r.h + 7, 4); x.stroke();
      x.setLineDash([]);
      const below = r.y < H / 2;
      const ax = r.x + r.w / 2, bob = Math.sin(time * 6) * 3;
      const ay = below ? r.y + r.h + 10 + bob : r.y - 10 - bob;
      x.fillStyle = U.gold; x.strokeStyle = U.ink; x.lineWidth = 1.2;
      x.beginPath();
      if (below) { x.moveTo(ax, ay - 6); x.lineTo(ax - 6, ay + 3); x.lineTo(ax + 6, ay + 3); }
      else { x.moveTo(ax, ay + 6); x.lineTo(ax - 6, ay - 3); x.lineTo(ax + 6, ay - 3); }
      x.closePath(); x.fill(); x.stroke();
    }
    x.restore();

    // the advisor's plate: away from the spotlight
    // the plate sits away from the spotlight; some steps pin it (over the reel, or at the top)
    const corner = st.plate === 'corner';
    const pw = corner ? 168 : 250, ph = corner ? 86 : 70;
    const top = st.plate === 'top' || (!corner && (!r || r.y > H / 2));
    let px = corner ? 6 : r ? r.x + r.w / 2 - pw / 2 : W / 2 - pw / 2;
    px = Math.max(6, Math.min(W - pw - 6, px));
    const py = corner ? H - ph - 6 : st.plate === 'top' ? 22 : !r ? H / 2 - ph / 2 : top ? Math.max(22, r.y - ph - 22) : Math.min(H - ph - 6, r.y + r.h + 20);
    const slide = (1 - a) * 8;
    x.save();
    x.globalAlpha = a;
    x.translate(0, top ? -slide : slide);
    panel(x, { x: px, y: py, w: pw, h: ph });
    x.imageSmoothingEnabled = true;
    const hop = Math.abs(Math.sin(time * 3)) * 1.5;
    x.drawImage(this.face, px + 4, py + 6 - hop, 40, 46);
    shadowText(x, T('DANIŞMAN'), px + 52, py + 12, U.gold, uiFont(7, 800));
    dots(x, px + 52, px + pw - 10, py + 16);
    x.textAlign = 'left';
    wrapLeft(x, st.text, px + 52, py + 26, pw - 60, 9, U.cream, 7);
    const n = STEPS.indexOf(st) + 1;
    for (let k = 0; k < STEPS.length; k++) diamond(x, px + pw - 10 - (STEPS.length - 1 - k) * 6, py + ph - 6, 1.8, k < n ? U.gold : U.slot, U.ink, 0.5);
    if (!st.done) shadowText(x, T('tıkla ▸'), px + pw - 10 - STEPS.length * 6 - 4, py + ph - 4, U.creamDim, font(6), 'right');
    x.restore();
    // skip
    shadowText(x, T('Öğreticiyi geç (Esc)'), SKIP.x + SKIP.w, SKIP.y + 9, U.creamDim, font(6), 'right');
  }
}

const SKIP: Rect = { x: W - 96, y: H - 12, w: 92, h: 12 };

function wrapLeft(x: CanvasRenderingContext2D, text: string, lx: number, y: number, maxW: number, lineH: number, color: string, size: number) {
  x.font = font(size);
  let cur = '', line = 0;
  const flush = () => { shadowText(x, cur, lx, y + line * lineH, color, font(size)); line++; };
  for (const l of breakLines(text, maxW, (s) => x.measureText(s).width)) { cur = l; flush(); }
}
