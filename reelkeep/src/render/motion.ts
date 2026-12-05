// UI motion: things slide in, cards are dealt, buttons squash when pressed, and
// screens change behind an ink wipe. Everything here is presentation only and
// runs on the UI clock (see ui.ts), so a paused or replayed game is unaffected.

import { uiClock } from './ui';
import { H, W } from './layout';

export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
export function easeBack(t: number, s = 1.7): number {
  const u = clamp01(t) - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
}
function clamp01(t: number) { return t < 0 ? 0 : t > 1 ? 1 : t; }

const opened = new Map<string, number>();
/** Seconds since `key` became shown (0 on the first frame it shows); resets once it hides. */
export function shownFor(key: string, on: boolean): number {
  if (!on) { opened.delete(key); return 0; }
  let t = opened.get(key);
  if (t === undefined) { t = uiClock(); opened.set(key, t); }
  return uiClock() - t;
}

/** Translate the context so a panel drops in from above (or rises from below) with a little overshoot. */
export function slideIn(x: CanvasRenderingContext2D, t: number, from: 'top' | 'bottom' = 'top', dist = 60, dur = 0.32) {
  const k = easeBack(t / dur, 1.2);
  x.translate(0, (from === 'top' ? -1 : 1) * dist * (1 - k));
}

/** Deal a card: it flies in from below, spinning a little, after `delay` seconds. Returns false while still unseen. */
export function dealCard(x: CanvasRenderingContext2D, t: number, delay: number, cx: number, cy: number): boolean {
  const u = (t - delay) / 0.34;
  if (u <= 0) return false;
  if (u >= 1) return true;
  const k = easeBack(u, 1.4);
  x.translate(cx, cy + (1 - k) * 140);
  x.rotate((1 - k) * 0.35);
  x.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
  x.translate(-cx, -cy);
  return true;
}

// ---------- button squash ----------

let press: { x: number; y: number; t: number } | null = null;
/** Record where the pointer went down, so the button under it squashes. */
export function notePress(px: number, py: number) { press = { x: px, y: py, t: uiClock() }; }
/** Squash scale for a button rect: [sx, sy] around its centre. */
export function squash(r: { x: number; y: number; w: number; h: number }): [number, number] {
  if (!press) return [1, 1];
  const age = uiClock() - press.t;
  if (age > 0.3 || press.x < r.x || press.y < r.y || press.x > r.x + r.w || press.y > r.y + r.h) return [1, 1];
  // squash down fast, overshoot tall, settle
  const k = age < 0.07 ? age / 0.07 : Math.max(0, 1 - (age - 0.07) / 0.23);
  const wob = age < 0.07 ? 1 : Math.cos((age - 0.07) * 28);
  return [1 + 0.07 * k * wob, 1 - 0.14 * k * wob];
}

// ---------- ink wipe ----------

interface Wipe { t0: number; dur: number; mid?: () => void; fired: boolean; seed: number; full: boolean }
let wipe: Wipe | null = null;
/**
 * Cover the screen with spreading ink blots, call `mid` when fully covered, then
 * peel the ink away. `full: false` gives a quick brush pass without swapping anything.
 */
export function inkWipe(mid?: () => void, full = true) {
  if (!full && wipe) return; // a screen change is already covering things
  if (wipe && !wipe.fired && wipe.mid) wipe.mid(); // don't lose a pending swap
  wipe = { t0: uiClock(), dur: full ? 0.8 : 0.55, mid, fired: false, seed: Math.random() * 1000, full };
}
export const wiping = () => !!wipe && uiClock() - wipe.t0 < wipe.dur * 0.5;

/** Draw the wipe on top of everything (logical 480×270 transform must be set). */
export function drawWipe(x: CanvasRenderingContext2D) {
  if (!wipe) return;
  const u = (uiClock() - wipe.t0) / wipe.dur;
  if (u >= 0.5 && !wipe.fired) { wipe.fired = true; wipe.mid?.(); }
  if (u >= 1) { wipe = null; return; }
  x.save();
  x.fillStyle = '#120a10';
  if (wipe.full) {
    // blots grow from the left edge rightwards, then shrink away from the left
    const cover = u < 0.5 ? easeOut(u / 0.5) : 1;
    const uncover = u < 0.5 ? 0 : easeOut((u - 0.5) / 0.5);
    for (let i = 0; i < 26; i++) {
      const rnd = fract(Math.sin((i + 1) * 91.7 + wipe.seed) * 4373.1);
      const bx = (i % 13) * 40 + rnd * 20 - 10, by = (i < 13 ? 70 : 200) + (rnd - 0.5) * 60;
      const lag = bx / W * 0.45;
      const g = clamp01((cover - lag) / 0.55) * (1 - clamp01((uncover - lag) / 0.55));
      if (g <= 0) continue;
      blot(x, bx, by, g * (85 + rnd * 30), i + wipe.seed);
    }
    if (u > 0.42 && u < 0.58) x.fillRect(0, 0, W, H);
  } else {
    // a single ink brush stroke sweeping across
    const k = easeOut(u);
    const w = 160;
    const cx = -w + k * (W + 2 * w);
    x.globalAlpha = Math.sin(u * Math.PI) * 0.92;
    x.beginPath();
    x.moveTo(cx - w, 0);
    for (let yy = 0; yy <= H; yy += 15) x.lineTo(cx - w + 14 * Math.sin(yy * 0.08 + wipe.seed), yy);
    for (let yy = H; yy >= 0; yy -= 15) x.lineTo(cx + 14 * Math.sin(yy * 0.07 + wipe.seed * 2), yy);
    x.closePath(); x.fill();
  }
  x.restore();
}

function blot(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, seed: number) {
  x.beginPath();
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.82 + 0.18 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 7 + seed * 2));
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
    if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
  }
  x.closePath(); x.fill();
}
const fract = (v: number) => v - Math.floor(v);
