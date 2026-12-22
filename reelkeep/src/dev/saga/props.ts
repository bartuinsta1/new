// Paper-and-clockwork models for the saga trailer. Everything that rises out of the map is a `Rig`:
// a group plus a list of moving parts, posed by one number (0 = folded away under the page, 1 = built).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ink, type MatOpt } from './sketch';
import { portrait, icon } from '../../render/art';

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const outC = (t: number) => 1 - (1 - clamp(t)) ** 3;
export const inC = (t: number) => clamp(t) ** 3;
export const back = (t: number, s = 1.4) => { t = clamp(t) - 1; return 1 + (s + 1) * t ** 3 + s * t * t; };
export const prog = (u: number, a: number, b: number) => clamp((u - a) / (b - a));
export function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const COL = {
  paper: '#ffffff', stone: '#e4dccd', stone2: '#cfc5b8', dark: '#6b5d62', black: '#4a3f46', wood: '#d3a877', wood2: '#b48659', red: '#cc5b4b', wine: '#a14a50',
  gold: '#efc566', moss: '#b4ba86', sick: '#b3c78c', bone: '#fbf2dc', violet: '#6a4f86', blue: '#6f8fb8', iron: '#8d8a90', ash: '#8a7a78',
};

export class Rig {
  g = new THREE.Group();
  private parts: ((u: number) => void)[] = [];
  spinners: { o: THREE.Object3D; sp: number }[] = [];
  add(o: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Object3D { o.position.set(x, y, z); this.g.add(o); return o; }
  /** Climbs out of the page, optionally turning as it comes. */
  rise(o: THREE.Object3D, h: number, a: number, b: number, twist = 0) {
    const y = o.position.y, r = o.rotation.y;
    this.parts.push((u) => { const k = back(prog(u, a, b), 0.9); o.position.y = y - h * (1 - k); o.rotation.y = r + twist * (1 - outC(prog(u, a, b))); o.visible = u > a; });
    return o;
  }
  /** Unfolds upright like a page of a pop-up book. */
  fold(o: THREE.Object3D, a: number, b: number, dir = 1) {
    this.parts.push((u) => { const k = back(prog(u, a, b), 1.7); o.rotation.x = (-Math.PI / 2) * dir * (1 - k); o.visible = u > a; });
    return o;
  }
  grow(o: THREE.Object3D, a: number, b: number) {
    this.parts.push((u) => { const k = Math.max(0.001, back(prog(u, a, b), 1.6)); o.scale.setScalar(k); o.visible = u > a; });
    return o;
  }
  spin(o: THREE.Object3D, sp: number) { this.spinners.push({ o, sp }); return o; }
  set(u: number, turn = 0) { for (const p of this.parts) p(u); for (const s of this.spinners) s.o.rotation.z = turn * s.sp; }
}

export function mesh(geo: THREE.BufferGeometry, col: string, o: MatOpt = {}): THREE.Mesh {
  const m = new THREE.Mesh(geo, ink(col, o)); m.castShadow = m.receiveShadow = true; return m;
}
export const box = (w: number, h: number, d: number, col: string, o: MatOpt = {}) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return mesh(g, col, o); };
export const cyl = (r0: number, r1: number, h: number, col: string, o: MatOpt = {}, seg = 18) => { const g = new THREE.CylinderGeometry(r1, r0, h, seg); g.translate(0, h / 2, 0); return mesh(g, col, { polar: Math.max(r0, r1), ...o }); };
export const cone = (r: number, h: number, col: string, o: MatOpt = {}, seg = 18) => { const g = new THREE.ConeGeometry(r, h, seg); g.translate(0, h / 2, 0); return mesh(g, col, { polar: r * 0.8, ...o }); };

export function gear(r: number, teeth: number, w: number, col = COL.wood2): THREE.Mesh {
  const s = new THREE.Shape(); const th = (2 * Math.PI * r) / teeth * 0.5; const ro = r + th * 0.9;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2, d = (Math.PI * 2) / teeth;
    for (const [k, rr] of [[0, r], [0.22, r], [0.3, ro], [0.62, ro], [0.7, r]] as const) { const x = Math.cos(a + d * k) * rr, y = Math.sin(a + d * k) * rr; if (i === 0 && k === 0) s.moveTo(x, y); else s.lineTo(x, y); }
  }
  s.closePath();
  const n = r > 2 ? 6 : 4;
  for (let i = 0; i < n; i++) {
    const h = new THREE.Path(), a0 = ((i + 0.16) / n) * Math.PI * 2, a1 = ((i + 0.84) / n) * Math.PI * 2, ri = r * 0.3, re = r * 0.76;
    for (let j = 0; j <= 6; j++) { const a = lerp(a0, a1, j / 6); if (j) h.lineTo(Math.cos(a) * re, Math.sin(a) * re); else h.moveTo(Math.cos(a) * re, Math.sin(a) * re); }
    for (let j = 6; j >= 0; j--) { const a = lerp(a0, a1, j / 6); h.lineTo(Math.cos(a) * ri, Math.sin(a) * ri); }
    h.closePath(); s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -w / 2);
  return mesh(g, col);
}

export function crenels(w: number, d: number, n: number, m: number, s = 0.55, h = 0.8): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  const put = (x: number, z: number) => { const g = new THREE.BoxGeometry(s, h, s); g.translate(x, h / 2, z); gs.push(g); };
  for (let i = 0; i <= n; i++) { const x = -w / 2 + (w * i) / n; put(x, -d / 2); if (d > 0) put(x, d / 2); }
  for (let i = 1; i < m; i++) { const z = -d / 2 + (d * i) / m; put(-w / 2, z); put(w / 2, z); }
  return mergeGeometries(gs)!;
}
export function ringCrenels(r: number, n: number, s = 0.55, h = 0.8): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) { const g = new THREE.BoxGeometry(s, h, s * 0.8); g.translate(0, h / 2, r); g.rotateY((i / n) * Math.PI * 2); gs.push(g); }
  return mergeGeometries(gs)!;
}

export function flag(col: string, w = 2, h = 1.2, pole = 2.6): THREE.Group {
  const g = new THREE.Group(); g.add(cyl(0.07, 0.07, pole, COL.wood2, {}, 6));
  const pg = new THREE.PlaneGeometry(w, h, 10, 3); const p = pg.attributes.position!;
  for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + w / 2) / w; if (u > 0.95) p.setX(i, p.getX(i) - (Math.abs(p.getY(i)) < h * 0.2 ? w * 0.22 : 0)); }
  pg.translate(w / 2, pole - h / 2, 0); pg.computeVertexNormals();
  const m = mesh(pg, col, { side: THREE.DoubleSide, hatch: 0.8 }); m.userData.flag = w; g.add(m); flags.push(m); return g;
}
export const flags: THREE.Mesh[] = [];
export function waveFlags(t: number) {
  for (const f of flags) { const p = f.geometry.attributes.position!; const w = f.userData.flag as number; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 3.2 / Math.sqrt(w) - t * 7 + f.id) * 0.16 * (x / w) * w * 0.7); } p.needsUpdate = true; f.geometry.computeVertexNormals(); }
}

/** A round tower that telescopes up in three stages, then drops its cap. */
export function tower(rig: Rig, x: number, z: number, r: number, h: number, a: number, b: number, o: { wall?: string; roof?: string | null; roofH?: number; flag?: string } = {}) {
  const wall = o.wall ?? COL.stone, d = b - a, g = new THREE.Group();
  rig.add(g, x, 0, z);
  const st = [[1.0, 0, 0.42], [0.88, 0.38, 0.36], [0.78, 0.7, 0.3]] as const;
  let holder: THREE.Object3D = g;
  st.forEach(([k, y, hh], i) => {
    const s = cyl(r * k * 1.04, r * k, h * hh, wall, { pat: 1 }); s.position.y = i === 0 ? 0 : h * (y - st[i - 1]![1]); holder.add(s);
    const rim = cyl(r * k * 1.12, r * k * 1.12, h * 0.035, COL.stone2, {}); rim.position.y = h * hh - h * 0.035; s.add(rim);
    rig.rise(s, h * (hh + 0.06), a + d * i * 0.2, a + d * (0.45 + i * 0.2), i % 2 ? 0.9 : -0.9);
    if (i === 1 || i === 2) for (const an of [0.4, 2.3, 4.2]) { const w = box(r * 0.18, h * 0.09, r * 0.2, COL.black); w.position.set(Math.sin(an) * r * k * 0.97, h * hh * 0.45, Math.cos(an) * r * k * 0.97); w.rotation.y = an; s.add(w); }
    holder = s;
  });
  const top = new THREE.Group(); top.position.y = h * 0.3; holder.add(top);
  top.add(cyl(r * 0.8, r * 1.06, h * 0.06, COL.stone2)); const cr = mesh(ringCrenels(r * 0.95, 10, r * 0.26, r * 0.34), wall); cr.position.y = h * 0.06; top.add(cr);
  rig.grow(top, a + d * 0.66, a + d * 0.86);
  if (o.roof !== null) {
    const rf = cone(r * 1.02, o.roofH ?? r * 2.3, o.roof ?? COL.red, { pat: 3 }); rf.position.y = h * 0.06 + r * 0.12; top.add(rf); rig.rise(rf, 0, a + d * 0.7, b, 5);
    rig.grow(rf, a + d * 0.72, b);
    if (o.flag) { const f = flag(o.flag, r * 1.15, r * 0.6, r * 1.5); f.position.y = (o.roofH ?? r * 2.3) * 0.94; rf.add(f); }
  } else if (o.flag) { const f = flag(o.flag, r * 1.3, r * 0.75, r * 2); f.position.y = h * 0.06; top.add(f); rig.grow(f, a + d * 0.8, b); }
  return g;
}

export function wall(rig: Rig, x: number, z: number, len: number, h: number, ry: number, a: number, b: number, col = COL.stone) {
  const g = new THREE.Group(); g.rotation.y = ry; rig.add(g, x, 0, z);
  const w = box(len, h, 1.1, col, { pat: 1 }); g.add(w);
  const c = mesh(crenels(len - 0.6, 0.9, Math.round(len / 1.15), 1, 0.5, 0.65), col); c.position.y = h; w.add(c);
  const l = box(len + 0.05, 0.25, 1.35, COL.stone2); l.position.y = h - 0.3; w.add(l);
  rig.rise(w, h + 0.9, a, b); return w;
}

export function house(rig: Rig, x: number, z: number, s: number, ry: number, a: number, b: number, roofC = COL.red): { body: THREE.Group; roof: THREE.Object3D } {
  const g = new THREE.Group(); g.rotation.y = ry; rig.add(g, x, 0, z);
  const body = new THREE.Group(); g.add(body);
  body.add(box(2.6 * s, 1.7 * s, 2 * s, COL.paper, { pat: 2 }));
  const sh = new THREE.Shape(); sh.moveTo(-1.55 * s, 0); sh.lineTo(0, 1.75 * s); sh.lineTo(1.55 * s, 0); sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: 2.5 * s, bevelEnabled: false }); rg.translate(0, 0, -1.25 * s);
  const roof = new THREE.Group(); roof.position.y = 1.7 * s; roof.add(mesh(rg, roofC, { pat: 3 })); g.add(roof);
  const door = box(0.6 * s, 1.05 * s, 0.1, COL.wood2, { pat: 2 }); door.position.set(0.4 * s, 0, 1.0 * s); body.add(door);
  const win = box(0.45 * s, 0.45 * s, 0.1, COL.black); win.position.set(-0.65 * s, 0.75 * s, 1.0 * s); body.add(win);
  const ch = box(0.4 * s, 1.1 * s, 0.4 * s, COL.stone, { pat: 1 }); ch.position.set(0.75 * s, 0.7 * s, -0.4 * s); roof.add(ch);
  rig.fold(body, a, lerp(a, b, 0.6)); rig.rise(roof, 0, lerp(a, b, 0.35), b, 1.6); rig.grow(roof, lerp(a, b, 0.35), b);
  return { body, roof };
}

/** Folded-paper mountain. */
export function mountainGeo(seed: number, r: number, h: number): THREE.BufferGeometry {
  const R = rng(seed), seg = 9, g = new THREE.ConeGeometry(r, h, seg, 4).toNonIndexed(); g.translate(0, h / 2, 0);
  const p = g.attributes.position!; const off = new Map<string, [number, number, number]>();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
    if (!off.has(k)) { const y = p.getY(i) / h; off.set(k, y > 0.97 ? [(R() - 0.5) * r * 0.2, 0, 0] : [(R() - 0.5) * r * 0.42, y < 0.02 ? 0 : (R() - 0.5) * h * 0.14, (R() - 0.5) * r * 0.42]); }
    const o = off.get(k)!; p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]);
  }
  g.computeVertexNormals(); return g;
}
export function treeGeo(s = 1): THREE.BufferGeometry {
  const a = new THREE.CylinderGeometry(0.12 * s, 0.16 * s, 0.8 * s, 5); a.translate(0, 0.4 * s, 0);
  const c1 = new THREE.ConeGeometry(0.95 * s, 1.5 * s, 7); c1.translate(0, 1.35 * s, 0); const c2 = new THREE.ConeGeometry(0.7 * s, 1.35 * s, 7); c2.translate(0, 2.2 * s, 0); const c3 = new THREE.ConeGeometry(0.42 * s, 1.1 * s, 7); c3.translate(0, 3 * s, 0);
  return mergeGeometries([a, c1, c2, c3])!;
}

// ------------------------------------------------------------ paper figures
const figCache = new Map<string, { tex: THREE.Texture; asp: number }>();
function cutout(src: HTMLCanvasElement, flip: boolean, pad: number): { tex: THREE.Texture; asp: number } {
  const x0 = src.getContext('2d')!, d = x0.getImageData(0, 0, src.width, src.height).data; let l = 1e9, r = 0, t = 1e9, b = 0;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (d[(y * src.width + x) * 4 + 3]! > 40) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
  const w = r - l + 1, h = b - t + 1, k = 640 / h, W = Math.round(w * k + pad * 2), H = Math.round(h * k + pad * 2);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!;
  const m = document.createElement('canvas'); m.width = W; m.height = H; const mx = m.getContext('2d')!;
  mx.imageSmoothingQuality = 'high'; if (flip) { mx.translate(W, 0); mx.scale(-1, 1); } mx.drawImage(src, l, t, w, h, pad, pad, w * k, h * k);
  const s = document.createElement('canvas'); s.width = W; s.height = H; const sx = s.getContext('2d')!; sx.drawImage(m, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#fffaf0'; sx.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.2832; x.drawImage(s, Math.cos(a) * pad * 0.8, Math.sin(a) * pad * 0.8); }
  x.drawImage(m, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4; return { tex, asp: W / H };
}
export function figTex(key: string, flip = false) {
  const id = key + flip; let f = figCache.get(id);
  if (!f) { const src = key.startsWith('sym.') || key.startsWith('relic.') || key.startsWith('ui.') ? icon(key)! : portrait(key); f = cutout(src, flip, 26); figCache.set(id, f); }
  return f;
}
const figMat = new Map<string, THREE.Material>();
/** A cut-out figure standing on a little paper foot; hinged at the ground. */
export function figure(key: string, h: number, flip = false, foot = true): THREE.Group {
  const f = figTex(key, flip), g = new THREE.Group(); const pg = new THREE.PlaneGeometry(h * f.asp, h); pg.translate(0, h / 2, 0);
  let m = figMat.get(key + flip) as THREE.MeshLambertMaterial | undefined;
  if (!m) { m = ink('#ffffff', { map: f.tex, cut: true, side: THREE.DoubleSide, hatch: 0.62, sat: 0.92, flat: 0.9 }); figMat.set(key + flip, m); }
  const p = new THREE.Mesh(pg, m); p.castShadow = p.receiveShadow = true; g.add(p); g.userData.plane = p;
  if (foot) { const b = box(h * f.asp * 0.7, h * 0.03, h * 0.26, COL.paper); g.add(b); }
  return g;
}

/** Paper flame: three drawings swapped like flip-book pages. */
const flameTex: THREE.Texture[] = [];
export function flame(h: number): THREE.Group {
  if (!flameTex.length) for (let k = 0; k < 4; k++) {
    const c = document.createElement('canvas'); c.width = 200; c.height = 300; const x = c.getContext('2d')!; const R = rng(k * 31 + 5);
    const shape = (s: number, col: string, lw: number) => {
      x.beginPath(); const cx = 100, by = 286; x.moveTo(cx - 74 * s, by - 20);
      const tips = [[-62, 120], [-22, 200], [14, 262], [50, 170], [72, 96]] as const; let px = -74;
      x.quadraticCurveTo(cx - 88 * s, by - 70 * s, cx + (-62 + (R() - 0.5) * 26) * s, by - (120 + R() * 40) * s);
      for (let i = 1; i < tips.length; i++) { const [tx, ty] = tips[i]!; const mx = (px + tx) / 2 + 10; x.quadraticCurveTo(cx + mx * s, by - (60 + R() * 50) * s, cx + (tx + (R() - 0.5) * 24) * s, by - (ty + (R() - 0.5) * 50) * s); px = tx; }
      x.quadraticCurveTo(cx + 90 * s, by - 40 * s, cx + 66 * s, by - 16); x.quadraticCurveTo(cx, by + 12, cx - 74 * s, by - 20); x.closePath(); x.fillStyle = col; x.fill(); if (lw) { x.lineWidth = lw * 0.7; x.strokeStyle = '#4a1a10'; x.lineJoin = 'round'; x.stroke(); }
    };
    shape(1, '#d8432c', 11); shape(0.66, '#f0912f', 6); shape(0.36, '#ffe08a', 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; flameTex.push(t);
  }
  const g = new THREE.Group();
  for (let i = 0; i < 1; i++) { const pg = new THREE.PlaneGeometry(h * 0.67, h); pg.translate(0, h / 2, 0); const m = new THREE.Mesh(pg, flameMat(0));  m.castShadow = false; m.position.z = i * 0.1; g.add(m); }
  return g;
}
const fm: THREE.Material[] = [];
function flameMat(k: number) { return (fm[k] ??= ink('#ffffff', { map: flameTex[k]!, cut: true, side: THREE.DoubleSide, hatch: 0, sat: 1.05, glow: 0.001, extra: { uniforms: {}, head: '', body: 'extraC = wash; extraK = .9;' } })); }
export function flickerFlame(f: THREE.Group, t: number, seed: number) { f.children.forEach((m, i) => { (m as THREE.Mesh).material = flameMat((Math.floor(t * 8 + seed * 3.7) + i) % 4); }); }

/** The smoke line keeps a pen's width: it thins to nothing instead of looming up in front of the lens. */
function smokeMat(rad: number): THREE.Material {
  const m = ink(COL.dark, { extra: { uniforms: { rad: { value: rad } }, head: '', body: '/*smoke*/' } }), o = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { o.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <common>', 'uniform float rad;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float sd = -(modelViewMatrix * vec4(position, 1.)).z; transformed -= normal * rad * (1. - smoothstep(5., 30., sd)); }'); };
  return m;
}
/** Smoke drawn as one long curling pen line. */
export function smoke(h: number, seed: number): THREE.Mesh {
  const R = rng(seed), pts: THREE.Vector3[] = []; const n = 90, ph = R() * 6;
  for (let i = 0; i < n; i++) { const u = i / n, r = h * 0.05 + h * 0.16 * u; pts.push(new THREE.Vector3(Math.cos(u * 26 + ph) * r + u * u * h * 0.5, u * h, Math.sin(u * 26 + ph) * r * 0.35)); }
  const m = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 320, h * 0.0042, 5), COL.dark); m.material = smokeMat(h * 0.0042); m.castShadow = false; m.userData.n = m.geometry.index!.count; return m;
}
export function drawSmoke(m: THREE.Mesh, a: number, b: number) { const n = m.userData.n as number; const s = Math.floor(clamp(a) * n / 30) * 30, e = Math.floor(clamp(b) * n / 30) * 30; m.geometry.setDrawRange(s, Math.max(0, e - s)); m.visible = e > s; }

const linkG = new THREE.TorusGeometry(0.62, 0.19, 7, 14); linkG.scale(1.25, 0.82, 1);
export class Chain {
  m: THREE.InstancedMesh; private o = new THREE.Object3D();
  constructor(readonly n: number, readonly size: number, col = COL.iron) { this.m = new THREE.InstancedMesh(linkG, ink(col), n); this.m.frustumCulled = false; this.m.castShadow = true; }
  /** Hang between two points; `snap` 0..1 throws the broken halves apart. */
  set(a: THREE.Vector3, b: THREE.Vector3, sag: number, shown = 1, snap = 0, t = 0) {
    const v = new THREE.Vector3(), w = new THREE.Vector3(), d = b.clone().sub(a);
    for (let i = 0; i < this.n; i++) {
      const at = (u: number, out: THREE.Vector3) => { out.copy(a).addScaledVector(d, u); out.y -= sag * 4 * u * (1 - u); out.y += Math.sin(t * 9 + u * 14) * sag * 0.05; };
      const u = i / (this.n - 1); at(u, v); at(Math.min(1, u + 0.01), w); if (u >= 1) { at(0.99, v); at(1, w); }
      this.o.position.copy(v); this.o.lookAt(w); this.o.rotateY(Math.PI / 2); this.o.rotateX(i % 2 ? Math.PI / 2 : 0);
      let k = u <= shown ? 1 : 0;
      if (snap > 0) { const side = u < 0.5 ? -1 : 1, near = 1 - Math.abs(u - 0.5) * 2; const h1 = Math.sin(i * 12.9) * 0.5 + 0.5, h2 = Math.sin(i * 78.2) * 0.5 + 0.5; this.o.position.addScaledVector(d, side * snap * near * 0.35); this.o.position.y += (snap * 9 * (0.4 + h1) - snap * snap * 34) * near * this.size + 0; this.o.rotateZ(snap * 9 * (h2 - 0.5)); this.o.position.x += (h2 - 0.5) * snap * 8 * near * this.size; if (snap >= 1) k = 0; }
      this.o.scale.setScalar(this.size * k); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix);
    }
    this.m.instanceMatrix.needsUpdate = true;
  }
}

/** The bone die: a crown, a skull and pips. */
export function die(s: number): THREE.Group {
  const g = new THREE.Group(); const faces = ['sym.crown', 'sym.skull', 'p5', 'p2', 'p3', 'p4'];
  const mats = faces.map((f) => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#fff6e0'; x.fillRect(0, 0, 256, 256);
    if (f[0] === 's') x.drawImage(icon(f)!, 40, 40, 176, 176);
    else { x.fillStyle = '#b52f35'; const P: Record<string, number[][]> = { p5: [[70, 70], [186, 70], [128, 128], [70, 186], [186, 186]], p2: [[80, 80], [176, 176]], p3: [[70, 70], [128, 128], [186, 186]], p4: [[74, 74], [182, 74], [74, 182], [182, 182]] }; for (const [a, b] of P[f]!) { x.beginPath(); x.arc(a!, b!, 24, 0, 7); x.fill(); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return ink('#ffffff', { map: t });
  });
  // bevelled cube: a box whose corners are pulled in
  const bg = new THREE.BoxGeometry(s, s, s, 6, 6, 6); const p = bg.attributes.position!, n = bg.attributes.normal!; const r = s * 0.13, v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); q.copy(v).clampScalar(-s / 2 + r, s / 2 - r); v.sub(q); if (v.lengthSq() > 0) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); q.addScaledVector(v, r); } p.setXYZ(i, q.x, q.y, q.z); }
  const m = new THREE.Mesh(bg, mats); m.castShadow = m.receiveShadow = true; g.add(m); return g;
}

export function crown(r: number): THREE.Group {
  const g = new THREE.Group(); const band = mesh(new THREE.CylinderGeometry(r, r * 0.94, r * 0.42, 28, 1, true), COL.gold, { side: THREE.DoubleSide, polar: r }); band.position.y = r * 0.21; g.add(band);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const c = mesh(new THREE.ConeGeometry(r * 0.26, r * 0.95, 4), COL.gold); c.position.set(Math.sin(a) * r * 0.97, r * 0.82, Math.cos(a) * r * 0.97); c.rotation.y = a; g.add(c); const b = mesh(new THREE.SphereGeometry(r * 0.1, 10, 8), i % 2 ? COL.red : COL.blue); b.position.set(Math.sin(a) * r * 1.0, r * 1.33, Math.cos(a) * r * 1.0); g.add(b); }
  return g;
}

/** The Lord of the Wheel, about 40 units tall: robe, mask, crown and two working hands. */
export class Lord {
  g = new THREE.Group(); head = new THREE.Group(); hands: THREE.Group[] = []; private arms: THREE.Mesh[] = []; private fingers: THREE.Group[][] = [[], []]; private eyes: THREE.Mesh[] = [];
  constructor() {
    const em = ink('#ffcf5a', { hatch: 0, glow: 0.999, glowC: '#ffce58' });
    const prof = [[17, 0], [14.5, 6], [12, 13], [10.4, 20], [9.6, 25], [9.8, 28], [7.2, 30.5], [3.6, 32], [2.6, 33]].map(([x, y]) => new THREE.Vector2(x!, y!));
    const rg = new THREE.LatheGeometry(prof, 96); const p = rg.attributes.position!;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), y = p.getY(i), k = 1 + (0.11 * clamp(1 - y / 30) + 0.012) * Math.sin(a * 13 + Math.sin(y * 0.2) * 0.8) + 0.03 * Math.sin(a * 5 + 1); p.setX(i, p.getX(i) * k * 1.12); p.setZ(i, p.getZ(i) * k * 0.72); }
    rg.computeVertexNormals(); this.g.add(mesh(rg, COL.violet, { polar: 12 }));
    // collar, clasp and stole
    for (let i = 0; i < 9; i++) { const a = lerp(-2.2, 2.2, i / 8); const c = mesh(new THREE.ConeGeometry(1.9, 9 + 3 * Math.abs(Math.sin(a * 0.5)), 4), COL.wine); c.position.set(Math.sin(a + Math.PI) * 6.4, 34.6, Math.cos(a + Math.PI) * 4.2 - 0.6); c.rotation.set(-0.32 * Math.cos(a + Math.PI) * -1, a + Math.PI, 0); this.g.add(c); }
    for (const sx of [-1, 1]) { const st = box(1.7, 27, 0.5, COL.gold, {}); st.position.set(sx * 2.3, 2, 8.9); st.rotation.x = -0.135; this.g.add(st); }
    const clasp = gear(2, 10, 0.8, COL.gold); clasp.position.set(0, 27.4, 7.1); this.g.add(clasp);
    this.head.position.set(0, 33, 1.6); this.g.add(this.head);
    const face = new THREE.SphereGeometry(4.3, 36, 28); const f = face.attributes.position!;
    for (let i = 0; i < f.count; i++) { let x = f.getX(i), y = f.getY(i), z = f.getZ(i); const fr = clamp(z / 4.3); x *= y < 0 ? 0.84 + 0.05 * y / 4.3 * 4 * 0.6 : 0.92; y *= 1.28; z *= 0.86; for (const ex of [-1.5, 1.5]) { const d = Math.hypot(x - ex, (y - 0.7) * 1.2); z -= fr * 1.1 * Math.exp(-d * d * 0.8); } const nz = Math.exp(-(x * x) * 2.4) * (y < 0.8 && y > -1.6 ? (0.8 - y) / 2.4 : 0); z += fr * nz * 1.2; z -= fr * 0.6 * Math.exp(-(x * x) * 0.35 - (y + 2.7) ** 2 * 14); f.setXYZ(i, x, y, z); }
    face.computeVertexNormals(); const fm = mesh(face, COL.bone, { polar: 0 }); fm.position.y = 4.6; this.head.add(fm);
    const hood = mesh(new THREE.SphereGeometry(5.5, 30, 20, 0, Math.PI * 2, 0, Math.PI * 0.8), '#54406c', {}); hood.scale.set(0.98, 1.22, 0.9); hood.position.set(0, 4.8, -1.7); this.head.add(hood);
    for (const ex of [-1.42, 1.42]) { const soc = mesh(new THREE.SphereGeometry(0.98, 16, 12), '#2a2028'); soc.scale.set(1.05, 0.72, 0.6); soc.position.set(ex, 5.35, 3.05); this.head.add(soc); const e = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 10), em); e.position.set(ex, 5.32, 3.55); this.head.add(e); this.eyes.push(e); const br = mesh(new THREE.BoxGeometry(2, 0.34, 0.6), '#2a2028'); br.position.set(ex, 6.42, 3.5); br.rotation.z = ex > 0 ? 0.24 : -0.24; this.head.add(br); }
    const mouth = mesh(new THREE.BoxGeometry(2.3, 0.18, 0.4), '#2a2028'); mouth.position.set(0, 1.95, 3.25); this.head.add(mouth);
    const cr = crown(4.6); cr.position.y = 8.6; cr.scale.y = 1.25; this.head.add(cr);
    for (const s of [0, 1]) {
      const h = new THREE.Group(), sx = s ? 1 : -1; const palm = mesh(new THREE.SphereGeometry(1.7, 18, 12), COL.bone); palm.scale.set(1, 0.55, 1.1); h.add(palm);
      for (let i = 0; i < 5; i++) {
        const th = i === 4, fg = new THREE.Group(); fg.position.set(th ? -sx * 1.35 : lerp(-1.2, 1.2, i / 3), 0, th ? 0.2 : 1.3); fg.rotation.y = th ? -sx * 0.95 : lerp(-0.2, 0.2, i / 3); h.add(fg);
        const L1 = th ? 1.4 : 1.9 - Math.abs(i - 1.5) * 0.18; const a1 = new THREE.CapsuleGeometry(0.38, L1, 4, 10); a1.rotateX(Math.PI / 2); a1.translate(0, 0, L1 / 2); fg.add(mesh(a1, COL.bone));
        const j = new THREE.Group(); j.position.z = L1 + 0.15; fg.add(j); const a2 = new THREE.ConeGeometry(0.4, L1 * 1.35, 9); a2.rotateX(Math.PI / 2); a2.translate(0, 0, L1 * 0.6); j.add(mesh(a2, COL.bone)); fg.userData.j = j; this.fingers[s]!.push(fg);
      }
      const cuff = mesh(new THREE.CylinderGeometry(1.5, 2.7, 3, 18, 1, false), COL.wine); cuff.rotation.x = -Math.PI / 2; cuff.position.z = -2.2; h.add(cuff); this.hands.push(h); this.g.add(h);
      const arm = mesh(new THREE.CylinderGeometry(3.6, 2.3, 1, 20), COL.violet, { polar: 3 }); this.arms.push(arm); this.g.add(arm);
    }
    this.pose([[-14, 16, 14], [14, 16, 14]], [0.5, 0.5]);
  }
  /** Hands in the Lord's own space; curl 0 = open, 1 = fist. */
  pose(at: [number, number, number][], curl: [number, number], tilt: [number, number] = [0, 0]) {
    [0, 1].forEach((s) => {
      const h = this.hands[s]!, sh = new THREE.Vector3(s ? 8.4 : -8.4, 27, 1), p = new THREE.Vector3(...at[s]!); h.position.copy(p);
      const el = sh.clone().lerp(p, 0.5); const d = p.clone().sub(sh).normalize(); h.lookAt(this.g.localToWorld(p.clone().add(d.multiplyScalar(5)))); h.rotateX(tilt[s]!);
      const wrist = p.clone().addScaledVector(p.clone().sub(sh).normalize(), -2.6); const len = wrist.distanceTo(sh); const a = this.arms[s]!; a.position.copy(sh).lerp(wrist, 0.5); a.scale.set(1, len, 1); a.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), wrist.clone().sub(sh).normalize()); void el;
      this.fingers[s]!.forEach((f, i) => { const c = curl[s]!; f.rotation.x = c * (i === 4 ? 0.5 : 1.15); (f.userData.j as THREE.Group).rotation.x = c * 1.35; });
    });
  }
  eyesOn(k: number) { for (const e of this.eyes) e.scale.setScalar(Math.max(0.001, k)); }
}

/** The machine: three reels in a carved frame. `faces` are the symbols around each reel. */
const ROT = Math.PI / 2, FACE0 = Math.PI / 8;
export const REEL = ['sym.crown', 'sym.shield', 'sym.bow', 'sym.skull', 'sym.sword', 'sym.coin', 'sym.cross', 'sym.potion'];
export class Machine {
  g = new THREE.Group(); reels: THREE.Mesh[] = []; lever = new THREE.Group(); gears: { o: THREE.Object3D; sp: number }[] = [];
  constructor() {
    const c = document.createElement('canvas'); c.width = 4096; c.height = 400; const x = c.getContext('2d')!; x.fillStyle = '#fdf4de'; x.fillRect(0, 0, 4096, 400);
    REEL.forEach((k, i) => { x.save(); x.translate(i * 512 + 256, 200); x.rotate(ROT); x.drawImage(icon(k)!, -160, -160, 320, 320); x.restore(); x.fillStyle = '#4a3428'; x.fillRect(i * 512 - 4, 0, 8, 400); x.fillRect(i * 512 + 10, 0, 3, 400); });
    x.fillStyle = '#b98b3c'; x.fillRect(0, 0, 4096, 16); x.fillRect(0, 384, 4096, 16);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8; tex.wrapS = THREE.RepeatWrapping; tex.center.set(0.5, 0.5); 
    for (let i = 0; i < 3; i++) {
      const g = new THREE.CylinderGeometry(7, 7, 6, 48, 1); g.rotateZ(Math.PI / 2); const rim = ink(COL.wood2, { pat: 2 }); const r = new THREE.Mesh(g, [ink('#ffffff', { map: tex, hatch: 0.55, flat: 0.75 }), rim, rim]); r.position.set((i - 1) * 7, 13, 0); r.castShadow = r.receiveShadow = true; this.g.add(r); this.reels.push(r);
    }
    const f = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); this.g.add(o); return o; };
    for (const s of [-1, 1]) {
      f(box(3.4, 25, 9, COL.stone, { pat: 1 }), s * 13, 0, 0); f(box(4.4, 2, 10.4, COL.stone2), s * 13, 0, 0); f(box(4.4, 1.6, 10.4, COL.stone2), s * 13, 23.6, 0);
      f(cone(2.2, 6, COL.wine, { pat: 3 }, 4), s * 13, 25.2, 0); f(box(1, 14, 5, COL.wood, { pat: 2 }), s * 3.5, 6, 4.6);
      const a = gear(4.2, 14, 1.2, COL.wood); f(a, s * 16.4, 8, 5.2); this.gears.push({ o: a, sp: s }); const b = gear(2.5, 9, 1.1, COL.gold); f(b, s * 20.6, 13.4, 5); this.gears.push({ o: b, sp: -s * 1.55 });
    }
    f(box(24, 4.4, 9, COL.wood, { pat: 2 }), 0, 1.4, 1.4); f(box(29.6, 1.4, 12, COL.stone, { pat: 1 }), 0, 0, 0); f(box(24, 4, 9, COL.wood, { pat: 2 }), 0, 20, 1.4);
    const cr = crown(3); f(cr, 0, 26, 1.4); const eyeB = mesh(new THREE.SphereGeometry(2.1, 24, 16), COL.bone); eyeB.scale.z = 0.5; f(eyeB, 0, 22, 6); const iris = mesh(new THREE.SphereGeometry(0.95, 18, 12), COL.red); iris.scale.z = 0.4; f(iris, 0, 22, 7); const pup = mesh(new THREE.SphereGeometry(0.42, 12, 8), '#1a1012', { hatch: 0 }); pup.scale.z = 0.4; f(pup, 0, 22, 7.38);
    const arch = new THREE.Shape(); arch.moveTo(-13, 0); arch.quadraticCurveTo(0, 7, 13, 0); arch.lineTo(13, 1.6); arch.quadraticCurveTo(0, 10, -13, 1.6); arch.closePath(); const ag = new THREE.ExtrudeGeometry(arch, { depth: 6, bevelEnabled: false }); f(mesh(ag, COL.stone, { pat: 1 }), 0, 24, -3);
    for (const y of [9.4, 16.4]) { const b = box(21.6, 0.35, 0.4, COL.gold); f(b, 0, y, 7.0); }
    this.lever.position.set(15.2, 15, 1); const st = cyl(0.42, 0.42, 9, COL.iron, {}, 10); this.lever.add(st); const kn = mesh(new THREE.SphereGeometry(1.35, 20, 14), COL.red); kn.position.y = 9.4; this.lever.add(kn); this.g.add(this.lever);
  }
  /** Angle that shows symbol i in the window. */
  static face(i: number) { return FACE0 + (i / REEL.length) * Math.PI * 2; }
  update(turn: number) { for (const g of this.gears) g.o.rotation.z = turn * g.sp; }
}

