// Screen layout (480×270 logical pixels). Pure numbers, no drawing.
// Renderer and input both read positions from here so a click always lands
// on the thing that was drawn.

import type { Balance, Slot, ZoneId } from '../core/types';
import { T } from '../i18n/index';

export const W = 480;
export const H = 270;
export const GROUND_Y = 140;
export const SCENE_H = 160;

export interface Rect { x: number; y: number; w: number; h: number }

/** Battle-line x (game units) → screen x. */
export const toScreenX = (gx: number) => Math.round(8 + gx * 1.6);

/** The 6×5 Curse Storm grid inside the bottom-left panel. */
export const REEL = { x: 7, y: 172, cell: 15, gap: 1, cols: 6, rows: 5 };
export const INFO = { x: 108, y: 166, w: 66, h: 96 };
export const BENCH = { x: 180, y: 170, cols: 4, w: 36, h: 44 };
export const BTN_SPIN: Rect = { x: 336, y: 168, w: 100, h: 30 };
/** Succession screen: the symbols a dying ruler may carve into the heir's die. */
export const inheritRect = (j: number): Rect => ({ x: W / 2 + 34 + j * 30, y: 146, w: 26, h: 24 });
/** Kader Zarı: the ruler's die, thrown once a day. */
export const BTN_DIE: Rect = { x: 438, y: 168, w: 34, h: 30 };
/** Double-or-nothing plate: floats just above the reel after a paying spin. */
export const BTN_GAMBLE: Rect = { x: 6, y: 139, w: 96, h: 19 };
/** Hücum day: the three march orders, top centre of the scene. */
export const formationRect = (i: number): Rect => ({ x: W / 2 - 108 + i * 73, y: 36, w: 70, h: 12 });
export const BTN_NIGHT: Rect = { x: 336, y: 202, w: 136, h: 30 };
export const BTN_SPEED: Rect = { x: 336, y: 236, w: 44, h: 26 };
export const BTN_SELL: Rect = { x: 382, y: 236, w: 44, h: 26 };
export const BTN_FORGE: Rect = { x: 428, y: 236, w: 44, h: 26 };

// ---- Odd pairing: two cards in the middle of the scene
export const oddCardRect = (j: number): Rect => ({ x: W / 2 - 150 + j * 156, y: 50, w: 144, h: 104 });

// ---- Relic choice cards and owned-relic icons
/** Hazine Sandığı: the three reward cards under the chest, and the reroll button. */
export const treasureCardRect = (j: number): Rect => ({ x: 70 + j * 116, y: 96, w: 108, h: 60 });
export const BTN_TREASURE_REROLL: Rect = { x: W / 2 + 48, y: 70, w: 112, h: 15 };
/** Kuşatma senaryosu: two tall cards side by side, and the chip under the night title. */
export const scenarioCardRect = (j: number): Rect => ({ x: W / 2 - 150 + j * 154, y: 40, w: 146, h: 116 });
/** hover area of the night title ribbon, which also names the running scenario */
export const SCENARIO_CHIP: Rect = { x: W / 2 - 90, y: 1, w: 180, h: 16 };
export const relicCardRect = (j: number): Rect => ({ x: 22 + j * 148, y: 40, w: 140, h: 112 });
/** Owned relics: a row under the edict ribbon, top right (fills right to left, 8 per row). */
/** Village chip (top right, under the relic rows) and its mend button (under the building icons). */
/** Village chip: top left under the night preview, clear of the tower's defenders on the right. */
export const villageRect = (_relics: number): Rect => ({ x: 4, y: 64, w: 96, h: 12 });
export const repairRect = (relics: number, _buildings: number): Rect => ({ x: 104, y: villageRect(relics).y, w: 70, h: 12 });
export const relicIconRect = (i: number): Rect => ({ x: W - 20 - (i % 8) * 13, y: 20 + Math.floor(i / 8) * 13, w: 12, h: 12 });

// ---- Blacksmith overlay (covers the scene during the day)
export const FORGE_PANEL: Rect = { x: 6, y: 18, w: 468, h: 140 };

export const FORGE_POOL_CELLS = 18;
/** Pool cell i (0..17, content.symbols order) and its two buttons. */
export function forgePoolRects(i: number) {
  const x = 12 + (i % 6) * 50, y = 38 + Math.floor(i / 6) * 40;
  return {
    cell: { x, y, w: 48, h: 37 },
    remove: { x: x + 2, y: y + 22, w: 21, h: 12 },
    gild: { x: x + 25, y: y + 22, w: 21, h: 12 },
  };
}

/** Synergy chip i in the HUD list (left edge, under tonight's raiders). */
export function synergyRect(i: number): Rect {
  // under the village chip and its row of buildings
  return { x: 4, y: 90 + i * 10, w: 62, h: 9 };
}

/** Pazar tabs: gear for the army, or the reel's symbols. */
export const SHOP_TABS = { items: { x: 296, y: 21, w: 56, h: 13 }, reel: { x: 355, y: 21, w: 56, h: 13 }, kor: { x: 414, y: 21, w: 56, h: 13 } } as const;

/** Kor stall: gear card j, its buy and sell buttons. */
export function gearCardRect(j: number) {
  const x = 12 + j * 92, y = 40;
  return { card: { x, y, w: 88, h: 100 }, buy: { x: x + 6, y: y + 82, w: 46, h: 14 }, sell: { x: x + 55, y: y + 82, w: 28, h: 14 } };
}

/** Relic choice: reroll it for one Kor. */
export const BTN_KOR_REROLL: Rect = { x: 376, y: 21, w: 98, h: 13 };

/** Item card j on the Pazar stall and its buy button. */
export function itemCardRect(j: number) {
  const x = 12 + j * 115, y = 40;
  return { card: { x, y, w: 110, h: 96 }, buy: { x: x + 20, y: y + 76, w: 70, h: 15 } };
}

export const BTN_REROLL: Rect = { x: 372, y: 140, w: 96, h: 14 };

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
  const step = SLOT_STEP[slot];
  return Array.from({ length: n }, (_, i) => ({ x: zone.x + i * step, y: zone.y, w: UNIT_W, h: UNIT_H }));
}

/** Distance between neighbouring slots: wide enough that 3D puppets don't merge into one. */
const SLOT_STEP: Record<ZoneId, number> = { wall: 17, gate: 19, courtyard: 21, tower: 16 };

/** Top-left of each zone's first slot on screen. */
export const ZONE_ANCHORS: Record<ZoneId, { x: number; y: number; label: string }> = {
  wall: { x: 252, y: 48, label: T('SUR') },
  gate: { x: 290, y: GROUND_Y - UNIT_H, label: T('KAPI') },
  courtyard: { x: 356, y: GROUND_Y - UNIT_H, label: T('AVLU') },
  tower: { x: 438, y: 37, label: T('KULE') }, // on the keep tower's roof (feet at y 57)
};

export const inRect = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/** Dürtme: which reel column a point is on (the peek row above the grid included), or -1. */
export function nudgeColAt(px: number, py: number): number {
  const pitch = REEL.cell + REEL.gap;
  if (py < REEL.y - 11 || py > REEL.y + REEL.rows * pitch || px < REEL.x || px >= REEL.x + REEL.cols * pitch) return -1;
  return Math.min(REEL.cols - 1, Math.floor((px - REEL.x) / pitch));
}

export function reelCellRect(i: number): Rect {
  const c = i % REEL.cols, r = Math.floor(i / REEL.cols);
  return { x: REEL.x + c * (REEL.cell + REEL.gap), y: REEL.y + r * (REEL.cell + REEL.gap), w: REEL.cell, h: REEL.cell };
}

/** victory screen: continue into endless mode */
export const BTN_ENDLESS: Rect = { x: W / 2 - 166, y: 218, w: 158, h: 18 };
/** end screen: the one centred way on (defeat, demo) and its place beside the endless button */
export const BTN_END: Rect = { x: W / 2 - 80, y: 218, w: 160, h: 18 };
export const BTN_END_RIGHT: Rect = { x: W / 2 + 8, y: 218, w: 158, h: 18 };
/** end screen of a seeded run: copy the result as text */
export const BTN_SHARE: Rect = { x: W / 2 + 92, y: 191, w: 58, h: 14 };

// ---------- title screen (Hanedan) ----------
// Left: logo + vertical menu. Right: the dynasty panel with the relic vault.
export const TITLE_PANEL: Rect = { x: 226, y: 88, w: 246, h: 166 };
export const VAULT_COLS = 18;
export const VAULT_SLOT = 13;
export function vaultRect(i: number, _count: number): Rect {
  const x0 = TITLE_PANEL.x + Math.round((TITLE_PANEL.w - VAULT_COLS * VAULT_SLOT) / 2);
  return { x: x0 + (i % VAULT_COLS) * VAULT_SLOT, y: TITLE_PANEL.y + 66 + Math.floor(i / VAULT_COLS) * VAULT_SLOT, w: 12, h: 12 };
}
/** The pact's five chains on the dynasty panel (click: toggle the final run). */
export const PACT_ROW: Rect = { x: 226 + 123 - 70, y: 88 + 36, w: 140, h: 11 };
/** The six rulers standing at the foot of the title parchment. */
export function rulerRect(i: number): Rect {
  return { x: 12 + i * 32, y: 224, w: 28, h: 42 };
}
/** Six entries (with "resume") sit a little tighter so the last one stays clear of the rulers. */
const TITLE_ITEM = (k: number, tight: boolean): Rect => ({ x: 22, y: tight ? 106 + k * 19 : 112 + k * 22, w: 168, h: 18 });
/** Menu entries top to bottom; "resume" only exists when there is a saved run. */
export function titleMenu(canResume: boolean) {
  const o = canResume ? 1 : 0;
  return {
    resume: canResume ? TITLE_ITEM(0, true) : null,
    start: TITLE_ITEM(o, canResume),
    difficulty: TITLE_ITEM(o + 1, canResume),
    unlock: TITLE_ITEM(o + 2, canResume),
    treasury: TITLE_ITEM(o + 3, canResume),
    howto: TITLE_ITEM(o + 4, canResume),
  };
}

// ---------- pause menu ----------
export const BTN_PAUSE: Rect = { x: W - 16, y: 2, w: 14, h: 14 };
export const PAUSE_ITEMS = ['resume', 'settings', 'speed', 'quality', 'language', 'title', 'abandon'] as const;
export type PauseItem = (typeof PAUSE_ITEMS)[number];
export const pauseRect = (i: number): Rect => ({ x: 22, y: 80 + i * 22, w: 176, h: 19 });
/** Language chip in the title screen's top-right corner. */
export const TITLE_LANG: Rect = { x: W - 74, y: 4, w: 70, h: 14 };
/** Small chips along the top of the title screen that open the extra pages. */
export const TITLE_EXTRAS = ['settings', 'credits', 'chronicle', 'history', 'achievements', 'daily', 'custom'] as const;
export type TitleExtra = (typeof TITLE_EXTRAS)[number];
export function titleExtraRect(i: number): Rect {
  if (i < 2) return { x: W - 74 - 62 * (i + 1), y: 4, w: 58, h: 14 };
  if (i === 6) return { x: W - 74 - 62 * 3, y: 4, w: 58, h: 14 };
  return { x: 226 + (i - 2) * 62, y: 21, w: 58, h: 14 };
}

// ---------- night preview (top left: enemies come from the left) ----------
export function previewRect(i: number, _n: number): Rect {
  return { x: 8 + i * 30, y: 44, w: 28, h: 16 };
}

// ---------- scene zoom ----------
// As the nights go on the camera pulls back, revealing the village the king protects.
// The 3D camera widens its field of view and the 2D scene layer (slots, bars, effects)
// scales by the same factor about ZOOM_C, so the two stay aligned. HUD and panel don't scale.

/** Current scene scale (1 = layout scale, < 1 = zoomed out). */
export const sceneZoom = { s: 1 };
/** Point that stays fixed while zooming: centre of the ground line. */
export const ZOOM_C = { x: W / 2, y: GROUND_Y };
/** How far the camera has pulled back by a given night. */
export const zoomForNight = (night: number) => Math.max(0.78, 1 - 0.016 * (Math.max(1, night) - 1));
/** Screen point → layout (unzoomed) scene point; panel points pass through unchanged. */
export function toSceneSpace(px: number, py: number): { x: number; y: number } {
  if (py >= SCENE_H) return { x: px, y: py };
  const s = sceneZoom.s;
  return { x: ZOOM_C.x + (px - ZOOM_C.x) / s, y: ZOOM_C.y + (py - ZOOM_C.y) / s };
}
/** Layout scene point → screen point. */
export function fromSceneSpace(px: number, py: number): { x: number; y: number } {
  const s = sceneZoom.s;
  return { x: ZOOM_C.x + (px - ZOOM_C.x) * s, y: ZOOM_C.y + (py - ZOOM_C.y) * s };
}

// Emdirme prompt: unit → unit, two ways to give one up plus "just select"
export const ABSORB_PANEL: Rect = { x: W / 2 - 166, y: 36, w: 332, h: 96 };
export const absorbBtnRect = (k: number): Rect => ({ x: W / 2 - 158 + k * 80, y: 108, w: 76, h: 18 });
/** "Emdir" button over the selected unit's plate (or key E): then click the unit to give up */
export const BTN_ABSORB: Rect = { x: 140, y: 93, w: 60, h: 14 };
/** Edict ribbon (top right): by day a click changes the edict for gold */
export const EDICT_RIBBON: Rect = { x: W - 140, y: 1, w: 120, h: 16 };
