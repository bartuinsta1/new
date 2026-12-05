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
export const BTN_SPEED: Rect = { x: 336, y: 236, w: 44, h: 26 };
export const BTN_SELL: Rect = { x: 382, y: 236, w: 44, h: 26 };
export const BTN_FORGE: Rect = { x: 428, y: 236, w: 44, h: 26 };

// ---- Relic choice cards and owned-relic icons
export const relicCardRect = (j: number): Rect => ({ x: 22 + j * 148, y: 34, w: 140, h: 116 });
export const relicIconRect = (i: number): Rect => ({ x: 244 + (i % 8) * 11, y: 4 + Math.floor(i / 8) * 13, w: 10, h: 10 });

// ---- Blacksmith overlay (covers the scene during the day)
export const FORGE_PANEL: Rect = { x: 6, y: 18, w: 468, h: 140 };

export const FORGE_POOL_CELLS = 12;
/** Pool cell i (0..11, content.symbols order) and its two buttons. */
export function forgePoolRects(i: number) {
  const x = 12 + (i % 4) * 76, y = 38 + Math.floor(i / 4) * 40;
  return {
    cell: { x, y, w: 73, h: 37 },
    remove: { x: x + 37, y: y + 3, w: 34, h: 14 },
    gild: { x: x + 37, y: y + 20, w: 34, h: 14 },
  };
}

/** Offer card j and its buy button. */
export function forgeOfferRects(j: number) {
  const x = 318, y = 40 + j * 38;
  return { card: { x, y, w: 150, h: 34 }, buy: { x: x + 104, y: y + 9, w: 42, h: 16 } };
}

const UNIT_W = 14;
const UNIT_H = 20;

/** Clickable rects for each zone slot, in index order. `capacity` includes relic bonuses (Game.slotCapacity). */
export function slotRects(slot: Slot, b: Balance, capacity?: number): Rect[] {
  if (slot === 'bench') {
    return Array.from({ length: b.benchSize }, (_, i) => ({
      x: BENCH.x + (i % BENCH.cols) * BENCH.w,
      y: BENCH.y + Math.floor(i / BENCH.cols) * BENCH.h,
      w: BENCH.w - 2,
      h: BENCH.h - 2,
    }));
  }
  const n = capacity ?? b.zoneCapacity[slot];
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

/** victory screen: continue into endless mode */
export const BTN_ENDLESS: Rect = { x: W / 2 - 60, y: 160, w: 120, h: 20 };

// ---------- title screen (Hanedan) ----------
export const VAULT_SLOT = 24;
export function vaultRect(i: number, count: number): Rect {
  const x0 = Math.round((W - count * VAULT_SLOT) / 2);
  return { x: x0 + i * VAULT_SLOT + 2, y: 126, w: 20, h: 20 };
}
export const BTN_UNLOCK: Rect = { x: 36, y: 184, w: 128, h: 20 };
export const BTN_TREASURY: Rect = { x: 176, y: 184, w: 128, h: 20 };
export const BTN_START: Rect = { x: 316, y: 184, w: 128, h: 20 };
export const BTN_RESUME: Rect = { x: 316, y: 210, w: 128, h: 20 };
export const BTN_DIFFICULTY: Rect = { x: 36, y: 210, w: 128, h: 20 };

// ---------- pause menu ----------
export const BTN_PAUSE: Rect = { x: W - 126, y: 2, w: 13, h: 12 };
export const PAUSE_ITEMS = ['resume', 'volume', 'speed', 'title', 'abandon'] as const;
export type PauseItem = (typeof PAUSE_ITEMS)[number];
export const pauseRect = (i: number): Rect => ({ x: W / 2 - 75, y: 78 + i * 26, w: 150, h: 20 });

// ---------- night preview (top left: enemies come from the left) ----------
export function previewRect(i: number, _n: number): Rect {
  return { x: 40 + i * 30, y: 19, w: 28, h: 14 };
}
