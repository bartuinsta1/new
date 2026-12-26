import { comfort } from '../app/prefs';
// Combat VFX in the diorama: big crescent slash smears, spear streaks, impact
// stars, ground shock rings, ink-blood splats that stay until dawn, and
// ✕ eyes on fallen puppets. Pure cosmetics, driven by world.ts events.

import * as THREE from 'three';

type Tone = 'light' | 'blood';

interface Fx {
  obj: THREE.Object3D;
  mat: THREE.SpriteMaterial | THREE.MeshBasicMaterial;
  age: number;
  life: number;
  s0: number;
  s1: number;
  r0: number;
  r1: number;
  flat: boolean;
  /** world units per second; puffs drift */
  vel?: THREE.Vector3;
  /** 'pop' grows fast then deflates as it fades (cartoon cloud) */
  curve?: 'pop';
}

function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, pm = true): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  // premultiplied: shrunken mip levels keep their colour instead of fading to black at the edges
  t.premultiplyAlpha = pm;
  return t;
}

const cache: Record<string, THREE.Texture> = {};
const T = (k: string, make: () => THREE.Texture) => (cache[k] ??= make());

/** Crescent smear opening to the left, convex to the right (forward). */
const crescent = (tone: Tone) => T(`cres:${tone}`, () => canvasTex(128, 128, (x) => {
  const arc = (r: number, cx: number) => { x.arc(cx, 64, r, -1.25, 1.25); };
  x.beginPath(); arc(58, 54); x.arc(38, 64, 52, 1.05, -1.05, true); x.closePath();
  x.fillStyle = tone === 'light' ? '#fffaf0' : '#ffe2dc'; x.fill();
  // red inner rim + taper
  x.beginPath(); x.arc(38, 64, 52, -1.05, 1.05); x.lineWidth = 6; x.strokeStyle = tone === 'light' ? '#e0394a' : '#9e1424'; x.stroke();
  x.globalCompositeOperation = 'destination-out';
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.18, 'rgba(0,0,0,0)'); g.addColorStop(0.82, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
}));

const streakTex = (tone: Tone) => T(`streak:${tone}`, () => canvasTex(128, 32, (x) => {
  x.beginPath(); x.moveTo(0, 16); x.lineTo(96, 6); x.lineTo(128, 16); x.lineTo(96, 26); x.closePath();
  x.fillStyle = tone === 'light' ? '#e0394a' : '#9e1424'; x.fill();
  x.beginPath(); x.moveTo(14, 16); x.lineTo(98, 10); x.lineTo(122, 16); x.lineTo(98, 22); x.closePath();
  x.fillStyle = '#fffaf0'; x.fill();
}));

const starTex = () => T('star', () => canvasTex(64, 64, (x) => {
  x.translate(32, 32);
  for (const [r, col] of [[30, '#e0394a'], [22, '#fffaf0']] as const) {
    x.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = i % 2 ? r * 0.32 : i % 4 ? r * 0.7 : r;
      x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    x.closePath(); x.fillStyle = col; x.fill();
  }
}));

const ringTex = () => T('ring', () => canvasTex(128, 128, (x) => {
  x.beginPath(); x.arc(64, 64, 56, 0, 7); x.lineWidth = 7; x.strokeStyle = '#fffaf0'; x.stroke();
  x.beginPath(); x.arc(64, 64, 48, 0, 7); x.lineWidth = 2; x.strokeStyle = '#e0394a'; x.stroke();
}));

const splatTex = (v: number) => T(`splat:${v}`, () => canvasTex(128, 128, (x) => {
  let s = 977 * (v + 1);
  const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  x.fillStyle = '#7a0f1c';
  x.beginPath();
  for (let k = 0; k <= 18; k++) {
    const a = (k / 18) * Math.PI * 2, rr = 30 + R() * 16;
    k ? x.lineTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr) : x.moveTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr);
  }
  x.closePath(); x.fill();
  for (let k = 0; k < 9; k++) { const a = R() * 7, d = 44 + R() * 16; x.beginPath(); x.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 2 + R() * 5, 0, 7); x.fill(); }
  x.fillStyle = 'rgba(196,38,56,0.6)';
  x.beginPath(); x.ellipse(56, 56, 14, 9, -0.5, 0, 7); x.fill();
}));

export const xEyeTex = () => T('xeye', () => canvasTex(32, 32, (x) => {
  x.beginPath(); x.arc(16, 16, 13, 0, 7); x.fillStyle = '#fffaf0'; x.fill();
  x.lineCap = 'round'; x.lineWidth = 5; x.strokeStyle = '#120a10';
  x.beginPath(); x.moveTo(9, 9); x.lineTo(23, 23); x.moveTo(23, 9); x.lineTo(9, 23); x.stroke();
}, false));

export type PuffTone = 'dust' | 'smoke' | 'fire' | 'ghost' | 'dark';

const PUFF: Record<PuffTone, [string, string, string]> = {
  // body, highlight, shade
  dust: ['#d9c6a3', '#f3e9d2', '#a8916c'],
  smoke: ['#8a8094', '#b4abba', '#5d5468'],
  dark: ['#3e3640', '#5a505c', '#231d25'],
  fire: ['#ff8a2a', '#fff4b5', '#d0402a'],
  ghost: ['#c9b8ff', '#f0ecff', '#8f7ad0'],
};

/**
 * Cartoon cloud: a cluster of round lobes with a thick ink outline, a lit cap
 * and a shaded belly. Our own take on the chunky storybook dust puff.
 */
const puffTex = (tone: PuffTone, v: number) => T(`puff:${tone}:${v}`, () => canvasTex(128, 128, (x) => {
  let s = 131 * (v + 3);
  const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const lobes: [number, number, number][] = [[64, 70, 30]];
  const n = 4 + (v % 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * 0.6;
    lobes.push([64 + Math.cos(a) * 26, 68 + Math.sin(a) * 18, 16 + R() * 9]);
  }
  const blob = (grow: number, dx = 0, dy = 0) => { x.beginPath(); for (const [cx, cy, r] of lobes) { x.moveTo(cx + dx + r + grow, cy + dy); x.arc(cx + dx, cy + dy, r + grow, 0, Math.PI * 2); } };
  const [body, hi, shade] = PUFF[tone];
  x.fillStyle = tone === 'fire' ? '#3a1410' : '#120a10'; blob(4); x.fill();
  x.fillStyle = shade; blob(0); x.fill();
  x.save(); blob(0); x.clip();
  x.fillStyle = body; blob(-2, -2, -5); x.fill();
  x.fillStyle = hi; blob(-9, -6, -12); x.fill();
  x.restore();
}));

/** One flickering flame tongue (three frames). */
const flameTex = (v: number) => T(`flame:${v}`, () => canvasTex(64, 96, (x) => {
  const lean = [-4, 3, -1][v]!, h = [70, 80, 74][v]!;
  const tongue = (w: number, top: number, bot: number, lx: number) => {
    x.beginPath();
    x.moveTo(32 - w, bot);
    x.quadraticCurveTo(32 - w * 1.1, bot - (bot - top) * 0.45, 32 + lx, top);
    x.quadraticCurveTo(32 + w * 1.1, bot - (bot - top) * 0.45, 32 + w, bot);
    x.arc(32, bot, w, 0, Math.PI);
    x.closePath();
  };
  tongue(22, 94 - h - 4, 74, lean * 1.3); x.fillStyle = '#3a1410'; x.fill();
  tongue(18, 94 - h, 72, lean * 1.3); x.fillStyle = '#e0402a'; x.fill();
  tongue(12, 94 - h * 0.78, 74, lean); x.fillStyle = '#ff9a2a'; x.fill();
  tongue(6, 94 - h * 0.5, 76, lean * 0.5); x.fillStyle = '#ffe27a'; x.fill();
}));

const flashTex = () => T('flash', () => canvasTex(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.5, 'rgba(255,236,170,0.9)'); g.addColorStop(1, 'rgba(255,200,120,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
}));

export interface Flame { sp: THREE.Sprite; mat: THREE.SpriteMaterial; phase: number; size: number }

/**
 * Premultiplied blending. The canvas textures are uploaded premultiplied so
 * shrunken mip levels keep their colour; `fade` scales colour and alpha
 * together so a fading sprite gets more transparent, not darker or brighter.
 */
const PM = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } as const;
function fade(m: THREE.SpriteMaterial | THREE.MeshBasicMaterial, o: number) { m.opacity = o; m.color.setScalar(o); }

const MAX_SPLATS = 40;

export class Vfx {
  low = false;
  private list: Fx[] = [];
  private splats: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; fade: number }[] = [];
  constructor(private scene: THREE.Scene) {}

  private sprite(tex: THREE.Texture, at: THREE.Vector3, life: number, s0: number, s1: number, r0 = 0, r1 = r0, aspect = 1, extra: { delay?: number; vel?: THREE.Vector3; curve?: 'pop'; depth?: boolean } = {}) {
    if (this.list.length >= (this.low ? 44 : 150)) return;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, ...PM, depthWrite: false, depthTest: !!extra.depth, fog: false, toneMapped: false, rotation: r0 });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(at);
    sp.scale.set(s0 * aspect, s0, 1);
    sp.renderOrder = 20;
    sp.userData.aspect = aspect;
    if (extra.delay) sp.visible = false;
    this.scene.add(sp);
    this.list.push({ obj: sp, mat, age: -(extra.delay ?? 0), life, s0, s1, r0, r1, flat: false, vel: extra.vel, curve: extra.curve });
  }

  /**
   * Chunky cartoon cloud that pops in, drifts and deflates. dust: footfalls,
   * knockbacks, landings; smoke/dark: after a blast; ghost: a fallen soul.
   */
  puff(at: THREE.Vector3, size: number, tone: PuffTone = 'dust', o: { vel?: THREE.Vector3; life?: number; delay?: number } = {}) {
    if (this.list.length >= (this.low ? 26 : 94)) return;
    const r = Math.random() * Math.PI * 2;
    this.sprite(puffTex(tone, Math.floor(Math.random() * 4)), at, o.life ?? 0.5, size * 0.35, size, r, r + (Math.random() - 0.5) * 0.8, 1, { vel: o.vel, delay: o.delay, curve: 'pop' });
  }

  /** A ring of dust puffs kicked out along the ground (landings, slams, deaths). */
  dustRing(at: THREE.Vector3, size: number, n = 4, tone: PuffTone = 'dust') {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const v = new THREE.Vector3(Math.cos(a) * size * 2.2, size * 0.6, Math.sin(a) * size * 0.8);
      this.puff(at.clone().add(new THREE.Vector3(Math.cos(a) * size * 0.3, size * 0.25, 0)), size * (0.8 + Math.random() * 0.4), tone, { vel: v, life: 0.45 + Math.random() * 0.15 });
    }
  }

  /** Cartoon blast: white flash, a ball of fire lobes, then dark smoke rolling up. */
  boom(at: THREE.Vector3, size: number) {
    if (comfort.flash >= 1) this.sprite(flashTex(), at, 0.12, size * 1.2, size * 2.2);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.random();
      const off = new THREE.Vector3(Math.cos(a) * size * 0.25, Math.sin(a) * size * 0.2 + size * 0.1, 1);
      this.puff(at.clone().add(off), size * (0.7 + Math.random() * 0.3), 'fire', { vel: off.clone().multiplyScalar(5), life: 0.32, delay: i * 0.02 });
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random();
      const v = new THREE.Vector3(Math.cos(a) * size * 1.4, size * (1.2 + Math.random()), 0);
      this.puff(at.clone().add(new THREE.Vector3(Math.cos(a) * size * 0.3, size * 0.3, -1)), size * (0.6 + Math.random() * 0.3), i % 3 ? 'smoke' : 'dark', { vel: v, life: 0.9 + Math.random() * 0.3, delay: 0.2 + i * 0.03 });
    }
    this.dustRing(at.clone().setY(Math.max(0.5, at.y - size * 0.5)), size * 0.45, 5);
  }

  /** A persistent flame on a burning roof; animate with `flicker`. */
  flame(size: number): Flame {
    const mat = new THREE.SpriteMaterial({ map: flameTex(0), transparent: true, ...PM, depthWrite: false, fog: false, toneMapped: false });
    const sp = new THREE.Sprite(mat);
    sp.center.set(0.5, 0.15);
    sp.scale.set(size * 0.66, size, 1);
    sp.renderOrder = 6;
    return { sp, mat, phase: Math.random() * 10, size };
  }

  flicker(f: Flame, now: number) {
    const fr = Math.floor((comfort.flash < 1 ? 0 : now * 9) + f.phase) % 3;
    f.mat.map = flameTex(fr);
    f.mat.color.setRGB(1.65,1.25,1);
    const k = 1 + 0.12 * comfort.flash * Math.sin(now * 13 + f.phase * 3);
    f.sp.scale.set(f.size * 0.66 * (2 - k), f.size * k, 1);
  }

  /** Crescent smear. dir: 'h' horizontal swing, 'down' overhead chop. */
  slash(at: THREE.Vector3, facing: number, size: number, tone: Tone = 'light', dir: 'h' | 'down' = 'h') {
    const base = facing > 0 ? 0 : Math.PI;
    const tilt = dir === 'down' ? -0.7 * facing : 0.15 * facing;
    // sweep the way the blade travels
    this.sprite(crescent(tone), at, 0.2, size * 0.75, size * 1.15, base + tilt + 0.55 * facing, base + tilt - 0.35 * facing);
  }

  streak(at: THREE.Vector3, facing: number, size: number, tone: Tone = 'light') {
    const p = at.clone().add(new THREE.Vector3(facing * size * 0.4, 0, 0));
    this.sprite(streakTex(tone), p, 0.14, size * 0.3, size * 0.34, facing > 0 ? 0 : Math.PI, facing > 0 ? 0 : Math.PI, 4);
  }

  star(at: THREE.Vector3, size: number) {
    const r = Math.random() * 1.5;
    this.sprite(starTex(), at, 0.13, size, size * 0.3, r, r + 0.6);
  }

  /** Flat ring expanding along the ground (slams, rams, deaths). */
  shock(at: THREE.Vector3, radius: number, life = 0.35) {
    if (this.list.length >= (this.low ? 44 : 150)) return;
    const mat = new THREE.MeshBasicMaterial({ map: ringTex(), transparent: true, ...PM, depthWrite: false, toneMapped: false, fog: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.copy(at).add(new THREE.Vector3(0, 0.3, 0));
    m.renderOrder = 5;
    this.scene.add(m);
    this.list.push({ obj: m, mat, age: 0, life, s0: radius * 0.3, s1: radius * 2, r0: 0, r1: 0, flat: true });
  }

  /** Ink-blood splat that stays on the ground until dawn. */
  splat(at: THREE.Vector3, size: number) {
    const mat = new THREE.MeshBasicMaterial({ map: splatTex(Math.floor(Math.random() * 3)), transparent: true, ...PM, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.8), mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.random() * Math.PI * 2;
    m.position.copy(at).add(new THREE.Vector3(0, 0.12 + this.splats.length * 0.002, 0));
    m.scale.setScalar(0.2);
    this.scene.add(m);
    this.splats.push({ mesh: m, mat, fade: 1 });
    while (this.splats.length > MAX_SPLATS) this.dropSplat(this.splats.shift()!);
  }

  private dropSplat(s: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }) {
    this.scene.remove(s.mesh);
    s.mesh.geometry.dispose();
    s.mat.dispose();
  }

  update(dt: number, dawn: boolean) {
    const keep: Fx[] = [];
    for (const f of this.list) {
      f.age += dt;
      if (f.age < 0) { keep.push(f); continue; }
      f.obj.visible = true;
      const u = Math.min(1, f.age / f.life);
      const e = 1 - (1 - u) ** 2;
      // a puff pops to full size in the first fifth, then deflates as it fades
      const s = f.curve === 'pop' ? f.s1 * (u < 0.2 ? 0.35 + 0.65 * (1 - (1 - u / 0.2) ** 3) : 1 - 0.45 * ((u - 0.2) / 0.8) ** 2) : f.s0 + (f.s1 - f.s0) * e;
      if (f.vel) { f.obj.position.addScaledVector(f.vel, dt); f.vel.multiplyScalar(Math.exp(-dt * 3)); }
      if (f.flat) f.obj.scale.set(s, s, 1);
      else f.obj.scale.set(s * (f.obj.userData.aspect as number), s, 1);
      if (!f.flat) (f.mat as THREE.SpriteMaterial).rotation = f.r0 + (f.r1 - f.r0) * e;
      fade(f.mat, f.curve === 'pop' ? (u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4) : u < 0.5 ? 1 : 1 - (u - 0.5) * 2);
      if (!f.curve) f.mat.opacity *= .25 + .75 * comfort.flash;
      if (u < 1) keep.push(f);
      else { this.scene.remove(f.obj); f.mat.dispose(); if (f.flat) (f.obj as THREE.Mesh).geometry.dispose(); }
    }
    this.list = keep;
    for (const s of this.splats) {
      // splash in fast, then sit
      if (s.mesh.scale.x < 1) s.mesh.scale.setScalar(Math.min(1, s.mesh.scale.x + dt * 9));
      if (dawn) { s.fade -= dt * 0.6; fade(s.mat, Math.max(0, s.fade)); }
    }
    if (dawn && this.splats.length && this.splats.every((s) => s.fade <= 0)) { this.splats.forEach((s) => this.dropSplat(s)); this.splats = []; }
  }

  clear() {
    for (const f of this.list) { this.scene.remove(f.obj); f.mat.dispose(); }
    this.list = [];
    this.splats.forEach((s) => this.dropSplat(s));
    this.splats = [];
  }
}
