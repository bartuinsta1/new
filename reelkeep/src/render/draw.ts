// Shared drawing primitives (text, buttons, wrapped text) used by every screen,
// so the game screen and the title screen look and behave the same.

import { inRect, type Rect } from './layout';
import { PALETTE as C } from './sprites';

export const FONT = '"Pixelify Sans", ui-monospace, monospace';

export interface Pointer { hoverX: number; hoverY: number }

export function label(x: CanvasRenderingContext2D, text: string, px: number, py: number, color: string, size = 8, align: CanvasTextAlign = 'left') {
  x.font = `${size}px ${FONT}`;
  x.textAlign = align;
  x.fillStyle = color;
  x.fillText(text, Math.round(px), Math.round(py));
}

export function button(x: CanvasRenderingContext2D, r: Rect, text: string, enabled: boolean, p: Pointer, color: string, size = 8) {
  const hover = enabled && inRect(r, p.hoverX, p.hoverY);
  x.fillStyle = C.k!; x.fillRect(r.x, r.y + 2, r.w, r.h);
  x.fillStyle = enabled ? (hover ? C.R! : color) : '#2a2535';
  x.fillRect(r.x, r.y, r.w, r.h - 1);
  x.strokeStyle = C.k!; x.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 2);
  label(x, text, r.x + r.w / 2, r.y + r.h / 2 + Math.round(size * 0.35), enabled ? C.w! : C.s!, size, 'center');
}

/** Centered word-wrapped text. */
export function wrap(x: CanvasRenderingContext2D, text: string, cx: number, y: number, maxW: number, lineH: number, color: string, size: number) {
  x.font = `${size}px ${FONT}`;
  const lines: string[] = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const t = cur ? `${cur} ${w}` : w;
    if (x.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  lines.forEach((l, i) => label(x, l, cx, y + i * lineH, color, size, 'center'));
}
