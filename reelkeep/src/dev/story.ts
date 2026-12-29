// Dev page (npm run dev → /story.html?lang=en|tr): the 40-second story trailer, drawn as a
// storybook on parchment with the game's own ink-and-wash portraits as paper cut-outs.
// window.__draw(t) paints the frame at t seconds; scripts/trailer/story-record.cjs films it.
import '@fontsource/grenze/latin-600.css';
import '@fontsource/grenze/latin-ext-600.css';
import '@fontsource/grenze/latin-800.css';
import '@fontsource/grenze/latin-ext-800.css';
import { icon, INK, portrait } from '../render/art';
import { glyph } from '../render/glyphs';

const W = 1920, H = 1080;
const params = new URLSearchParams(location.search);
/** ?cut=long: the 78-second story trailer that tells the whole bargain; default is the 40-second cut. */
const LONG = params.get('cut') === 'long';
export const LENGTH = LONG ? 78 : 40;
const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en';
const subsOn = new URLSearchParams(location.search).get('subs') !== '0';

const cv = document.getElementById('c') as HTMLCanvasElement;
cv.width = W; cv.height = H;
const ctx = cv.getContext('2d')!;

// ---------------------------------------------------------------- palette
const C = {
  paper: '#ecdcb8', paperDim: '#d8c39a', paperDark: '#b89d70',
  ink: INK, inkSoft: 'rgba(26,18,22,0.85)',
  red: '#a8262f', redS: '#6e1a22', wine: '#7a2236', gold: '#d9a73e', goldHi: '#f4d27a',
  stone: '#a59a9c', stoneS: '#776c72', moss: '#7d8c52', mossS: '#56633a', wood: '#8a5f3a', woodS: '#5c3e25',
  night: '#2a1e34', smoke: 'rgba(60,46,48,0.22)',
};

// ---------------------------------------------------------------- narration (EN / TR)
interface Line { a: number; b: number; en: string; tr: string }
const LINES_SHORT: Line[] = [
  { a: 0.5, b: 6.2, en: 'Long ago, the realm was dying. Raiders burned every village… and no army came.', tr: 'Çok eskiden krallık can çekişiyordu. Yağmacılar her köyü yaktı… ve hiçbir ordu gelmedi.' },
  { a: 6.9, b: 12.8, en: 'So the first king went down into the dark… and struck a bargain with the Wheel.', tr: 'Bunun üzerine ilk kral karanlığa indi… ve Çark’la bir pazarlık yaptı.' },
  { a: 13.4, b: 19.3, en: 'The Wheel gave him soldiers. In return, every king after him would belong to it.', tr: 'Çark ona asker verdi. Karşılığında ondan sonraki her kral Çark’a ait olacaktı.' },
  { a: 19.9, b: 26.0, en: 'Now they come every night. Raiders. Plague. The Black Knight. All of them… the Lord’s tests.', tr: 'Artık her gece geliyorlar. Yağmacılar. Veba. Kara Şövalye. Hepsi… Efendi’nin sınavı.' },
  { a: 26.8, b: 32.6, en: 'Kings fall. The die passes from heir to heir… and so does the debt.', tr: 'Krallar düşer. Zar varisten varise geçer… borç da öyle.' },
  { a: 33.2, b: 37.0, en: 'Five chains bind your bloodline. Break them.', tr: 'Beş zincir soyunu bağlıyor. Kır onları.' },
  { a: 37.7, b: 39.8, en: 'Reelkeep.', tr: 'Reelkeep.' },
];

const LINES_LONG: Line[] = [
  { a: 0.5, b: 6.9, en: 'Long ago, the realm was dying. Raiders burned every village… and no army came.', tr: 'Çok eskiden krallık can çekişiyordu. Yağmacılar her köyü yaktı… ve hiçbir ordu gelmedi.' },
  { a: 7.8, b: 14.1, en: 'As his castle burned, the founding king went down into the dark… and knelt before the Wheel.', tr: 'Kalesi yanarken kurucu kral karanlığa indi… ve Çark’ın önünde diz çöktü.' },
  { a: 15.0, b: 18.0, en: 'The Lord of the Wheel offered a bargain.', tr: 'Çarkın Efendisi bir pazarlık sundu.' },
  { a: 18.4, b: 22.2, en: '“Your kingdom shall live. But from now on… the crown passes by the die.”', tr: '“Krallığın yaşasın. Ama bundan böyle… taç zarla geçecek.”' },
  { a: 23.0, b: 30.0, en: 'The Wheel gave him soldiers. Every day it turns… and the castle fills.', tr: 'Çark ona asker verdi. Her gün döner… ve kale dolar.' },
  { a: 31.0, b: 37.3, en: 'But the debt is collected every night. Raiders. Wolves. Ghosts.', tr: 'Ama borç her gece tahsil edilir. Yağmacılar. Kurtlar. Hayaletler.' },
  { a: 38.2, b: 45.0, en: 'And at the end of every act, the Lord sends one of his champions.', tr: 'Ve her perdenin sonunda Efendi şampiyonlarından birini yollar.' },
  { a: 45.8, b: 52.1, en: 'Kings fall. The die does not. It passes from heir to heir… and the debt with it.', tr: 'Krallar düşer, zar düşmez. Varisten varise geçer… borçla birlikte.' },
  { a: 53.0, b: 60.0, en: 'Six houses. Six heirs. Each one rolls a new hand… a new army, a new chance.', tr: 'Altı hane. Altı varis. Her biri yeni bir el atar… yeni bir ordu, yeni bir şans.' },
  { a: 60.8, b: 67.1, en: 'Five chains bind your bloodline. Break them, one by one…', tr: 'Beş zincir soyunu bağlıyor. Kır onları, birer birer…' },
  { a: 68.0, b: 72.8, en: '…and face the Lord of the Wheel himself.', tr: '…ve Çarkın Efendisi’nin karşısına çık.' },
  { a: 73.6, b: 77.6, en: 'Reelkeep.', tr: 'Reelkeep.' },
];
export const LINES = LONG ? LINES_LONG : LINES_SHORT;

// scene boundaries (seconds); a short ink-blot wipe joins them
const CUTS = LONG ? [0, 7.4, 14.6, 22.6, 30.6, 37.8, 45.4, 52.6, 60.4, 67.6, 73.2, LENGTH] : [0, 6.6, 13.2, 19.8, 26.6, 33.0, 37.4, LENGTH];
const WIPE = 0.7;

// ---------------------------------------------------------------- helpers
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;
const back = (t: number) => { t = clamp(t); const s = 1.9; return 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2; };
const prog = (u: number, a: number, b: number) => clamp((u - a) / (b - a));
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash(n: number) { const r = rng(n * 7919 + 13); return r(); }

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!];
}

// "boiling" ink: line jitter changes ten times a second, like a hand-drawn animation
let boil = 0;
type Pt = [number, number];
function wobPath(x: CanvasRenderingContext2D, pts: Pt[], closed = true, amp = 2.2, step = 26) {
  x.beginPath();
  const n = pts.length;
  let k = 0;
  const seg = closed ? n : n - 1;
  for (let i = 0; i < seg; i++) {
    const [ax, ay] = pts[i]!, [bx, by] = pts[(i + 1) % n]!;
    const len = Math.hypot(bx - ax, by - ay);
    const m = Math.max(1, Math.round(len / step));
    for (let j = 0; j < m; j++) {
      const t = j / m;
      const jx = (hash(boil * 977 + k * 31 + 1) - 0.5) * amp * 2, jy = (hash(boil * 977 + k * 31 + 2) - 0.5) * amp * 2;
      k++;
      const px = ax + (bx - ax) * t + jx, py = ay + (by - ay) * t + jy;
      if (i === 0 && j === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
  }
  if (closed) x.closePath(); else x.lineTo(pts[n - 1]![0], pts[n - 1]![1]);
}
function inkShape(x: CanvasRenderingContext2D, pts: Pt[], fill: string | null, lw = 6, amp = 2.2) {
  wobPath(x, pts, true, amp);
  if (fill) { x.fillStyle = fill; x.fill(); }
  if (lw > 0) { x.strokeStyle = C.ink; x.lineWidth = lw; x.lineJoin = 'round'; x.lineCap = 'round'; x.stroke(); }
}
function inkLine(x: CanvasRenderingContext2D, pts: Pt[], lw = 5, color: string = C.ink, amp = 1.6) {
  wobPath(x, pts, false, amp, 18);
  x.strokeStyle = color; x.lineWidth = lw; x.lineJoin = 'round'; x.lineCap = 'round'; x.stroke();
}
function inkCircle(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string | null, lw = 6, amp = 2) {
  const pts: Pt[] = [];
  const n = Math.max(12, Math.round(r / 7));
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  inkShape(x, pts, fill, lw, amp);
}

// ---------------------------------------------------------------- paper
const PAPER = (() => {
  const [c, x] = canvas(W, H);
  x.fillStyle = C.paper; x.fillRect(0, 0, W, H);
  const r = rng(42);
  // stains
  for (let i = 0; i < 26; i++) {
    const px = r() * W, py = r() * H, rad = 60 + r() * 320;
    const g = x.createRadialGradient(px, py, rad * 0.2, px, py, rad);
    const a = 0.04 + r() * 0.07;
    g.addColorStop(0, `rgba(150,110,60,${a})`); g.addColorStop(0.8, `rgba(150,110,60,${a * 0.5})`); g.addColorStop(1, 'rgba(150,110,60,0)');
    x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  // fibre noise
  const id = x.getImageData(0, 0, W, H); const d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 18; d[i] = d[i]! + n; d[i + 1] = d[i + 1]! + n; d[i + 2] = d[i + 2]! + n * 0.8; }
  x.putImageData(id, 0, 0);
  // edge burn
  const v = x.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 1.05);
  v.addColorStop(0, 'rgba(90,55,25,0)'); v.addColorStop(1, 'rgba(90,55,25,0.55)');
  x.fillStyle = v; x.fillRect(0, 0, W, H);
  // a faint fold
  x.strokeStyle = 'rgba(120,85,45,0.10)'; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2 + 4, 0); x.lineTo(W / 2 - 6, H); x.stroke();
  return c;
})();

/** Our own frame: a double ink rule, dice in the corners, a crown and two wheels at the top. */
function border(x: CanvasRenderingContext2D) {
  const m = 34;
  x.save();
  x.strokeStyle = 'rgba(26,18,22,0.85)';
  x.lineWidth = 4; x.strokeRect(m, m, W - 2 * m, H - 2 * m);
  x.lineWidth = 1.6; x.strokeRect(m + 10, m + 10, W - 2 * m - 20, H - 2 * m - 20);
  for (const [cx, cy] of [[m, m], [W - m, m], [m, H - m], [W - m, H - m]] as Pt[]) {
    x.fillStyle = C.paper; x.fillRect(cx - 24, cy - 24, 48, 48);
    glyph(x, 'die', cx, cy, 34, C.red, C.ink);
  }
  // top centre: crown between two little wheels
  x.fillStyle = C.paper; x.fillRect(W / 2 - 120, m - 22, 240, 44);
  const cr = icon('sym.crown'); if (cr) x.drawImage(cr, W / 2 - 26, m - 26, 52, 52);
  for (const s of [-1, 1]) wheelGlyph(x, W / 2 + s * 82, m, 15, 0);
  x.restore();
}
function wheelGlyph(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number) {
  x.save(); x.translate(cx, cy); x.rotate(rot);
  x.strokeStyle = C.red; x.lineWidth = 3;
  x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.stroke();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); x.stroke(); }
  x.restore();
}

// ---------------------------------------------------------------- cut-out characters
const silCache = new Map<string, HTMLCanvasElement>();
function silhouette(key: string) {
  let s = silCache.get(key);
  if (s) return s;
  const p = portrait(key);
  const [c, x] = canvas(p.width, p.height);
  x.drawImage(p, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#2b1a16'; x.fillRect(0, 0, c.width, c.height);
  silCache.set(key, c); s = c; return s;
}
/** Portraits leave room round the figure; this makes h roughly the figure's drawn height. */
const CS = 1.55;
interface CharOpt { flip?: boolean; rot?: number; alpha?: number; bob?: number; t?: number; filter?: string; pop?: number; walk?: number }
/** A paper puppet standing at (cx, by): feet on by, h px tall, with a cut-out shadow. */
function char(x: CanvasRenderingContext2D, key: string, cx: number, by: number, h: number, o: CharOpt = {}) {
  const p = portrait(key);
  const s = (h * CS) / p.height;
  const pop = o.pop === undefined ? 1 : back(o.pop);
  if (pop <= 0.001 || (o.alpha ?? 1) <= 0.001) return;
  const t = o.t ?? 0;
  const walk = o.walk ?? 0;
  const hop = walk ? Math.abs(Math.sin(t * 9 + cx * 0.01)) * 14 * walk : 0;
  const sway = walk ? Math.sin(t * 9 + cx * 0.01) * 0.06 * walk : Math.sin(t * 1.7 + cx * 0.013) * 0.015 * (o.bob ?? 1);
  x.save();
  x.globalAlpha = o.alpha ?? 1;
  x.translate(cx, by - hop);
  x.rotate((o.rot ?? 0) + sway);
  x.scale((o.flip ? -1 : 1) * s * pop, s * pop);
  const fy = -p.height * (28 / 30); // feet sit 2 units above the canvas bottom
  // shadow of the cut-out, a little down-right
  x.save(); x.globalAlpha *= 0.28; x.drawImage(silhouette(key), -p.width / 2 + 7 / s, fy + 7 / s); x.restore();
  if (o.filter) x.filter = o.filter;
  x.drawImage(p, -p.width / 2, fy);
  x.restore();
}
function iconAt(x: CanvasRenderingContext2D, key: string, cx: number, cy: number, size: number, rot = 0, alpha = 1) {
  const ic = icon(key); if (!ic) return;
  x.save(); x.globalAlpha = alpha; x.translate(cx, cy); x.rotate(rot); x.drawImage(ic, -size / 2, -size / 2, size, size); x.restore();
}

// ---------------------------------------------------------------- props
function hills(x: CanvasRenderingContext2D, y: number, col: string, seed: number, amp = 40) {
  const r = rng(seed); const pts: Pt[] = [[-20, H + 20]];
  for (let px = -20; px <= W + 40; px += 120) pts.push([px, y - Math.sin(px * 0.004 + seed) * amp - r() * 18]);
  pts.push([W + 40, H + 20]);
  inkShape(x, pts, col, 5, 2);
}
function house(x: CanvasRenderingContext2D, cx: number, by: number, s: number, burnt = 0) {
  const w = 120 * s, h = 90 * s;
  inkShape(x, [[cx - w / 2, by], [cx - w / 2, by - h], [cx + w / 2, by - h], [cx + w / 2, by]], burnt > 0.6 ? '#8d7a66' : '#d9c29a', 5);
  inkShape(x, [[cx - w / 2 - 14 * s, by - h], [cx, by - h - 70 * s], [cx + w / 2 + 14 * s, by - h]], burnt > 0.6 ? '#4a3430' : C.red, 5);
  inkShape(x, [[cx - 14 * s, by], [cx - 14 * s, by - 44 * s], [cx + 14 * s, by - 44 * s], [cx + 14 * s, by]], C.woodS, 4);
  const lit = burnt > 0 ? '#f2a03a' : '#f4d27a';
  inkShape(x, [[cx + 24 * s, by - 50 * s], [cx + 24 * s, by - 72 * s], [cx + 44 * s, by - 72 * s], [cx + 44 * s, by - 50 * s]], lit, 3);
}
function flame(x: CanvasRenderingContext2D, cx: number, by: number, s: number, t: number, k: number) {
  if (k <= 0) return;
  const layers: [string, number][] = [[C.red, 1], ['#e2672c', 0.72], [C.goldHi, 0.42]];
  layers.forEach(([col, f], i) => {
    const hh = 150 * s * f * k * (1 + Math.sin(t * 13 + i * 2 + cx) * 0.1);
    const ww = 60 * s * f * k;
    const lean = Math.sin(t * 5 + cx * 0.1) * 12 * s;
    inkShape(x, [[cx - ww, by], [cx - ww * 0.8, by - hh * 0.45], [cx + lean, by - hh], [cx + ww * 0.8, by - hh * 0.5], [cx + ww, by]], col, i === 0 ? 4 : 0, 3);
  });
}
function smoke(x: CanvasRenderingContext2D, cx: number, by: number, t: number, k: number) {
  if (k <= 0) return;
  for (let i = 0; i < 7; i++) {
    const u = (t * 0.35 + i / 7) % 1;
    const r = (30 + u * 90) * k;
    x.fillStyle = `rgba(55,42,44,${0.22 * (1 - u) * k})`;
    x.beginPath(); x.arc(cx + Math.sin(u * 5 + i) * 30 + u * 80, by - 120 - u * 420, r, 0, Math.PI * 2); x.fill();
  }
}
function castle(x: CanvasRenderingContext2D, cx: number, by: number, s: number) {
  const tower = (tx: number, w: number, h: number) => {
    inkShape(x, [[tx - w / 2, by], [tx - w / 2, by - h], [tx + w / 2, by - h], [tx + w / 2, by]], C.stone, 6);
    const n = Math.max(2, Math.round(w / (34 * s)));
    for (let i = 0; i < n; i++) {
      const mx = tx - w / 2 + (i + 0.5) * (w / n);
      inkShape(x, [[mx - w / n * 0.32, by - h], [mx - w / n * 0.32, by - h - 26 * s], [mx + w / n * 0.32, by - h - 26 * s], [mx + w / n * 0.32, by - h]], C.stone, 5);
    }
    // a few hatched stones
    x.strokeStyle = 'rgba(26,18,22,0.45)'; x.lineWidth = 2.5;
    const r = rng(Math.round(tx));
    for (let i = 0; i < 6; i++) { const sx = tx - w / 2 + 12 + r() * (w - 40), sy = by - 20 - r() * (h - 50); x.strokeRect(sx, sy, 22 * s, 12 * s); }
  };
  tower(cx, 380 * s, 220 * s);
  tower(cx - 230 * s, 120 * s, 330 * s);
  tower(cx + 230 * s, 120 * s, 330 * s);
  // gate
  const gw = 90 * s, gh = 120 * s;
  inkShape(x, [[cx - gw / 2, by], [cx - gw / 2, by - gh * 0.7], [cx - gw * 0.3, by - gh * 0.95], [cx, by - gh], [cx + gw * 0.3, by - gh * 0.95], [cx + gw / 2, by - gh * 0.7], [cx + gw / 2, by]], C.woodS, 5);
  // banners
  for (const bx of [cx - 230 * s, cx + 230 * s]) {
    inkLine(x, [[bx, by - 356 * s], [bx, by - 440 * s]], 4);
    inkShape(x, [[bx, by - 440 * s], [bx + 60 * s, by - 428 * s], [bx, by - 410 * s]], C.red, 4);
  }
}
/** The great Wheel: wooden rim, eight spokes, the reel's symbols round the rim, two eyes in the hub. */
function wheel(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number, eyes: number, t: number, glow = 1) {
  x.save();
  // halo
  const g = x.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.5);
  g.addColorStop(0, `rgba(244,210,122,${0.28 * glow})`); g.addColorStop(1, 'rgba(244,210,122,0)');
  x.fillStyle = g; x.fillRect(cx - r * 1.6, cy - r * 1.6, r * 3.2, r * 3.2);
  inkCircle(x, cx, cy, r, C.wood, 8, 2.5);
  inkCircle(x, cx, cy, r * 0.82, '#3a2a24', 6, 2);
  for (let i = 0; i < 8; i++) {
    const a = rot + (i / 8) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a), w = r * 0.05;
    inkShape(x, [[cx + ca * r * 0.2 - sa * w, cy + sa * r * 0.2 + ca * w], [cx + ca * r * 0.8 - sa * w, cy + sa * r * 0.8 + ca * w], [cx + ca * r * 0.8 + sa * w, cy + sa * r * 0.8 - ca * w], [cx + ca * r * 0.2 + sa * w, cy + sa * r * 0.2 - ca * w]], C.woodS, 4, 1.2);
  }
  const syms = ['sym.sword', 'sym.coin', 'sym.bow', 'sym.skull', 'sym.shield', 'sym.crown', 'sym.spear', 'sym.potion'];
  syms.forEach((k, i) => { const a = rot + ((i + 0.5) / 8) * Math.PI * 2; iconAt(x, k, cx + Math.cos(a) * r * 0.91, cy + Math.sin(a) * r * 0.91, r * 0.26, a + Math.PI / 2); });
  inkCircle(x, cx, cy, r * 0.22, '#1a1216', 6, 1.5);
  if (eyes > 0) {
    const blink = (Math.sin(t * 0.9) > 0.97) ? 0.15 : 1;
    for (const s of [-1, 1]) {
      const ex = cx + s * r * 0.08, ey = cy - r * 0.01;
      x.save(); x.globalCompositeOperation = 'lighter';
      const eg = x.createRadialGradient(ex, ey, 0, ex, ey, r * 0.12);
      eg.addColorStop(0, `rgba(255,214,90,${0.9 * eyes})`); eg.addColorStop(1, 'rgba(255,214,90,0)');
      x.fillStyle = eg; x.fillRect(ex - r * 0.12, ey - r * 0.12, r * 0.24, r * 0.24);
      x.restore();
      x.fillStyle = `rgba(255,236,170,${eyes})`;
      x.beginPath(); x.ellipse(ex, ey, r * 0.028, r * 0.04 * blink * eyes, 0, 0, Math.PI * 2); x.fill();
    }
  }
  x.restore();
}
/** A chain of links from a to b, drawn up to fraction k. A broken chain is drawn as two halves pushed apart. */
function chain(x: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, k = 1, col: string = '#3a3036', size = 22, gap = 0) {
  const len = Math.hypot(bx - ax, by - ay); const n = Math.floor((len / (size * 1.5)) * k);
  const ang = Math.atan2(by - ay, bx - ax);
  const mid = Math.floor(len / (size * 1.5) / 2);
  for (let i = 0; i < n; i++) {
    const f = (i * size * 1.5) / len;
    let px = ax + (bx - ax) * f, py = ay + (by - ay) * f;
    if (gap > 0) { const side = i < mid ? -1 : 1; px += Math.cos(ang) * side * gap; py += Math.sin(ang) * side * gap + gap * 0.6 * Math.abs(i - mid) / 6; }
    x.save(); x.translate(px, py); x.rotate(ang);
    x.strokeStyle = C.ink; x.lineWidth = 9;
    x.beginPath(); if (i % 2) x.ellipse(0, 0, size * 0.85, size * 0.2, 0, 0, Math.PI * 2); else x.ellipse(0, 0, size * 0.85, size * 0.48, 0, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = col; x.lineWidth = 4.5; x.stroke();
    x.restore();
  }
}
function sparks(x: CanvasRenderingContext2D, cx: number, cy: number, p: number, seed: number, n = 14, spread = 160) {
  if (p <= 0 || p >= 1) return;
  const r = rng(seed);
  x.save(); x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = (0.3 + r() * 0.7) * spread * easeOut(p);
    const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d + p * p * 60;
    x.fillStyle = `rgba(255,210,110,${1 - p})`;
    x.beginPath(); x.arc(px, py, 5 * (1 - p) + 2, 0, Math.PI * 2); x.fill();
  }
  x.restore();
}
function puff(x: CanvasRenderingContext2D, cx: number, cy: number, p: number, seed: number) {
  if (p <= 0 || p >= 1) return;
  const r = rng(seed);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r(), d = easeOut(p) * 90;
    x.fillStyle = `rgba(236,220,184,${0.95 * (1 - p)})`;
    x.strokeStyle = `rgba(26,18,22,${0.8 * (1 - p)})`; x.lineWidth = 4;
    x.beginPath(); x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6, 34 * (1 - p * 0.5), 0, Math.PI * 2); x.fill(); x.stroke();
  }
}
function scroll(x: CanvasRenderingContext2D, cx: number, cy: number, p: number, seal: number) {
  if (p <= 0) return;
  const w = 340 * easeOut(p), h = 230;
  inkShape(x, [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]], '#f3e6c8', 5);
  for (const s of [-1, 1]) inkShape(x, [[cx + s * w / 2 - 14, cy - h / 2 - 12], [cx + s * w / 2 + 14, cy - h / 2 - 12], [cx + s * w / 2 + 14, cy + h / 2 + 12], [cx + s * w / 2 - 14, cy + h / 2 + 12]], C.paperDark, 5);
  // scribbled lines of a contract
  x.save(); x.beginPath(); x.rect(cx - w / 2 + 20, cy - h / 2, Math.max(0, w - 40), h); x.clip();
  for (let i = 0; i < 6; i++) inkLine(x, [[cx - 140, cy - 80 + i * 26], [cx + 140 - (i % 3) * 40, cy - 80 + i * 26]], 3, 'rgba(26,18,22,0.6)', 3);
  x.restore();
  if (seal > 0) {
    const k = back(seal);
    x.save(); x.translate(cx + 90, cy + 70); x.scale(k, k);
    inkCircle(x, 0, 0, 36, C.red, 5, 2);
    glyph(x, 'die', 0, 0, 30, '#f3d9b0', C.redS);
    x.restore();
  }
}
function moon(x: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  inkCircle(x, cx, cy, r, '#efe2c4', 5, 1.5);
  x.save(); x.beginPath(); x.arc(cx, cy, r - 4, 0, Math.PI * 2); x.clip();
  x.fillStyle = 'rgba(42,30,52,0.55)'; x.beginPath(); x.arc(cx + r * 0.45, cy - r * 0.15, r * 0.9, 0, Math.PI * 2); x.fill();
  x.restore();
}
function stars(x: CanvasRenderingContext2D, t: number, seed: number) {
  const r = rng(seed);
  x.strokeStyle = 'rgba(244,226,180,0.8)'; x.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const sx = 80 + r() * (W - 160), sy = 70 + r() * 360, s = 6 + r() * 8 * (0.7 + 0.3 * Math.sin(t * 2 + i));
    x.beginPath(); x.moveTo(sx - s, sy); x.lineTo(sx + s, sy); x.moveTo(sx, sy - s); x.lineTo(sx, sy + s); x.stroke();
  }
}
/** Darkens the page like an ink wash: multiply a colour over everything drawn so far. */
function wash(x: CanvasRenderingContext2D, col: string, a: number) {
  if (a <= 0) return;
  x.save(); x.globalCompositeOperation = 'multiply'; x.globalAlpha = a; x.fillStyle = col; x.fillRect(0, 0, W, H); x.restore();
}
function arrow(x: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, p: number) {
  if (p <= 0 || p >= 1) return;
  const px = lerp(ax, bx, p), py = lerp(ay, by, p) - Math.sin(p * Math.PI) * 220;
  const nx = lerp(ax, bx, p + 0.02), ny = lerp(ay, by, p + 0.02) - Math.sin((p + 0.02) * Math.PI) * 220;
  const a = Math.atan2(ny - py, nx - px);
  x.save(); x.translate(px, py); x.rotate(a);
  x.strokeStyle = C.ink; x.lineWidth = 4; x.beginPath(); x.moveTo(-34, 0); x.lineTo(14, 0); x.stroke();
  x.fillStyle = C.ink; x.beginPath(); x.moveTo(20, 0); x.lineTo(8, -7); x.lineTo(8, 7); x.fill();
  x.restore();
}
function hand(x: CanvasRenderingContext2D, text: string, cx: number, cy: number, a: number, size = 54, col: string = C.red, rot = -0.05) {
  if (a <= 0) return;
  x.save(); x.globalAlpha = a; x.translate(cx, cy); x.rotate(rot);
  x.font = `800 ${size}px "Grenze", Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 10; x.strokeStyle = 'rgba(236,220,184,0.9)'; x.strokeText(text, 0, 0);
  x.fillStyle = col; x.fillText(text, 0, 0);
  x.restore();
}

// ---------------------------------------------------------------- scenes (u = seconds into the scene)
const NAMES = {
  en: { raiders: 'Raiders', plague: 'Plague', knight: 'The Black Knight', tag: 'Break the five chains.', wish: 'WISHLIST ON STEAM', spin: 'Spin your fate.' },
  tr: { raiders: 'Yağmacılar', plague: 'Veba', knight: 'Kara Şövalye', tag: 'Beş zinciri kır.', wish: 'STEAM’DE İSTEK LİSTENE EKLE', spin: 'Kaderini çevir.' },
}[lang];
const NAMES_LONG = {
  en: { wolves: 'Wolves', ghosts: 'Ghosts', tag: 'Break the bargain.', bosses: ['The Raider Baron', 'The Plague Mother', 'The Black Knight', 'The Siege Lord', 'The Rat King', 'The Raven Queen'] },
  tr: { wolves: 'Kurtlar', ghosts: 'Hayaletler', tag: 'Pazarlığı boz.', bosses: ['Yağmacı Baron', 'Veba Anası', 'Kara Şövalye', 'Mancınık Beyi', 'Fare Kral', 'Kuzgun Kraliçe'] },
}[lang];
const RULER_LOOKS = ['unit.king_berengar', 'unit.king_anselm', 'unit.king_isolde', 'unit.king_eira', 'unit.king_godric', 'unit.king_morgause'];
const RULER_NAMES = ['Berengar', 'Anselm', 'Isolde', 'Eira', 'Godric', 'Morgause'];

function sceneBurning(x: CanvasRenderingContext2D, u: number, t: number) {
  const z = 1 + u * 0.008;
  x.save(); x.translate(W / 2, H / 2); x.scale(z, z); x.translate(-W / 2, -H / 2);
  // dusk sun
  inkCircle(x, 420, 300, 90, '#e8b25a', 5, 1.5);
  hills(x, 640, '#c9b98a', 3, 30);
  castle(x, 1640, 700, 0.55);
  hills(x, 760, '#b3aa72', 7, 24);
  const houses: [number, number, number][] = [[880, 820, 1.25], [1150, 840, 1.1], [1390, 815, 1.2]];
  const burnAt = [1.4, 2.2, 3.0];
  houses.forEach(([hx, hy], i) => smoke(x, hx, hy, t, ease(prog(u, burnAt[i]!, burnAt[i]! + 1.2))));
  houses.forEach(([hx, hy, s], i) => { const k = ease(prog(u, burnAt[i]!, burnAt[i]! + 0.8)); house(x, hx, hy, s, k); flame(x, hx - 20, hy - 60 * s, s * 1.2, t, k); flame(x, hx + 36, hy - 110 * s, s * 0.8, t + 1, k * 0.8); });
  hills(x, 930, '#a29a60', 11, 16);
  // raiders march in from the left
  const raiders: [string, number, number][] = [['enemy.brute', 360, 0], ['enemy.raider', 560, 0.4], ['enemy.raider', 210, 0.8], ['enemy.runner', 700, 1.1]];
  raiders.forEach(([k, tx, d]) => {
    const p = easeOut(prog(u, d, d + 3.2));
    const px = lerp(-260, tx, p);
    char(x, k, px, 1000, k === 'enemy.brute' ? 300 : 240, { t, walk: p < 1 ? 1 : 0.15 });
  });
  x.restore();
}
function sceneBargain(x: CanvasRenderingContext2D, u: number, t: number) {
  x.fillStyle = 'rgba(30,20,28,0.0)';
  // the cavern: a dark arch of rock round the Wheel
  inkShape(x, [[-20, H + 20], [-20, 260], [300, 120], [700, 60], [1220, 60], [1620, 120], [1940, 260], [1940, H + 20]], '#5a4a52', 6, 4);
  inkShape(x, [[180, H + 20], [240, 420], [520, 200], [960, 150], [1400, 200], [1680, 420], [1740, H + 20]], '#2e2229', 6, 4);
  const appear = ease(prog(u, 0.2, 1.6));
  x.save(); x.globalAlpha = appear;
  wheel(x, 1010, 470, 290, t * 0.12, ease(prog(u, 1.4, 2.4)), t, 0.8 + 0.2 * Math.sin(t * 2));
  x.restore();
  // ground
  inkShape(x, [[-20, 930], [600, 905], [1300, 915], [1940, 900], [1940, H + 20], [-20, H + 20]], '#3e3036', 5, 3);
  // the founding king walks in and bows
  const walkP = easeOut(prog(u, 0, 2.4));
  const bow = ease(prog(u, 2.6, 3.2)) * (1 - ease(prog(u, 5.0, 5.6)));
  char(x, 'unit.ruler0', lerp(-250, 470, walkP), 990, 330, { t, walk: walkP < 1 ? 1 : 0, rot: bow * 0.22, flip: true });
  // the contract unrolls and is sealed
  scroll(x, 1500, 790, prog(u, 3.0, 4.0), prog(u, 4.8, 5.4));
  sparks(x, 1590, 860, prog(u, 4.9, 6.0), 9, 18, 180);
  wash(x, '#5a3a5a', 0.35);
}
function sceneSoldiers(x: CanvasRenderingContext2D, u: number, t: number) {
  hills(x, 700, '#cdbd90', 5, 26);
  hills(x, 860, '#b9ad78', 13, 18);
  const spin = 0.5 + 3.5 * (1 - ease(prog(u, 0, 4.5)));
  const rot = t * 0.4 + spin * u;
  const wx = 470, wy = 470;
  wheel(x, wx, wy, 250, rot, 0.7, t, 1);
  const out: [string, string, number, number][] = [['sym.shield', 'unit.shieldbearer', 900, 0.6], ['sym.bow', 'unit.archer', 1150, 1.4], ['sym.sword', 'unit.knight', 1400, 2.2]];
  out.forEach(([sym, unit, tx, d]) => {
    const p = prog(u, d, d + 0.9);
    if (p > 0 && p < 1) {
      const px = lerp(wx, tx, ease(p)), py = lerp(wy, 860, ease(p)) - Math.sin(p * Math.PI) * 260;
      iconAt(x, sym, px, py, 110, p * 8);
    }
    puff(x, tx, 820, prog(u, d + 0.85, d + 1.6), d * 10);
    char(x, unit, tx, 980, 280, { t, pop: prog(u, d + 0.85, d + 1.3) });
  });
  // the king on the right; a pale chain creeps from the Wheel to his crown
  const kp = prog(u, 2.8, 3.4);
  char(x, 'unit.ruler0', 1700, 980, 320, { t, pop: kp });
  const ck = ease(prog(u, 3.6, 5.6));
  if (ck > 0) { x.save(); x.globalAlpha = 0.85; chain(x, wx + 60, wy + 20, 1690, 610, ck, '#8a76a8', 18); x.restore(); }
  sparks(x, 1690, 610, prog(u, 5.5, 6.4), 4, 10, 90);
}
function sceneNight(x: CanvasRenderingContext2D, u: number, t: number) {
  const sky = x.createLinearGradient(0, 0, 0, 760);
  sky.addColorStop(0, 'rgba(34,24,52,0.92)'); sky.addColorStop(1, 'rgba(70,52,84,0.75)');
  x.fillStyle = sky; x.fillRect(0, 0, W, 760);
  stars(x, t, 5);
  moon(x, 1580, 220, 80);
  // the Lord watches from the sky
  const watch = ease(prog(u, 3.6, 5.0));
  if (watch > 0) {
    for (const s of [-1, 1]) {
      const ex = 960 + s * 120, ey = 250;
      const g = x.createRadialGradient(ex, ey, 0, ex, ey, 110);
      g.addColorStop(0, `rgba(255,214,90,${0.55 * watch})`); g.addColorStop(1, 'rgba(255,214,90,0)');
      x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(ex - 110, ey - 110, 220, 220); x.restore();
      x.fillStyle = `rgba(255,236,170,${0.9 * watch})`; x.beginPath(); x.ellipse(ex, ey, 16, 26, 0, 0, Math.PI * 2); x.fill();
    }
  }
  hills(x, 720, '#8d8470', 2, 22);
  castle(x, 1560, 860, 0.95);
  // defenders on the walls
  char(x, 'unit.archer', 1341, 548, 120, { t });
  char(x, 'unit.archer', 1779, 548, 120, { t });
  char(x, 'unit.spearman', 1490, 645, 110, { t });
  char(x, 'unit.shieldbearer', 1630, 645, 110, { t });
  hills(x, 930, '#7d775a', 9, 12);
  const foes: [string, number, number, number, string][] = LONG ? [
    ['enemy.raider', 1010, 0.0, 250, NAMES.raiders], ['enemy.brute', 820, 0.4, 270, ''], ['enemy.wolf', 600, 1.0, 220, NAMES_LONG.wolves],
    ['enemy.ghost', 330, 1.8, 260, NAMES_LONG.ghosts], ['enemy.skeleton', 140, 2.4, 230, ''],
  ] : [
    ['enemy.raider', 1010, 0.0, 250, NAMES.raiders], ['enemy.wolf', 760, 0.5, 220, ''],
    ['enemy.plague_mother', 300, 1.2, 330, NAMES.plague], ['enemy.black_knight', 600, 2.0, 340, NAMES.knight],
  ];
  foes.forEach(([k, tx, d, h, label], i) => {
    const p = easeOut(prog(u, d, d + 2.4));
    const px = lerp(-300, tx, p);
    char(x, k, px, 1000, h, { t, walk: p < 1 ? 1 : 0.1 });
    if (label) hand(x, label, tx, 1000 - h * 1.05 - 30, ease(prog(u, d + 1.2, d + 1.7)) * (1 - ease(prog(u, 5.6, 6.3))), 50, '#e8c070', i % 2 ? 0.04 : -0.05);
  });
  // arrows from the wall
  for (let i = 0; i < 6; i++) { const a0 = 0.8 + i * 0.85; arrow(x, 1350 + (i % 2) * 420, 450, 700 - i * 40, 860, prog(u, a0, a0 + 1.1)); }
  wash(x, '#3b2f5e', 0.42);
}
function sceneHeir(x: CanvasRenderingContext2D, u: number, t: number) {
  hills(x, 640, '#cdbd92', 17, 24);
  castle(x, 980, 700, 0.62);
  hills(x, 760, '#c8b88a', 21, 20);
  inkShape(x, [[-20, 880], [W + 20, 875], [W + 20, H + 20], [-20, H + 20]], '#ad9f72', 5, 2);
  // the old king falls
  const fall = ease(prog(u, 0.6, 1.8));
  const fade = 1 - 0.55 * ease(prog(u, 1.8, 3.0));
  char(x, 'unit.king_berengar', 820, 900, 330, { t, rot: -fall * 1.45, alpha: fade, filter: fall > 0.5 ? 'grayscale(0.85) sepia(0.4)' : undefined, flip: true, bob: 1 - fall });
  // the heir steps up
  char(x, 'unit.king_eira', 1260, 900, 320, { t, pop: prog(u, 2.6, 3.2), flip: false });
  // the die passes from one to the other
  const dp = ease(prog(u, 2.0, 4.0));
  if (u > 1.9) {
    const dx = lerp(640, 1200, dp), dy = lerp(800, 540, dp) - Math.sin(dp * Math.PI) * 230;
    x.save();
    const g = x.createRadialGradient(dx, dy, 0, dx, dy, 120);
    g.addColorStop(0, 'rgba(244,210,122,0.75)'); g.addColorStop(1, 'rgba(244,210,122,0)');
    x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(dx - 120, dy - 120, 240, 240); x.restore();
    x.save(); x.translate(dx, dy); x.rotate(dp * Math.PI * 5); glyph(x, 'die', 0, 0, 90, C.gold, C.ink); x.restore();
  }
  sparks(x, 1200, 540, prog(u, 4.0, 5.0), 21, 16, 140);
  // ...and the debt follows: a chain lowers from above onto the heir
  const ck = ease(prog(u, 4.3, 6.0));
  if (ck > 0) chain(x, 1262, -20, 1262, 410, ck, '#6c5a7a', 18);
  wash(x, '#c8a878', 0.18);
}
function sceneChains(x: CanvasRenderingContext2D, u: number, t: number) {
  const shake = [1.6, 2.1, 2.6, 3.1, 3.6].reduce((s, b) => s + Math.max(0, 1 - Math.abs(u - b) * 8), 0);
  x.save(); x.translate(Math.sin(t * 60) * 8 * shake, Math.cos(t * 47) * 6 * shake);
  // the Lord of the Reel rises behind his Wheel
  const rise = ease(prog(u, 0.1, 1.5));
  char(x, 'enemy.reel_lord', 960, lerp(1500, 1040, rise), 450, { t, alpha: rise, bob: 2 });
  wheel(x, 960, 300, 165, t * 0.25, 1, t, 1);
  const anchors: Pt[] = [[60, 120], [W - 60, 120], [60, 760], [W - 60, 760], [380, 1100]];
  const breakAt = [1.6, 2.1, 2.6, 3.1, 3.6];
  anchors.forEach(([ax, ay], i) => {
    const b = breakAt[i]!;
    const broken = u >= b;
    const gap = broken ? easeOut(prog(u, b, b + 0.6)) * 60 : 0;
    const a = broken ? 1 - ease(prog(u, b + 0.4, b + 1.2)) : 1;
    if (a > 0) { x.save(); x.globalAlpha = a; chain(x, 960, 300, ax, ay, 1, '#5a4c5a', 24, gap); x.restore(); }
    const mx = (960 + ax) / 2, my = (300 + ay) / 2;
    sparks(x, mx, my, prog(u, b, b + 0.9), 30 + i, 22, 200);
  });
  x.restore();
  wash(x, '#4a2f4a', 0.38);
}
function sceneTitle(x: CanvasRenderingContext2D, u: number, t: number) {
  const k = back(prog(u, 0.2, 0.9));
  x.save(); x.translate(W / 2, 470); x.scale(k, k);
  iconAt(x, 'sym.crown', 0, -170, 130, Math.sin(t * 2) * 0.05);
  x.font = '800 210px "Grenze", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 26; x.strokeStyle = C.ink; x.lineJoin = 'round'; x.strokeText('Reelkeep', 0, 0);
  x.fillStyle = C.gold; x.fillText('Reelkeep', 6, 8);
  x.fillStyle = C.red; x.fillText('Reelkeep', 0, 0);
  x.restore();
  hand(x, LONG ? NAMES_LONG.tag : NAMES.tag, W / 2, 660, ease(prog(u, 0.8, 1.3)), 64, C.ink, 0);
  // the five chains lie broken under the title
  for (let i = 0; i < 5; i++) { x.save(); x.globalAlpha = ease(prog(u, 1.0 + i * 0.08, 1.4 + i * 0.08)); chain(x, 600 + i * 150, 760, 700 + i * 150, 790 - (i % 2) * 40, 1, '#5a4c5a', 20, 0); x.restore(); }
  const pa = ease(prog(u, 1.0, 1.4));
  if (pa > 0) {
    x.save(); x.globalAlpha = pa;
    x.font = '800 40px "Grenze", Georgia, serif';
    const tw = x.measureText(NAMES.wish).width + 70;
    inkShape(x, [[W / 2 - tw / 2, 830], [W / 2 + tw / 2, 830], [W / 2 + tw / 2, 896], [W / 2 - tw / 2, 896]], C.red, 5, 1.5);
    x.fillStyle = '#f3e6c8'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(NAMES.wish, W / 2, 864);
    x.restore();
  }
}
// ---------------------------------------------------------------- long-cut scenes
/** The Lord speaks from the Wheel: the contract unrolls, the die seals it and drops into the king's hand. */
function sceneOffer(x: CanvasRenderingContext2D, u: number, t: number) {
  inkShape(x, [[-20, H + 20], [-20, 240], [320, 110], [720, 50], [1200, 50], [1600, 110], [1940, 240], [1940, H + 20]], '#5a4a52', 6, 4);
  inkShape(x, [[120, H + 20], [200, 400], [500, 170], [960, 120], [1420, 170], [1720, 400], [1800, H + 20]], '#2e2229', 6, 4);
  // the Wheel speaks: its eyes swell with every phrase
  const speak = 0.75 + 0.25 * Math.abs(Math.sin(t * 6)) * ease(prog(u, 0.4, 1.0)) * (1 - ease(prog(u, 7.2, 7.8)));
  const wx = 1000, wy = 400;
  wheel(x, wx, wy, 280, t * 0.08, speak, t, 0.9 + 0.3 * Math.sin(t * 3));
  inkShape(x, [[-20, 930], [600, 905], [1300, 915], [1940, 900], [1940, H + 20], [-20, H + 20]], '#3e3036', 5, 3);
  // the founding king kneels, then rises to take the die
  const rise = ease(prog(u, 5.6, 6.4));
  char(x, 'unit.ruler0', 470, 990, 330, { t, rot: 0.22 * (1 - rise), flip: true });
  // the contract: unrolls under the Wheel and the die stamps it
  scroll(x, 1480, 780, prog(u, 0.6, 1.6), prog(u, 3.2, 3.8));
  sparks(x, 1570, 850, prog(u, 3.3, 4.4), 12, 18, 170);
  // the die leaves the seal and falls into the king's hand
  const dp = ease(prog(u, 4.4, 6.0));
  if (u > 4.3 && u < 7.9) {
    const hx = 560, hy = 720;
    const dx = lerp(1570, hx, dp), dy = lerp(850, hy, dp) - Math.sin(dp * Math.PI) * 300;
    x.save();
    const g = x.createRadialGradient(dx, dy, 0, dx, dy, 120);
    g.addColorStop(0, 'rgba(244,210,122,0.8)'); g.addColorStop(1, 'rgba(244,210,122,0)');
    x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(dx - 120, dy - 120, 240, 240); x.restore();
    x.save(); x.translate(dx, dy); x.rotate(dp * Math.PI * 4); glyph(x, 'die', 0, 0, 84, C.gold, C.ink); x.restore();
  }
  sparks(x, 560, 720, prog(u, 6.0, 7.0), 17, 14, 130);
  // the crown answers: a faint chain from the hub to the crown
  const ck = ease(prog(u, 6.4, 7.8));
  if (ck > 0) { x.save(); x.globalAlpha = 0.7; chain(x, wx - 40, wy + 40, 470, 560, ck, '#8a76a8', 16); x.restore(); }
  wash(x, '#5a3a5a', 0.38);
}

/** The act bosses step out of the night one by one, each with its name in the margin. */
function sceneChampions(x: CanvasRenderingContext2D, u: number, t: number) {
  const sky = x.createLinearGradient(0, 0, 0, 820);
  sky.addColorStop(0, 'rgba(30,20,48,0.94)'); sky.addColorStop(1, 'rgba(78,52,80,0.78)');
  x.fillStyle = sky; x.fillRect(0, 0, W, 820);
  stars(x, t, 11);
  // a full moon with the Lord's eyes in it, opening at the end
  const mg = x.createRadialGradient(960, 250, 60, 960, 250, 300);
  mg.addColorStop(0, 'rgba(255,230,170,0.35)'); mg.addColorStop(1, 'rgba(255,230,170,0)');
  x.fillStyle = mg; x.fillRect(660, 0, 600, 560);
  inkCircle(x, 960, 250, 130, '#efe2c4', 5, 1.5);
  const eyes = ease(prog(u, 5.6, 6.6));
  if (eyes > 0) for (const s of [-1, 1]) { x.fillStyle = `rgba(168,38,47,${0.9 * eyes})`; x.beginPath(); x.ellipse(960 + s * 42, 240, 13, 22 * eyes, 0, 0, Math.PI * 2); x.fill(); }
  // harpies circle once the Raven Queen is out
  const hp = prog(u, 4.8, 7.6);
  for (let i = 0; i < 4 && hp > 0; i++) {
    const a = hp * 5 + i * 1.6;
    char(x, 'enemy.harpy', 960 + Math.cos(a) * (420 + i * 60), 330 + Math.sin(a * 1.3) * 90 - i * 30, 90, { t, flip: Math.sin(a) > 0, alpha: ease(prog(u, 4.8 + i * 0.2, 5.2 + i * 0.2)) });
  }
  hills(x, 760, '#7c7464', 4, 22);
  hills(x, 900, '#6a654e', 15, 14);
  // stones from the Siege Lord fly off to the right
  for (let i = 0; i < 3; i++) {
    const p = prog(u, 3.4 + i * 0.9, 4.4 + i * 0.9);
    if (p > 0 && p < 1) { const sx = lerp(1060, 2000, p), sy = lerp(620, 560, p) - Math.sin(p * Math.PI) * 260; inkCircle(x, sx, sy, 18, C.stone, 4, 1.5); }
  }
  const order = ['enemy.baron', 'enemy.plague_mother', 'enemy.black_knight', 'enemy.siege_master', 'enemy.rat_king', 'enemy.raven_queen'];
  const at = [0.5, 1.2, 1.9, 3.0, 3.8, 4.6];
  order.forEach((k, i) => {
    const cx = 230 + i * 292, by = i % 2 ? 930 : 990, h = i < 3 ? 280 : 320;
    const p = prog(u, at[i]!, at[i]! + 0.55);
    if (i >= 3) puff(x, cx, by - h * 0.5, prog(u, at[i]! - 0.05, at[i]! + 0.7), 40 + i);
    char(x, k, cx, by, h, { t, pop: p, flip: false, bob: 1.5 });
    if (i >= 3) sparks(x, cx, by - h * 0.6, prog(u, at[i]!, at[i]! + 0.9), 60 + i, 16, 150);
    const ly = i % 2 ? by - h * 1.08 - 40 : by - h * 1.08 - 10;
    hand(x, NAMES_LONG.bosses[i]!, cx, ly, ease(prog(u, at[i]! + 0.3, at[i]! + 0.7)), 40, i >= 3 ? C.goldHi : '#e8c070', i % 2 ? 0.04 : -0.04);
  });
  // the Rat King's swarm scurries along the front
  const rp = prog(u, 4.2, 7.6);
  for (let i = 0; i < 6 && rp > 0; i++) char(x, 'enemy.rat', lerp(1290, -200, ((rp * 0.9 + i * 0.13) % 1)), 1040 + (i % 2) * 14, 70, { t: t + i, walk: 1, flip: true });
  wash(x, '#3b2f5e', 0.35);
}

/** The family tree: from the founding king, six houses, and the die hopping from heir to heir. */
function sceneDynasty(x: CanvasRenderingContext2D, u: number, t: number) {
  hills(x, 900, '#cdbd92', 27, 16);
  char(x, 'unit.ruler0', 960, 390, 200, { t, pop: prog(u, 0.1, 0.6) });
  const xs = RULER_LOOKS.map((_, i) => 260 + i * 280);
  // the tree draws itself
  const tk = ease(prog(u, 0.5, 1.2));
  if (tk > 0) inkLine(x, [[960, 400], [960, lerp(400, 470, tk)]], 6);
  const bk = ease(prog(u, 1.0, 1.8));
  if (bk > 0) inkLine(x, [[lerp(960, xs[0]!, bk), 470], [lerp(960, xs[5]!, bk), 470]], 6);
  RULER_LOOKS.forEach((k, i) => {
    const d = 1.6 + i * 0.35;
    const lk = ease(prog(u, d, d + 0.3));
    if (lk > 0) inkLine(x, [[xs[i]!, 470], [xs[i]!, lerp(470, 530, lk)]], 5);
    hand(x, RULER_NAMES[i]!, xs[i]!, 562, ease(prog(u, d + 0.2, d + 0.5)), 36, C.red, i % 2 ? 0.04 : -0.04);
    char(x, k, xs[i]!, 880, 270, { t, pop: prog(u, d + 0.1, d + 0.6), flip: i < 3 });
  });
  // the die bounces along their heads and settles on one
  const dk = prog(u, 4.0, 7.0);
  if (dk > 0) {
    const hops = 5, f = dk * hops, n = Math.min(hops - 1, Math.floor(f)), q = f - n;
    const ax = xs[n]!, bx = xs[Math.min(5, n + 1)]!;
    const fin = dk >= 1;
    const dx = fin ? xs[5]! : lerp(ax, bx, q), dy = fin ? 560 : 560 - Math.sin(q * Math.PI) * 170;
    const g = x.createRadialGradient(dx, dy, 0, dx, dy, 110);
    g.addColorStop(0, 'rgba(244,210,122,0.75)'); g.addColorStop(1, 'rgba(244,210,122,0)');
    x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(dx - 110, dy - 110, 220, 220); x.restore();
    x.save(); x.translate(dx, dy - 40); x.rotate(fin ? 0 : f * Math.PI * 2); glyph(x, 'die', 0, 0, 70, C.gold, C.ink); x.restore();
  }
  sparks(x, xs[5]!, 520, prog(u, 7.0, 7.8), 77, 14, 120);
  wash(x, '#c8a878', 0.16);
}

/** The last stand: the Lord towers behind his Wheel, the heir and the army stand before him, the Wheel cracks. */
function sceneLord(x: CanvasRenderingContext2D, u: number, t: number) {
  x.fillStyle = 'rgba(24,16,26,0.9)'; x.fillRect(0, 0, W, H);
  const spin = 0.15 + 2.2 * ease(prog(u, 0.5, 4.6));
  const rise = ease(prog(u, 0.0, 1.6));
  const shake = Math.max(0, 1 - Math.abs(u - 4.8) * 3) * 10;
  x.save(); x.translate(Math.sin(t * 61) * shake, Math.cos(t * 43) * shake);
  wheel(x, 1220, 290, 250, t * spin, 1, t, 1.2);
  char(x, 'enemy.reel_lord', 1220, lerp(1600, 1190, rise), 600, { t, alpha: rise, bob: 2 });
  // cracks of light run across the Wheel
  const cr = ease(prog(u, 3.6, 5.0));
  if (cr > 0) {
    const r = rng(5);
    x.save(); x.globalCompositeOperation = 'lighter'; x.strokeStyle = `rgba(255,220,140,${0.95 * cr})`; x.lineWidth = 7; x.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      let px = 1220, py = 290; const a = (i / 6) * Math.PI * 2 + r();
      x.beginPath(); x.moveTo(px, py);
      for (let j = 1; j <= 4; j++) { const d = (j / 4) * 250 * cr; px = 1220 + Math.cos(a + (r() - 0.5) * 0.5) * d; py = 290 + Math.sin(a + (r() - 0.5) * 0.5) * d; x.lineTo(px, py); }
      x.stroke();
    }
    x.restore();
  }
  x.restore();
  // the heir and the army, seen from behind the lines, facing the Lord
  inkShape(x, [[-20, 960], [800, 930], [1940, 950], [1940, H + 20], [-20, H + 20]], '#2a2026', 5, 3);
  const army: [string, number, number, number][] = [['unit.shieldbearer', 180, 1010, 230], ['unit.archer', 330, 1000, 220], ['unit.knight', 640, 1015, 240], ['unit.spearman', 780, 1005, 220]];
  army.forEach(([k, ax, by, h], i) => char(x, k, ax, by, h, { t, pop: prog(u, 1.4 + i * 0.15, 1.9 + i * 0.15), flip: true }));
  char(x, 'unit.king_isolde', 480, 1000, 300, { t, pop: prog(u, 1.2, 1.7), flip: true });
  // the die held high, catching the light
  const hold = ease(prog(u, 2.4, 3.2));
  if (hold > 0) {
    const dy = lerp(760, 560, hold);
    const g = x.createRadialGradient(520, dy, 0, 520, dy, 150);
    g.addColorStop(0, `rgba(244,210,122,${0.8 * hold})`); g.addColorStop(1, 'rgba(244,210,122,0)');
    x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(370, dy - 150, 300, 300); x.restore();
    x.save(); x.translate(520, dy); x.rotate(t * 2); glyph(x, 'die', 0, 0, 72, C.gold, C.ink); x.restore();
  }
  // white flash as the Wheel breaks
  const fl = Math.max(0, 1 - Math.abs(u - 5.1) * 2.2);
  if (fl > 0) { x.fillStyle = `rgba(255,244,214,${fl})`; x.fillRect(0, 0, W, H); }
}

/** In the long cut the chains give way more slowly, one per narrated beat. */
const sceneChainsSlow = (x: CanvasRenderingContext2D, u: number, t: number) => sceneChains(x, u * 0.72, t);
const SCENES = LONG
  ? [sceneBurning, sceneBargain, sceneOffer, sceneSoldiers, sceneNight, sceneChampions, sceneHeir, sceneDynasty, sceneChainsSlow, sceneLord, sceneTitle]
  : [sceneBurning, sceneBargain, sceneSoldiers, sceneNight, sceneHeir, sceneChains, sceneTitle];

// ---------------------------------------------------------------- frame
const [bufA, xa] = canvas(W, H);
const [bufB, xb] = canvas(W, H);
function paintScene(x: CanvasRenderingContext2D, i: number, t: number) {
  x.save();
  x.drawImage(PAPER, 0, 0);
  SCENES[i]!(x, t - CUTS[i]!, t);
  x.restore();
}
/** Ink blots that grow until they cover the page, revealing the next scene. */
function blotMask(x: CanvasRenderingContext2D, p: number, seed: number) {
  const r = rng(seed);
  x.beginPath();
  for (let i = 0; i < 16; i++) {
    const cx = r() * W, cy = r() * H, d = r() * 0.45;
    const rad = Math.max(0, (p - d) / (1 - d)) * (700 + r() * 500);
    if (rad > 0) { x.moveTo(cx + rad, cy); x.arc(cx, cy, rad, 0, Math.PI * 2); }
  }
}
function subtitle(x: CanvasRenderingContext2D, t: number) {
  if (!subsOn) return;
  for (const l of LINES) {
    if (t < l.a - 0.3 || t > l.b + 0.3) continue;
    if (l.en === 'Reelkeep.') continue; // the title says it
    const a = Math.min(1, (t - l.a + 0.3) / 0.3, (l.b + 0.3 - t) / 0.3);
    const text = lang === 'tr' ? l.tr : l.en;
    x.save(); x.globalAlpha = clamp(a);
    x.font = '600 46px "Grenze", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const tw = Math.min(W - 200, x.measureText(text).width + 80);
    // a torn paper strip behind the words
    x.fillStyle = 'rgba(236,220,184,0.92)';
    wobPath(x, [[W / 2 - tw / 2, 968], [W / 2 + tw / 2, 964], [W / 2 + tw / 2 + 6, 1024], [W / 2 - tw / 2 - 4, 1028]], true, 3, 40);
    x.fill(); x.strokeStyle = 'rgba(26,18,22,0.5)'; x.lineWidth = 2; x.stroke();
    x.fillStyle = C.ink; x.fillText(text, W / 2, 996, W - 240);
    x.restore();
  }
}
function draw(t: number) {
  boil = Math.floor(t * 10);
  let i = CUTS.findIndex((c, k) => t >= c && t < CUTS[k + 1]!);
  if (i < 0) i = SCENES.length - 1;
  const into = t - CUTS[i]!;
  if (i > 0 && into < WIPE) {
    // finish the previous scene, then let ink blots open onto this one
    paintScene(xa, i - 1, t);
    paintScene(xb, i, t);
    ctx.drawImage(bufA, 0, 0);
    ctx.save(); blotMask(ctx, ease(into / WIPE), i * 101); ctx.clip(); ctx.drawImage(bufB, 0, 0); ctx.restore();
  } else {
    paintScene(xb, i, t);
    ctx.drawImage(bufB, 0, 0);
  }
  // print the paper texture over everything so the ink sits *in* the page
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.35; ctx.drawImage(PAPER, 0, 0); ctx.restore();
  border(ctx);
  subtitle(ctx, t);
  // fade in from black at the start, out at the end
  const k = Math.max(1 - clamp(t / 0.6), clamp((t - (LENGTH - 0.5)) / 0.5));
  if (k > 0) { ctx.fillStyle = `rgba(10,6,8,${k})`; ctx.fillRect(0, 0, W, H); }
}

/**
 * Store art (scripts/trailer/store-art.cjs): resize the page canvas to w×h and paint scene `scene` at
 * time `t`, showing the 1920×1080 region `crop` crisp at any size, with an optional logo on top.
 * `logoOnly` draws just the logo on a transparent canvas (the library logo).
 */
interface StoreShot { w: number; h: number; scene: number; t: number; crop: [number, number, number, number]; logo?: { x: number; y: number; size: number; tag?: boolean }; logoOnly?: boolean; dim?: number; shade?: number; plate?: HTMLImageElement }
function storeLogo(x: CanvasRenderingContext2D, cx: number, cy: number, size: number, tag: boolean) {
  x.save(); x.translate(cx, cy);
  iconAt(x, 'sym.crown', 0, -size * 0.82, size * 0.6, -0.04);
  x.font = `800 ${size}px "Grenze", Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineJoin = 'round';
  x.lineWidth = size * 0.2; x.strokeStyle = '#f3e6c8'; x.strokeText('Reelkeep', 0, 0);
  x.lineWidth = size * 0.12; x.strokeStyle = C.ink; x.strokeText('Reelkeep', 0, 0);
  x.fillStyle = C.gold; x.fillText('Reelkeep', size * 0.03, size * 0.04);
  x.fillStyle = C.red; x.fillText('Reelkeep', 0, 0);
  if (tag) {
    x.font = `800 ${size * 0.22}px "Grenze", Georgia, serif`;
    x.lineWidth = size * 0.05; x.strokeStyle = C.ink; x.strokeText(NAMES.tag, 0, size * 0.72);
    x.fillStyle = '#f3e6c8'; x.fillText(NAMES.tag, 0, size * 0.72);
  }
  x.restore();
}
function storeShot(o: StoreShot) {
  cv.width = o.w; cv.height = o.h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, o.w, o.h);
  if (!o.logoOnly) {
    const [sx, sy, sw, sh] = o.crop;
    const k = Math.max(o.w / sw, o.h / sh);
    ctx.save();
    ctx.setTransform(k, 0, 0, k, -sx * k + (o.w - sw * k) / 2, -sy * k + (o.h - sh * k) / 2);
    // a plate is a still of the 3D world (store-shots.cjs plates); crop is in its own pixels
    if (o.plate) ctx.drawImage(o.plate, 0, 0);
    else { paintScene(ctx, o.scene, o.t); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.3; ctx.drawImage(PAPER, 0, 0); }
    ctx.restore();
    if (o.dim) { ctx.fillStyle = `rgba(10,6,8,${o.dim})`; ctx.fillRect(0, 0, o.w, o.h); }
  }
  // a dark top band keeps the logo readable where people stand behind it
  if (o.shade) { const g = ctx.createLinearGradient(0, 0, 0, o.h * 0.42); g.addColorStop(0, `rgba(20,10,34,${o.shade})`); g.addColorStop(1, 'rgba(20,10,34,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, o.w, o.h); }
  if (o.logo) storeLogo(ctx, o.logo.x, o.logo.y, o.logo.size, !!o.logo.tag);
}

declare global { interface Window { __draw?: (t: number) => void; __ready?: boolean; __lines?: Line[]; __length?: number; __store?: (o: StoreShot) => void } }
window.__store = storeShot;
window.__draw = draw;
window.__lines = LINES;
window.__length = LENGTH;
void Promise.all([document.fonts.load('600 46px "Grenze"', 'Çğış'), document.fonts.load('800 46px "Grenze"', 'Çğış')]).then(() => {
  window.__ready = true;
  if (!params.has('still')) {
    const t0 = performance.now();
    const loop = () => { draw(((performance.now() - t0) / 1000) % LENGTH); requestAnimationFrame(loop); };
    loop();
  } else draw(Number(params.get('still')));
});
