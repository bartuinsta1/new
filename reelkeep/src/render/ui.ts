// UI STYLE KIT: "occult storybook" interface language.
// Near-black panels, crimson brush strokes behind whatever is focused, cream
// text with an ink shadow, thin double borders with diamond corners, tarot
// cards for choices, hearts for health. Every screen draws with these, so the
// whole interface can be re-skinned from this one file.

import type { Rect } from './layout';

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
export function shadowText(x: CanvasRenderingContext2D, text: string, px: number, py: number, color: string, font: string, align: CanvasTextAlign = 'left') {
  x.font = font;
  x.textAlign = align;
  x.fillStyle = 'rgba(8,5,9,0.85)';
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
