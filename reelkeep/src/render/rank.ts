// Rütbe: how much a soldier has been strengthened, at a glance. Every Emdirme
// (a level, an İz step, a fused class) is one step; a chosen class crowns it.
// Shown as a coloured frame: a ring under the feet and a crest over the head
// in the castle, a frame round the portrait on the bench and in the info panel.

import type { UnitInstance } from '../core/types';
import { T } from '../i18n/index';

export interface Rank {
  name: string;
  /** frame colour, its light edge and its glow */
  color: string;
  light: string;
  glow: string;
  /** wings on the crest from this rank up */
  wings: number;
}

export const RANKS: Rank[] = [
  { name: '', color: '#6b6378', light: '#9a90a8', glow: '#000000', wings: 0 },
  { name: T('TUNÇ'), color: '#a8683a', light: '#e0a070', glow: '#c87a40', wings: 0 },
  { name: T('GÜMÜŞ'), color: '#a9b4c4', light: '#f0f6ff', glow: '#c8d8f0', wings: 0 },
  { name: T('ALTIN'), color: '#d9a52e', light: '#fff0a0', glow: '#ffc840', wings: 1 },
  { name: T('ZÜMRÜT'), color: '#2fb47a', light: '#a8ffd0', glow: '#40ffa0', wings: 1 },
  { name: T('ELMAS'), color: '#59a8f0', light: '#e0f4ff', glow: '#70c8ff', wings: 2 },
  { name: T('EFSANE'), color: '#e0503a', light: '#fff0a0', glow: '#ffb040', wings: 2 },
];

/** Strengthening steps taken: levels above 1, İz levels, a fused class. */
export function rankPoints(u: Pick<UnitInstance, 'lvl' | 'traits' | 'combo' | 'cls'>): number {
  return Math.max(0, (u.lvl ?? 1) - 1) + (u.traits ?? []).reduce((n, t) => n + t.lv, 0) + (u.combo ? 1 : 0);
}

/** 0 = plain, 1..5 = Tunç..Elmas by steps, 6 = Efsane (a class was chosen). */
export function rankOf(u: Pick<UnitInstance, 'lvl' | 'traits' | 'combo' | 'cls'>): number {
  if (u.cls) return 6;
  return Math.min(5, rankPoints(u));
}

/** Draw a rank frame round a square (portrait or bench slot) on a 2D canvas. */
export function rankFrame(x: CanvasRenderingContext2D, px: number, py: number, w: number, h: number, rank: number, time: number) {
  if (rank <= 0) return;
  const r = RANKS[rank]!;
  x.save();
  // outer glow
  x.shadowColor = r.glow; x.shadowBlur = 3 + rank * 1.2 + Math.sin(time * 3) * 1.2;
  x.lineWidth = rank >= 5 ? 2 : 1.5;
  x.strokeStyle = r.color;
  x.beginPath(); x.roundRect(px - 1, py - 1, w + 2, h + 2, 2.5); x.stroke();
  x.shadowBlur = 0;
  x.lineWidth = 0.7; x.strokeStyle = r.light;
  x.beginPath(); x.roundRect(px - 1, py - 1, w + 2, h + 2, 2.5); x.stroke();
  // corner studs, and a gem on top for the high ranks
  x.fillStyle = r.light;
  for (const [cx, cy] of [[px - 1, py - 1], [px + w + 1, py - 1], [px - 1, py + h + 1], [px + w + 1, py + h + 1]] as const) {
    x.beginPath(); x.moveTo(cx, cy - 1.6); x.lineTo(cx + 1.6, cy); x.lineTo(cx, cy + 1.6); x.lineTo(cx - 1.6, cy); x.closePath(); x.fill();
  }
  if (rank >= 3) {
    const gx = px + w / 2, gy = py - 1;
    x.fillStyle = r.color; x.strokeStyle = '#1a1018'; x.lineWidth = 0.6;
    x.beginPath(); x.moveTo(gx, gy - 3.4); x.lineTo(gx + 2.6, gy); x.lineTo(gx, gy + 2.2); x.lineTo(gx - 2.6, gy); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = r.light; x.fillRect(gx - 0.6, gy - 2, 1.2, 1.2);
  }
  // a moving glint along the frame for Elmas and Efsane
  if (rank >= 5) {
    const per = 2 * (w + h) + 8, d = ((time * 40) % per);
    let gx = px - 1, gy = py - 1;
    if (d < w + 2) gx += d; else if (d < w + h + 4) { gx += w + 2; gy += d - w - 2; } else if (d < 2 * w + h + 6) { gx += w + 2 - (d - w - h - 4); gy += h + 2; } else gy += h + 2 - (d - 2 * w - h - 6);
    x.fillStyle = '#ffffff'; x.globalAlpha = 0.9;
    x.beginPath(); x.arc(gx, gy, 1.1, 0, Math.PI * 2); x.fill();
  }
  x.restore();
}

/** The crest drawn over a soldier's head (and cached as a 3D sprite): a shield with the rank's colours. */
export function drawCrest(x: CanvasRenderingContext2D, cx: number, cy: number, s: number, rank: number) {
  const r = RANKS[rank]!;
  x.save();
  x.translate(cx, cy); x.scale(s / 32, s / 32);
  x.lineJoin = 'round';
  // wings
  for (let wi = 0; wi < r.wings; wi++) {
    for (const side of [-1, 1]) {
      x.save(); x.scale(side, 1);
      x.fillStyle = wi ? r.light : r.color; x.strokeStyle = '#1a1018'; x.lineWidth = 1.6;
      const o = wi * 3;
      x.beginPath(); x.moveTo(7, -4 + o); x.quadraticCurveTo(18 + o * 1.5, -12 + o, 22 + o, -2 + o); x.quadraticCurveTo(16 + o, 0 + o, 18 + o, 5 + o); x.quadraticCurveTo(12, 3 + o, 7, 5 + o); x.closePath();
      x.fill(); x.stroke();
      x.restore();
    }
  }
  // shield
  const shield = () => { x.beginPath(); x.moveTo(-10, -11); x.lineTo(10, -11); x.lineTo(10, 1); x.quadraticCurveTo(10, 9, 0, 13); x.quadraticCurveTo(-10, 9, -10, 1); x.closePath(); };
  shield(); x.fillStyle = '#1a1018'; x.fill();
  x.save(); x.scale(0.82, 0.82); shield();
  const g = x.createLinearGradient(0, -11, 0, 13); g.addColorStop(0, r.light); g.addColorStop(0.5, r.color); g.addColorStop(1, '#2a1a20');
  x.fillStyle = g; x.fill(); x.restore();
  // pips: one per step (1..5); Efsane gets a crown
  x.fillStyle = '#1a1018';
  if (rank === 6) {
    x.fillStyle = '#fff0a0'; x.strokeStyle = '#1a1018'; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(-6, 4); x.lineTo(-6, -4); x.lineTo(-3, 0); x.lineTo(0, -6); x.lineTo(3, 0); x.lineTo(6, -4); x.lineTo(6, 4); x.closePath(); x.fill(); x.stroke();
  } else {
    const n = Math.max(1, rank);
    for (let i = 0; i < n; i++) {
      const px = (i - (n - 1) / 2) * 3.6, py = 0;
      x.fillStyle = '#1a1018'; x.beginPath(); x.moveTo(px, py - 3.2); x.lineTo(px + 2, py); x.lineTo(px, py + 3.2); x.lineTo(px - 2, py); x.closePath(); x.fill();
      x.fillStyle = '#fff8e0'; x.beginPath(); x.moveTo(px, py - 2); x.lineTo(px + 1.1, py); x.lineTo(px, py + 2); x.lineTo(px - 1.1, py); x.closePath(); x.fill();
    }
  }
  x.restore();
}
