// Shared drawing primitives (text, buttons, wrapped text) used by every screen,
// so the game screen and the title screen look and behave the same.

import { icon } from './art';
import { inRect, type Rect } from './layout';
import { PALETTE as C, spriteCanvas } from './sprites';
import { glyph, type Glyph } from './glyphs';
import { brush, diamond, hoverAmt, shadowText, U } from './ui';
import { squash } from './motion';
import { fontStack, breakLines } from '../i18n/index';

export const FONT = fontStack('"Grenze"');
/** Canvas font string for a logical size. Grenze is condensed with a small x-height, so it is drawn a touch larger. */
export const font = (size: number) => `600 ${Math.round(size * 1.18 * 10) / 10}px ${FONT}`;

export interface Pointer { hoverX: number; hoverY: number }

export function label(x: CanvasRenderingContext2D, text: string, px: number, py: number, color: string, size = 8, align: CanvasTextAlign = 'left') {
  x.font = font(size);
  x.textAlign = align;
  x.fillStyle = color;
  x.fillText(text, Math.round(px), Math.round(py));
}

export interface ButtonOpts {
  /** Icon drawn left of the text (or above it on small square-ish buttons). */
  icon?: Glyph;
  /** Second, smaller line: cost or keyboard key. */
  sub?: string;
}

export function button(x: CanvasRenderingContext2D, r: Rect, text: string, enabled: boolean, p: Pointer, color: string, size = 8, opts: ButtonOpts = {}) {
  const [sx, sy] = enabled ? squash(r) : [1, 1];
  if (sx === 1 && sy === 1) return buttonBody(x, r, text, enabled, p, color, size, opts);
  x.save();
  x.translate(r.x + r.w / 2, r.y + r.h);
  x.scale(sx, sy);
  x.translate(-(r.x + r.w / 2), -(r.y + r.h));
  buttonBody(x, r, text, enabled, p, color, size, opts);
  x.restore();
}

function buttonBody(x: CanvasRenderingContext2D, r: Rect, text: string, enabled: boolean, p: Pointer, color: string, size: number, opts: ButtonOpts) {
  // Occult storybook plate: ink frame, dark body, hairline cream border,
  // a crimson brush sweeps in on hover. Red/blue "primary" buttons keep a
  // dark-red body so the main action stands out.
  const hovered = enabled && inRect(r, p.hoverX, p.hoverY);
  const a = hoverAmt(`btn:${r.x},${r.y}`, hovered);
  const primary = enabled && (color === C.r || color === C.b);
  const gold = enabled && color === C.g;
  x.save();
  x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(r.x + 1, r.y + 2, r.w, r.h);
  x.fillStyle = U.ink; x.fillRect(r.x, r.y, r.w, r.h);
  x.fillStyle = !enabled ? '#17121a' : primary ? U.redDark : U.night;
  x.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
  if (enabled) brush(x, { x: r.x + 2, y: r.y + 2, w: r.w - 4, h: r.h - 4 }, a, primary ? U.redHi : U.red);
  x.strokeStyle = !enabled ? U.lineDim : gold ? U.gold : U.line;
  x.lineWidth = 1;
  x.strokeRect(r.x + 2.5, r.y + 2.5, r.w - 5, r.h - 5);
  if (enabled && r.h >= 20) for (const cx of [r.x + 2.5, r.x + r.w - 2.5]) diamond(x, cx, r.y + r.h / 2, 2, primary || a > 0.5 ? U.cream : U.red, U.ink, 0.6);
  x.restore();
  const tc = enabled ? (gold && a < 0.5 ? U.gold : U.cream) : U.mute;
  const ic = enabled ? (gold ? U.gold : U.cream) : U.mute;
  const lift = a * 1; // the content rises a hair on hover
  if (opts.icon && r.w < 60) {
    // small button: icon on top, tiny caption under it
    glyph(x, opts.icon, r.x + r.w / 2, r.y + r.h / 2 - 4 - lift, 10, ic);
    shadowText(x, text, r.x + r.w / 2, r.y + r.h - 4, tc, font(Math.min(size, 6)), 'center', r.w - 3);
    return;
  }
  const isz = Math.min(14, r.h - 10);
  x.font = font(size);
  const gap = opts.icon ? isz + 5 : 0;
  const room = r.w - 10 - gap; // longer translations are squeezed to fit, never spill
  x.font = font(6);
  const sw = opts.sub ? x.measureText(opts.sub).width : 0;
  x.font = font(size);
  const tw = Math.min(room, Math.max(x.measureText(text).width, sw));
  const left = r.x + r.w / 2 - (tw + gap) / 2;
  if (opts.icon) glyph(x, opts.icon, left + isz / 2, r.y + r.h / 2 - lift, isz, ic);
  if (opts.sub) {
    shadowText(x, text, left + gap, r.y + r.h / 2 - 1 - lift, tc, font(size), 'left', room);
    shadowText(x, opts.sub, left + gap, r.y + r.h / 2 + 8 - lift, enabled ? (primary ? U.gold : U.creamDim) : U.mute, font(6), 'left', room);
  } else shadowText(x, text, left + gap, r.y + r.h / 2 + Math.round(size * 0.38) - lift, tc, font(size), 'left', room);
}

/** Draw a sprite key: the high-res storybook art when it exists, else the pixel sprite. Size defaults to the pixel sprite's. */
export function sprite(x: CanvasRenderingContext2D, key: string, px: number, py: number, w?: number, h?: number) {
  const base = spriteCanvas(key);
  const ww = w ?? base.width, hh = h ?? base.height;
  const hi = icon(key);
  if (!hi) return void x.drawImage(base, px, py, ww, hh);
  const smooth = x.imageSmoothingEnabled;
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  x.drawImage(hi, px, py, ww, hh);
  x.imageSmoothingEnabled = smooth;
}

/** Centered word-wrapped text. */
export function wrap(x: CanvasRenderingContext2D, text: string, cx: number, y: number, maxW: number, lineH: number, color: string, size: number) {
  x.font = font(size);
  const lines = breakLines(text, maxW, (s) => x.measureText(s).width);
  lines.forEach((l, i) => label(x, l, cx, y + i * lineH, color, size, 'center'));
}
