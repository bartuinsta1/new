// The realm: a strip of parchment wound around a reel. Positions are (x, s, h):
// x across the strip, s along it (the way the camera travels), h above the page.
import * as THREE from 'three';
import { ink } from './sketch';
import { COL, clamp, lerp, mountainGeo, rng, treeGeo } from './props';

export const R = 120, HALF = 66, LEN = Math.PI * 2 * R;
/** Drum-space position; the drum group sits at (0,-R,0). */
export function at(x: number, s: number, h: number, out = new THREE.Vector3()) { const a = s / R; return out.set(x, (R + h) * Math.cos(a), -(R + h) * Math.sin(a)); }
export function put<T extends THREE.Object3D>(o: T, x: number, s: number, h = 0, ry = 0): T { at(x, s, h, o.position); o.rotation.set(0, 0, 0); o.rotateX(-s / R); o.rotateY(ry); return o; }
export const S = { die: 14, village: 70, castle: 140, baron: 215, plague: 285, knight: 355, kings: 425, lord: 500, title: (LEN * 3) / 4 };
export const road = (s: number) => { const c = 1 - Math.exp(-(((s - S.castle) / 24) ** 2)), d = 1 - Math.exp(-(((s - S.lord) / 30) ** 2)); return (9 * Math.sin(s / 31 + 0.6) + 5 * Math.sin(s / 14 + 2)) * c * d; };
const SITES: [number, number][] = [[S.village, 24], [S.castle, 24], [S.baron, 19], [S.plague, 19], [S.knight, 19], [S.kings, 20], [S.lord, 30], [S.title, 60], [S.die, 16]];
export const siteX = (s: number) => road(s);
const free = (x: number, s: number, pad = 0) => Math.abs(x - road(s)) > 4.5 + pad && SITES.every(([ss, r]) => Math.hypot(x - road(ss), s - ss) > r + pad || (ss === S.title && Math.abs(s - ss) > 34 + pad));
const coast = (sd: number, s: number) => sd * (50 + 11 * Math.exp(-(((s - (LEN * 3) / 4) / 36) ** 2)) + (1 - 0.8 * Math.exp(-(((s - (LEN * 3) / 4) / 36) ** 2))) * (5 * Math.sin(s * 0.045 + sd * 2) + 3 * Math.sin(s * 0.13 + sd) + 1.4 * Math.sin(s * 0.37 + sd * 3) + 0.6 * Math.sin(s * 0.9)));

const NAMES: [number, number, string, number][] = [
  [S.village + 17, -19, 'THE LOWER FIELDS', 3], [S.castle + 27, 0, 'REELKEEP', 6.2], [S.baron + 21, -2, 'BARON’S HOLLOW', 4.4], [S.plague + 21, 3, 'THE PLAGUE FENS', 4.4], [S.knight + 21, -2, 'BLACK WATCH', 4.8], [S.kings + 22, 2, 'BARROW OF KINGS', 4.2],
];

function paint(x: CanvasRenderingContext2D, s0: number, s1: number, k: number) {
  const Y = (s: number) => (s1 - s) * k, X = (u: number) => (u + 70) * k; const inkC = '#2a1a12', red = '#8f2a24';
  const near = (s: number, p = 12) => s > s0 - p && s < s1 + p;
  const wob = (R: () => number, a: number) => (R() - 0.5) * a;
  const poly = (pts: [number, number][], lw: number, col = inkC, al = 1) => { x.strokeStyle = col; x.globalAlpha = al; x.lineWidth = lw * k; x.lineCap = x.lineJoin = 'round'; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(X(a), Y(b)) : x.moveTo(X(a), Y(b)))); x.stroke(); x.globalAlpha = 1; };
  const lo = s0 - 4, hi = s1 + 4;
  // tea stains and old washes
  const Q = rng(77); for (let i = 0; i < 90; i++) { const u = lerp(-66, 66, Q()), s = Q() * LEN, r = 4 + Q() * 16, c = ['#a9713c', '#8d9a5c', '#b0563c', '#7f8fa8'][Math.floor(Q() * 4)]!; if (!near(s, r)) continue; const g = x.createRadialGradient(X(u), Y(s), r * k * 0.1, X(u), Y(s), r * k); g.addColorStop(0, c); g.addColorStop(0.8, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = 0.07 + Q() * 0.08; x.fillStyle = g; x.fillRect(X(u - r), Y(s + r), 2 * r * k, 2 * r * k); x.globalAlpha = 1; }
  // rhumb lines
  for (const [cx, cs] of [[-30, 110], [28, 330], [-26, 470], [30, 680]] as const) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; poly([[cx, cs], [cx + Math.cos(a) * 200, cs + Math.sin(a) * 200]], 0.035, inkC, 0.34); }
  // coasts with wave lines hugging the shore
  for (const sd of [-1, 1]) {
    for (let w = 0; w < 6; w++) { const pts: [number, number][] = []; const flush = () => { if (pts.length > 1) poly(pts, w ? 0.07 : 0.24, inkC, w ? 0.62 - w * 0.08 : 0.95); pts.length = 0; }; for (let s = Math.floor(lo); s <= hi; s += 0.5) { const o = w * (0.75 + w * 0.13); if (w && Math.sin(s * 0.8 + w * 9 + sd) * Math.sin(s * 0.21 + w) < -0.25) { flush(); continue; } pts.push([coast(sd, s) + sd * o + Math.sin(s * 2.1 + w) * 0.08, s]); } flush(); }
    x.globalAlpha = 0.16; x.fillStyle = '#5f86a5'; x.beginPath(); x.moveTo(X(sd * 70), Y(lo)); for (let s = lo; s <= hi; s += 1) x.lineTo(X(coast(sd, s)), Y(s)); x.lineTo(X(sd * 70), Y(hi)); x.fill(); x.globalAlpha = 1;
  }
  // rivers
  for (const [ss, u0, u1] of [[108, -52, 52], [250, 52, -8], [318, -52, 52], [388, -52, 6], [455, 52, -52]] as const) { if (!near(ss, 26)) continue; for (const o of [-0.65, 0.65]) { const p: [number, number][] = []; for (let i = 0; i <= 90; i++) { const u = lerp(u0, u1, i / 90); p.push([u, ss + 6 * Math.sin(u * 0.12 + ss) + 1.5 * Math.sin(u * 0.4) + o * (1.4 - i / 90)]); } poly(p, 0.13); } for (let i = 0; i < 26; i++) { const u = lerp(u0, u1, i / 26); const c = ss + 6 * Math.sin(u * 0.12 + ss) + 1.5 * Math.sin(u * 0.4); poly([[u, c], [u + 1.4, ss + 6 * Math.sin((u + 1.4) * 0.12 + ss) + 1.5 * Math.sin((u + 1.4) * 0.4)]], 0.06, inkC, 0.6); } }
  // the king's road: dashes either side
  for (let s = Math.ceil(lo); s < hi; s++) { if (s < 6 || s > S.lord + 8) continue; for (const o of [-1.1, 1.1]) if (s % 3 !== 0) poly([[road(s) + o, s], [road(s + 0.85) + o, s + 0.85]], 0.1, inkC, 0.75); }
  // drawn hills, trees, tufts
  const G = rng(4242);
  for (let i = 0; i < 5200; i++) {
    const u = lerp(-47, 47, G()), s = G() * LEN, kind = G(), sz = 0.7 + G() * 0.8, sd = G(); if (!near(s, 6) || !free(u, s, 1) || Math.abs(u) > Math.abs(coast(Math.sign(u), s)) - 3) continue;
    const dark = s > 330 && s < 520;
    if (kind < 0.12) { const w = 2.6 * sz, h = 2.6 * sz; const R2 = rng(i); poly([[u - w, s], [u - w * 0.45, s + h * 0.62 + wob(R2, 0.3)], [u, s + h], [u + w * 0.4, s + h * 0.5 + wob(R2, 0.3)], [u + w, s]], 0.13); for (let j = 1; j < 6; j++) poly([[u + w * 0.13 * j, s + h * (1 - j * 0.13)], [u + w * 0.1 * j - 0.25, s + h * (0.62 - j * 0.1)]], 0.07); }
    else if (kind < 0.55 && !dark) { poly([[u, s], [u, s + 0.7 * sz]], 0.09); x.strokeStyle = inkC; x.lineWidth = 0.09 * k; x.beginPath(); x.arc(X(u), Y(s + 1.25 * sz), 0.62 * sz * k, 0, 7); x.stroke(); poly([[u + 0.12, s + 0.85 * sz], [u + 0.45 * sz, s + 1.2 * sz]], 0.06); poly([[u + 0.02, s + 0.8 * sz], [u + 0.3 * sz, s + 1.5 * sz]], 0.06); }
    else if (kind < 0.55) { poly([[u, s], [u + 0.1, s + 1.5 * sz], [u - 0.4 * sz, s + 2.1 * sz]], 0.1); poly([[u + 0.05, s + 0.9 * sz], [u + 0.6 * sz, s + 1.6 * sz]], 0.08); }
    else for (let j = 0; j < 3; j++) poly([[u + j * 0.3 - 0.3, s], [u + j * 0.42 - 0.42, s + 0.45 + sd * 0.3]], 0.06, inkC, 0.8);
  }
  // strip border: rule, ticks, chequered scale
  for (const sd of [-1, 1]) { poly([[sd * 63.6, lo], [sd * 63.6, hi]], 0.28); poly([[sd * 65.2, lo], [sd * 65.2, hi]], 0.12); poly([[sd * 62.9, lo], [sd * 62.9, hi]], 0.08); x.fillStyle = inkC; for (let s = Math.floor(lo / 6) * 6; s < hi; s += 6) { x.fillRect(X(sd > 0 ? 63.6 : -65.2), Y(s + 3), 1.6 * k, 3 * k); poly([[sd * 62.9, s], [sd * 61.9, s]], 0.1); } }
  // names
  x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const [s, dx, n, z] of NAMES) { if (!near(s, 14)) continue; x.save(); x.translate(X(road(s) * 0.6 + dx), Y(s)); x.fillStyle = z > 6 ? red : inkC; x.font = `800 ${z * k}px Grenze`; const c = x as CanvasRenderingContext2D & { letterSpacing: string }; c.letterSpacing = `${z * 0.16 * k}px`; x.fillText(n, 0, 0); const w = x.measureText(n).width; c.letterSpacing = '0px'; x.strokeStyle = inkC; x.lineWidth = 0.1 * k; for (const o of [0.72, 0.8]) { x.beginPath(); x.moveTo(-w / 2, z * k * o); x.lineTo(w / 2, z * k * o); x.stroke(); } x.restore(); }
  // compass roses
  for (const [u, s, r] of [[-31, 118, 6.5], [31, 372, 6]] as const) { if (!near(s, 10)) continue; x.save(); x.translate(X(u), Y(s)); x.scale(k, k); x.strokeStyle = inkC; x.lineWidth = 0.12; for (const q of [r, r * 0.92, r * 0.42]) { x.beginPath(); x.arc(0, 0, q, 0, 7); x.stroke(); } for (let i = 0; i < 16; i++) { const L = i % 4 === 0 ? r * 1.25 : i % 2 === 0 ? r * 0.9 : r * 0.6; x.save(); x.rotate((i * Math.PI) / 8); x.beginPath(); x.moveTo(0, -L); x.lineTo(r * 0.13, -r * 0.2); x.lineTo(0, 0); x.closePath(); x.fillStyle = i % 4 === 0 ? red : inkC; x.fill(); x.beginPath(); x.moveTo(0, -L); x.lineTo(-r * 0.13, -r * 0.2); x.lineTo(0, 0); x.closePath(); x.stroke(); x.restore(); } x.restore(); }
  // ring under the castle, spokes under the Lord
  for (const [s, r0] of [[S.castle, 21], [S.lord, 27]] as const) if (near(s, 34)) { x.save(); x.translate(X(0), Y(s)); x.scale(k, k); x.strokeStyle = s === S.lord ? red : inkC; for (const [r, w] of [[r0, 0.22], [r0 + 0.8, 0.09], [r0 - 3, 0.09]] as const) { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } for (let i = 0; i < 72; i++) { const a = (i / 72) * 6.2832; x.lineWidth = i % 9 ? 0.07 : 0.2; x.beginPath(); x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); x.lineTo(Math.cos(a) * (r0 - (i % 9 ? 1.4 : 3)), Math.sin(a) * (r0 - (i % 9 ? 1.4 : 3))); x.stroke(); } x.restore(); }
  // title cartouche
  if (near(S.title, 40)) { const s = S.title; for (const o of [0, 1.1, 1.6]) { const a = 55 - o, b = 26 - o; const p: [number, number][] = []; for (let i = 0; i <= 160; i++) { const t = (i / 160) * Math.PI * 2, c = Math.cos(t), n = Math.sin(t), m = (Math.abs(c) ** 5 + Math.abs(n) ** 5) ** (-1 / 5); p.push([c * m * a, s + n * m * b]); } poly(p, o ? 0.12 : 0.35, o ? inkC : red); } }
}

export interface Land { g: THREE.Group; u: Record<string, THREE.IUniform>; routeU: Record<string, THREE.IUniform>; trees: THREE.InstancedMesh; dead: THREE.InstancedMesh; mounts: THREE.InstancedMesh[]; grow: (from: number, to: number) => void; tiles: THREE.Texture[] }
export function buildLand(q: number, eye: [number, number, number][]): Land {
  // nothing tall may stand in the camera's way, or on a drawn name
  const clear = (x: number, s: number, r: number) => eye.every(([ex, es, eh]) => eh > 15 || Math.hypot(ex - x, es - s) > r) && NAMES.every(([ns, dx, n, z]) => Math.abs(s - ns) > z * 0.6 + r * 0.45 || Math.abs(x - road(ns) * 0.6 - dx) > n.length * z * 0.42 + r * 0.45);
  const g = new THREE.Group(); const N = 8, k = 26 * q; const u = { reveal: { value: 0 }, revS: { value: S.die } }; const tiles: THREE.Texture[] = [];
  for (let i = 0; i < N; i++) {
    const s0 = (LEN * i) / N, s1 = (LEN * (i + 1)) / N; const c = document.createElement('canvas'); c.width = Math.round(140 * k); c.height = Math.round((s1 - s0) * k); const x = c.getContext('2d')!; paint(x, s0, s1, k);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8; tex.premultiplyAlpha = true; tiles.push(tex);
    const geo = new THREE.PlaneGeometry(1, 1, 36, 36); const p = geo.attributes.position!, n = geo.attributes.normal!, uv = geo.attributes.uv!; const v = new THREE.Vector3();
    for (let j = 0; j < p.count; j++) { const xx = lerp(-70, 70, uv.getX(j)), s = lerp(s0, s1, uv.getY(j)); at(xx, s, 0, v); p.setXYZ(j, v.x, v.y, v.z); const a = s / R; n.setXYZ(j, 0, Math.cos(a), -Math.sin(a)); }
    const m = ink('#ffffff', { hatch: 0.8, extra: { uniforms: { ...u, tInk: { value: tex }, sr: { value: new THREE.Vector2(s0, s1) } }, head: 'uniform sampler2D tInk; uniform float reveal, revS; uniform vec2 sr; varying vec2 vMuv;', body: `
      vec4 mk = texture2D(tInk, vMuv); vec2 mp = vec2(vMuv.x * 140. - 70., mix(sr.x, sr.y, vMuv.y));
      huv = mp; float rd = distance(mp, vec2(0., revS)) + (fbm(mp * .35) - .5) * 14. + (fbm(mp * 1.6) - .5) * 5.;
      float rv = smoothstep(0., 1.5, reveal - rd); float wet = smoothstep(5., 0., abs(reveal - rd)) * step(rd, reveal + 1.5) * step(.5, reveal);
      vec3 mc = mk.rgb / max(mk.a, .001); float ma = mk.a * rv; float dk = 1. - dot(mc, vec3(.333));
      inkA = max(ma * smoothstep(.62, .8, dk), wet * .55 * step(.42, fbm(mp * 3.))); wash = mix(wash, mix(vec3(1.), mc, .9), ma * (1. - smoothstep(.62, .8, dk)) * 1.6);` } });
    const obc = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { obc.call(m, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMuv;').replace('#include <project_vertex>', '#include <project_vertex>\nvMuv = uv;'); };
    const me = new THREE.Mesh(geo, m); me.receiveShadow = true; me.frustumCulled = false; g.add(me);
  }
  // reel sides and rim
  for (const sd of [-1, 1]) { const rim = new THREE.Mesh(new THREE.CylinderGeometry(R + 2.4, R + 2.4, 2.4, 160, 1, false), ink(COL.wood, { pat: 2 })); rim.rotation.z = Math.PI / 2; rim.position.x = sd * 68.4; g.add(rim); rim.castShadow = rim.receiveShadow = true; }
  // the red route that leads the camera
  const rp: number[] = [], rs: number[] = [], ri: number[] = []; const v = new THREE.Vector3(); let n = 0; for (let s = S.die; s <= S.lord - 26; s += 0.6) { for (const o of [-0.28, 0.28]) { at(road(s) + o, s, 0.05, v); rp.push(v.x, v.y, v.z); rs.push(s); } if (n) ri.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2 - 1, n * 2 + 1, n * 2); n++; }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('ss', new THREE.Float32BufferAttribute(rs, 1)); rg.setIndex(ri); rg.computeVertexNormals();
  const routeU = { head: { value: 0 } }; const rm = ink('#c02a24', { hatch: 0, side: THREE.DoubleSide, extra: { uniforms: routeU, head: 'uniform float head; varying float vS;', body: 'if (vS > head || fract(vS * .28) > .72) discard; extraC = mix(vec3(.62, .10, .09), vec3(.95, .28, .2), inv0_()); extraK = .92;' } });
  const o2 = rm.onBeforeCompile; rm.onBeforeCompile = (sh, r) => { o2.call(rm, sh, r); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ss; varying float vS;').replace('#include <project_vertex>', '#include <project_vertex>\nvS = ss;'); sh.fragmentShader = sh.fragmentShader.replace('inv0_()', 'smoothstep(-1., 1., uInvR - distance(vWP, uInvC))'); };
  const route = new THREE.Mesh(rg, rm); route.frustumCulled = false; g.add(route);
  // paper woods and ranges
  const T = rng(909), tp: [number, number, number][] = [], dp: [number, number, number][] = [], mp: [number, number, number, number][] = [];
  for (let i = 0; i < 1500 && tp.length < 420; i++) { const c = [lerp(-42, 42, T()), T() * LEN]; if (!free(c[0]!, c[1]!, 5)) continue; const nn = 3 + Math.floor(T() * 8); for (let j = 0; j < nn; j++) { const x = c[0]! + (T() - 0.5) * 9, s = c[1]! + (T() - 0.5) * 9; if (free(x, s, 1) && Math.abs(x) < 44 && clear(x, s, 4)) (s > 330 && s < 520 ? dp : tp).push([x, s, 0.6 + T() * 0.7]); } }
  for (let i = 0; i < 260; i++) { const sd = T() < 0.5 ? -1 : 1, x = sd * lerp(20, 43, T()), s = T() * LEN; if (free(x, s, 7) && clear(x, s, 12) && !(x > 0 && s > 92 && s < 152)) mp.push([x, s, 0.7 + T() * 1.1, T()]); }
  const inst = (geo: THREE.BufferGeometry, col: string, c: number) => { const m = new THREE.InstancedMesh(geo, ink(col), c); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; };
  const dg = (() => { const a = new THREE.ConeGeometry(0.2, 3, 5); a.translate(0, 1.5, 0); const mk = (y: number, r: number, l: number) => { const b = new THREE.ConeGeometry(0.1, l, 4); b.translate(0, l / 2, 0); b.rotateZ(0.9); b.rotateY(r); b.translate(0, y, 0); return b; }; const gs = [a, mk(1, 0, 1.4), mk(1.5, 2.2, 1.2), mk(1.9, 4.1, 0.9)]; const nn = gs.map((q2) => q2.toNonIndexed()); const out = new THREE.BufferGeometry(); for (const at2 of ['position', 'normal']) out.setAttribute(at2, new THREE.Float32BufferAttribute(nn.flatMap((q2) => Array.from(q2.attributes[at2]!.array)), 3)); return out; })();
  const trees = inst(treeGeo(1), COL.moss, tp.length), dead = inst(dg, COL.ash, dp.length); const mounts = [0, 1, 2].map((i) => inst(mountainGeo(i + 3, 5, 8.5), '#e6dccb', Math.ceil(mp.length / 3)));
  const o = new THREE.Object3D();
  const grow = (from: number, to: number) => {   // scenery stands up as the route passes it
    const kk = (s: number, h: number) => { const d = clamp((to - s + h * 10) / 14); const b = d - 1; return s < from ? 0 : 1 + 2.4 * b ** 3 + 1.4 * b * b; };
    tp.forEach(([x, s, z], i) => { put(o, x, s, 0, x); o.scale.setScalar(Math.max(1e-4, z * kk(s, Math.abs(x % 1)))); o.updateMatrix(); trees.setMatrixAt(i, o.matrix); }); dp.forEach(([x, s, z], i) => { put(o, x, s, 0, x * 3); o.scale.setScalar(Math.max(1e-4, z * 1.3 * kk(s, Math.abs(x % 1)))); o.updateMatrix(); dead.setMatrixAt(i, o.matrix); });
    mounts.forEach((m) => (m.count = 0)); mp.forEach(([x, s, z, r], i) => { const m = mounts[i % 3]!; put(o, x, s, -0.2, r * 6); const q2 = Math.max(1e-4, kk(s, r)); o.scale.set(z, z * q2, z); o.updateMatrix(); m.setMatrixAt(m.count++, o.matrix); });
    for (const m of [trees, dead, ...mounts]) m.instanceMatrix.needsUpdate = true;
  };
  return { g, u, routeU, trees, dead, mounts, grow, tiles };
}
