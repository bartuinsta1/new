// Full-screen modal pages opened from the title or pause menu (settings,
// credits, chronicle, run history, achievements). One is open at a time; main.ts
// routes clicks, keys and the gamepad to it before anything else.

import { H, inRect, W, type Rect } from './layout';
import { menuItem, panel, U, uiFont, shadowText } from './ui';
import { easeOut, shownFor } from './motion';
import { T } from '../i18n/index';

export interface Overlay {
  readonly id: string;
  draw(x: CanvasRenderingContext2D, hx: number, hy: number, t: number): void;
  /** true when the click was used; the page closes itself through `close` */
  click(px: number, py: number): void;
  /** true when the key was used */
  key(e: KeyboardEvent): boolean;
  /** mouse wheel / stick scroll, in rows */
  scroll?(dy: number): void;
  close: () => void;
}

export const PAGE: Rect = { x: 26, y: 12, w: W - 52, h: H - 24 };
export const CLOSE: Rect = { x: PAGE.x + PAGE.w - 74, y: PAGE.y + PAGE.h - 22, w: 64, h: 15 };

/** Dim the screen, draw the page frame with its title and the close button. Returns the fade-in time. */
export function pageFrame(x: CanvasRenderingContext2D, id: string, title: string, hx: number, hy: number): number {
  const t = shownFor(`ov:${id}`, true);
  x.save();
  x.globalAlpha = easeOut(t / 0.15);
  x.fillStyle = 'rgba(8,5,9,0.82)';
  x.fillRect(0, 0, W, H);
  x.restore();
  panel(x, PAGE, { title, font: (s) => uiFont(s) });
  menuItem(x, CLOSE, T('Kapat'), { hovered: inRect(CLOSE, hx, hy), key: `ov:${id}:close`, size: 8, align: 'center' });
  return t;
}

/** Wrap a paragraph into lines that fit `maxW` at the current font. */
export function wrapLines(x: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    // CJK has no spaces: fall back to breaking per character
    const words = para.includes(' ') ? para.split(' ') : [...para];
    const sep = para.includes(' ') ? ' ' : '';
    let line = '';
    for (const w of words) {
      const next = line ? line + sep + w : w;
      if (x.measureText(next).width > maxW && line) { out.push(line); line = w; } else line = next;
    }
    out.push(line);
  }
  return out;
}

/** A text column with a clip and a scroll offset (rows of `lineH`). */
export function scrolledText(x: CanvasRenderingContext2D, lines: { text: string; color?: string; size?: number; center?: boolean }[], r: Rect, offset: number, lineH = 10) {
  x.save();
  x.beginPath(); x.rect(r.x, r.y, r.w, r.h); x.clip();
  let y = r.y + 8 - offset;
  for (const l of lines) {
    const size = l.size ?? 7;
    if (y > r.y - 12 && y < r.y + r.h + 12) shadowText(x, l.text, l.center ? r.x + r.w / 2 : r.x, y, l.color ?? U.creamDim, uiFont(size), l.center ? 'center' : 'left');
    y += size > 8 ? lineH + 4 : lineH;
  }
  x.restore();
  return y + offset - r.y; // total height
}
