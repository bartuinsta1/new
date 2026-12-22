// The table the paper model stands on: a drawn map for the ground, cut-out hills, folded mountains, a sun
// and moon carried round on a wooden arm, and clockwork that lifts the castle out of the page.
import * as THREE from 'three';
import { COL, gear, mountainGeo, rng } from '../../dev/saga/props';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const back = (t: number, s = 1.2) => { t = clamp(t) - 1; return 1 + (s + 1) * t ** 3 + s * t * t; };
export { smooth };

const mat = (col: string, lift = 0.15, side: THREE.Side = THREE.FrontSide) => { const m = new THREE.MeshLambertMaterial({ color: col, side }); m.userData.ink = { lift }; return m; };
/** Saga props come with the trailer's own material; give them a plain one that `inkify` converts. */
const reskin = (m: THREE.Mesh, col: string, lift = 0.1) => { m.material = mat(col, lift); return m; };

// the drawn ground covers x -420..900, z -560..150
const GX0 = -420, GX1 = 900, GZ0 = -560, GZ1 = 150;

function drawMap(scale: number): THREE.CanvasTexture {
  const w = GX1 - GX0, h = GZ1 - GZ0;
  const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const x = c.getContext('2d')!; x.scale(scale, scale); x.translate(-GX0, -GZ0);
  const R = rng(4242), pen = '#2a1a12';
  x.fillStyle = '#ffffff'; x.fillRect(GX0, GZ0, w, h);
  x.lineCap = x.lineJoin = 'round';
  // washes of thin colour
  for (let i = 0; i < 120; i++) {
    const u = lerp(GX0, GX1, R()), v = lerp(GZ0, GZ1, R()), r = 20 + R() * 80, col = ['#b9c08a', '#c6b07a', '#a9b98a', '#d6b48a'][i % 4]!;
    const g = x.createRadialGradient(u, v, r * 0.1, u, v, r); g.addColorStop(0, col); g.addColorStop(0.75, col); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.globalAlpha = 0.2 + R() * 0.14; x.fillStyle = g; x.fillRect(u - r, v - r, 2 * r, 2 * r);
  }
  x.globalAlpha = 1;
  // surveyor's lines fanning out from two compass points
  x.strokeStyle = pen;
  for (const [cx, cz] of [[20, 60], [640, -200]] as const) for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; x.globalAlpha = 0.28; x.lineWidth = 0.35; x.beginPath(); x.moveTo(cx, cz); x.lineTo(cx + Math.cos(a) * 1200, cz + Math.sin(a) * 1200); x.stroke(); }
  x.globalAlpha = 1;
  // a river behind the castle
  for (const o of [-7, 7]) { x.lineWidth = 0.9; x.beginPath(); for (let u = GX0; u <= GX1; u += 8) { const v = -300 + 26 * Math.sin(u * 0.012) + 7 * Math.sin(u * 0.05) + o; if (u === GX0) x.moveTo(u, v); else x.lineTo(u, v); } x.stroke(); }
  x.strokeStyle = '#5f86a5'; x.lineWidth = 11; x.globalAlpha = 0.45; x.beginPath(); for (let u = GX0; u <= GX1; u += 8) { const v = -300 + 26 * Math.sin(u * 0.012) + 7 * Math.sin(u * 0.05); if (u === GX0) x.moveTo(u, v); else x.lineTo(u, v); } x.stroke(); x.globalAlpha = 1;
  // the king's road, with cart ruts, running in from the left to the gate
  x.fillStyle = '#d9b98c'; x.globalAlpha = 0.75; x.fillRect(GX0, -7, 760, 26); x.globalAlpha = 1; x.strokeStyle = pen;
  for (const v of [-7, 19]) { x.lineWidth = 0.9; for (let u = GX0; u < 340; u += 11) { x.beginPath(); x.moveTo(u, v + (R() - 0.5) * 1.6); x.lineTo(u + 7 + R() * 3, v + (R() - 0.5) * 1.6); x.stroke(); } }
  for (const v of [1, 11]) { x.lineWidth = 0.5; for (let u = GX0; u < 330; u += 16) { x.globalAlpha = 0.6; x.beginPath(); x.moveTo(u, v + (R() - 0.5)); x.lineTo(u + 5 + R() * 9, v + (R() - 0.5)); x.stroke(); } }
  x.globalAlpha = 1;
  // tufts, stones and little drawn hills
  for (let i = 0; i < 1500; i++) {
    const u = lerp(GX0, GX1, R()), v = lerp(GZ0, GZ1, R()), k = R(), s = 0.8 + R() * 0.8;
    if (v > -12 && v < 24 && u < 345) continue;
    if (k < 0.1 && v < -60) { const a = 9 * s; x.lineWidth = 0.8; x.beginPath(); x.moveTo(u - a, v); x.quadraticCurveTo(u, v - a * 1.3, u + a, v); x.stroke(); for (let j = 1; j < 5; j++) { x.lineWidth = 0.4; x.beginPath(); x.moveTo(u + a * 0.18 * j, v - a * 0.55 + j * 0.5); x.lineTo(u + a * 0.2 * j - 1.5, v - 1); x.stroke(); } }
    else if (k < 0.75) { x.lineWidth = 0.55; for (let j = -1; j < 2; j++) { x.beginPath(); x.moveTo(u + j * 1.1, v); x.lineTo(u + j * 1.9, v - 3 * s); x.stroke(); } }
    else { x.lineWidth = 0.5; x.beginPath(); x.ellipse(u, v, 1.6 * s, 0.9 * s, 0, 0, 7); x.stroke(); }
  }
  // the ring the clockwork castle rises through
  const cx = 350, cz = -40;
  for (const [r, lw] of [[150, 1.1], [154, 0.4], [138, 0.4]] as const) { x.lineWidth = lw; x.beginPath(); x.arc(cx, cz, r, 0, 7); x.stroke(); }
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, r = i % 6 ? 146 : 142; x.lineWidth = i % 6 ? 0.4 : 1; x.beginPath(); x.moveTo(cx + Math.cos(a) * r, cz + Math.sin(a) * r); x.lineTo(cx + Math.cos(a) * 150, cz + Math.sin(a) * 150); x.stroke(); }
  // a compass rose in the near corner
  x.save(); x.translate(20, 60); for (const r of [22, 20.5, 9]) { x.lineWidth = 0.5; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }
  for (let i = 0; i < 16; i++) { const L = i % 4 === 0 ? 28 : i % 2 === 0 ? 19 : 12; x.save(); x.rotate((i * Math.PI) / 8); x.lineWidth = 0.5; x.beginPath(); x.moveTo(0, -L); x.lineTo(2.6, -4); x.lineTo(0, 0); x.closePath(); x.fillStyle = i % 4 === 0 ? '#8f2a24' : pen; x.fill(); x.beginPath(); x.moveTo(0, -L); x.lineTo(-2.6, -4); x.lineTo(0, 0); x.closePath(); x.stroke(); x.restore(); } x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** One sheet of card cut into a skyline. */
function flat(w: number, edge: (u: number) => number, col: string, lift: number): THREE.Mesh {
  const s = new THREE.Shape(); s.moveTo(-w / 2, -6);
  for (let i = 0; i <= 160; i++) { const u = i / 160; s.lineTo(-w / 2 + u * w, edge(u)); }
  s.lineTo(w / 2, -6); s.closePath();
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }), mat(col, lift));
}

interface Part { o: THREE.Object3D; kind: 'rise' | 'fold' | 'grow'; t0: number; dur: number; h: number; twist: number; p: THREE.Vector3; r: THREE.Euler; s: THREE.Vector3; done?: boolean }

export class PaperStage {
  readonly g = new THREE.Group();
  /** props of this stage that take part in the opening */
  private own: THREE.Object3D[] = [];
  private gears: { o: THREE.Object3D; sp: number }[] = [];
  private lifts: { o: THREE.Object3D; sp: number }[] = [];
  private arm = new THREE.Group();
  private clouds: THREE.Object3D[] = [];
  private parts: Part[] = [];
  private t = -1;
  /** seconds since the lifting gears came out */
  private upT = -1;
  private turn = 0;
  private boost = 0;
  readonly ground: THREE.Mesh;

  constructor() {
    const g = this.g; g.name = 'maket';
    const gm = new THREE.MeshLambertMaterial({ map: drawMap(2.6) }); gm.userData.ink = { lift: 0.1, inkMap: true, hatch: 0.8 };
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(GX1 - GX0, GZ1 - GZ0), gm);
    this.ground.rotation.x = -Math.PI / 2; this.ground.position.set((GX0 + GX1) / 2, 0, (GZ0 + GZ1) / 2); this.ground.receiveShadow = true;
    g.add(this.ground);
    const table = new THREE.Mesh(new THREE.PlaneGeometry(5200, 2600), mat('#cdbf9a', 0.3)); table.rotation.x = -Math.PI / 2; table.position.set(240, -1.2, -400); g.add(table);

    // cut-card hills, back to front
    const wave = (a: number, b: number, sd: number) => (u: number) => a + b * Math.sin(u * 9 + sd) + b * 0.5 * Math.sin(u * 23 + sd * 2);
    const pines = (base: (u: number) => number, n: number, h: number) => (u: number) => { const f = (u * n) % 1, i = Math.floor(u * n), k = 0.55 + 0.45 * Math.abs(Math.sin(i * 12.9)); return base(u) + (1 - Math.abs(f - 0.5) * 2) * h * k; };
    for (const [z, w, e, col, lift] of [[-520, 1700, wave(70, 16, 2), '#b9b2c4', 0.35], [-440, 1500, pines(wave(38, 12, 5), 62, 34), '#a9b79c', 0.25], [-355, 1300, pines(wave(14, 8, 1), 70, 30), '#93a57c', 0.2]] as const) {
      const m = flat(w, e, col, lift); m.position.set(240, 0, z); m.castShadow = m.receiveShadow = true; g.add(m); this.own.push(m);
    }
    const R = rng(11);
    for (let i = 0; i < 15; i++) {
      const m = new THREE.Mesh(mountainGeo(i + 3, 90, 150), mat('#d9cfc0', 0.35)); const s = 0.8 + R() * 0.9;
      m.position.set(-460 + i * 100 + R() * 40, -4, -600 - R() * 130); m.scale.set(s, s, s); m.rotation.y = R() * 6; m.castShadow = m.receiveShadow = true; g.add(m); this.own.push(m);
    }
    // clockwork showing at the edges of the model
    const cog = (r: number, n: number, x: number, y: number, z: number, sp: number, ry = 0, col: string = COL.wood2) => { const c = reskin(gear(r, n, r * 0.13), col); c.position.set(x, y, z); const h = new THREE.Group(); h.add(c); h.rotation.y = ry; h.position.set(x, y, z); c.position.set(0, 0, 0); c.castShadow = c.receiveShadow = true; g.add(h); this.gears.push({ o: c, sp }); this.own.push(h); return h; };
    cog(46, 22, -70, 16, -205, 0.5); cog(27, 13, 1, 34, -200, -0.85, 0, COL.gold); cog(60, 28, 690, 18, -235, -0.4); cog(30, 14, 612, 40, -228, 0.8, 0, COL.gold);
    cog(18, 12, 196, 6, -96, 0.9); 
    // the lifting gears: they only show while something is being raised
    for (const [x, z, r, sp] of [[262, 8, 15, 1.4], [330, 9, 21, -1], [392, 11, 13, 1.7], [452, 6, 24, -0.9], [120, 4, 12, 1.8]] as const) { const c = reskin(gear(r, Math.round(r * 0.8), 2.6), r > 20 ? COL.wood2 : COL.gold); c.position.set(x, -r * 2, z); c.castShadow = true; c.visible = false; c.userData.r = r; g.add(c); this.lifts.push({ o: c, sp }); }

    // sun and moon on one arm, turning about a hub behind the mountains
    const beam = new THREE.Mesh(new THREE.BoxGeometry(6, 760, 3), mat(COL.wood, 0)); this.arm.add(beam);
    const sun = new THREE.Group(); sun.add(reskin(gear(46, 18, 5), '#f0b840', 0)); const face = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 9, 40), mat('#ffd76a', 0)); face.rotation.x = Math.PI / 2; sun.add(face); sun.position.y = 380; this.arm.add(sun); this.gears.push({ o: sun, sp: 0.3 });
    const ms = new THREE.Shape(); ms.absarc(0, 0, 42, 0.6, Math.PI * 2 - 0.6, false); ms.absarc(20, 0, 32, Math.PI * 2 - 0.95, 0.95, true); ms.closePath();
    const moon = new THREE.Mesh(new THREE.ExtrudeGeometry(ms, { depth: 5, bevelEnabled: false, curveSegments: 40 }), mat('#fff6da', 0.2)); moon.position.y = -380; moon.rotation.z = Math.PI; this.arm.add(moon);
    for (const o of [sun, moon]) o.traverse((q) => { const m = (q as THREE.Mesh).material as THREE.Material | undefined; if (m) m.userData.ink = { ...m.userData.ink, even: 1 }; });
    this.arm.position.set(240, 30, -760); g.add(this.arm);
    // clouds hang on threads
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Shape(); s.moveTo(-34, 0); s.bezierCurveTo(-46, 16, -22, 24, -16, 16); s.bezierCurveTo(-12, 34, 14, 34, 16, 18); s.bezierCurveTo(28, 26, 44, 12, 34, 0); s.closePath();
      const c = new THREE.Group(); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false }), mat('#f6f0e4', 0.7)); (m.material as THREE.Material).userData.ink = { lift: 0.7, even: 0.9 }; c.add(m);
      for (const dx of [-16, 18]) { const th = new THREE.Mesh(new THREE.BoxGeometry(0.6, 400, 0.6), mat('#6b5d62', 0)); th.position.set(dx, 218, 1); c.add(th); }
      c.position.set(-220 + i * 175, 190 + (i % 3) * 34, -420 - (i % 2) * 90); c.scale.setScalar(1 + (i % 3) * 0.3); g.add(c); this.clouds.push(c);
    }
  }

  get busy() { return this.t >= 0; }

  /**
   * Fold everything away and raise it again. `things` are scene objects with the way each comes up;
   * where they stand decides when: the wave runs outwards from the gate.
   */
  raise(things: { o: THREE.Object3D; kind?: Part['kind']; late?: number }[], withStage: boolean, from: THREE.Vector3) {
    const t1 = Math.max(0, this.t);
    const busyWith = new Set(this.parts.filter((q) => !q.done).map((q) => q.o));
    const box = new THREE.Box3(), v = new THREE.Vector3(), R = rng(7);
    const add = (o: THREE.Object3D, kind: Part['kind'] | undefined, late: number) => {
      if (busyWith.has(o)) return;
      box.setFromObject(o); if (box.isEmpty()) return;
      const h = box.max.y - Math.min(0, box.min.y), size = box.getSize(v).length(); box.getCenter(v);
      const d = Math.hypot(v.x - from.x, (v.z - from.z) * 0.8);
      const k = kind ?? (h > 38 ? 'rise' : size > 14 && size < 40 ? 'fold' : 'grow');
      this.parts.push({ o, kind: k, t0: t1 + late + 0.25 + (d / 520) * 1.9 + R() * 0.25, dur: k === 'rise' ? 1.25 : 0.75, h: h + 8, twist: k === 'rise' && size < 170 ? (R() - 0.5) * 1.6 : 0, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() });
    };
    for (const t of things) add(t.o, t.kind, t.late ?? 0);
    if (withStage) for (const o of this.own) add(o, 'rise', 0.1);
    this.t = t1; this.upT = 0;
    this.pose();
  }
  /** Put every piece exactly where the game left it. */
  settle() {
    // newest first, so something raised twice ends at its true place
    for (const p of this.parts) if (!p.done) { p.o.position.copy(p.p); p.o.rotation.copy(p.r); p.o.scale.copy(p.s); }
    this.parts = []; this.t = -1;
    for (const l of this.lifts) l.o.visible = false;
  }
  whirl(n: number) { this.boost = Math.max(this.boost, n); }

  private pose() {
    let left = 0;
    for (const p of this.parts) {
      if (p.done) continue;
      const u = (this.t - p.t0) / p.dur;
      if (u >= 1) { p.done = true; p.o.position.copy(p.p); p.o.rotation.copy(p.r); p.o.scale.copy(p.s); continue; }
      left++;
      const k = u <= 0 ? 0 : back(u, p.kind === 'rise' ? 0.7 : 1.7);
      if (p.kind === 'rise') { p.o.position.set(p.p.x, p.p.y - p.h * (1 - k), p.p.z); p.o.rotation.y = p.r.y + p.twist * (1 - smooth(u)); }
      else if (p.kind === 'fold') { p.o.rotation.x = p.r.x - (Math.PI / 2) * (1 - k); p.o.scale.copy(p.s).multiplyScalar(u <= 0 ? 0.001 : 1); }
      else p.o.scale.copy(p.s).multiplyScalar(Math.max(0.001, k));
    }
    if (!left) this.settle();
  }

  /** `k`: how far into the night the arm has turned. */
  update(dt: number, now: number, k: number) {
    this.boost = Math.max(0, this.boost - dt * 1.4);
    this.turn += dt * (0.22 + this.boost * 2.2 + (this.busy ? 2 : 0));
    for (const c of this.gears) c.o.rotation.z = this.turn * c.sp;
    this.arm.rotation.z = -0.35 + smooth(k) * Math.PI;
    this.clouds.forEach((c, i) => { c.position.x += dt * (1.5 + i * 0.4); if (c.position.x > 900) c.position.x = -420; c.rotation.z = Math.sin(now * 0.5 + i) * 0.03; });
    if (this.t >= 0) { this.t += dt; this.upT += dt; this.pose(); }
    const up = this.t >= 0 ? smooth(this.upT / 0.5) * (1 - smooth((this.upT - 2.3) / 0.7)) : 0;
    for (const l of this.lifts) { const r = l.o.userData.r as number; l.o.visible = up > 0.01; l.o.position.y = lerp(-r * 1.3, r * 0.35, up); l.o.rotation.z = this.turn * l.sp * 1.6; }
  }
}

// ---------------------------------------------------------------- camera moves
export interface Key { t: number; pos: [number, number, number]; look: [number, number, number]; zoom?: number }
/** A camera move given as offsets from the game's own camera; it always lands back on it. */
export class Move {
  t = 0;
  constructor(readonly keys: Key[], readonly bars = 0) {}
  get dur() { return this.keys[this.keys.length - 1]!.t; }
  sample(): { pos: THREE.Vector3; look: THREE.Vector3; zoom: number } {
    const K = this.keys, n = K.length; let i = 0; while (i < n - 2 && this.t > K[i + 1]!.t) i++;
    const a = K[i]!, b = K[i + 1]!, h = b.t - a.t, u = clamp((this.t - a.t) / h), pa = K[Math.max(0, i - 1)]!, pb = K[Math.min(n - 1, i + 2)]!;
    // monotone-ish Hermite: eases in and out at the ends, flows through the middle keys
    const f = (g: (k: Key) => number) => { const d = (g(b) - g(a)) / h; const sl = (p: Key, q: Key, r: Key) => { const d0 = (g(q) - g(p)) / Math.max(1e-3, q.t - p.t), d1 = (g(r) - g(q)) / Math.max(1e-3, r.t - q.t); return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1); }; const m0 = i === 0 ? 0 : sl(pa, a, b), m1 = i === n - 2 ? 0 : sl(a, b, pb); void d; const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * g(a) + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * g(b) + (u3 - u2) * h * m1; };
    const v = (w: 'pos' | 'look') => new THREE.Vector3(f((k) => k[w][0]), f((k) => k[w][1]), f((k) => k[w][2]));
    return { pos: v('pos'), look: v('look'), zoom: f((k) => k.zoom ?? 1) };
  }
}
