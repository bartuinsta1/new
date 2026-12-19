// UI STYLE KIT: "occult storybook" interface language.
// Near-black panels, crimson brush strokes behind whatever is focused, cream
// text with an ink shadow, thin double borders with diamond corners, tarot
// cards for choices, hearts for health. Every screen draws with these, so the
// whole interface can be re-skinned from this one file.

import type { Rect } from './layout';
import { fontStack } from '../i18n/index';

export const U = {
  ink: '#0b080c',
  night: '#120d14',
  panel: 'rgba(18,13,20,0.95)',
  panel2: '#1d1520',
  slot: '#0f0b11',
  line: 'rgba(243,233,210,0.55)',
  lineDim: 'rgba(243,233,210,0.22)',
  cream: '#f3e9d2',
  creamDim: '#b4a891',
  mute: '#6f6474',
  red: '#c42638',
  redHi: '#e0394a',
  redDark: '#6e1020',
  gold: '#e9b949',
  goldDim: '#a3802f',
  green: '#8cc265',
  blue: '#5c7fd0',
  parchment: '#efe2c4',
  parchmentDim: '#d7c6a1',
  teal: '#2ec4a0',
};

// ---------- clock + hover easing ----------

let clock = 0;
/** main.ts sets this every frame so hover animations can ease in. */
export function setUiClock(t: number) { clock = t; }
export const uiClock = () => clock;

const hovers = new Map<string, { on: boolean; t: number }>();
/** 0..1, eases in over ~0.16s while hovered, out faster when the pointer leaves. */
export function hoverAmt(key: string, hovered: boolean): number {
  let h = hovers.get(key);
  if (!h) { h = { on: hovered, t: hovered ? clock - 1 : clock - 1 }; hovers.set(key, h); }
  if (h.on !== hovered) {
    // keep continuity: start from the current value
    const cur = h.on ? Math.min(1, (clock - h.t) / 0.16) : 1 - Math.min(1, (clock - h.t) / 0.1);
    h.on = hovered;
    h.t = hovered ? clock - cur * 0.16 : clock - (1 - cur) * 0.1;
  }
  const v = h.on ? Math.min(1, (clock - h.t) / 0.16) : 1 - Math.min(1, (clock - h.t) / 0.1);
  return 1 - (1 - v) ** 3;
}

// ---------- noise (stable per element, so strokes don't jitter) ----------

function rnd(seed: number) {
  let s = Math.abs(Math.floor(seed * 9301 + 49297)) % 233280 || 1;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

// ---------- primitives ----------

/** A dry crimson brush stroke filling `r` (grows from the left with `amt`). */
export function brush(x: CanvasRenderingContext2D, r: Rect, amt = 1, color = U.red, seed = r.x * 7 + r.y * 13) {
  if (amt <= 0.01) return;
  const R = rnd(seed);
  const w = r.w * amt;
  const steps = Math.max(6, Math.round(w / 6));
  x.save();
  x.fillStyle = color;
  x.beginPath();
  x.moveTo(r.x - 2, r.y + r.h * (0.35 + R() * 0.2));
  for (let i = 0; i <= steps; i++) x.lineTo(r.x + (w * i) / steps, r.y + 0.5 + R() * 2.2);
  x.lineTo(r.x + w + 2 + R() * 3, r.y + r.h * (0.3 + R() * 0.4));
  for (let i = steps; i >= 0; i--) x.lineTo(r.x + (w * i) / steps, r.y + r.h - 0.5 - R() * 2.2);
  x.closePath();
  x.fill();
  // dry-brush streaks
  x.globalAlpha = 0.35;
  x.strokeStyle = U.redHi;
  x.lineWidth = 0.6;
  for (let k = 0; k < 3; k++) {
    const yy = r.y + 2 + R() * (r.h - 4);
    x.beginPath(); x.moveTo(r.x + R() * w * 0.2, yy); x.lineTo(r.x + w * (0.6 + R() * 0.4), yy + (R() - 0.5)); x.stroke();
  }
  x.restore();
}

/** Small diamond (rotated square). */
export function diamond(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string, stroke?: string, lw = 1) {
  x.beginPath();
  x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.closePath();
  x.fillStyle = fill; x.fill();
  if (stroke) { x.lineWidth = lw; x.strokeStyle = stroke; x.stroke(); }
}

/** Dark panel, thin double border, diamond corners, optional title set into the top border. */
export function panel(x: CanvasRenderingContext2D, r: Rect, opts: { title?: string; fill?: string; titleColor?: string; font?: (s: number) => string } = {}) {
  x.save();
  x.fillStyle = 'rgba(0,0,0,0.45)';
  x.fillRect(r.x + 2, r.y + 3, r.w, r.h);
  x.fillStyle = opts.fill ?? U.panel;
  x.fillRect(r.x, r.y, r.w, r.h);
  x.lineWidth = 1;
  x.strokeStyle = U.ink;
  x.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  x.strokeStyle = U.line;
  x.strokeRect(r.x + 2.5, r.y + 2.5, r.w - 5, r.h - 5);
  x.strokeStyle = U.lineDim;
  x.strokeRect(r.x + 4.5, r.y + 4.5, r.w - 9, r.h - 9);
  for (const [cx, cy] of [[r.x + 2.5, r.y + 2.5], [r.x + r.w - 2.5, r.y + 2.5], [r.x + 2.5, r.y + r.h - 2.5], [r.x + r.w - 2.5, r.y + r.h - 2.5]] as const) {
    diamond(x, cx, cy, 2.5, U.cream, U.ink, 0.8);
  }
  if (opts.title && opts.font) {
    x.font = opts.font(9);
    const tw = x.measureText(opts.title).width + 18;
    const cx = r.x + r.w / 2;
    x.fillStyle = opts.fill ?? U.night;
    x.fillRect(cx - tw / 2, r.y - 1, tw, 7);
    diamond(x, cx - tw / 2 + 4, r.y + 2.5, 2, U.red);
    diamond(x, cx + tw / 2 - 4, r.y + 2.5, 2, U.red);
    shadowText(x, opts.title, cx, r.y + 6, opts.titleColor ?? U.cream, opts.font(9), 'center');
  }
  x.restore();
}

/** Text with a 1px ink drop shadow (keeps it readable over the 3D scene). */
export function shadowText(x: CanvasRenderingContext2D, text: string, px: number, py: number, color: string, font: string, align: CanvasTextAlign = 'left', maxW?: number) {
  x.font = font;
  x.textAlign = align;
  x.fillStyle = 'rgba(8,5,9,0.85)';
  // maxW squeezes a too-long translation into its box instead of letting it spill out
  if (maxW) { x.fillText(text, px + 0.6, py + 0.8, maxW); x.fillStyle = color; x.fillText(text, px, py, maxW); return; }
  x.fillText(text, px + 0.6, py + 0.8);
  x.fillStyle = color;
  x.fillText(text, px, py);
}

/** Heart for health rows: fill 1 = full, 0.5 = half, 0 = empty. */
export function heart(x: CanvasRenderingContext2D, cx: number, cy: number, s: number, fill: number, color = U.red) {
  const path = () => {
    x.beginPath();
    x.moveTo(cx, cy + s * 0.42);
    x.bezierCurveTo(cx - s * 0.9, cy - s * 0.1, cx - s * 0.45, cy - s * 0.75, cx, cy - s * 0.3);
    x.bezierCurveTo(cx + s * 0.45, cy - s * 0.75, cx + s * 0.9, cy - s * 0.1, cx, cy + s * 0.42);
    x.closePath();
  };
  x.save();
  path();
  x.fillStyle = '#2a1820'; x.fill();
  if (fill > 0) {
    x.save();
    path(); x.clip();
    x.fillStyle = color;
    x.fillRect(cx - s, cy - s, fill >= 1 ? s * 2 : s, s * 2);
    x.fillStyle = 'rgba(255,255,255,0.55)';
    x.beginPath(); x.ellipse(cx - s * 0.28, cy - s * 0.3, s * 0.13, s * 0.09, -0.6, 0, 7); x.fill();
    x.restore();
  }
  path();
  x.lineWidth = Math.max(0.8, s * 0.14); x.strokeStyle = U.ink; x.stroke();
  x.restore();
}

/** Horizontal divider with a centre diamond (occult ornament). */
export function divider(x: CanvasRenderingContext2D, x1: number, x2: number, y: number, color = U.line) {
  x.save();
  x.strokeStyle = color; x.lineWidth = 1;
  const cx = (x1 + x2) / 2;
  x.beginPath(); x.moveTo(x1, y + 0.5); x.lineTo(cx - 6, y + 0.5); x.moveTo(cx + 6, y + 0.5); x.lineTo(x2, y + 0.5); x.stroke();
  diamond(x, cx, y + 0.5, 3, U.red, U.ink, 0.8);
  diamond(x, x1, y + 0.5, 1.5, U.cream);
  diamond(x, x2, y + 0.5, 1.5, U.cream);
  x.restore();
}

/** A ribbon banner (dark cloth with notched ends) — night name, toasts, hints. */
export function ribbon(x: CanvasRenderingContext2D, r: Rect, fill = 'rgba(14,10,16,0.92)', edge = U.line) {
  const n = Math.min(5, r.h / 2);
  x.save();
  x.beginPath();
  x.moveTo(r.x, r.y); x.lineTo(r.x + r.w, r.y); x.lineTo(r.x + r.w - n, r.y + r.h / 2); x.lineTo(r.x + r.w, r.y + r.h);
  x.lineTo(r.x, r.y + r.h); x.lineTo(r.x + n, r.y + r.h / 2); x.closePath();
  x.fillStyle = fill; x.fill();
  x.lineWidth = 1; x.strokeStyle = U.ink; x.stroke();
  x.beginPath();
  x.moveTo(r.x + n + 1, r.y + 2.5); x.lineTo(r.x + r.w - n - 1, r.y + 2.5);
  x.moveTo(r.x + n + 1, r.y + r.h - 2.5); x.lineTo(r.x + r.w - n - 1, r.y + r.h - 2.5);
  x.strokeStyle = edge; x.lineWidth = 0.6; x.stroke();
  x.restore();
}

/** Slot cell (reel, bench, forge pool): sunken dark square with a hairline cream frame. */
export function slot(x: CanvasRenderingContext2D, r: Rect, hl = 0, edge = U.lineDim) {
  x.save();
  x.fillStyle = U.slot;
  x.fillRect(r.x, r.y, r.w, r.h);
  x.fillStyle = 'rgba(0,0,0,0.5)';
  x.fillRect(r.x, r.y, r.w, 2);
  x.lineWidth = 1;
  x.strokeStyle = U.ink;
  x.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  x.strokeStyle = edge;
  x.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
  if (hl > 0) {
    x.globalAlpha = hl;
    x.strokeStyle = U.red;
    x.lineWidth = 1.5;
    x.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    for (const [cx, cy] of [[r.x + 1, r.y + 1], [r.x + r.w - 1, r.y + 1], [r.x + 1, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]] as const) diamond(x, cx, cy, 2, U.red);
  }
  x.restore();
}

/** Parchment tarot card body (choices: relics, offers). */
export function card(x: CanvasRenderingContext2D, r: Rect, hl: number) {
  x.save();
  x.fillStyle = 'rgba(0,0,0,0.55)';
  x.beginPath(); x.roundRect(r.x + 2, r.y + 4, r.w, r.h, 4); x.fill();
  x.fillStyle = U.parchment;
  x.beginPath(); x.roundRect(r.x, r.y, r.w, r.h, 4); x.fill();
  x.lineWidth = 1.5; x.strokeStyle = U.ink; x.stroke();
  x.lineWidth = 1; x.strokeStyle = hl > 0 ? U.red : '#3a2a2a';
  x.beginPath(); x.roundRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8, 2); x.stroke();
  x.strokeStyle = 'rgba(58,42,42,0.45)';
  x.beginPath(); x.roundRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12, 1); x.stroke();
  for (const [cx, cy] of [[r.x + 4, r.y + 4], [r.x + r.w - 4, r.y + 4], [r.x + 4, r.y + r.h - 4], [r.x + r.w - 4, r.y + r.h - 4]] as const) diamond(x, cx, cy, 2.5, hl > 0 ? U.red : '#3a2a2a');
  x.restore();
}

// ---------- text helpers ----------

const FACE = fontStack('"Grenze"');
/** Same metric as draw.ts font(), with a weight (800 for the logo and big titles). */
export const uiFont = (size: number, weight = 600) => `${weight} ${Math.round(size * 1.18 * 10) / 10}px ${FACE}`;

/** Big centred title with swirl flourishes either side: "~◆ TITLE ◆~" */
export function flourishTitle(x: CanvasRenderingContext2D, text: string, cx: number, y: number, size: number, color = U.cream, accent = U.red) {
  x.save();
  x.font = uiFont(size, 800);
  const tw = x.measureText(text).width;
  const h = size * 0.38;
  for (const dir of [-1, 1]) {
    const x0 = cx + dir * (tw / 2 + 6);
    diamond(x, x0 + dir * 2, y - h, Math.max(2, size * 0.16), accent, U.ink, 0.8);
    x.strokeStyle = color; x.lineWidth = Math.max(1, size * 0.07); x.lineCap = 'round';
    x.beginPath();
    // little S-curl that ends in a dot
    x.moveTo(x0 + dir * (size * 0.4), y - h);
    x.bezierCurveTo(x0 + dir * size * 0.9, y - h - size * 0.4, x0 + dir * size * 1.2, y - h + size * 0.4, x0 + dir * size * 1.7, y - h);
    x.stroke();
    x.beginPath(); x.arc(x0 + dir * size * 1.8, y - h, Math.max(1, size * 0.09), 0, 7); x.fillStyle = color; x.fill();
  }
  x.lineJoin = 'round';
  x.lineWidth = Math.max(2, size * 0.16);
  x.strokeStyle = U.ink;
  x.textAlign = 'center';
  x.strokeText(text, cx, y);
  x.fillStyle = color;
  x.fillText(text, cx, y);
  x.restore();
  return tw;
}

/** Red dotted line under titles. */
export function dots(x: CanvasRenderingContext2D, x1: number, x2: number, y: number, color = U.red) {
  x.save();
  x.fillStyle = color;
  for (let px = x1; px <= x2; px += 4) x.fillRect(Math.round(px), Math.round(y), 2, 1);
  x.restore();
}

/** Vertical menu entry: dim text, or cream text on a crimson brush when focused. */
export function menuItem(x: CanvasRenderingContext2D, r: Rect, text: string, opts: { hovered: boolean; enabled?: boolean; key?: string; size?: number; accent?: boolean; align?: 'left' | 'center' }) {
  const enabled = opts.enabled ?? true;
  const a = hoverAmt(opts.key ?? `${r.x},${r.y}`, enabled && opts.hovered);
  const size = opts.size ?? 9;
  if (opts.accent) brush(x, r, 1, U.redDark);
  brush(x, r, a, U.red);
  const tx = opts.align === 'center' ? r.x + r.w / 2 : r.x + 10 + a * 4;
  if (opts.align !== 'center' && a > 0.05) {
    x.save(); x.globalAlpha = a;
    diamond(x, r.x + 5, r.y + r.h / 2, 2.2, U.cream, U.ink, 0.8);
    x.restore();
  }
  const col = !enabled ? U.mute : a > 0.5 || opts.accent ? U.cream : U.creamDim;
  shadowText(x, text, tx, r.y + r.h / 2 + size * 0.42, col, uiFont(size), opts.align === 'center' ? 'center' : 'left');
}

/** Cream "button prompt" ribbon (Continue / Select): parchment band with ink text. */
export function prompt(x: CanvasRenderingContext2D, r: Rect, text: string, hovered: boolean, key = text) {
  const a = hoverAmt(`prompt:${key}`, hovered);
  x.save();
  const n = Math.min(5, r.h / 2);
  const lift = -a;
  x.beginPath();
  x.moveTo(r.x, r.y + lift); x.lineTo(r.x + r.w, r.y + lift); x.lineTo(r.x + r.w - n, r.y + r.h / 2 + lift); x.lineTo(r.x + r.w, r.y + r.h + lift);
  x.lineTo(r.x, r.y + r.h + lift); x.lineTo(r.x + n, r.y + r.h / 2 + lift); x.closePath();
  x.fillStyle = a > 0.5 ? U.red : U.parchment; x.fill();
  x.lineWidth = 1; x.strokeStyle = U.ink; x.stroke();
  x.font = uiFont(Math.min(9, r.h * 0.62));
  x.textAlign = 'center';
  x.fillStyle = a > 0.5 ? U.cream : U.ink;
  x.fillText(text, r.x + r.w / 2, r.y + r.h / 2 + r.h * 0.22 + lift);
  x.restore();
}

/** Teal settings slider. */
export function slider(x: CanvasRenderingContext2D, px: number, py: number, w: number, v: number) {
  x.save();
  x.fillStyle = U.ink; x.fillRect(px - 1, py - 2, w + 2, 5);
  x.fillStyle = '#2b3b38'; x.fillRect(px, py - 1, w, 3);
  x.fillStyle = U.teal; x.fillRect(px, py - 1, Math.round(w * v), 3);
  diamond(x, px + w * v, py + 0.5, 3.5, U.cream, U.ink, 1);
  x.restore();
}

/** Thin progress bar with ink frame (boss bars, gate). */
export function meter(x: CanvasRenderingContext2D, r: Rect, v: number, color: string, back = '#2a1820') {
  x.save();
  x.fillStyle = U.ink; x.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
  x.fillStyle = back; x.fillRect(r.x, r.y, r.w, r.h);
  x.fillStyle = color; x.fillRect(r.x, r.y, Math.max(0, Math.round(r.w * Math.min(1, v))), r.h);
  x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(r.x, r.y, Math.max(0, Math.round(r.w * Math.min(1, v))), 1);
  x.restore();
}

/**
 * Unit health bar: a chunky ink-framed pill with a lit top edge, a cream
 * "chip" that drains behind the fill after a hit (`lag` >= v), and a notch
 * every `notch` of the bar so big health pools read at a glance.
 */
export function hpBar(x: CanvasRenderingContext2D, r: Rect, v: number, lag: number, color: string, notch = 0) {
  const w = r.w, h = r.h;
  const fillW = Math.max(0, Math.round(w * Math.min(1, v)));
  const lagW = Math.max(fillW, Math.round(w * Math.min(1, lag)));
  x.save();
  x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(r.x - 1, r.y + h + 1, w + 2, 1);
  x.fillStyle = U.ink;
  x.fillRect(r.x - 1, r.y - 1, w + 2, h + 2);
  x.fillRect(r.x - 2, r.y, 1, h); x.fillRect(r.x + w + 1, r.y, 1, h);
  x.fillStyle = '#2a1820'; x.fillRect(r.x, r.y, w, h);
  if (lagW > fillW) { x.fillStyle = U.cream; x.fillRect(r.x + fillW, r.y, lagW - fillW, h); }
  x.fillStyle = color; x.fillRect(r.x, r.y, fillW, h);
  if (h >= 2) { x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(r.x, r.y, fillW, 1); }
  if (h >= 3) { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(r.x, r.y + h - 1, fillW, 1); }
  if (notch > 0 && notch < 1 && w * notch >= 3) {
    x.fillStyle = 'rgba(11,8,12,0.55)';
    for (let k = notch; k < 0.999; k += notch) x.fillRect(r.x + Math.round(w * k), r.y, 1, h);
  }
  x.restore();
}

/** Red ink blotches (defeat screen backdrop). Stable for a given seed. */
export function blotches(x: CanvasRenderingContext2D, w: number, h: number, seed = 7, color = 'rgba(150,20,36,0.35)') {
  const R = rnd(seed);
  x.save();
  x.fillStyle = color;
  for (let i = 0; i < 14; i++) {
    const cx = R() * w, cy = R() * h, r = 8 + R() * 34;
    x.beginPath();
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const rr = r * (0.7 + R() * 0.5);
      k ? x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    x.fill();
    for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(cx + (R() - 0.5) * r * 3, cy + (R() - 0.5) * r * 3, 1 + R() * 3, 0, 7); x.fill(); }
  }
  x.restore();
}

/** Diamond-framed icon socket (tarot cards, item get). */
export function socket(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, hl: number) {
  x.save();
  diamond(x, cx, cy, r + 3, U.ink);
  diamond(x, cx, cy, r + 1.5, hl > 0.5 ? U.red : U.cream);
  diamond(x, cx, cy, r, U.night);
  x.restore();
}

/** Logo: chunky red word with ink + cream outlines and a sun-ray crown sigil behind. */
export function logo(x: CanvasRenderingContext2D, text: string, cx: number, y: number, size: number, t: number) {
  x.save();
  // rays
  x.translate(cx, y - size * 0.95);
  x.rotate(t * 0.05);
  for (let i = 0; i < 16; i++) {
    x.rotate((Math.PI * 2) / 16);
    x.fillStyle = i % 2 ? 'rgba(196,38,56,0.2)' : 'rgba(11,8,12,0.12)';
    x.beginPath(); x.moveTo(0, 0); x.lineTo(size * 2.6, -size * 0.22); x.lineTo(size * 2.6, size * 0.22); x.closePath(); x.fill();
  }
  x.restore();
  x.save();
  x.font = uiFont(size, 800);
  x.textAlign = 'center';
  x.lineJoin = 'round';
  x.lineWidth = size * 0.42; x.strokeStyle = U.parchment; x.strokeText(text, cx, y);
  x.lineWidth = size * 0.24; x.strokeStyle = U.ink; x.strokeText(text, cx, y);
  const g = x.createLinearGradient(0, y - size, 0, y);
  g.addColorStop(0, U.redHi); g.addColorStop(1, '#8d1424');
  x.fillStyle = g; x.fillText(text, cx, y);
  x.restore();
}
