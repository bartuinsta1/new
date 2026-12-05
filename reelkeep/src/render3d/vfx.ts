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
}

function canvasTex(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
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
}));

const MAX_SPLATS = 40;

export class Vfx {
  private list: Fx[] = [];
  private splats: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; fade: number }[] = [];
  constructor(private scene: THREE.Scene) {}

  private sprite(tex: THREE.Texture, at: THREE.Vector3, life: number, s0: number, s1: number, r0 = 0, r1 = r0, aspect = 1) {
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false, rotation: r0 });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(at);
    sp.scale.set(s0 * aspect, s0, 1);
    sp.renderOrder = 20;
    sp.userData.aspect = aspect;
    this.scene.add(sp);
    this.list.push({ obj: sp, mat, age: 0, life, s0, s1, r0, r1, flat: false });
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
    const mat = new THREE.MeshBasicMaterial({ map: ringTex(), transparent: true, depthWrite: false, toneMapped: false, fog: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.copy(at).add(new THREE.Vector3(0, 0.3, 0));
    m.renderOrder = 5;
    this.scene.add(m);
    this.list.push({ obj: m, mat, age: 0, life, s0: radius * 0.3, s1: radius * 2, r0: 0, r1: 0, flat: true });
  }

  /** Ink-blood splat that stays on the ground until dawn. */
  splat(at: THREE.Vector3, size: number) {
    const mat = new THREE.MeshBasicMaterial({ map: splatTex(Math.floor(Math.random() * 3)), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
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
      const u = Math.min(1, f.age / f.life);
      const e = 1 - (1 - u) ** 2;
      const s = f.s0 + (f.s1 - f.s0) * e;
      if (f.flat) f.obj.scale.set(s, s, 1);
      else f.obj.scale.set(s * (f.obj.userData.aspect as number), s, 1);
      if (!f.flat) (f.mat as THREE.SpriteMaterial).rotation = f.r0 + (f.r1 - f.r0) * e;
      f.mat.opacity = u < 0.5 ? 1 : 1 - (u - 0.5) * 2;
      if (u < 1) keep.push(f);
      else { this.scene.remove(f.obj); f.mat.dispose(); if (f.flat) (f.obj as THREE.Mesh).geometry.dispose(); }
    }
    this.list = keep;
    for (const s of this.splats) {
      // splash in fast, then sit
      if (s.mesh.scale.x < 1) s.mesh.scale.setScalar(Math.min(1, s.mesh.scale.x + dt * 9));
      if (dawn) { s.fade -= dt * 0.6; s.mat.opacity = Math.max(0, s.fade); }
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
