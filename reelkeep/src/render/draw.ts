// Shared drawing primitives (text, buttons, wrapped text) used by every screen,
// so the game screen and the title screen look and behave the same.

import { icon } from './art';
import { inRect, type Rect } from './layout';
import { PALETTE as C, spriteCanvas } from './sprites';
import { brush, diamond, hoverAmt, shadowText, U } from './ui';

export const FONT = '"Grenze", Georgia, serif';
/** Canvas font string for a logical size. Grenze is condensed with a small x-height, so it is drawn a touch larger. */
export const font = (size: number) => `600 ${Math.round(size * 1.18 * 10) / 10}px ${FONT}`;

export interface Pointer { hoverX: number; hoverY: number }

export function label(x: CanvasRenderingContext2D, text: string, px: number, py: number, color: string, size = 8, align: CanvasTextAlign = 'left') {
  x.font = font(size);
  x.textAlign = align;
  x.fillStyle = color;
  x.fillText(text, Math.round(px), Math.round(py));
}

export function button(x: CanvasRenderingContext2D, r: Rect, text: string, enabled: boolean, p: Pointer, color: string, size = 8) {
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
  shadowText(x, text, r.x + r.w / 2, r.y + r.h / 2 + Math.round(size * 0.38), enabled ? (gold && a < 0.5 ? U.gold : U.cream) : U.mute, font(size), 'center');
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
  const lines: string[] = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const t = cur ? `${cur} ${w}` : w;
    if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  lines.forEach((l, i) => label(x, l, cx, y + i * lineH, color, size, 'center'));
}
