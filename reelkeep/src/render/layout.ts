// Screen layout (480×270 logical pixels). Pure numbers, no drawing.
// Renderer and input both read positions from here so a click always lands
// on the thing that was drawn.

import type { Balance, Slot, ZoneId } from '../core/types';

export const W = 480;
export const H = 270;
export const GROUND_Y = 140;
export const SCENE_H = 160;

export interface Rect { x: number; y: number; w: number; h: number }

/** Battle-line x (game units) → screen x. */
export const toScreenX = (gx: number) => Math.round(8 + gx * 1.6);

export const REEL = { x: 8, y: 166, cell: 30, gap: 2 };
export const INFO = { x: 108, y: 166, w: 66, h: 96 };
export const BENCH = { x: 180, y: 170, cols: 4, w: 36, h: 44 };
export const BTN_SPIN: Rect = { x: 336, y: 168, w: 136, h: 30 };
export const BTN_NIGHT: Rect = { x: 336, y: 202, w: 136, h: 30 };
export const BTN_SPEED: Rect = { x: 336, y: 236, w: 66, h: 26 };
export const BTN_SELL: Rect = { x: 406, y: 236, w: 66, h: 26 };

const UNIT_W = 14;
const UNIT_H = 20;

/** Clickable rects for each zone slot, in index order. */
export function slotRects(slot: Slot, b: Balance): Rect[] {
  if (slot === 'bench') {
    return Array.from({ length: b.benchSize }, (_, i) => ({
      x: BENCH.x + (i % BENCH.cols) * BENCH.w,
      y: BENCH.y + Math.floor(i / BENCH.cols) * BENCH.h,
      w: BENCH.w - 2,
      h: BENCH.h - 2,
    }));
  }
  const n = b.zoneCapacity[slot];
  const zone = ZONE_ANCHORS[slot];
  return Array.from({ length: n }, (_, i) => ({ x: zone.x + i * (UNIT_W + 2), y: zone.y, w: UNIT_W, h: UNIT_H }));
}

/** Top-left of each zone's first slot on screen. */
export const ZONE_ANCHORS: Record<ZoneId, { x: number; y: number; label: string }> = {
  wall: { x: 252, y: 48, label: 'SUR' },
  gate: { x: 290, y: GROUND_Y - UNIT_H, label: 'KAPI' },
  courtyard: { x: 352, y: GROUND_Y - UNIT_H, label: 'AVLU' },
  tower: { x: 420, y: 22, label: 'KULE' },
};

export const inRect = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

export function reelCellRect(i: number): Rect {
  const c = i % 3, r = Math.floor(i / 3);
  return { x: REEL.x + c * (REEL.cell + REEL.gap), y: REEL.y + r * (REEL.cell + REEL.gap), w: REEL.cell, h: REEL.cell };
}
