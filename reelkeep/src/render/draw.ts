// Shared drawing primitives (text, buttons, wrapped text) used by every screen,
// so the game screen and the title screen look and behave the same.

import { icon } from './art';
import { inRect, type Rect } from './layout';
import { PALETTE as C, spriteCanvas } from './sprites';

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
  const hover = enabled && inRect(r, p.hoverX, p.hoverY);
  const rad = Math.min(4, r.h / 3);
  const lift = hover ? -1 : 0;
  // drop shadow, body, top sheen, ink outline: chunky storybook buttons
  x.fillStyle = 'rgba(10,6,14,0.75)';
  x.beginPath(); x.roundRect(r.x, r.y + 2, r.w, r.h - 1, rad); x.fill();
  x.fillStyle = enabled ? (hover ? C.R! : color) : '#2a2535';
  x.beginPath(); x.roundRect(r.x, r.y + lift, r.w, r.h - 1, rad); x.fill();
  if (enabled) {
    x.fillStyle = 'rgba(255,240,210,0.16)';
    x.beginPath(); x.roundRect(r.x + 1.5, r.y + lift + 1, r.w - 3, Math.max(2, (r.h - 1) * 0.38), Math.max(1, rad - 1)); x.fill();
  }
  x.lineWidth = 1;
  x.strokeStyle = '#120a16';
  x.beginPath(); x.roundRect(r.x + 0.5, r.y + lift + 0.5, r.w - 1, r.h - 2, rad); x.stroke();
  label(x, text, r.x + r.w / 2, r.y + lift + r.h / 2 + Math.round(size * 0.35), enabled ? C.w! : C.s!, size, 'center');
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
