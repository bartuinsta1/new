// Dev page (npx vite → /saga.html): the "saga" story trailer. One pen-and-ink realm in real 3D (three.js),
// wound around a reel; the camera follows a red route over it while places rise out of the page.
//   ?t=12.5 one frame · ?play=1 real time · ?q=0.6 smaller maps · ?ss=1 supersampling
// window.__draw(t) paints the frame at t seconds; scripts/trailer/saga-record.cjs films it.
import '@fontsource/grenze/latin-800.css';
import '@fontsource/grenze/latin-600.css';
import titleFont from './title-font.json';
import * as THREE from 'three';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import { SketchRenderer, U, ink } from './sketch';
import {
  back, box, Chain, clamp, COL, cone, crown, cyl, die, drawSmoke, ease, figure, flag, flame, flickerFlame, gear, house, inC, lerp, Lord, Machine, mesh, mountainGeo, outC, prog, Rig, rng, smoke, tower, wall, waveFlags,
} from './props';
import { at, buildLand, put, R, road, S } from './map';

const Q = new URLSearchParams(location.search);
const W = Number(Q.get('w') ?? 1920), H = Math.round((W * 9) / 16), SS = Number(Q.get('ss') ?? 1.35);
export const LENGTH = 98;
/** where each scene starts */
const T = { die: 0, village: 7.5, castle: 16.5, dive: 24.4, under: 26.5, army: 39.5, night: 47, champs: 57, kings: 68, chains: 76, reel: 84, end: LENGTH };

const cv = document.getElementById('c') as HTMLCanvasElement; cv.width = W; cv.height = H;
const over = document.createElement('canvas'); over.width = W; over.height = H; const ox = over.getContext('2d')!; const overTex = new THREE.CanvasTexture(over); overTex.colorSpace = THREE.NoColorSpace; overTex.premultiplyAlpha = true;
const sk = new SketchRenderer(cv, W, H, SS, overTex);
const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(35, W / H, 0.5, 2400); U.uFar.value = 2000;
const sun = new THREE.DirectionalLight('#fff', 2.75); sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.normalBias = 0.12; sun.shadow.bias = -0.0008; sun.shadow.radius = 2; scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight('#fff', '#8a8a8a', 1.05); scene.add(hemi);

const drum = new THREE.Group(); drum.position.y = -R; scene.add(drum);
const under = new THREE.Group(); under.position.set(0, -3000, 0); scene.add(under);
const big = new THREE.Group(); big.position.y = -R; scene.add(big);
const F = (u: number, f = 24) => Math.floor(u * f) / f;

// ------------------------------------------------------------------ camera: positions are (x, s, h) over the strip
type V3 = [number, number, number]; interface Key { t: number; p: V3; l: V3; fov?: number; f?: number; ap?: number; roll?: number }
function track(keys: Key[], t: number) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1]!.t) i++;
  const K = (j: number) => keys[clamp(j, 0, keys.length - 1)]!; const a = K(i), b = K(i + 1), u = clamp((t - a.t) / (b.t - a.t)), dt = b.t - a.t;
  const ch = (g: (k: Key) => number) => { const p0 = K(i - 1), p3 = K(i + 2), A = g(a), B = g(b); const p0v = g(p0), p3v = g(p3); const m0 = i === 0 ? 0 : (B - p0v) / (b.t - p0.t), m1 = i + 2 > keys.length - 1 ? 0 : (p3v - A) / (p3.t - a.t); const lim = (m: number, s1: number, s2: number) => s1 * s2 <= 0 ? 0 : Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(s1), 3 * Math.abs(s2)); const sl = (B - A) / dt, n0 = i === 0 ? 0 : lim(m0, (A - p0v) / (a.t - K(i - 1).t), sl), n1 = i + 2 > keys.length - 1 ? 0 : lim(m1, sl, (p3v - B) / (K(i + 2).t - b.t)); const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * A + (u3 - 2 * u2 + u) * dt * n0 + (-2 * u3 + 3 * u2) * B + (u3 - u2) * dt * n1; };
  return { p: [0, 1, 2].map((k) => ch((q) => q.p[k]!)) as V3, l: [0, 1, 2].map((k) => ch((q) => q.l[k]!)) as V3, fov: ch((q) => q.fov ?? 35), f: ch((q) => q.f ?? 0), ap: ch((q) => q.ap ?? 1), roll: ch((q) => q.roll ?? 0) };
}
const wp = new THREE.Vector3(), wl = new THREE.Vector3();
let focus = 0, apert = 1, camS = 0, shake = 0;
function shoot(keys: Key[], t: number, flat?: THREE.Group) {
  const c = track(keys, t);
  if (flat) { wp.set(...c.p).add(flat.position); wl.set(...c.l).add(flat.position); cam.up.set(0, 1, 0); camS = -999; }
  else { at(c.p[0], c.p[1], c.p[2], wp).add(drum.position); at(c.l[0], c.l[1], c.l[2], wl).add(drum.position); const a = c.p[1] / R; cam.up.set(0, Math.cos(a), -Math.sin(a)); camS = c.p[1]; }
  if (shake > 0) { const n = (k: number) => Math.sin(t * 41 + k * 7) * Math.sin(t * 23.3 + k * 3); wp.x += n(1) * shake; wp.y += n(2) * shake; wl.x += n(3) * shake * 0.6; wl.y += n(4) * shake * 0.6; }
  cam.position.copy(wp); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.lookAt(wl); if (c.roll) cam.rotateZ(c.roll); focus = wp.distanceTo(wl); apert = c.ap * 0.42;
}
/** Sunlight from a direction given in the page's own frame at strip position s. */
function light(s: number | null, target: THREE.Vector3, dir: V3, size: number, key = 2.75, amb = 1.05) {
  const d = new THREE.Vector3(...dir).normalize(); if (s !== null) d.applyAxisAngle(new THREE.Vector3(1, 0, 0), -s / R);
  sun.target.position.copy(target); sun.position.copy(target).addScaledVector(d, size * 2.2); const c = sun.shadow.camera; if (c.right !== size) { c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = size * 5; c.updateProjectionMatrix(); sun.shadow.normalBias = size * 0.0025; } sun.intensity = key; hemi.intensity = amb;
}
const W3 = (x: number, s: number, h: number) => at(x, s, h).add(drum.position);

const vx = road(S.village), kx = road(S.kings);
const FLY: Key[] = [
  { t: 0, p: [-7, 1.5, 3.2], l: [0, 14, 1.4], fov: 30, f: 12, ap: 1.2 }, { t: 3.2, p: [-5, 1.8, 3.8], l: [0, 14, 1.4], fov: 31, f: 12, ap: 1.1 }, { t: 5.6, p: [-1, 8, 11], l: [road(32), 34, 0], fov: 38, f: 24, ap: 0.8 },
  { t: 7.8, p: [road(34) * 0.6, 36, 13], l: [vx, 68, 1], fov: 37, f: 32 }, { t: 10.4, p: [vx - 8, 51, 7.5], l: [vx + 1, 73, 2.4], fov: 36, f: 21 }, { t: 13, p: [vx + 5, 46, 6.6], l: [vx, 67, 2.8], fov: 37, f: 19 }, { t: 15.2, p: [vx + 10, 61, 13], l: [road(92), 90, 3], fov: 38, ap: 0.5 },
  { t: 17.2, p: [4, 97, 11], l: [0, 131, 4], fov: 38, ap: 0.6 }, { t: 20.2, p: [-17, 111, 8], l: [0, 139, 8.5], fov: 40, f: 31 }, { t: 22.6, p: [-7, 116, 15], l: [0, 138, 8], fov: 37, f: 26 }, { t: 24.4, p: [0, 122, 21], l: [0, 135, 1.5], fov: 34, f: 24 }, { t: 25.6, p: [0, 133.4, 13], l: [0, 135, 0], fov: 38, f: 12, ap: 0.5 }, { t: 26.5, p: [0, 134.8, 1], l: [0, 135, -3], fov: 52, f: 4, ap: 0.4 },
];
const ARM: Key[] = [
  { t: 39.5, p: [0, 121, 5], l: [0, 135, 4], fov: 38, f: 15 }, { t: 42, p: [8, 113, 6.4], l: [0, 131, 4.4], fov: 38, f: 17 }, { t: 45.2, p: [15, 108, 9], l: [0, 134, 6], fov: 38, f: 25 }, { t: 47.6, p: [30, 103, 9], l: [1, 131, 8], fov: 40, f: 38 },
  { t: 50.2, p: [31, 106, 5.4], l: [1, 115, 5.4], fov: 38, f: 29 }, { t: 53.4, p: [27, 114, 5], l: [0, 122, 5.6], fov: 38, f: 27 }, { t: 55.6, p: [24, 122, 10], l: [0, 131, 8], fov: 40, f: 28 }, { t: 57.2, p: [27, 148, 27], l: [12, 180, 4], fov: 42, f: 45 },
  { t: 59.2, p: [road(215) + 4, 183, 9], l: [road(215), 212, 6], fov: 38, f: 24 }, { t: 60.8, p: [road(215) + 9, 188, 4.6], l: [road(215) + 0.6, 207, 5], fov: 38, f: 17 }, { t: 61.35, p: [road(215) + 23, 212, 12], l: [road(250) + 4, 246, 4], fov: 40 }, { t: 61.9, p: [road(240), 234, 17], l: [road(280), 276, 4], fov: 41, f: 40 }, { t: 63.2, p: [road(285) - 8, 258, 5.4], l: [road(285) - 0.6, 277, 6], fov: 38, f: 17 }, { t: 64.3, p: [road(285) - 5, 260, 4.8], l: [road(285) - 0.4, 277, 5.8], fov: 37, f: 16 }, { t: 64.85, p: [road(285) - 21, 283, 12], l: [road(320) - 4, 316, 5], fov: 40 }, { t: 65.4, p: [road(312), 306, 16], l: [road(350), 346, 5], fov: 41, f: 40 }, { t: 66.7, p: [road(355) + 8, 327, 4.4], l: [road(355) + 0.4, 347, 6.6], fov: 39, f: 17 }, { t: 67.7, p: [road(355) + 7, 329, 6], l: [road(355) + 0.2, 347, 6.4], fov: 38, f: 16 },
  { t: 68.45, p: [road(355) + 27, 354, 13], l: [road(385) + 6, 388, 5], fov: 41 }, { t: 69.2, p: [road(385), 388, 17], l: [kx, 422, 3], fov: 40, f: 36 }, { t: 71, p: [kx - 13, 404, 6.6], l: [kx - 4, 422, 3], fov: 38, f: 20 }, { t: 74, p: [kx + 9, 405, 6.2], l: [kx + 7, 422, 3], fov: 38, f: 18 }, { t: 75.8, p: [kx + 8, 414, 15], l: [road(462), 462, 6], fov: 42, f: 42 },
  { t: 77.6, p: [5, 446, 9], l: [0, 498, 21], fov: 50, f: 50, ap: 0.6 }, { t: 80, p: [-14, 452, 4.6], l: [0, 497, 25], fov: 53, f: 48, ap: 0.6 }, { t: 82.6, p: [9, 455, 5], l: [0, 498, 27], fov: 51, f: 48, ap: 0.6 }, { t: 84, p: [0, 478, 30], l: [0, 497, 35], fov: 38, f: 22, ap: 0.7 },
];
const eyes = () => { const o: V3[] = []; for (let t = 5; t < 84; t += 0.12) if (t < T.under || t > T.army) o.push(track(t < T.army ? FLY : ARM, t).p); return o; };

// ------------------------------------------------------------------ the realm
const land = buildLand(Number(Q.get('q') ?? 1), eyes()); drum.add(land.g);
const sites: { s: number; o: THREE.Object3D }[] = [];
const site = <O extends THREE.Object3D>(o: O, s: number): O => { drum.add(o); sites.push({ s, o }); return o; };
/** let a flat model follow the curve of the reel */
const settle = (r: Rig) => r.g.children.forEach((c) => (c.position.y -= c.position.z ** 2 / (2 * R)));

const theDie = die(3); drum.add(theDie);
const bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.24), ink('#ffffff', { side: THREE.DoubleSide, hatch: 0 }), 260); bits.frustumCulled = false; bits.castShadow = false; drum.add(bits);
const O = new THREE.Object3D(); const TMP = new THREE.Vector3();
interface Burst { t: number; x: number; s: number; h: number; n: number; v: number; seed: number; sp: number }
const bursts: Burst[] = [];
const burst = (t: number, x: number, s: number, n = 24, v = 8, sp = 3, h = 0) => bursts.push({ t, x, s, h, n, v, sp, seed: bursts.length * 97 + 11 });
function drawBits(t: number) {   // scraps of paper thrown up wherever something breaks the page
  let k = 0; for (const b of bursts) { const u = t - b.t; if (u < 0 || u > 2.2) continue; const r = rng(b.seed); for (let i = 0; i < b.n && k < 260; i++) { const a = r() * 6.28, v = b.v * (0.4 + r() * 0.8), w = b.sp * (0.3 + r()), z = r(); const h = b.h + v * u - 7 * u * u; if (h < 0) continue; const m = b.sp * 0.5; put(O, b.x + Math.cos(a) * (m + w * u), b.s + Math.sin(a) * (m + w * u), h); O.rotateX(u * 6 * z + a); O.rotateY(u * 8 * (z - 0.5)); O.scale.setScalar(clamp(2.2 - u) * (0.6 + z)); O.updateMatrix(); bits.setMatrixAt(k++, O.matrix); } }
  bits.count = k; bits.instanceMatrix.needsUpdate = true;
}

// ---- the lower village
const vil = new Rig(); const VT = T.village; const houses: { h: ReturnType<typeof house>; f: THREE.Group; sm: THREE.Mesh; at: number; x: number; z: number }[] = [];
([[-7, 4, 1.15, 0.5], [-9.5, -4, 1, 0.9], [6.5, -5.5, 1.05, -0.6], [8, 3, 1.25, -0.4], [-3.5, 11, 1.1, 0.2], [5, 11.5, 1.3, -0.2], [13.5, -2, 0.95, -0.9], [-14, 3.5, 1.05, 0.8], [-13, 11, 1, 0.5], [13, 9.5, 1.05, -0.5]] as const).forEach(([x, z, s, ry], i) => {
  const a = 0.05 + i * 0.045, h = house(vil, x, -z, s, ry, a, a + 0.32, i % 3 === 1 ? COL.wood : COL.red); const f = flame(5.6 * s); f.position.set(x, 0.9, -z + 0.3); vil.g.add(f); const sm = smoke(12 + i, i + 3); sm.position.set(x, 3, -z); vil.g.add(sm); houses.push({ h, f, sm, at: 3.7 + [0, 0.7, 0.35, 1.2, 1.9, 2.2, 1.0, 1.4, 2.5, 2.4][i]!, x, z });
});
const mill = new THREE.Group(); vil.add(mill, -1, 0, -18); const mb = cyl(2.4, 1.5, 7, COL.paper, { pat: 1 }); mill.add(mb); vil.rise(mb, 7.5, 0.3, 0.75, 1); const mr = cone(1.9, 2.4, COL.red, { pat: 3 }); mr.position.y = 7; mb.add(mr); const sail = new THREE.Group(); sail.position.set(0, 6.6, 2); mb.add(sail); for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.rotation.z = (i * Math.PI) / 2; const b = box(0.2, 5.2, 0.15, COL.wood2); a.add(b); const c = box(1.15, 4, 0.06, COL.paper, { pat: 2 }); c.position.set(0.65, 1, 0); a.add(c); sail.add(a); }
settle(vil); site(put(vil.g, vx, S.village), S.village);
const folk = (['unit.militia', 'unit.digger', 'unit.poet', 'unit.priest'] as const).map((k, i) => { const f = figure(k, 2.5, i % 2 === 0); site(f, S.village); return { f, x: vx + [-3.4, 3.2, -2.2, 3.6][i]!, s: S.village + [1, 4, 8, -1][i]! }; });
const raid = Array.from({ length: 11 }, (_, i) => { const k = ['enemy.raider', 'enemy.brute', 'enemy.raider', 'enemy.berserker', 'enemy.raider', 'enemy.crossbow'][i % 6]!; const f = figure(k, k === 'enemy.brute' ? 3.8 : 3, i % 2 === 1); site(f, S.village); return { f, i }; });

// ---- Reelkeep itself
const cas = new Rig(); const CT = T.castle; const cs = S.castle;
for (const [x, z, a] of [[-11, 9, 0.06], [11, 9, 0.1], [-11, -10, 0.2], [11, -10, 0.24]] as const) tower(cas, x, z, 2.5, 13, a, a + 0.5, { flag: COL.red });
wall(cas, 0, -10, 18, 6.4, 0, 0.18, 0.5); for (const x of [-11, 11]) wall(cas, x, -0.5, 15, 6.4, Math.PI / 2, 0.12, 0.46); for (const x of [-6.7, 6.7]) wall(cas, x, 9.4, 5.2, 6.4, 0, 0.1, 0.42);
for (const x of [-3.1, 3.1]) tower(cas, x, 10, 1.55, 9.5, 0.12, 0.6, { roofH: 3.6 });
{ const g = new THREE.Group(); cas.add(g, 0, 0, 10); const b = box(4.2, 7.6, 1.8, COL.stone, { pat: 1 }); g.add(b); const ds = new THREE.Shape(); ds.moveTo(-1.35, 0); ds.lineTo(-1.35, 3); ds.quadraticCurveTo(-1.2, 4.7, 0, 5); ds.quadraticCurveTo(1.2, 4.7, 1.35, 3); ds.lineTo(1.35, 0); const d = mesh(new THREE.ExtrudeGeometry(ds, { depth: 0.3, bevelEnabled: false }), COL.wood2, { pat: 2 }); d.position.z = 0.82; b.add(d); cas.rise(b, 8, 0.16, 0.5); }
tower(cas, 0, -4.5, 4.6, 23, 0.3, 0.92, { roofH: 9.5, flag: COL.gold }); for (const [x, z] of [[-5.6, -5.5], [5.6, -5.5]] as const) tower(cas, x, z, 1.7, 15.5, 0.42, 0.94, { roofH: 5 });
{ const g = new THREE.Group(); cas.add(g, 0, 0, -1.6); const b = box(12, 7.5, 5, COL.stone, { pat: 1 }); g.add(b); cas.rise(b, 8, 0.28, 0.62); const sh = new THREE.Shape(); sh.moveTo(-6.4, 0); sh.lineTo(0, 0.01); sh.lineTo(6.4, 0); sh.lineTo(5.6, 3.4); sh.lineTo(-5.6, 3.4); const r = mesh(new THREE.ExtrudeGeometry(sh, { depth: 3.6, bevelEnabled: false }), COL.red, { pat: 3 }); r.position.set(0, 7.5, -1.8); b.add(r); cas.grow(r, 0.55, 0.75); for (const x of [-3.6, 0, 3.6]) { const w = box(0.9, 2.2, 0.2, COL.black); w.position.set(x, 3, 2.45); b.add(w); const bn = box(1.5, 3.6, 0.08, COL.red); bn.position.set(x + 1.8, 2.6, 2.56); if (x < 3) b.add(bn); } }
const cgears: THREE.Mesh[] = []; ([[-15.4, 5, 4.4, 16, 0.4], [-17.6, -3, 3, 11, 1.1], [15.4, 4, 4.4, 16, -0.4], [17.8, -4.5, 3, 11, -1.1], [-8, 14.4, 2.6, 10, 0], [8, 14.4, 2.6, 10, 0]] as const).forEach(([x, z, r, n, ry], i) => { const g = new THREE.Group(); g.rotation.y = ry; cas.add(g, x, 0, z); const m = gear(r, n, 0.9, i % 2 ? COL.gold : COL.wood); g.add(m); cas.rise(m, r * 1.4, 0, 0.18); cgears.push(m); });
const pit = new THREE.Group(); cas.add(pit, 0, 0, 5); { const rim = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.42, 8, 22), ink(COL.stone, { pat: 1 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.3; rim.castShadow = true; pit.add(rim); const hole = mesh(new THREE.CircleGeometry(2.05, 30), '#000000', { hatch: 0 }); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.14; pit.add(hole); cas.grow(pit, 0.5, 0.7); }
settle(cas); site(put(cas.g, 0, cs), cs);
const king = figure('unit.ruler0', 3.4, false); site(king, cs);
const wardrobe = ['unit.shieldbearer', 'unit.archer', 'unit.spearman', 'unit.knight', 'unit.priest', 'unit.archer', 'unit.paladin', 'unit.militia', 'unit.arbalest', 'unit.bannerman', 'unit.spearman', 'unit.archer', 'unit.knight', 'unit.shieldbearer']; const symOf: Record<string, string> = { 'unit.shieldbearer': 'sym.shield', 'unit.archer': 'sym.bow', 'unit.spearman': 'sym.spear', 'unit.knight': 'sym.sword', 'unit.priest': 'sym.cross', 'unit.paladin': 'sym.cross', 'unit.militia': 'sym.pitchfork', 'unit.arbalest': 'sym.bolt', 'unit.bannerman': 'sym.banner' };
const postAt: V3[] = [[-5, -14.5, 0], [-6.7, -9.4, 6.4], [0, -15.5, 0], [5, -14.5, 0], [-7.5, -3, 0], [6.7, -9.4, 6.4], [7.2, -3.4, 0], [-9.5, -15.5, 0], [-0.9, -10.2, 7.6], [9.5, -15.5, 0], [2.5, -17, 0], [1.1, -10.2, 7.6], [-2.6, -17.5, 0], [12.5, -17, 0]];
const army = wardrobe.map((k, i) => { const f = figure(k, 3.3, i % 2 === 0); site(f, cs); const tok = figure(symOf[k]!, 2.2, false, false); site(tok, cs); return { f, tok, p: postAt[i]! }; });
const foes = Array.from({ length: 30 }, (_, i) => { const k = ['enemy.raider', 'enemy.wolf', 'enemy.raider', 'enemy.skeleton', 'enemy.ghost', 'enemy.brute', 'enemy.shieldwall', 'enemy.wolf', 'enemy.standard', 'enemy.ram'][i % 10]!; const h = k === 'enemy.brute' ? 4.4 : k === 'enemy.wolf' ? 2.7 : k === 'enemy.ram' ? 4 : 3.4; const f = figure(k, h); site(f, cs - 20); const q = rng(i + 60); return { f, k, lane: lerp(-7, 9, q()), off: Math.floor(i / 3) * 3.1 + q() * 2, i }; });
const arrows = Array.from({ length: 34 }, () => { const g = new THREE.Group(); const a = box(0.08, 2.2, 0.08, COL.bone); g.add(a); const h = cone(0.17, 0.5, COL.red, {}, 5); h.position.y = 2.2; g.add(h); site(g, cs - 12); return g; });
const moon = new THREE.Group(); { const m = mesh(new THREE.CylinderGeometry(6, 6, 0.6, 48), COL.bone, {}); m.rotation.x = Math.PI / 2; moon.add(m); const bite = mesh(new THREE.CylinderGeometry(4.9, 4.9, 0.7, 48), COL.dark, {}); bite.rotation.x = Math.PI / 2; bite.position.set(2.1, 0.8, 0.12); moon.add(bite); const wire = cyl(0.09, 0.09, 60, COL.iron, {}, 5); wire.position.y = 5.8; moon.add(wire); } site(moon, cs);

// ---- the three champions' strongholds
interface Hold { r: Rig; s: number; t: number; boss: THREE.Group; mob: THREE.Group[]; name: string; fx?: (u: number, t: number) => void; gears: THREE.Mesh[] }
const holds: Hold[] = [];
function hold(s: number, t: number, bossKey: string, bh: number, mobs: string[], build: (r: Rig) => ((u: number, t: number) => void) | undefined, name: string) {
  const r = new Rig(); const fx = build(r); const gs: THREE.Mesh[] = []; for (const [x, z, rr] of [[-11.5, 6, 3.1], [12, 4.5, 2.5]] as const) { const h = new THREE.Group(); h.rotation.y = x < 0 ? 0.7 : -0.7; r.add(h, x, 0, z); const m = gear(rr, 12, 0.8, x < 0 ? COL.wood : COL.gold); h.add(m); r.rise(m, rr * 1.5, 0, 0.2); gs.push(m); }
  settle(r); site(put(r.g, road(s), s), s); const boss = figure(bossKey, bh); site(boss, s); const mob = mobs.map((k, i) => { const f = figure(k, 2.9, i % 2 === 1); site(f, s); return f; }); holds.push({ r, s, t, boss, mob, name, fx: fx ?? undefined, gears: gs });
}
hold(S.baron, 58.6, 'enemy.baron', 7, ['enemy.raider', 'enemy.drummer', 'enemy.raider', 'enemy.standard'], (r) => {
  const pal: [number, number][] = []; for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2 + 0.1; if (Math.abs(a - Math.PI / 2) < 0.34) continue; pal.push([Math.cos(a) * 9.4, Math.sin(a) * 8]); }
  pal.forEach(([x, z], i) => { const g = new THREE.Group(); r.add(g, x, 0, z); const p = cyl(0.55, 0.5, 4.4 + (i % 3) * 0.5, COL.wood, { pat: 2 }, 8); g.add(p); const c = cone(0.52, 1.3, COL.wood2, {}, 8); c.position.y = 4.4 + (i % 3) * 0.5; p.add(c); r.rise(p, 6.8, 0.02 + (i % 9) * 0.03, 0.3 + (i % 9) * 0.04); });
  for (const x of [-6.6, 6.6]) { const g = new THREE.Group(); r.add(g, x, 0, -4.5); const b = box(3, 9, 3, COL.wood, { pat: 2 }); g.add(b); const t = box(4, 0.5, 4, COL.wood2); t.position.y = 9; b.add(t); const rf = cone(3, 3.4, COL.wine, { pat: 3 }, 4); rf.rotation.y = Math.PI / 4; rf.position.y = 11; b.add(rf); for (const [a, c] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]] as const) { const q = box(0.25, 2, 0.25, COL.wood2); q.position.set(a, 9.2, c); b.add(q); } r.rise(b, 14.8, 0.2, 0.62); }
  const hall = new THREE.Group(); r.add(hall, 0, 0, -3.5); const hb = box(7, 4.4, 6, COL.wood, { pat: 2 }); hall.add(hb); const sh = new THREE.Shape(); sh.moveTo(-4.4, 0); sh.lineTo(0, 6); sh.lineTo(4.4, 0); const rf = mesh(new THREE.ExtrudeGeometry(sh, { depth: 7, bevelEnabled: false }), COL.wine, { pat: 3 }); rf.position.set(0, 4.4, -3.5); hb.add(rf); for (const s of [-1, 1]) { const h = cone(0.4, 3.4, COL.bone, {}, 7); h.position.set(s * 0.9, 9.6, 3.4); h.rotation.z = -s * 0.7; hb.add(h); } r.rise(hb, 11.5, 0.3, 0.74); const fl = flag(COL.red, 4, 2.4, 6); fl.position.set(0, 9.6, -2); hb.add(fl); return undefined;
}, 'BARON');
let bell: THREE.Group;
hold(S.plague, 61.9, 'enemy.plague_mother', 7, ['enemy.rat', 'enemy.witch', 'enemy.rat', 'enemy.shaman'], (r) => {
  const nave = new THREE.Group(); r.add(nave, 2.5, 0, -4); const nb = box(8, 6.5, 11, COL.stone, { pat: 1 }); nave.add(nb); const sh = new THREE.Shape(); sh.moveTo(-4.7, 0); sh.lineTo(0, 6); sh.lineTo(4.7, 0); const rf = mesh(new THREE.ExtrudeGeometry(sh, { depth: 11.8, bevelEnabled: false }), COL.sick, { pat: 3 }); rf.position.set(0, 6.5, -5.9); nb.add(rf); const rose = mesh(new THREE.TorusGeometry(1.5, 0.26, 8, 24), COL.stone2); rose.position.set(0, 5.2, 5.6); nb.add(rose); const rg = gear(1.3, 8, 0.2, COL.sick); rg.position.set(0, 5.2, 5.6); nb.add(rg); for (const x of [-2.4, 2.4]) { const w = box(0.8, 2.6, 0.2, COL.black); w.position.set(x, 1.2, 5.45); nb.add(w); } r.rise(nb, 13.5, 0.1, 0.55); for (const s of [-1, 1]) for (const z of [-3.5, 0, 3.5]) { const b = box(1.3, 5, 0.9, COL.stone2, { pat: 1 }); b.position.set(s * 4.5, 0, z); nb.add(b); }
  const tw = new THREE.Group(); r.add(tw, -5.4, 0, -0.5); const tb = box(4.2, 11.5, 4.2, COL.stone, { pat: 1 }); tw.add(tb); for (const [a, c] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]] as const) { const q = box(0.7, 4, 0.7, COL.stone2); q.position.set(a, 11.5, c); tb.add(q); } const cap = box(4.6, 0.6, 4.6, COL.stone2); cap.position.y = 15.4; tb.add(cap); const sp = cone(3.1, 7.5, COL.sick, { pat: 3 }, 4); sp.rotation.y = Math.PI / 4; sp.position.y = 16; tb.add(sp); bell = new THREE.Group(); bell.position.y = 15.2; tb.add(bell); const bm = mesh(new THREE.LatheGeometry([[1.45, -3], [1.2, -2.6], [0.95, -1.4], [0.8, -0.6], [0.35, -0.2], [0, -0.15]].map(([a, b]) => new THREE.Vector2(a!, b!)), 24), COL.gold, { side: THREE.DoubleSide }); bell.add(bm); r.rise(tb, 24, 0.25, 0.8, 0.8);
  for (const [x, z] of [[-9, 6], [8.5, 7], [10, -1], [-11, -4], [5, 9.5]] as const) { const g = new THREE.Group(); r.add(g, x, 0, z); const c = box(0.35, 2.2, 0.35, COL.ash); const d = box(1.5, 0.35, 0.35, COL.ash); d.position.y = 1.3; c.add(d); c.rotation.z = x * 0.02; g.add(c); r.rise(c, 2.6, 0.3, 0.6); }
  const sms = [smoke(17, 40), smoke(14, 41)]; sms.forEach((m, i) => r.add(m, i ? 3 : 8, i ? 12 : 1, -3)); return (u, t) => { bell.rotation.x = Math.sin(t * 4.6) * 0.75 * clamp(u * 3 - 1); sms.forEach((m, i) => drawSmoke(m, 0, clamp((u - 0.4 - i * 0.1) * 1.6))); };
}, 'PLAGUE');
hold(S.knight, 65.1, 'enemy.black_knight', 7.6, ['enemy.man_at_arms', 'enemy.lancer', 'enemy.man_at_arms', 'enemy.lancer'], (r) => {
  tower(r, 0, -4, 4, 19, 0.14, 0.85, { wall: '#9a8f95', roof: null }); for (const [x, z, h] of [[-8, 2, 12], [8, 2, 13], [-6, -8, 15], [6.4, -8, 14]] as const) tower(r, x, z, 2, h, 0.08, 0.7, { wall: '#9a8f95', roof: '#5d4c58', roofH: 6.5, flag: COL.wine }); wall(r, 0, 2.6, 12, 6, 0, 0.1, 0.5, '#9a8f95');
  for (let i = 0; i < 16; i++) { if (i > 2 && i < 6) continue; const a = (i / 16) * 6.283, g = new THREE.Group(); r.add(g, Math.cos(a) * 14, 0, Math.sin(a) * 12.5); g.rotation.y = -a; const c = cone(0.8, 5 + (i % 3) * 1.6, '#6d6068', {}, 5); c.rotation.z = -0.35; g.add(c); r.rise(c, 8.5, 0.02 + i * 0.02, 0.3 + i * 0.025); } return undefined;
}, 'KNIGHT');

// ---- the barrow of kings
const KT = T.kings; const bar = new Rig(); { for (let i = 0; i < 7; i++) { const a = lerp(0.12, 0.88, i / 6) * Math.PI, x = -Math.cos(a) * 17, z = -Math.sin(a) * 11 + 1; const g = new THREE.Group(); bar.add(g, x, 0, z); g.rotation.y = Math.PI / 2 - a; const p1 = box(1.5, 9.5, 1.5, COL.stone, { pat: 1 }); g.add(p1); const cap = box(2, 0.7, 2, COL.stone2); cap.position.y = 9.5; p1.add(cap); const cr = crown(0.85); cr.position.y = 10.2; p1.add(cr); bar.rise(p1, 12, 0.02 + i * 0.05, 0.4 + i * 0.05); } settle(bar); } site(put(bar.g, kx, S.kings), S.kings);
const RUL = ['unit.ruler0', 'unit.king_berengar', 'unit.king_anselm', 'unit.king_isolde', 'unit.king_eira', 'unit.king_godric', 'unit.king_morgause']; const kings = RUL.map((k, i) => { const f = figure(k, 5.4, false); site(f, S.kings); const slab = box(3, 0.7, 2.4, COL.stone, { pat: 1 }); site(put(slab, kx + (i - 3) * 5.2, S.kings - 3 + Math.abs(i - 3) * -0.4), S.kings); return { f, x: kx + (i - 3) * 5.2, s: S.kings - 3 + Math.abs(i - 3) * -0.4 }; }); const fallen = crown(1.25); site(fallen, S.kings);

// ---- the Lord rises from the map; five chains
const lord = new Lord(); site(lord.g, S.lord); const LT = T.chains; const crack = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 6.283, m = mesh(mountainGeo(i + 30, 4.6, 8), '#d8c8ae'); site(m, S.lord); return { m, a, r: 17 + (i % 3) * 1.6 }; });
const CH: [number, number][] = [[-30, -20], [-19, -31], [2, -35], [21, -30], [31, -19]]; const chains = CH.map(([x, z]) => { const c = new Chain(34, 1.25); site(c.m, S.lord); const post = cyl(1.5, 1.1, 4.6, COL.stone, { pat: 1 }, 10); site(put(post, x, S.lord + z), S.lord); const rg = mesh(new THREE.TorusGeometry(1.2, 0.3, 8, 18), COL.gold); site(put(rg, x, S.lord + z, 4.6), S.lord); return { c, x, z, post }; }); const heir = figure('unit.king_isolde', 3.6); site(heir, S.lord);

// ------------------------------------------------------------------ the underworld
const mac = new Machine(); under.add(mac.g); mac.g.position.set(0, 2.4, 0); const ulord = new Lord(); ulord.g.position.set(0, -6, -16); ulord.g.scale.setScalar(1.5); under.add(ulord.g);
{ const fl = mesh(new THREE.CylinderGeometry(30, 34, 3, 64), COL.stone2, { pat: 1 }); fl.position.y = -1.5; under.add(fl); for (let i = 0; i < 4; i++) { const s = box(20 - i * 2.6, 0.6, 2, COL.stone, { pat: 1 }); s.position.set(0, i * 0.6, 12.4 - i * 1.6); under.add(s); } const r2 = rng(5); for (let i = 0; i < 46; i++) { const a = r2() * 6.283, d = 30 + r2() * 26; if (Math.sin(a) > 0.55 && Math.abs(Math.cos(a)) < 0.65) continue; const h = 12 + r2() * 34; const c = cone(2 + r2() * 3, h, COL.dark, {}, 7); c.position.set(Math.cos(a) * d, r2() < 0.5 ? -3 : 62, Math.sin(a) * d - 4); if (c.position.y > 0) c.rotation.x = Math.PI; under.add(c); } }
const uking = figure('unit.ruler0', 3.6, false); under.add(uking); const torch = flame(1.5); under.add(torch); const udie = die(1.5); under.add(udie); const uch = [0, 1, 2, 3, 4].map((i) => { const c = new Chain(26, 0.62); under.add(c.m); return { c, a: new THREE.Vector3([-9, -5.2, 0, 5.2, 9][i]!, i % 2 ? 9 : 19.5, 7.6) }; });

// ------------------------------------------------------------------ the great machine that holds the realm
const glord = new Lord(); glord.g.scale.setScalar(9.4); glord.g.position.set(0, -62, -190); big.add(glord.g); const side = [-1, 1].map((sd) => { const g = new THREE.Group(); for (const c of land.g.children.slice(0, 8)) { const m = new THREE.Mesh((c as THREE.Mesh).geometry, (c as THREE.Mesh).material); m.receiveShadow = true; g.add(m); } for (const s of [-1, 1]) { const rim = new THREE.Mesh(new THREE.CylinderGeometry(R + 2.4, R + 2.4, 2.4, 120), ink(COL.wood, { pat: 2 })); rim.rotation.z = Math.PI / 2; rim.position.x = s * 68.4; g.add(rim); } const M = [mountainGeo(3, 11, 19), mountainGeo(4, 9, 16), mountainGeo(5, 12, 22)]; const rr = rng(sd + 9); for (let i = 0; i < 70; i++) { const m = mesh(M[i % 3]!, i % 4 === 0 ? COL.red : '#e6dccb'); put(m, lerp(-48, 48, rr()), rr() * Math.PI * 2 * R, 0, rr() * 6); g.add(m); } g.position.x = sd * 143; big.add(g); return g; });
const bgears: { o: THREE.Object3D; sp: number }[] = []; const blever = new THREE.Group();
const halo = [gear(38, 32, 2, COL.wood), gear(21, 18, 2.4, COL.gold)]; halo.forEach((h, i) => { h.scale.setScalar(9.4); h.position.set(0, 270, -330 + i * 50); big.add(h); bgears.push({ o: h, sp: i ? -0.16 : 0.09 }); });
{ const f = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); big.add(o); return o; }; const s9 = (o: THREE.Object3D) => { o.scale.setScalar(9); return o; };
  for (const s of [-1, 1]) { f(s9(box(4.4, 38, 11, COL.stone, { pat: 1 })), s * 241, -190, 0); f(s9(box(6, 2.6, 13, COL.stone2)), s * 241, -190, 0); f(s9(box(6, 2.2, 13, COL.stone2)), s * 241, 138, 0); f(s9(cone(3.4, 7, COL.wine, { pat: 3 }, 4)), s * 241, 158, 0); const a = gear(5, 16, 1.4, COL.wood); f(s9(a), s * 268, -60, 62); bgears.push({ o: a, sp: s }); const b = gear(3, 10, 1.2, COL.gold); f(s9(b), s * 300, 12, 60); bgears.push({ o: b, sp: -s * 1.6 }); f(s9(box(0.55, 30, 1.6, COL.wood, { pat: 2 })), s * 71.6, -135, 116); }
  f(s9(box(50, 6, 10, COL.wood, { pat: 2 })), 0, -192, 40); f(s9(box(50, 4, 6, COL.wood, { pat: 2 })), 0, 122, 52); blever.position.set(262, 40, 70); const st = s9(cyl(0.5, 0.5, 11, COL.iron, {}, 12)); blever.add(st); const kn = s9(mesh(new THREE.SphereGeometry(1.7, 24, 16), COL.red)); kn.position.y = 105; blever.add(kn); big.add(blever); }
/** REELKEEP, cut from thick card and pushed out of the page. */
const letters: { m: THREE.Mesh; x: number }[] = []; const titleG = new THREE.Group(); drum.add(titleG); const tcrown = crown(4.2); titleG.add(tcrown);
function makeTitle() {
  const font = new Font(titleFont as never); const txt = 'REELKEEP', size = 19; let x = 0; const gs: { g: THREE.ExtrudeGeometry; x: number; w: number }[] = [];
  for (const c of txt) { const sh = font.generateShapes(c, size); const g = new THREE.ExtrudeGeometry(sh, { depth: 4.5, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.35, bevelSegments: 2, curveSegments: 10 }); g.computeBoundingBox(); const b = g.boundingBox!, w = b.max.x - b.min.x; g.translate(-b.min.x - w / 2, 0, 0); gs.push({ g, x: x + w / 2, w }); x += w + 1.3; }
  gs.forEach(({ g, x: lx }) => { const m = mesh(g, '#c8372f', { hatch: 1 }); m.position.x = lx - (x - 1.3) / 2; titleG.add(m); letters.push({ m, x: m.position.x }); });
  // the strip's front point: the page faces +z there
  titleG.position.set(0, -7, R); titleG.scale.setScalar(0.93);
}

// ------------------------------------------------------------------ pop-up helper for figures
/** Stand a figure on the page: k 0 = lying face down, 1 = upright. */
function stand(f: THREE.Group, x: number, s: number, h: number, ry: number, k: number, tilt = 0) { f.visible = k > 0.01; if (!f.visible) return; put(f, x, s, h, ry); f.rotateX((-Math.PI / 2) * (1 - k)); if (tilt) f.rotateZ(tilt); }
const pop = (u: number, a: number, d = 0.45) => back(prog(u, a, a + d), 2);
const hop = (u: number, sp = 3) => Math.abs(Math.sin(u * sp * Math.PI)) * 0.35;
for (let i = 0; i < 10; i++) burst(VT + 0.4 + i * 0.13, vx + houses[i]!.x, S.village + houses[i]!.z, 9, 6, 2.5);
for (const [x, z, a] of [[-11, -9, 0.3], [11, -9, 0.6], [-11, 10, 1.2], [11, 10, 1.4], [0, 4, 2], [0, -10, 0.9]] as const) burst(CT + a, x, cs + z, 22, 9, 4); for (const h of holds) burst(h.t + 0.1, road(h.s), h.s, 60, 9, 10); burst(LT + 0.5, 0, S.lord, 120, 16, 18); chains.forEach((c, i) => burst(LT + 4 + i * 0.55, c.x * 0.6, S.lord + c.z * 0.6, 26, 5, 5, 11));

// ------------------------------------------------------------------ timeline
const UND: Key[] = [
  { t: 26.5, p: [3, 33, 66], l: [0, 13, 0], fov: 38 }, { t: 29.4, p: [-13, 5, 52], l: [0, 14, 2], fov: 40 }, { t: 32.4, p: [-15, 4.4, 50], l: [1, 29, -5], fov: 49 }, { t: 34.5, p: [13, 9, 52], l: [0, 23, 0], fov: 46 }, { t: 36.6, p: [2, 14, 38], l: [0, 15.4, 5], fov: 36 }, { t: 38.3, p: [0, 15, 30], l: [0, 15.4, 5], fov: 35 }, { t: 39.5, p: [0, 15.4, 17], l: [0, 15.4, 5], fov: 32 },
];
const REV: Key[] = [
  { t: 84, p: [0, -R + 2, 176], l: [0, -R, 100], fov: 36, f: 56, ap: 0.6 }, { t: 86, p: [10, -R + 6, 370], l: [0, -R + 40, 40], fov: 39, f: 250, ap: 0.4 }, { t: 88.6, p: [30, -R - 30, 760], l: [0, -R + 212, 0], fov: 41, f: 560, ap: 0.35 }, { t: 91.6, p: [-14, -R - 20, 720], l: [0, -R + 196, 0], fov: 41, f: 500, ap: 0.35 }, { t: 94, p: [0, -R + 3, 300], l: [0, -R + 1, 100], fov: 34, f: 180, ap: 0.4 }, { t: 98, p: [0, -R + 2, 272], l: [0, -R + 1, 100], fov: 33, f: 150, ap: 0.4 },
];
// reel stops in the bargain: crown · crown · skull
const STOP = [0, 0, 3], STOP_AT = [36.0, 36.8, 37.8];

let grown = '';
let dry = false;
const before = new THREE.Matrix4(), eye0 = new THREE.Vector3(), dir0 = new THREE.Vector3(), dir1 = new THREE.Vector3();
/** One frame. The moment before is posed first (not drawn) so the shutter knows how the camera moved. */
export function draw(t: number) {
  const back = Math.max(0, t - 1 / 24); dry = true; paint(back); dry = false;
  cam.updateMatrixWorld(); before.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); eye0.copy(cam.position); cam.getWorldDirection(dir0);
  moved = true; paint(t);
}
let moved = false;
function paint(t: number) {
  t = clamp(t, 0, LENGTH - 0.001); U.uTime.value = t; U.uBoil.value = Math.floor(t * 8); const L = sk.line.uniforms, N = sk.fin.uniforms; N.frame!.value = Math.floor(t * 24) % 997; N.fade!.value = 0; N.blurY!.value = 0; N.bars!.value = 0.062; L.sky!.value = 0; L.skyRot!.value = t * 0.012; L.wob!.value = 1; (L.fog!.value as THREE.Vector2).set(46, 175); shake = 0; ox.clearRect(0, 0, W, H);
  const inU = t >= T.under && t < T.army, inR = t >= T.reel; drum.visible = !inU; under.visible = inU; big.visible = inR; drum.rotation.x = 0; titleG.visible = inR; bits.visible = !inU;
  if (inU) return finish(underworld(t), t);
  // which part of the realm has risen
  const front = inR ? 1e4 : Math.min(track(t < T.army ? FLY : ARM, t).p[1] + 58, t < T.castle ? (t - 3.4) * 21 : 1e4); const gk = inR ? 'all' : front.toFixed(1); if (gk !== grown) { land.grow(inR ? -1 : 20, inR ? 1e4 : front); grown = gk; } land.u.reveal!.value = inR ? 1e4 : t < T.village + 2 ? 260 * inC(prog(t, 2.3, 8)) ** 0.8 : 1e4; land.routeU.head!.value = inR ? 1e4 : t < T.army ? Math.min(lerp(S.die, S.castle - 13, ease(prog(t, 3.6, 17.6))), 1e4) : t < T.night ? S.castle - 13 : front - 24;
  theDie.visible = false; waveFlags(F(t, 12)); drawBits(t);
  if (inR) return finish(reveal(t), t);
  shoot(t < T.army ? FLY : ARM, t); for (const q of sites) q.o.visible = Math.abs(q.s - camS) < 82;
  // night falls over the castle and holds as far as the Baron's hollow; the Lord carries his own
  const nightR = t < T.night ? 0 : 118 * ease(prog(t, T.night + 0.2, T.night + 3.4)); const lordR = 150 * ease(prog(t, LT - 0.4, LT + 2.2)); if (t < T.chains - 0.5) { U.uInvC.value.copy(W3(0, S.castle - 6, 0)); U.uInvR.value = nightR; } else { U.uInvC.value.copy(W3(0, S.lord, 0)); U.uInvR.value = lordR; } if (U.uInvR.value > 0) L.sky!.value = ease((U.uInvR.value - cam.position.distanceTo(U.uInvC.value) + 14) / 40);
  const nk = L.sky!.value as number;
  light(camS, wl.clone().lerp(cam.position, 0.12), t > T.chains - 1 ? [0.45, 0.62, 1] : lerp3([-0.62, 0.9, 0.62], [0.7, 0.8, 0.75], nk), t < 5 ? 26 : 44, lerp(2.75, 3.2, nk), lerp(1.05, 0.42, nk));
  if (t < 9) sceneDie(t); if (t < T.castle + 3) sceneVillage(t); if (t > T.village + 4 && t < T.champs + 3) sceneCastle(t); if (t >= T.night - 1 && t < T.champs + 3) sceneNight(t); if (t > T.champs && t < T.kings + 3) sceneChamps(t); if (t > T.champs + 6 && t < LT + 3) sceneKings(t); if (t > T.kings + 3) sceneLord(t);
  shoot(t < T.army ? FLY : ARM, t); finish('', t);
}
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

function sceneDie(t: number) {
  theDie.visible = true; const u = clamp(t / 2.35), x = lerp(-15, 0, outC(u)), b = [0, 0.42, 0.72, 0.9, 1]; let h = 0; for (let i = 0; i < 4; i++) if (u >= b[i]! && u < b[i + 1]!) { const q = (u - b[i]!) / (b[i + 1]! - b[i]!); h = [6, 2.6, 0.9, 0.2][i]! * 4 * q * (1 - q) + (i === 0 ? 5 * (1 - q) ** 2 : 0); }
  const sink = t > 7 ? prog(t, 7, 8.6) * 4 : 0; put(theDie, x, S.die + (1 - outC(u)) * 3, 1.5 + h - sink); const r = (1 - outC(u)) * 11; theDie.rotateY(0.62); theDie.rotateZ(-r); theDie.rotateX(r * 0.7);
  // land with the crown looking at the camera
  theDie.children[0]!.rotation.set(0, 0, 0); theDie.children[0]!.rotateX(0); theDie.children[0]!.rotation.y = -Math.PI; if (t < 0.9) sk.fin.uniforms.fade!.value = 1 - ease(t / 0.9);
}
function sceneVillage(t: number) {
  const u = t - VT; vil.set(clamp(u / 3.1)); sail.rotation.z = -t * 1.5; const fall = (i: number) => prog(u, houses[i]!.at + 1.7, houses[i]!.at + 2.5);
  houses.forEach((o, i) => { const k = prog(u, o.at, o.at + 0.35); o.f.visible = k > 0 && fall(i) < 1; o.f.scale.setScalar(Math.max(0.01, back(k, 2.4) * (1 - 0.55 * fall(i)))); flickerFlame(o.f, t, i); drawSmoke(o.sm, prog(u, o.at + 3, o.at + 6), prog(u, o.at + 0.2, o.at + 3)); if (fall(i) > 0) { const f = inC(fall(i)); o.h.body.rotation.x = -f * 1.35; o.h.roof.position.y = lerp(1.7, 0.2, f); o.h.roof.rotation.x = -f * 0.5; } });
  folk.forEach((o, i) => { const run = clamp((u - 3.6 - i * 0.12) / 2.6), k = pop(u, 1.7 + i * 0.16) * (1 - prog(u, 6.1, 6.4)); stand(o.f, o.x + run * 3 * (i % 2 ? 1 : -1), o.s + run * 17, run > 0 && run < 1 ? hop(u) : 0, i % 2 ? 0.2 : -0.2, k, Math.sin(u * 14 + i) * 0.09 * (run > 0 ? 1 : 0.2)); });
  raid.forEach(({ f, i }) => { const a = 3 + (i % 5) * 0.14 + Math.floor(i / 5) * 0.35, k = pop(u, a), go = clamp((u - a - 0.35) / 4.4); const x = vx + (i % 5 - 2) * 2.7 + Math.sin(i * 5) * 0.8, s = S.village - 9 - Math.floor(i / 5) * 2.6 + go * (9 + (i % 3) * 2.5); stand(f, x, s, go > 0 && go < 1 ? hop(u + i * 0.2) : 0, Math.sin(i) * 0.25, k, Math.sin(u * 9 + i) * 0.07); });
  if (u > 3.7 && u < 6.5) shake = Math.max(shake, 0.05);
}
function sceneCastle(t: number) {
  const u = t - CT, turn = t < 30 ? ease(prog(u, -0.4, 5.4)) * 9 : 9 + t * 0.25; cas.set(clamp(u / 5.6), 0); cgears.forEach((g, i) => (g.rotation.z = turn * [0.55, -0.8, -0.55, 0.8, 0.95, -0.95][i]!)); if (u > 0.2 && u < 5.2) shake = 0.07 * (1 - prog(u, 3.5, 5.2));
  const kk = pop(u, 5.2) * (t < T.army ? 1 : 1); if (t < T.army) stand(king, 2.6 - 2.3 * ease(prog(u, 6.6, 7.6)), cs - 8.6 + 1.6 * ease(prog(u, 6.6, 7.6)), 0, 0, kk * (1 - prog(t, 25.7, 25.9))); else stand(king, 0, cs - 13.6, 0, 0, 1);
  if (t < T.army) { army.forEach((a) => { a.f.visible = a.tok.visible = false; }); foes.forEach((f) => (f.f.visible = false)); arrows.forEach((a) => (a.visible = false)); moon.visible = false; return; }
  const v = t - T.army; army.forEach((a, i) => { const t0 = 0.15 + i * 0.27, fl = prog(v, t0, t0 + 0.95), k = pop(v, t0 + 0.92, 0.4); const [x, dz, h] = a.p, s = cs + dz; a.tok.visible = fl > 0 && fl < 1; if (a.tok.visible) { put(a.tok, lerp(0, x, fl), lerp(cs - 5, s, fl), lerp(0.5, h + 0.5, fl) + 4 * 11 * fl * (1 - fl), fl * 13); a.tok.scale.setScalar(0.5 + 0.7 * Math.sin(fl * Math.PI)); } stand(a.f, x, s, h + (t > 50 ? hop(t + i * 0.37, 1.6) * 0.5 : 0), t > T.night ? 0.5 : 0, k); });
}
function sceneNight(t: number) {
  const u = t - T.night; const mk = ease(prog(u, 1, 4.4)); moon.visible = mk > 0; put(moon, -40, S.castle - 28 + u * 0.4, lerp(66, 17, mk) + Math.sin(t) * 0.2, Math.PI / 2 - 0.1); moon.rotateZ(Math.sin(t * 0.9) * 0.05);
  foes.forEach((o) => { const k = pop(u, 1.6 + o.off * 0.05); const adv = clamp((u - 2) / 8.5) * 25; const sp = o.k === 'enemy.wolf' ? 1.2 : 1; let s = S.castle - 41 - o.off + adv * sp + 4; const lim = S.castle - 20.5 + (o.i % 3) * 0.7; const hit = s > lim; s = Math.min(s, lim); const dead = prog(u, 6.2 + (o.i * 0.37) % 3.2, 6.6 + (o.i * 0.37) % 3.2) * (o.i % 3 === 0 ? 1 : 0); stand(o.f, road(s) * 0.6 + o.lane, s, o.k === 'enemy.ghost' ? 0.8 + Math.sin(t * 3 + o.i) * 0.4 : hop(u + o.i * 0.23, o.k === 'enemy.wolf' ? 3.4 : 2.2), Math.PI / 2 - 0.25, k * (1 - inC(dead)), hit ? Math.sin(t * 13 + o.i) * 0.16 : Math.sin(u * 7 + o.i) * 0.06); });
  arrows.forEach((a, i) => { const per = 1.5, q = u - 4.2 - (i % 17) * 0.09 - (i > 16 ? 0.75 : 0); const f = q < 0 ? -1 : (q % per) / 0.9; a.visible = f >= 0 && f < 1.25 && u < 11; if (!a.visible) return; const out = i % 2 === 0; const x = Math.sin(i * 7.7) * 7, s0 = out ? S.castle - 9.5 : S.castle - 34, s1 = out ? S.castle - 21 - (i % 7) * 1.7 : S.castle - 13 + (i % 4); const g = clamp(f), h = (c: number) => lerp(out ? 9 : 2, out ? 0.4 : 4, c) + 4 * 6.5 * c * (1 - c); put(a, x, lerp(s0, s1, g), h(g)); const dh = h(Math.min(1, g + 0.02)) - h(Math.min(1, g + 0.02) - 0.02), ds = (s1 - s0) * 0.02; a.rotateX(-Math.atan2(ds, dh)); a.scale.setScalar(0.72); });
}
function sceneChamps(t: number) {
  for (const h of holds) { const u = t - h.t, k = clamp(u / 2.1); h.r.set(k); h.gears.forEach((g, i) => (g.rotation.z = outC(clamp(u / 3)) * 5 * (i ? -1.2 : 1) + t * 0.3)); h.fx?.(clamp(u / 3), t); const x = road(h.s); stand(h.boss, x, h.s - 9.5, hop(u, 1.2) * 0.5, 0, pop(u, 0.95, 0.5), Math.sin(t * 2.2) * 0.04); h.mob.forEach((m, i) => stand(m, x + [-6.2, 6, -9, 9.2][i]!, h.s - 10 - (i > 1 ? 1.4 : 0), hop(t + i * 0.3, 1.8) * 0.6, 0, pop(u, 0.75 + i * 0.12))); if (u > 0 && u < 1.4) shake = Math.max(shake, 0.06); }
}
function sceneKings(t: number) {
  const u = t - KT; bar.set(clamp((u + 0.4) / 2)); let cur = 0; kings.forEach((o, i) => { const up = i === 0 ? -0.2 : 1.55 + i * 0.72, dn = 1.75 + (i + 1) * 0.72 - 0.1; const last = i === kings.length - 1; const k = pop(u, up, 0.4), f = last ? 0 : inC(prog(u, dn - 0.2, dn + 0.28)); if (u > up) cur = i; stand(o.f, o.x, o.s, 0.7, 0, k * (1 - f)); o.f.children[1]!.visible = f === 0; if (f > 0) { o.f.visible = true; put(o.f, o.x, o.s, 0.7, 0); o.f.rotateX((Math.PI / 2 - 0.06) * -f); } }); void cur;
  // the die skips from slab to slab and the crown falls once
  theDie.visible = u > 0.6; const q = clamp((u - 1.3) / 0.72, 0, 6), i = Math.min(5, Math.floor(q)), f = q - i; const a = kings[i]!, b = kings[i + 1]!; put(theDie, lerp(a.x, b.x, ease(f)), lerp(a.s, b.s, f) - 2.7, 0.85 + 4 * 2.6 * f * (1 - f)); theDie.rotateY(0.3); theDie.rotateZ(-(i + ease(f)) * Math.PI / 2); theDie.scale.setScalar(0.55); const c = prog(u, 1.7, 2.7); fallen.visible = u > 1.7; put(fallen, kings[0]!.x - c * 2.4, kings[0]!.s - 3 * c, Math.max(0.2, 5.6 * (1 - c * c) + (c > 0.8 ? Math.sin((c - 0.8) * 15.7) * 0.6 : 0))); fallen.rotateX(-c * 1.35); fallen.rotateZ(c * 1.1); if (t > 75.6) theDie.scale.setScalar(1);
}
function sceneLord(t: number) {
  const u = t - LT; const up = outC(prog(u, -0.6, 3)); lord.g.visible = u > -0.7; put(lord.g, 0, S.lord, -46 * (1 - up)); const brk = (i: number) => clamp((u - 4 - i * 0.55) / 1.1); const free2 = ease(prog(u, 6.4, 7.6)); lord.pose([[lerp(-20, -13, free2), lerp(19, 33, free2) + Math.sin(t * 2) * 0.4, lerp(12, 15, free2)], [lerp(20, 13, free2), lerp(19, 33, free2) + Math.cos(t * 2) * 0.4, lerp(12, 15, free2)]], [lerp(0.95, 0.35, free2), lerp(0.95, 0.35, free2)]); lord.head.rotation.x = 0.16 + Math.sin(t * 1.1) * 0.03; lord.head.rotation.y = Math.sin(t * 0.7) * 0.1; lord.eyesOn(back(prog(u, 1.6, 2.1)) * (1 + 0.5 * prog(u, 7, 8)));
  crack.forEach((c, i) => { const k = back(prog(u, -0.7 + (i % 4) * 0.1, 0.5 + (i % 4) * 0.12)); c.m.visible = k > 0.01; put(c.m, Math.cos(c.a) * c.r, S.lord + Math.sin(c.a) * c.r * 0.85, -8 * (1 - k), c.a); c.m.rotateZ(-0.3); });
  const hw = [0, 1].map((s) => lord.g.localToWorld(lord.hands[s]!.position.clone()).sub(drum.position)); chains.forEach((c, i) => { const a = at(c.x, S.lord + c.z, 4.6), b = i < 2 ? hw[0]! : i > 2 ? hw[1]! : hw[0]!.clone().lerp(hw[1]!, 0.5); const b2 = b.clone(); if (brk(i) > 0) b2.copy(c.c.m.userData.b ?? b); else c.c.m.userData.b = b.clone(); c.c.m.visible = u > 0.6 && brk(i) < 1; if (c.c.m.visible) c.c.set(a, b2, 2.4 - 1.6 * ease(prog(u, 2, 4)), outC(prog(u, 1 + i * 0.15, 2.4 + i * 0.15)), brk(i), t); });
  stand(heir, 0, S.lord - 37, 0, 0, pop(u, 0.9)); if (u > 0 && u < 3) shake = 0.22 * (1 - u / 3); for (let i = 0; i < 5; i++) { const k = u - 4 - i * 0.55; if (k > 0 && k < 0.3) shake = Math.max(shake, 0.5 * (1 - k / 0.3)); } if (t > 83.4) sk.fin.uniforms.fade!.value = inC(prog(t, 83.4, 84)); theDie.visible = u < -0.4;
}
function underworld(t: number): string {
  const L = sk.line.uniforms; L.sky!.value = 1; U.uInvC.value.copy(under.position); U.uInvR.value = 900; (L.fog!.value as THREE.Vector2).set(48, 105); const u = t - T.under;
  sk.fin.uniforms.fade!.value = Math.max(1 - ease(u / 0.8), ease(prog(t, 39.15, 39.5)));
  const wake = ease(prog(u, 3.4, 5)); ulord.eyesOn(back(prog(u, 4.3, 4.7), 2.5) * (1 + 0.2 * Math.sin(t * 5))); ulord.head.rotation.x = lerp(0.62, 0.3, wake); ulord.head.rotation.y = Math.sin(t * 0.8) * 0.08 * wake; ulord.g.position.y = lerp(-34, -6, wake); const g = ease(prog(u, 5, 6.4)); ulord.pose([[lerp(-13, -6.4, g), lerp(30, 24.9, g), lerp(12, 13.4, g)], [lerp(13, 6.4, g), lerp(30, 24.9, g), lerp(12, 13.4, g)]], [lerp(0.2, 0.75, g), lerp(0.2, 0.75, g)], [0.2, 0.2]);
  const pull = ease(prog(t, 34.2, 34.7)) * (1 - ease(prog(t, 35.1, 35.9))); mac.lever.rotation.x = pull * 1.9; mac.reels.forEach((r, i) => { const st = 34.55, en = STOP_AT[i]!, fin = Machine.face(STOP[i]!); const idle = Machine.face([1, 6, 4][i]!); const T2 = Math.PI * 2; if (t < st) r.rotation.x = idle; else { const full = fin + T2 * (5 + i * 2) - idle, q = clamp((t - st) / (en - st)); const e = q < 1 ? 1 - (1 - q) ** 1.9 : 1; const wob = t > en ? Math.sin((t - en) * 26) * Math.exp(-(t - en) * 9) * 0.09 : 0; r.rotation.x = idle + full * e + wob; } }); mac.update(prog(t, 34.4, 37.8) * 12 + t * 0.2); for (const e of STOP_AT) { const k = t - e; if (k > 0 && k < 0.25) shake = 0.25 * (1 - k / 0.25); }
  uking.visible = true; uking.position.set(0.2, 1.8 * 0 + 0.02 + 0, lerp(23, 15.6, ease(prog(u, 0.4, 3.6)))); uking.position.y = u < 3.6 ? hop(u, 2) * 0.5 : 0; uking.rotation.set(ease(prog(u, 5.8, 6.4)) * -0.22, 0.15, 0); torch.position.copy(uking.position).add(new THREE.Vector3(1.5, 2.2, 0.2)); flickerFlame(torch, t, 1);
  const gd = prog(u, 6.6, 7.6); udie.visible = gd > 0; udie.position.set(lerp(9, 2.6, ease(gd)), lerp(20, 0.8, gd * gd) + (gd > 0.7 ? Math.sin((gd - 0.7) * 10.4) * 0.8 : 0), lerp(8, 17.5, gd)); udie.rotation.set(gd * 9, 0.6 + gd * 5, gd * 7);
  uch.forEach((c, i) => { const k = outC(prog(t, 37.9 + i * 0.07, 38.5 + i * 0.07)); c.c.m.visible = k > 0; if (k > 0) { const b = new THREE.Vector3((i - 2) * 0.5, 15.4 + (i % 2) * 0.6, 15); c.c.set(c.a, b, 0.6 * (1 - k) + 0.2, k, 0, t); } });
  const zoom = t > 37.9; light(null, TMP.set(0, 10, 2).add(under.position), [lerp(-0.5, 0.25, g), 0.85, 0.85], 40, lerp(1.5, 2.9, wake), lerp(0.3, 0.5, wake)); void zoom; shoot(UND, t, under); return '';
}
function reveal(t: number): string {
  const L = sk.line.uniforms; for (const q of sites) q.o.visible = q.o !== moon && q.o !== lord.g && !raid.some((r) => r.f === q.o) && !arrows.includes(q.o as THREE.Group) && !crack.some((c) => c.m === q.o) && !chains.some((c) => c.c.m === q.o); if (t < 95) sites.forEach(() => 0); vil.set(1); cas.set(1); holds.forEach((h) => h.r.set(1)); bar.set(1); houses.forEach((h) => { h.f.visible = h.sm.visible = false; h.h.body.rotation.x = 0; h.h.roof.rotation.x = 0; h.h.roof.position.y = 1.7; }); foes.forEach((f) => (f.f.visible = false)); army.forEach((a) => { a.tok.visible = false; stand(a.f, a.p[0], cs + a.p[1], a.p[2], 0, 1); }); fallen.visible = theDie.visible = false;
  L.sky!.value = 1; U.uInvC.value.set(0, -R, 0); (L.fog!.value as THREE.Vector2).set(560, 1500); INV_F.value = 1; U.uInvR.value = 70;
  const f0 = S.castle / R + Math.PI / 2, f1 = Math.PI * 6, q = prog(t, 90.2, 93); const e = q < 0.18 ? (q / 0.18) ** 2 * 0.09 : 1 - 0.91 * clamp(1 - (q - 0.18) / 0.82) ** 2.2; drum.rotation.x = lerp(f0, f1, clamp(e)) + (t > 93 ? Math.sin((t - 93) * 20) * Math.exp(-(t - 93) * 7) * 0.02 : 0) + (q === 0 ? Math.sin(t) * 0.004 : 0); side.forEach((s, i) => { const en = i ? 92.6 : 92.1; const k = prog(t, 90.1, en); s.rotation.x = 1.3 + i * 2.2 + (1 - (1 - k) ** 2) * (24 + i * 7); }); sk.fin.uniforms.blurY!.value = 0;
  const pull = ease(prog(t, 89.4, 90.1)) * (1 - ease(prog(t, 90.6, 91.8))); blever.rotation.x = pull * 1.7; bgears.forEach((g) => (g.o.rotation.z = (t * 0.3 + prog(t, 90, 93) * 9) * g.sp)); glord.eyesOn(back(prog(t, 87.2, 87.6), 2.5) * 1.15); glord.head.rotation.x = 0.3 + 0.1 * Math.sin(t * 0.7); const hk = blever.localToWorld(new THREE.Vector3(0, 105, 8)); glord.g.updateMatrixWorld(true); const hl = glord.g.worldToLocal(hk.clone()); glord.pose([[-15, 24.8, 25], [hl.x - 0.2, hl.y + 0.6, hl.z + 0.4]], [0.8, 1], [0.3, 0.3]);
  if (t > 92.95 && t < 93.4) shake = 5 * (1 - (t - 92.95) / 0.45); letters.forEach((l, i) => { const k = back(prog(t, 93.15 + i * 0.09, 93.6 + i * 0.09), 2.6); l.m.position.z = -6.5 + 6.6 * k; l.m.visible = k > 0.01; }); const ck = back(prog(t, 94, 94.5), 2); tcrown.position.set(0, 18.5, 3); tcrown.rotation.x = 0.12; tcrown.scale.setScalar(Math.max(0.001, ck * 1.25)); sk.fin.uniforms.fade!.value = Math.max(1 - ease(prog(t, 84, 84.6)), ease(prog(t, 97.3, 98)));
  const tt = t > 91.8; light(null, TMP.set(0, -R, 40), [-0.55, 0.75, 1], tt ? 210 : 330, 3, 0.75); shoot(REV, t, ZERO); return '';
}
const ZERO = new THREE.Group(); const INV_F = U.uInvF;
function finish(_: string, t: number) {
  if (t < T.reel) INV_F.value = 0; const N = sk.fin.uniforms; N.focus!.value = focus; N.apert!.value = apert * 1.5; if (dry) return; overTex.needsUpdate = true; cam.updateMatrixWorld(); sk.prev = cam.position.distanceTo(eye0) < 40 && cam.getWorldDirection(dir1).angleTo(dir0) < 0.35 && moved ? before : null; sk.render(scene, cam);
}

(async () => {
  await Promise.all(['800 40px Grenze', '600 40px Grenze'].map((f) => document.fonts.load(f))); makeTitle();
  const w = window as unknown as Record<string, unknown>; w.__draw = draw; w.__length = LENGTH; w.__sk = sk; w.__cam = cam; draw(Number(Q.get('t') ?? 0)); w.__ready = true;
  if (Q.has('play')) { const t0 = performance.now(); const go = () => { draw(((performance.now() - t0) / 1000 + Number(Q.get('t') ?? 0)) % LENGTH); requestAnimationFrame(go); }; go(); }
})();
