// Language drop-down: opened from the title chip or the pause menu's "Dil" row. Picking a
// language saves it and reloads (content tables are translated when their modules load).

import { LANGS, lang, type Lang } from '../i18n/index';
import { H, inRect, pauseRect, TITLE_LANG, W, type Rect } from './layout';
import { shadowText, U, uiFont } from './ui';

export type LangMenuAt = 'title' | 'pause';
const ROW = 15, MW = 92;

function origin(at: LangMenuAt): { x: number; y: number } {
  if (at === 'title') return { x: TITLE_LANG.x + TITLE_LANG.w - MW, y: TITLE_LANG.y + TITLE_LANG.h + 2 };
  const r = pauseRect(4);
  return { x: r.x + r.w + 6, y: Math.min(H - 8 - LANGS.length * ROW - 6, r.y - 2 * ROW) };
}

export function langMenuRect(at: LangMenuAt): Rect {
  const o = origin(at);
  return { x: Math.min(o.x, W - MW - 4), y: o.y, w: MW, h: LANGS.length * ROW + 6 };
}

export function langItemRect(at: LangMenuAt, i: number): Rect {
  const m = langMenuRect(at);
  return { x: m.x + 3, y: m.y + 3 + i * ROW, w: m.w - 6, h: ROW - 1 };
}

/** The language under the point, or null. */
export function langAt(at: LangMenuAt, px: number, py: number): Lang | null {
  const i = LANGS.findIndex((_, k) => inRect(langItemRect(at, k), px, py));
  return i >= 0 ? LANGS[i]!.id : null;
}

export function drawLangMenu(x: CanvasRenderingContext2D, at: LangMenuAt, hx: number, hy: number) {
  const m = langMenuRect(at);
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 8;
  x.fillStyle = 'rgba(14,10,16,0.95)';
  x.beginPath(); x.roundRect(m.x, m.y, m.w, m.h, 4); x.fill();
  x.shadowBlur = 0;
  x.strokeStyle = U.gold; x.lineWidth = 1;
  x.beginPath(); x.roundRect(m.x + 0.5, m.y + 0.5, m.w - 1, m.h - 1, 4); x.stroke();
  LANGS.forEach((l, i) => {
    const r = langItemRect(at, i), hov = inRect(r, hx, hy), cur = l.id === lang;
    if (hov || cur) {
      x.fillStyle = hov ? 'rgba(120,60,40,0.75)' : 'rgba(233,215,180,0.12)';
      x.beginPath(); x.roundRect(r.x, r.y, r.w, r.h, 2); x.fill();
    }
    shadowText(x, cur ? '◆' : '◇', r.x + 7, r.y + 10, cur ? U.gold : U.creamDim, uiFont(7), 'center');
    shadowText(x, l.name, r.x + 15, r.y + 10, hov || cur ? U.gold : U.cream, uiFont(8, cur ? 800 : 600));
  });
  x.restore();
}
