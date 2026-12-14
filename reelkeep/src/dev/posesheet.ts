// Dev page (npm run dev → /posesheet.html): every character in every motion,
// posed with the game's own curves (puppet.ts), plus the cut-out parts that
// make it up. Meant as a redraw reference: redraw the parts on the right, keep
// their size and pivot (red dot), and the game animates them the same way.
//
// ?only=unit | enemy | <rig key>  narrows the sheet; ?scale=N sets px per world unit.

import { loadPuppets } from '../render/puppets3d';
import { MOODS, RIG_KEYS, rigFor, type PartTex, type Rig } from '../render/art';
import { ACTION_DUR, attackStyle, GAIT, pose, type ActionKind, type Pose, type PuppetState, type RigKind } from '../render3d/puppet';
import { ENEMIES, UNITS } from '../core/data/content';

await loadPuppets();

const HEAD_BIG = 1.3; // world.ts
const q = new URLSearchParams(location.search);
const only = q.get('only');
const S = Number(q.get('scale') ?? 4);

const NAMES = new Map<string, string>();
for (const u of UNITS) NAMES.set(u.sprite, u.name);
for (const e of ENEMIES) NAMES.set(e.sprite, e.name);
const nameOf = (k: string) => NAMES.get(k) ?? (k.startsWith('unit.ruler') ? `Hükümdar ${Number(k.slice(10)) + 1}` : k.startsWith('unit.king_') ? `Kral ${k[9]!.toUpperCase()}${k.slice(10)}` : k);

const keys = RIG_KEYS.filter((k) => !only || (only === 'unit' || only === 'enemy' ? k.startsWith(only + '.') : k === only));

interface Frame { label: string; st: PuppetState; now: number; mood?: string }

const ACT_TR: Partial<Record<ActionKind, string>> = {
  slash: 'kılıç savurma', thrust: 'dürtme', chop: 'tepeden balta', bash: 'kalkan vuruşu', slam: 'yere çakma', stab: 'çift hançer',
  bow: 'ok atma', xbow: 'arbalet', throw: 'fırlatma', banner: 'sancak', lunge: 'ileri atılma', cast: 'büyü', fling: 'mancınık atışı', ram: 'koçbaşı',
};

function frames(key: string, kind: RigKind): Frame[] {
  const base = (): PuppetState => ({ seed: 0, walking: false, speed: 12, gait: GAIT[key] ?? (kind === 'humanoid' ? 'hop' : 'roll'), stride: 0, walkAmt: 0 });
  const out: Frame[] = [];
  out.push({ label: 'bekleme 1', st: base(), now: 0.2 });
  out.push({ label: 'bekleme 2', st: base(), now: 0.9 });
  for (let i = 0; i < 4; i++) {
    const st = base(); st.walking = true; st.walkAmt = 1; st.stride = (i * Math.PI) / 2;
    out.push({ label: `yürüme ${i + 1}`, st, now: 1 });
  }
  const style = kind === 'humanoid' ? attackStyle(key) : kind === 'ram' ? 'ram' : 'fling';
  const dur = ACTION_DUR[style];
  [0.12, 0.32, 0.5, 0.68, 0.9].forEach((f, i) => {
    const st = base(); st.action = { kind: style, t0: 0, dur };
    out.push({ label: `${ACT_TR[style] ?? style} ${i + 1}`, st, now: f * dur });
  });
  const one = (k: ActionKind, f: number, label: string, mood?: string) => {
    const st = base(); st.action = { kind: k, t0: 0, dur: ACTION_DUR[k] };
    out.push({ label, st, now: f * ACTION_DUR[k], mood });
  };
  one('hurt', 0.3, 'darbe alma', 'fear');
  one('cheer', 0.3, 'sevinç 1', 'joy');
  one('cheer', 0.6, 'sevinç 2', 'joy');
  one('pop', 0.25, 'belirme');
  const dn = base(); dn.down = { t0: 0 };
  out.push({ label: 'yere düşme', st: dn, now: 1.2 });
  return out;
}

/** Draw a part the way partMesh + the pose place it: local origin at its pivot, y up. */
function part(x: CanvasRenderingContext2D, p: PartTex | undefined, px: number, py: number, rot: number, sc = 1) {
  if (!p) return;
  x.save();
  x.translate(px, py);
  x.rotate(rot);
  x.scale(sc, -sc);
  x.drawImage(p.canvas, -p.px * p.w, -(1 - p.py) * p.h, p.w, p.h);
  x.restore();
}

function drawPuppet(x: CanvasRenderingContext2D, r: Rig, kind: RigKind, p: Pose, facing: number, mood?: string) {
  const sc = r.scale * p.grow;
  x.save();
  x.globalAlpha = p.alpha;
  x.translate(p.x * facing * r.scale, p.y * r.scale);
  x.rotate(-p.rot * facing);
  x.scale(sc * p.sx * facing, sc * p.sy);
  if (kind === 'humanoid') {
    const head = (mood && r.moods?.[mood as keyof typeof r.moods]) || (p.blink && r.blink) || r.head;
    part(x, r.back, -0.5, 8.6, p.backRot);
    part(x, r.foot, p.footL[0], p.footL[1], p.footL[2]);
    part(x, r.body, 0, 0.6, 0);
    part(x, r.foot, p.footR[0], p.footR[1], p.footR[2]);
    part(x, head, r.neck[0] + p.headX, r.neck[1] + p.headY, p.headRot, HEAD_BIG);
    part(x, r.weapon, r.hand[0] + p.weaponX, r.hand[1] + p.weaponY, -p.weaponRot - (r.key === 'unit.bannerman' ? 0 : 0.25));
    part(x, r.off, 3.4 + p.offX, 5.2, p.offRot);
  } else {
    part(x, r.body, 0, 0.4, 0);
    part(x, r.weapon, r.hand[0], r.hand[1], -p.weaponRot);
    part(x, r.foot, p.footL[0], p.footL[1], p.footL[2]);
    part(x, r.foot, p.footR[0], p.footR[1], p.footR[2]);
  }
  x.restore();
}

// ---------- layout ----------

const CELL_W = 27 * S, LABEL_W = 150, PARTS_X0 = 12, PS = S * 1.1;
const nFrames = frames('unit.knight', 'humanoid').length;
const PARTS_W = 50 * PS;
const W = LABEL_W + nFrames * CELL_W + PARTS_X0 + PARTS_W;
const FRAMES_R = LABEL_W + nFrames * CELL_W + PARTS_X0;

type Placed = { lbl: string; p: PartTex; x: number; y: number };
/** Parts flow left to right in the right column; returns their spots (relative to the row top) and the height used. */
function layoutParts(r: Rig): { list: Placed[]; h: number } {
  const parts: [string, PartTex | undefined][] = [['kafa', r.head], ['göz kırpma', r.blink], ...MOODS.map((m) => [MOOD_TR[m] ?? m, r.moods?.[m]] as [string, PartTex | undefined]), ['gövde', r.body], ['silah', r.weapon], ['sol el', r.off], ['sırt', r.back], ['ayak / tekerlek', r.foot]];
  const list: Placed[] = [];
  let px = 0, py = 8, lineH = 0;
  for (const [lbl, p] of parts) {
    if (!p) continue;
    const pw = p.w * PS, ph = p.h * PS;
    if (px > 0 && px + pw > PARTS_W) { px = 0; py += lineH + 18; lineH = 0; }
    list.push({ lbl, p, x: px, y: py });
    px += Math.max(pw, 40) + 10; lineH = Math.max(lineH, ph);
  }
  return { list, h: py + lineH + 18 };
}
const MOOD_TR: Record<string, string> = { joy: 'sevinç yüzü', fear: 'korku yüzü', love: 'aşk yüzü' };

const rows = keys.map((k) => {
  const r = rigFor(k);
  const kind = (r.machine ?? 'humanoid') as RigKind;
  const top = 16 * S * r.scale, body = 22 * S * r.scale, bottom = 10 * S + 16;
  const parts = layoutParts(r);
  return { k, r, kind, top, body, parts, h: Math.max(top + body + bottom, parts.h + 4) };
});
const HEADER = 70;
const H = HEADER + rows.reduce((a, r) => a + r.h + 4, 0) + 20;

const c = document.getElementById('sheet') as HTMLCanvasElement;
c.width = Math.ceil(W); c.height = Math.ceil(H);
const x = c.getContext('2d')!;
x.imageSmoothingEnabled = true;
x.fillStyle = '#efe6d2'; x.fillRect(0, 0, W, H);
x.fillStyle = '#1b1020';
x.font = 'bold 22px Georgia, serif';
x.fillText('Reelkeep · karakterler ve hareketleri', 16, 30);
x.font = '13px Georgia, serif';
x.fillText('Soldan sağa: bekleme, yürüme döngüsü, saldırı (hazırlık → vuruş → toparlanma), darbe alma, sevinç, belirme, yere düşme. En sağda: yeniden çizilecek parçalar (kırmızı nokta = dönme/eklem noktası).', 16, 52);

let y = HEADER;
for (const { k, r, kind, top, body, parts, h } of rows) {
  const facing = k.startsWith('enemy.') ? -1 : 1;
  x.fillStyle = k.startsWith('enemy.') ? '#e6d6cf' : '#dfe3d2';
  x.fillRect(0, y, W, h);
  x.fillStyle = 'rgba(27,16,32,0.18)'; x.fillRect(0, y + h - 1, W, 1);
  x.fillStyle = '#1b1020';
  x.font = 'bold 15px Georgia, serif';
  x.fillText(nameOf(k), 10, y + 22);
  x.font = '11px monospace';
  x.fillStyle = '#5a4a5a';
  x.fillText(k, 10, y + 38);
  x.fillText(`yürüyüş: ${GAIT[k] ?? (kind === 'humanoid' ? 'hop' : 'roll')}`, 10, y + 52);
  if (kind === 'humanoid') x.fillText(`saldırı: ${attackStyle(k)}`, 10, y + 66);
  const gy = y + top + body;
  frames(k, kind).forEach((f, i) => {
    const cx = LABEL_W + i * CELL_W + CELL_W / 2;
    x.fillStyle = 'rgba(27,16,32,0.10)';
    x.beginPath(); x.ellipse(cx, gy, 7 * S * r.scale, 1.6 * S, 0, 0, Math.PI * 2); x.fill();
    x.save();
    x.beginPath(); x.rect(cx - CELL_W / 2, y, CELL_W, h); x.clip();
    x.translate(cx, gy);
    x.scale(S, -S);
    drawPuppet(x, r, kind, pose(f.st, f.now, kind, false), facing, f.mood);
    x.restore();
    x.fillStyle = '#5a4a5a'; x.font = '10px Georgia, serif'; x.textAlign = 'center';
    x.fillText(f.label, cx, y + h - 6);
    x.textAlign = 'left';
  });
  x.fillStyle = 'rgba(27,16,32,0.18)'; x.fillRect(FRAMES_R - 6, y + 4, 1, h - 8);
  for (const { lbl, p, x: ox, y: oy } of parts.list) {
    const px = FRAMES_R + ox, py = y + oy, pw = p.w * PS, ph = p.h * PS;
    x.strokeStyle = 'rgba(27,16,32,0.25)'; x.strokeRect(px, py, pw, ph);
    x.drawImage(p.canvas, px, py, pw, ph);
    x.fillStyle = '#d0202a'; x.beginPath(); x.arc(px + p.px * pw, py + (1 - p.py) * ph, 3, 0, 7); x.fill();
    x.fillStyle = '#5a4a5a'; x.font = '10px Georgia, serif';
    x.fillText(lbl, px, py + ph + 12);
  }
  y += h + 4;
}
(window as unknown as { __sheetDone: boolean }).__sheetDone = true;
