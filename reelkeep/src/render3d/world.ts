import { finish } from './surface';
// The 2.5D world layer: a three.js diorama behind the 2D UI canvas.
// Reads game state + listens to the event bus; never changes game state.
//
// Layout stays the source of truth: every actor is placed by unprojecting the
// screen point layout.ts gives it onto a depth plane, so clicks on layout
// rects still land on what is drawn.
//
//   art.ts      → puppet part textures (head/body/weapon/feet...)
//   puppet.ts   → pure pose curves (idle/walk/strike/hurt/...)
//   world.ts    → scene, lights, castle, actors, projectiles, particles, physics debris

import { comfort } from '../app/prefs';
import * as THREE from 'three';
import { KingDie } from './kingdie';
import { KIT_SCALE, loadRuins, type RuinsKit } from './ruins';
import { bakeStatic } from './batch';
import { buildVillage, HOUSES, type GrowItem, type Village } from './village';
import {
  BloomEffect, TiltShiftEffect, KernelSize, BrightnessContrastEffect, ChromaticAberrationEffect, Effect, EffectComposer, EffectPass, HueSaturationEffect,
  NoiseEffect, RenderPass, VignetteEffect, BlendFunction,
} from 'postprocessing';
import type { Game } from '../core/game';
import type { UnitInstance, ZoneId } from '../core/types';
import { ZONES } from '../core/types';
import { GLOW_EYES, MOODS, rigFor, unitLook, type Mood, type PartTex, type Rig } from '../render/art';
import type { Fx } from '../render/fx';
import { FORT_X, marchZ } from '../core/assault';

const FORT_PAN = -95;
import { quip } from '../render/quips';
import { GROUND_Y, SCENE_H, sceneZoom, slotRects, toScreenX, W, ZOOM_C } from '../render/layout';
import { spriteCanvas } from '../render/sprites';
import { ACTION_DUR, attackStyle, CADENCE, GAIT, IMPACT, pose, startAction, type ActionKind, type PuppetState, type RigKind } from './puppet';
import { Vfx, type Flame, xEyeTex } from './vfx';
import { Debris } from './debris';
import { T } from '../i18n/index';
import { drawCrest, rankOf, RANKS } from '../render/rank';

const ASPECT = W / SCENE_H;
/** depth plane of each place an actor can stand */
const ZONE_Z: Record<ZoneId, number> = { wall: -11, gate: 3, courtyard: -2, tower: -16 };
const ENEMY_Z = 6;
const WARM_GLOW = new THREE.Color(3, 1.6, 0.5);
const RARITY_3D = { common: '#b9b3c9', rare: '#b07cf0', legendary: '#f2c84b' } as const;
const easeOutBack = (t: number) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
/** how far apart the far and near raider lanes stand (the battle is 2D on a 3D stage) */
const LANE_DEPTH = 11;
const laneZ = (z: number) => ENEMY_Z - z * LANE_DEPTH;
/** puppets are drawn a bit smaller than their textures so they fit the layout slots */
const PUPPET = 1.3;
const PITCH = THREE.MathUtils.degToRad(30);

// ---------------- materials ----------------

/** World units a puppet's depth is pulled towards the camera (see PUPPET_VERT). */
const PUPPET_DEPTH_BIAS = 26;
const PUPPET_VERT = /* glsl */ `
  varying vec2 vUv;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    // Paper puppets lean back towards the walls they stand in front of; pull their
    // depth (not their screen position) towards the camera so heads never sink into
    // the masonry. Relative order between puppets is unchanged.
    vec4 nearer = projectionMatrix * (mvPosition + vec4(0.0, 0.0, ${PUPPET_DEPTH_BIAS.toFixed(1)}, 0.0));
    gl_Position.z = nearer.z / nearer.w * gl_Position.w;
    #include <fog_vertex>
  }
`;
const PUPPET_FRAG = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 tint;
  uniform float flash;
  uniform float opacity;
  varying vec2 vUv;
  #include <fog_pars_fragment>
  void main() {
    vec4 c = texture2D(map, vUv);
    if (c.a * opacity < 0.04) discard;
    vec3 col = c.rgb * tint;
    col = mix(col, vec3(1.0, 0.95, 0.82), flash);
    gl_FragColor = vec4(col, c.a * opacity);
    #include <fog_fragment>
    #include <colorspace_fragment>
  }
`;

const texCache = new Map<HTMLCanvasElement, THREE.Texture>();
function tex(c: HTMLCanvasElement): THREE.Texture {
  let t = texCache.get(c);
  if (!t) {
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    texCache.set(c, t);
  }
  return t;
}

function puppetMat(map: THREE.Texture): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: map }, tint: { value: new THREE.Color(1, 1, 1) }, flash: { value: 0 }, opacity: { value: 1 } }]),
    vertexShader: PUPPET_VERT,
    fragmentShader: PUPPET_FRAG,
    transparent: true,
    fog: true,
    side: THREE.DoubleSide,
  });
  m.uniforms.map!.value = map;
  m.alphaToCoverage = true;
  return m;
}

/** Plane mesh for a part, with its pivot moved to the origin. */
type PalKey = 'top' | 'bottom' | 'fog' | 'sun' | 'hemi' | 'under' | 'grass';
const PAL_KEYS: PalKey[] = ['top', 'bottom', 'fog', 'sun', 'hemi', 'under', 'grass'];
interface ActPalette { day: Record<PalKey, string>; night: Record<PalKey, string>; fog: [number, number]; motes: 'motes' | 'spores' | 'ash' }
/** Act I autumn dusk, Act II plague mist, Act III burning ash. */
const ACT_PAL: ActPalette[] = [
  {
    day: { top: '#5a4a8a', bottom: '#f0a878', fog: '#ed9973', sun: '#ffbb70', hemi: '#d9c8ff', under: '#bd7049', grass: '#ffffff' },
    night: { top: '#0f0c22', bottom: '#3a2a5a', fog: '#294974', sun: '#b4d9ff', hemi: '#95b7ef', under: '#1a1428', grass: '#ffffff' },
    fog: [330, 900], motes: 'motes',
  },
  {
    day: { top: '#4a5a5a', bottom: '#c8d0a0', fog: '#7a8a72', sun: '#eef2c8', hemi: '#c8dcc0', under: '#868254', grass: '#d8e0b8' },
    night: { top: '#0a1414', bottom: '#24382a', fog: '#16241c', sun: '#8ac8a0', hemi: '#5a8a78', under: '#101a14', grass: '#c0d0b0' },
    fog: [240, 720], motes: 'spores',
  },
  {
    day: { top: '#5a2a2a', bottom: '#f08a58', fog: '#8a5a52', sun: '#ffc890', hemi: '#e8b8a8', under: '#ab5235', grass: '#e0c8b0' },
    night: { top: '#1a0a0c', bottom: '#6a2a1e', fog: '#3a1a18', sun: '#ffa070', hemi: '#c8807a', under: '#2a1410', grass: '#d0b0a0' },
    fog: [300, 860], motes: 'ash',
  },
  {
    // act IV, the Lord's sky: a bruised violet with a sick gold rim, motes like loose gilt
    day: { top: '#3a2458', bottom: '#d8a24a', fog: '#6a4a6a', sun: '#ffd98a', hemi: '#c8a8e8', under: '#3a2440', grass: '#d8c8e0' },
    night: { top: '#0c0618', bottom: '#4a2a12', fog: '#1e1028', sun: '#e8c070', hemi: '#8a6ab0', under: '#140a1c', grass: '#b8a8c8' },
    fog: [280, 820], motes: 'motes',
  },
];

/** Puppet heads are drawn a touch bigger than the body for a chibi read. */
const HEAD_BIG = 1.3;

/** Merge swell: up fast with a wobble, then settle back to 1. */
function growPulse(t: number): number {
  if (t < 0 || t > 1) return 1;
  if (t < 0.22) return 1 + 0.38 * easeBack(t / 0.22);
  const k = (t - 0.22) / 0.78;
  return 1 + 0.38 * (1 - k * k * (3 - 2 * k)) * (1 + 0.12 * Math.sin(t * 38));
}
function easeBack(t: number): number { const c = 1.9; const u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; }

export type BubbleKind = '!' | '?' | 'heart' | 'star' | 'sweat';
const bubbleCache = new Map<BubbleKind, THREE.Texture>();
/** A little ink-outlined speech bubble with one glyph. */
function bubbleTex(k: BubbleKind): THREE.Texture {
  const hit = bubbleCache.get(k);
  if (hit) return hit;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d')!;
  x.lineJoin = 'round';
  x.fillStyle = '#fff6e4'; x.strokeStyle = '#120a10'; x.lineWidth = 4;
  x.beginPath(); x.ellipse(32, 28, 24, 21, 0, 0, 7); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(22, 45); x.lineTo(16, 58); x.lineTo(32, 47); x.fill(); x.stroke();
  x.fillStyle = '#fff6e4'; x.beginPath(); x.ellipse(32, 28, 21.5, 18.5, 0, 0, 7); x.fill();
  if (k === '!' || k === '?') {
    x.fillStyle = k === '!' ? '#d9453b' : '#4a3a63';
    x.font = 'bold 34px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(k, 32, 30);
  } else if (k === 'heart') {
    x.fillStyle = '#e8394a';
    x.beginPath(); x.moveTo(32, 42); x.bezierCurveTo(12, 30, 18, 12, 32, 22); x.bezierCurveTo(46, 12, 52, 30, 32, 42); x.fill();
  } else if (k === 'star') {
    x.fillStyle = '#f2c84b'; x.strokeStyle = '#8a5a14'; x.lineWidth = 2;
    x.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 15, a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(32 + Math.cos(a) * r, 28 + Math.sin(a) * r); }
    x.closePath(); x.fill(); x.stroke();
  } else {
    x.fillStyle = '#9fd8ff'; x.strokeStyle = '#120a10'; x.lineWidth = 2.5;
    for (const [sx, sy, r] of [[26, 26, 8], [40, 34, 5]] as const) {
      x.beginPath(); x.moveTo(sx, sy - r * 1.6); x.quadraticCurveTo(sx + r, sy + r * 0.3, sx, sy + r * 0.8); x.quadraticCurveTo(sx - r, sy + r * 0.3, sx, sy - r * 1.6); x.fill(); x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  bubbleCache.set(k, t);
  return t;
}
let raysCache: THREE.Texture | undefined;
/** Soft sunburst used behind a merging unit. */
function raysTex(): THREE.Texture {
  if (raysCache) return raysCache;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,240,190,0.9)'); g.addColorStop(0.5, 'rgba(255,210,120,0.35)'); g.addColorStop(1, 'rgba(255,200,100,0)');
  x.fillStyle = g;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, w = 0.11;
    x.beginPath(); x.moveTo(64, 64);
    x.lineTo(64 + Math.cos(a - w) * 64, 64 + Math.sin(a - w) * 64);
    x.lineTo(64 + Math.cos(a + w) * 64, 64 + Math.sin(a + w) * 64);
    x.fill();
  }
  x.beginPath(); x.arc(64, 64, 16, 0, 7); x.fill();
  raysCache = new THREE.CanvasTexture(c);
  return raysCache;
}

// ---- Rütbe: ground rings, head crests, the selection marker
const ringCache = new Map<string, THREE.CanvasTexture>();
/** A heraldic ring for the ground: `kind` = a rank (1..6), 'sel' (picked) or 'pick' (an Emdirme target). */
function ringTex(kind: number | 'sel' | 'pick'): THREE.CanvasTexture {
  const key = String(kind);
  const hit = ringCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const col = kind === 'sel' ? '#ffd45a' : kind === 'pick' ? '#c08cff' : RANKS[kind]!.color;
  const light = kind === 'sel' ? '#fff6c8' : kind === 'pick' ? '#efe0ff' : RANKS[kind]!.light;
  x.translate(64, 64);
  x.shadowColor = col; x.shadowBlur = 10;
  x.strokeStyle = col; x.lineWidth = kind === 'sel' ? 9 : 7;
  x.beginPath(); x.arc(0, 0, 50, 0, Math.PI * 2); x.stroke();
  x.shadowBlur = 0;
  x.strokeStyle = light; x.lineWidth = 1.6;
  x.beginPath(); x.arc(0, 0, 50, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = col; x.lineWidth = 2;
  x.setLineDash([6, 5]); x.beginPath(); x.arc(0, 0, 41, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
  if (kind === 'sel' || kind === 'pick') {
    // four chevrons pointing in
    x.fillStyle = light;
    for (let i = 0; i < 4; i++) {
      x.save(); x.rotate(i * Math.PI / 2);
      x.beginPath(); x.moveTo(0, -36); x.lineTo(-9, -58); x.lineTo(0, -52); x.lineTo(9, -58); x.closePath(); x.fill();
      x.restore();
    }
  } else {
    // studs round the ring, one more per rank
    const n = 4 + kind * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      x.save(); x.rotate(a); x.fillStyle = light;
      x.beginPath(); x.moveTo(0, -55); x.lineTo(3.5, -50); x.lineTo(0, -45); x.lineTo(-3.5, -50); x.closePath(); x.fill();
      x.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  ringCache.set(key, t);
  return t;
}
const crestCache = new Map<number, THREE.CanvasTexture>();
function crestTex(rank: number): THREE.CanvasTexture {
  const hit = crestCache.get(rank);
  if (hit) return hit;
  const c = document.createElement('canvas'); c.width = 128; c.height = 96;
  const x = c.getContext('2d')!;
  x.shadowColor = RANKS[rank]!.glow; x.shadowBlur = 10;
  drawCrest(x, 64, 50, 92, rank);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  crestCache.set(rank, t);
  return t;
}
function groundRing(tex: THREE.Texture, opacity: number): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, fog: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  return m;
}

function partMesh(p: PartTex): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const g = new THREE.PlaneGeometry(p.w, p.h);
  g.translate((0.5 - p.px) * p.w, (0.5 - p.py) * p.h, 0);
  return new THREE.Mesh(g, puppetMat(tex(p.canvas)));
}

// ---------------- grunge ----------------

/**
 * Old storybook print over the whole diorama: paper fibre, a few faint tea
 * stains, and edges that darken and warm like a page held too near a candle.
 * Static in screen space, so it reads as the page, not as weather.
 */
const GRUNGE_FRAG = `
uniform float amount;
uniform float aspect;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 q = vec2(uv.x * aspect, uv.y);
  // paper fibre: stretched fine noise
  float fibre = vnoise(q * vec2(420.0, 160.0)) * 0.6 + vnoise(q * vec2(90.0, 300.0)) * 0.4;
  // tea stains: low blotches with a darker rim
  float st = fbm(q * 2.2 + 3.0);
  float stain = smoothstep(0.58, 0.66, st) * (1.0 - smoothstep(0.66, 0.8, st) * 0.5);
  // burnt edges: distance to the nearest edge, frayed by noise
  vec2 e = min(uv, 1.0 - uv) * vec2(aspect, 1.0);
  float edge = min(e.x, e.y) + (fbm(q * 6.0) - 0.5) * 0.05;
  float burn = 1.0 - smoothstep(0.0, 0.14, edge);
  vec3 c = inputColor.rgb;
  c *= 1.0 - amount * (0.07 * (fibre - 0.5) + 0.10 * stain);
  c = mix(c, c * vec3(0.55, 0.40, 0.30), amount * burn * 0.75);
  outputColor = vec4(max(c, vec3(0.0)), inputColor.a);
}`;

// ---------------- painted textures ----------------

function paint(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  return t;
}

let rng = 12345;
const rand = () => ((rng = (rng * 16807) % 2147483647) / 2147483647);

const groundTex = () => paint(512, 512, (x) => {
  x.fillStyle = '#729247'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 220; i++) {
    x.fillStyle = ['#567a45', '#44603a', '#5f8549', '#3f5a36'][i % 4]!;
    x.beginPath(); x.ellipse(rand() * 512, rand() * 512, 12 + rand() * 46, 7 + rand() * 20, 0, 0, 7); x.fill();
  }
  x.strokeStyle = '#2f4529'; x.lineWidth = 3; x.lineCap = 'round';
  for (let i = 0; i < 260; i++) { const gx = rand() * 512, gy = rand() * 512; x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx + (rand() - 0.5) * 6, gy - 7 - rand() * 6); x.stroke(); }
}, [10, 6]);

const pathTex = () => paint(512, 128, (x) => {
  x.fillStyle = '#8a6e52'; x.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 90; i++) {
    x.fillStyle = ['#7a5f46', '#957a5c', '#6c533d'][i % 3]!;
    x.beginPath(); x.ellipse(rand() * 512, rand() * 128, 4 + rand() * 12, 3 + rand() * 6, 0, 0, 7); x.fill();
  }
  // soft grassy edges
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(77,107,63,1)'); g.addColorStop(0.18, 'rgba(77,107,63,0)'); g.addColorStop(0.82, 'rgba(77,107,63,0)'); g.addColorStop(1, 'rgba(77,107,63,1)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 128);
}, [6, 1]);

const stoneTex = () => paint(256, 256, (x) => {
  x.fillStyle = '#8f8aa3'; x.fillRect(0, 0, 256, 256);
  const rowH = 32;
  for (let r = 0; r < 8; r++) {
    const off = r % 2 ? 24 : 0;
    for (let c = -1; c < 6; c++) {
      const bx = c * 48 + off, by = r * rowH;
      x.fillStyle = ['#9893ad', '#86819a', '#a19cb5', '#7f7a93'][(r * 7 + c * 3 + 8) % 4]!;
      x.beginPath(); x.roundRect(bx + 2, by + 2, 44, rowH - 4, 6); x.fill();
      x.strokeStyle = '#3b3346'; x.lineWidth = 3; x.stroke();
      x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(bx + 6, by + 5, 30, 3);
    }
  }
}, [1, 1]);

const woodTex = (cracks: number) => paint(128, 128, (x) => {
  x.fillStyle = '#7a4e2c'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 5; i++) {
    x.fillStyle = i % 2 ? '#8a5a34' : '#6e4426';
    x.fillRect(i * 26 + 1, 0, 24, 128);
    x.strokeStyle = '#2a1a14'; x.lineWidth = 3; x.strokeRect(i * 26 + 1, 0, 24, 128);
  }
  x.fillStyle = '#4a4458'; x.fillRect(0, 22, 128, 10); x.fillRect(0, 96, 128, 10);
  x.fillStyle = '#c9c3d6'; for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(i * 26 + 13, 27, 3, 0, 7); x.arc(i * 26 + 13, 101, 3, 0, 7); x.fill(); }
  x.strokeStyle = '#140c10'; x.lineWidth = 4; x.lineJoin = 'round';
  const cr = [[[30, 40], [40, 62], [32, 80], [44, 100]], [[90, 20], [80, 44], [94, 60], [86, 84]], [[60, 70], [70, 90], [58, 110], [66, 126]]];
  for (let i = 0; i < cracks; i++) { x.beginPath(); cr[i]!.forEach(([a, b], k) => (k ? x.lineTo(a!, b!) : x.moveTo(a!, b!))); x.stroke(); }
});

const softDot = () => paint(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
});

const shadowTex = () => paint(64, 32, (x) => {
  const g = x.createRadialGradient(32, 16, 0, 32, 16, 32);
  g.addColorStop(0, 'rgba(20,10,30,0.55)'); g.addColorStop(0.6, 'rgba(20,10,30,0.3)'); g.addColorStop(1, 'rgba(20,10,30,0)');
  x.save(); x.scale(1, 0.5); x.fillStyle = g; x.fillRect(0, 0, 64, 64); x.restore();
});

/** A painted silhouette strip (hills + pines) for the far background. */
function ridgeTex(color: string, seed: number, trees: number, hill: number): THREE.CanvasTexture {
  rng = seed;
  return paint(1024, 256, (x) => {
    x.fillStyle = color;
    x.beginPath(); x.moveTo(0, 256);
    for (let i = 0; i <= 1024; i += 16) x.lineTo(i, 256 - hill - Math.sin(i / 140 + seed) * 22 - Math.sin(i / 47) * 8);
    x.lineTo(1024, 256); x.fill();
    for (let i = 0; i < trees; i++) {
      const tx = rand() * 1024, th = 40 + rand() * 70, base = 256 - hill + 12 - Math.sin(tx / 140 + seed) * 22;
      x.beginPath(); x.moveTo(tx, base - th);
      for (let k = 1; k <= 4; k++) { const yy = base - th + (th * k) / 4; x.lineTo(tx + th * 0.12 * k, yy); x.lineTo(tx + th * 0.05 * k, yy - 4); }
      for (let k = 4; k >= 1; k--) { const yy = base - th + (th * k) / 4; x.lineTo(tx - th * 0.05 * k, yy - 4); x.lineTo(tx - th * 0.12 * k, yy); }
      x.closePath(); x.fill();
    }
  });
}

const toonRamp = (() => {
  let t: THREE.DataTexture | null = null;
  return () => {
    if (t) return t;
    const d = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]);
    t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    return t;
  };
})();

function toon(color: string | THREE.Texture, extra: THREE.MeshToonMaterialParameters = {}) {
  return new THREE.MeshToonMaterial({ ...(typeof color === 'string' ? { color } : { map: color }), gradientMap: toonRamp(), ...extra });
}

/** Ink outline for a toon mesh: a slightly bigger back-faced shell. */
function inked(mesh: THREE.Mesh, thickness = 0.6): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh);
  const shell = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: '#1b1020', side: THREE.BackSide, fog: true }));
  mesh.geometry.computeBoundingBox();
  const s = mesh.geometry.boundingBox!.getSize(new THREE.Vector3());
  shell.scale.set(1 + (2 * thickness) / Math.max(s.x, 0.01), 1 + (2 * thickness) / Math.max(s.y, 0.01), 1 + (2 * thickness) / Math.max(s.z, 0.01));
  shell.position.copy(mesh.position);
  shell.rotation.copy(mesh.rotation);
  g.add(shell);
  return g;
}

// ---------------- actors ----------------

interface Actor {
  id: string;
  rig: Rig;
  kind: RigKind;
  root: THREE.Group;
  pivot: THREE.Group;
  head?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  blink?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  body: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  weapon?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  off?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  back?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  footL: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  footR: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  glow?: THREE.Group;
  shadow: THREE.Mesh;
  state: PuppetState;
  facing: 1 | -1;
  scale: number;
  lastX: number;
  seen: boolean;
  heavy: boolean;
  /** world position of the feet */
  pos: THREE.Vector3;
  frenzy: boolean;
  /** height above the ground (flyers), how see-through (phantoms), dug in (burrowers) */
  lift?: number;
  dispZ?: number;
  fade?: number;
  under?: boolean;
  stunned?: boolean;
  slowed?: boolean;
  poisoned?: boolean;
  /** per-actor animation clock: stops briefly on impacts (hit-stop) */
  clock: number;
  stop: number;
  xeyes?: THREE.Group;
  /** expression heads, the active one and when it ends */
  moodHeads?: Partial<Record<Mood, THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>>>;
  mood?: Mood;
  moodUntil: number;
  /** reaction bubble over the head */
  bubble?: THREE.Sprite;
  /** Rütbe: the ring under the feet and the crest over the head (units only) */
  rank?: number;
  rankRing?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  crest?: THREE.Sprite;
  crestAt?: number;
  /** violet ring: a possible Emdirme target */
  pickRing?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  bubbleAt: number;
  bubbleUntil: number;
  /** merge "grow" moment start time */
  growAt: number;
  /** smoothed screen x and speed (enemies), time of the last sim step */
  dispX: number;
  spd: number;
  lastMoveAt: number;
}

interface Projectile {
  mesh: THREE.Object3D;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  dur: number;
  arc: number;
  spin: number;
  orient: boolean;
  land?: () => void;
}

interface Particle { p: THREE.Vector3; v: THREE.Vector3; color: THREE.Color; size: number; age: number; life: number; drag: number; grav: number; glow: boolean }

const MAX_PARTICLES = 900;

export interface WorldUi {
  time: number;
  selected: number | null;
  /** Emdirme: choosing the unit that takes the selected one's power */
  absorbPick?: boolean;
}

export class World3D {
  readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private grunge: Effect;
  private shadowTimer = 0;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, ASPECT, 1, 2000);
  private camBase = new THREE.Vector3();
  private camTarget = new THREE.Vector3();
  private ray = new THREE.Raycaster();
  private actors = new Map<string, Actor>();
  private kingDie: KingDie | null = null;
  /** procedural castle parts, hidden once the Blender ruins kit has loaded */
  private procCastle: THREE.Object3D[] = [];
  private kit: RuinsKit | null = null;
  /** The walkable roof of the kit keep tower (world space): tower defenders stand here, not at the old tower's screen spot. */
  private towerDeck: { x0: number; x1: number; y: number; z: number } | null = null;
  private doorMats: THREE.MeshToonMaterial[] = [];
  /** where the die lands: the top of the Kader Sunağı altar (null until the kit loads) */
  private altarTop: THREE.Vector3 | null = null;
  /** Which ruler sits on the throne (picks the king's look). */
  rulerKey = 'unit.ruler0';
  heirKey = 'unit.ruler1';
  /** The die settled: its logical screen position (480×160 scene space). */
  onDieLand: (p: { x: number; y: number }) => void = () => {};
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private pGeo = new THREE.BufferGeometry();
  private pGlowGeo = new THREE.BufferGeometry();
  private unsub: (() => void)[] = [];
  private now = 0;
  private game!: Game;
  private fx!: Fx;
  private groundY = 0;
  private debris: Debris;
  private sky!: THREE.ShaderMaterial;
  private groundMat?: THREE.MeshToonMaterial;
  /** current environment colours, eased towards the act's day/night palette */
  private pal?: Record<PalKey, THREE.Color>;
  private actMotes: ActPalette['motes'] = 'motes';
  private smokeTimer = 0;
  private fogNear = 330;
  private fogFar = 900;
  private sun = new THREE.DirectionalLight('#fff1d6', 2.0);
  private hemi = new THREE.HemisphereLight('#c9b8ff', '#3a2a3a', 1.2);
  private torches: { light: THREE.PointLight; flame: THREE.Sprite; base: number }[] = [];
  private torchPools: THREE.MeshBasicMaterial[] = [];
  private nightK = 0;
  private standEnd = 0;
  private standLight = 0;
  private revengeLight = 0;
  private readonly bloodSky = new THREE.Color(0x8a2740);
  private readonly wineMist = new THREE.Color(0x5a2844);
  private readonly rallyGold = new THREE.Color(1.9, 1.05, .42);
  private starPhase = { value: 0 };
  private stars!: THREE.Points;
  private moon!: THREE.Mesh;
  private gateDoor!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshToonMaterial>;
  private gateTex: THREE.Texture[] = [];
  private scars: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private gateKick = 0;
  /** Hücum: the region lord's fort at the far end of the road */
  private fort?: THREE.Group;
  /** our castle, village and their lights: packed away on Hücum nights */
  private home = new THREE.Group();
  /** Hücum: the war camp and our banner where the army waits */
  private camp?: THREE.Group;
  /** which side the scene shows, and the dip to dark that swaps it (0..1..0) */
  private atCamp = false;
  private travel = 0;
  private travelDir = 0;
  /** Blender forts by look ('raider' | 'plague' | 'black'), children of `fort` */
  private fortThemes: Record<string, THREE.Group> = {};
  private fortLook = 'raider';
  /** Sideways camera slide during a Hücum (world units, negative = left). */
  private pan = 0;
  private fortLamps: Record<string, THREE.PointLight> = {};
  private chest?: THREE.Group;
  /** Blender village: per house slot its three looks (index = hp: burnt, damaged, intact) */
  private kitHouses: THREE.Object3D[][] = [];
  /** flames licking the roof of each damaged Blender house */
  private houseFlames: { owner: THREE.Object3D; at: THREE.Vector3; f: Flame }[] = [];
  private houseShown: number[] = [];
  private kitBuildings = new Map<string, THREE.Object3D>();
  /** seconds since the chest landed (-1 = gone), since it was taken (-1 = still open) */
  private chestT = -1;
  private chestGone = -1;
  private chestShake = 0;
  private chestChains: { o: THREE.Object3D; v: THREE.Vector3; spin: number }[] = [];
  private fortKick = 0;
  /** Hücum: the furthest the king has marched tonight */
  private kingMarch = Infinity;
  private fortFall = -1;
  private kingGlow!: THREE.Mesh;
  private kingHurt = 0;
  private flags: THREE.Mesh[] = [];
  private banners: THREE.Mesh[] = [];
  private air: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private ripples = { value: 0 };
  private reflectedSky = { value: new THREE.Color() };
  private reflection = { value: 0 };
  private water!: THREE.Mesh;
  private ambientTimer = 0;
  private chroma: ChromaticAberrationEffect;
  private chromaKick = 0;
  private optics: EffectPass;
  private bloom: BloomEffect;
  private emitters = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private bloomClear = new THREE.Color();
  private hue!: HueSaturationEffect;
  private bc!: BrightnessContrastEffect;
  private mood = 0;
  private kick = 0;
  private vfx!: Vfx;
  /** 0 = normal colours, 1 = grey and dim (menus and modals over the world). */
  moodTarget = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true });
    this.renderer.setClearColor('#1b1428');
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // only scenery casts, and it rarely changes (houses burn, forts swap, the castle grows): refresh twice a second
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene.fog = new THREE.Fog('#4a3a63', 330, 900);

    this.composer = new EffectComposer(this.renderer, { multisampling: 4, frameBufferType: THREE.HalfFloatType });
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new BloomEffect({ luminanceThreshold: 0.32, luminanceSmoothing: 0.25, intensity: 1.1, mipmapBlur: true, radius: 0.7 });
    // Transparent sprites don't write depth. Render only fire and spell emitters
    // into the bloom source rather than matching their depth to opaque scenery.
    const blur = this.bloom.update.bind(this.bloom);
    this.bloom.update = (renderer, _input, delta) => {
      const mask = this.camera.layers.mask;
      const alpha = renderer.getClearAlpha();
      renderer.getClearColor(this.bloomClear);
      const target = renderer.getRenderTarget();
      try {
        this.camera.layers.set(2);
        renderer.setRenderTarget(this.emitters);
        renderer.setClearColor(0, 0);
        renderer.clear();
        renderer.render(this.scene, this.camera);
      } finally {
        this.camera.layers.mask = mask;
        renderer.setClearColor(this.bloomClear, alpha);
        renderer.setRenderTarget(target);
      }
      blur(renderer, this.emitters, delta);
    };
    this.chroma = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0, 0), radialModulation: true, modulationOffset: 0.2 });
    const vignette = new VignetteEffect({ darkness: 0.21, offset: 0.28 });
    const hue = (this.hue = new HueSaturationEffect({ saturation: 0.12 }));
    const bc = (this.bc = new BrightnessContrastEffect({ contrast: 0.08 }));
    const noise = new NoiseEffect({ blendFunction: BlendFunction.SOFT_LIGHT, premultiply: false });
    noise.blendMode.opacity.value = 0.025;
    // saturation can push a vivid orange's blue below zero; soft-light grain then takes a root of it and the pixel turns black
    const floor = new Effect('floor', 'void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { outputColor = max(inputColor, vec4(0.0)); }');
    const focus = new TiltShiftEffect({ resolutionScale: .5, offset: -.085, focusArea: .94, feather: .14, kernelSize: KernelSize.SMALL });
    focus.blendMode.opacity.value = .48;
    this.optics = new EffectPass(this.camera, this.bloom, focus, this.chroma);
    this.composer.addPass(this.optics);
    // Compress the HDR shoulder without darkening the paper characters.
    const shoulder = new Effect('Shoulder', `
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 c = max(inputColor.rgb, vec3(0.)) * 1.08;
        vec3 hi = max(c-.64,vec3(0.));
        outputColor = vec4(min(c,vec3(.64)) + hi/(1.+hi/.36),inputColor.a);
      }`);
    this.composer.addPass(new EffectPass(this.camera, shoulder, hue, bc, floor, vignette));
    this.grunge = new Effect('grunge', GRUNGE_FRAG, { uniforms: new Map<string, THREE.Uniform>([['amount', new THREE.Uniform(.14)], ['aspect', new THREE.Uniform(16 / 9)]]) });
    this.composer.addPass(new EffectPass(this.camera, this.grunge, noise));

    this.debris = new Debris();
    this.vfx = new Vfx(this.scene);
    this.setupCamera();
    this.buildWorld();
    this.setupParticles();
  }

  // ---------- coordinate mapping ----------

  private setupCamera() {
    const pitch = PITCH;
    const dist = 300;
    this.camTarget.set(W / 2, 62, 0);
    this.camBase.set(W / 2, 62 + Math.sin(pitch) * dist, Math.cos(pitch) * dist);
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.camTarget);
    this.camera.updateMatrixWorld();
    this.camera.updateProjectionMatrix();
    // calibrate: the ground line of the layout (GROUND_Y) is y=0 at z=0
    const g = this.at(W / 2, GROUND_Y, 0);
    this.camTarget.y -= g.y;
    this.camBase.y -= g.y;
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.camTarget);
    this.camera.updateMatrixWorld();
    this.groundY = 0;
    // layout space is defined by this camera; zooming only changes the rendered one
    this.baseCam = this.camera.clone();
    this.baseCam.updateMatrixWorld();
  }
  private baseCam?: THREE.PerspectiveCamera;
  private zoomApplied = 1;

  /**
   * Trailer camera: when set, it replaces the game camera (position, look-at point, field of view).
   * Offsets are from the game camera's own base and target, so shots stay framed on the diorama.
   */
  cine: { pos: [number, number, number]; look: [number, number, number]; fov?: number; aspect?: number } | null = null;
  /** The game camera's resting position and target, for framing trailer shots. */
  cineBase() { return { pos: this.camBase.toArray(), look: this.camTarget.toArray(), fov: this.baseCam?.fov ?? this.camera.fov }; }

  /** Widen the view by the scene zoom, keeping the ground line's centre fixed on screen. */
  private applyZoom() {
    const s = sceneZoom.s;
    if (Math.abs(s - this.zoomApplied) < 1e-4) return;
    this.zoomApplied = s;
    const base = this.baseCam!.fov * Math.PI / 180;
    this.camera.fov = 2 * Math.atan(Math.tan(base / 2) / s) * 180 / Math.PI;
    this.camera.updateProjectionMatrix();
    // a field-of-view change scales about the screen centre; shift so ZOOM_C stays put
    const d = (1 - s) * (ZOOM_C.y - SCENE_H / 2);
    this.camera.projectionMatrix.elements[9] = (2 * d) / SCENE_H;
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
  }

  /** World point on the plane z=const under logical screen pixel (sx, sy) of the scene area. */
  /** Where the screen point (sx, sy) meets the ground plane. */
  atGround(sx: number, sy: number): THREE.Vector3 {
    const ndc = new THREE.Vector2((sx / W) * 2 - 1, 1 - (sy / SCENE_H) * 2);
    this.ray.setFromCamera(ndc, this.baseCam ?? this.camera);
    const out = new THREE.Vector3();
    this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.groundY), out);
    return out;
  }

  at(sx: number, sy: number, z: number): THREE.Vector3 {
    const ndc = new THREE.Vector2((sx / W) * 2 - 1, 1 - (sy / SCENE_H) * 2);
    this.ray.setFromCamera(ndc, this.baseCam ?? this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -z);
    const out = new THREE.Vector3();
    this.ray.ray.intersectPlane(plane, out);
    return out;
  }

  /** Where the screen point (sx, sy) meets the horizontal plane at height y. */
  atHeight(sx: number, sy: number, y: number): THREE.Vector3 {
    const ndc = new THREE.Vector2((sx / W) * 2 - 1, 1 - (sy / SCENE_H) * 2);
    this.ray.setFromCamera(ndc, this.baseCam ?? this.camera);
    const out = new THREE.Vector3();
    this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), out);
    return out;
  }

  /** Logical screen pixel of a world point (for 2D overlays). */
  toScreen(p: THREE.Vector3): { x: number; y: number } {
    const v = p.clone().project(this.camera);
    return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * SCENE_H };
  }

  // ---------- world building ----------

  private buildWorld() {
    const s = this.scene;
    s.add(this.hemi);
    // low from the left and a little in front: ivy, merlons and towers throw shadows across the walls
    const mid = this.at(W / 2, GROUND_Y, 0).x;
    this.sun.target.position.set(mid, 0, -110);
    this.sun.position.set(mid - 300, 210, -50);
    s.add(this.sun, this.sun.target);
    this.sun.castShadow = true;
    const sc = this.sun.shadow;
    sc.mapSize.set(2048, 2048);
    Object.assign(sc.camera, { left: -335, right: 335, top: 245, bottom: -245, near: 20, far: 900 });
    sc.camera.updateProjectionMatrix();
    sc.bias = -0.00032;
    sc.normalBias = 0.32;
    sc.radius = 2;

    // sky dome (a big gradient card far behind everything)
    this.sky = new THREE.ShaderMaterial({
      uniforms: {
        drift: { value: 0 }, night: { value: 0 },
        clouds: { value: paint(64, 64, x => {
          let seed = 741;
          for (let i = 0; i < 4096; i++) {
            seed = seed * 16807 % 2147483647;
            x.fillStyle = 'hsl(0,0%,' + (seed % 100) + '%)';
            x.fillRect(i % 64, i >> 6, 1, 1);
          }
        }, [1, 1]) },
        top: { value: new THREE.Color('#4b3a78') }, bottom: { value: new THREE.Color('#e9a27a') } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `
        uniform vec3 top, bottom;
        uniform float drift, night;
        uniform sampler2D clouds;
        varying vec2 vUv;
        void main(){
          float h = (vUv.y - .5)*6.;
          vec3 sky = mix(bottom*1.55, bottom, smoothstep(.1,.38,h));
          sky = mix(sky, mix(top,bottom,.28), smoothstep(.32,.74,h));
          sky = mix(sky, top*.65, smoothstep(.7,1.12,h));
          vec2 p = vUv*vec2(.46,1.35);
          float n = texture2D(clouds,p+vec2(drift,0.)).r
            + .42*texture2D(clouds,p*2.7+vec2(drift*1.7,0.)).r;
          sky = mix(sky,bottom*(1.3-night*.6),smoothstep(.42,.78,n)*.38);
          gl_FragColor = vec4(sky,1.);
        }`,
      depthWrite: true,
    });
    const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(3200, 900), this.sky);
    skyMesh.position.set(W / 2, 0, -215);
    skyMesh.renderOrder = -10;
    s.add(skyMesh);

    // moon / sun disc
    // (a flat card, not a sprite: a sprite tilts with the camera and its halo dips behind the sky)
    this.moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: paint(256,256,x => {
      const g = x.createRadialGradient(128,128,0,128,128,128);
      g.addColorStop(.27,'white'); g.addColorStop(.28,'rgba(255,255,255,.42)');
      g.addColorStop(1,'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0,0,256,256);
    }), color: '#fff2c8', transparent: true, fog: false, depthWrite: false }));
    this.moon.scale.set(108, 108, 1);
    this.moon.position.set(W / 2 - 146, 62, -211);
    s.add(this.moon);

    // stars
    const sp: number[] = [];
    rng = 99;
    for (let i = 0; i < 260; i++) sp.push(W / 2 + (rand() - 0.5) * 1200, 28 + rand() * 154, -213);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff6dc', size: 3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    const starMat = this.stars.material as THREE.PointsMaterial;
    starMat.onBeforeCompile = shader => {
      shader.uniforms.phase = this.starPhase;
      shader.vertexShader = 'uniform float phase; varying float sparkle;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n sparkle = .55+.23*sin(position.x)+.2*sin(phase+position.y);');
      shader.fragmentShader = 'varying float sparkle;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= sparkle;\n#include <opaque_fragment>');
    };
    s.add(this.stars);

    // background ridges, back to front (fog fades them into the sky)
    const ridges: [string, number, number, number, number, number][] = [
      ['#3a2f5a', 7, 40, 60, -207, 1500],
      ['#2f3350', 13, 70, 40, -194, 1300],
      ['#263a3a', 21, 90, 26, -177, 1200],
    ];
    for (const [col, seed, trees, hill, z, w] of ridges) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 96), new THREE.MeshBasicMaterial({ map: ridgeTex(col, seed, trees, hill), transparent: true, fog: true, depthWrite: false }));
      m.position.set(W / 2, 42, z);
      s.add(m);
    }

    // ground + road
    rng = 4242;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 900), toon(groundTex()));
    this.groundMat = ground.material as THREE.MeshToonMaterial;
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(W / 2, this.groundY, -250);
    s.add(ground);
    const roadL = this.at(-60, GROUND_Y, 0).x, roadR = this.at(330, GROUND_Y, 0).x;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(roadR - roadL, 22), toon(pathTex()));
    road.rotation.x = -Math.PI / 2;
    road.position.set((roadL + roadR) / 2, this.groundY + 0.05, ENEMY_Z - 1);
    s.add(road);

    this.home.name = 'home';
    s.add(this.home);
    this.buildCastle();
    this.buildFort();
    this.buildCamp();
    this.buildProps();
    this.village = buildVillage(this.home, { toon: (c) => toon(c), inked, ground: (sx, z) => this.at(sx, GROUND_Y, z).setY(this.groundY) });
    this.growth.push(...this.village.items);
    this.castShadows();
    loadRuins(toonRamp()).then((k) => this.applyRuins(k), (err) => console.warn('ruins kit failed to load; keeping the plain castle', err));
  }

  private proc<T extends THREE.Object3D>(o: T): T {
    this.procCastle.push(o);
    return o;
  }

  /** Swap the plain boxes for the Blender ruined-monastery kit, placed on the same layout. */
  private applyRuins(kit: RuinsKit) {
    this.kit = kit;
    for (const o of this.procCastle) o.visible = false;
    const g = new THREE.Group();
    g.name = 'ruins';
    this.home.add(g);
    const put = (name: string, at: THREE.Vector3, o: { s?: number; sy?: number; ry?: number; parent?: THREE.Object3D } = {}) => {
      const p = kit.piece(name);
      const k = KIT_SCALE * (o.s ?? 1);
      p.scale.set(k, k * (o.sy ?? 1), k);
      p.position.copy(at);
      if (o.ry) p.rotation.y = o.ry;
      (o.parent ?? g).add(p);
      return p;
    };
    const ground = (sx: number, z: number) => this.at(sx, GROUND_Y, z).setY(this.groundY);
    const M = KIT_SCALE;
    // curtain wall: arch over the gate, then a straight run and a crumbled end towards the road
    const gx = this.gateDoor.position.x;
    const wz = -4 - 0.69 * M; // front face of the wall at z = -4, like the old wall
    const span = 5.24 * M;
    put('wall_arch', new THREE.Vector3(gx, 0, wz));
    put('wall_straight', new THREE.Vector3(gx - span, 0, wz));
    put('wall_broken', new THREE.Vector3(gx - 2 * span, 0, wz));
    // keep tower: front face at z = -10, centred where the old tower stood on screen
    const tz = -10 - 2.39 * M;
    const tower = put('keep_tower', ground(416, tz), { s: 0.92 });
    this.towerDeck = this.deckOf(tower);
    // the king's window glows (and flashes red when he is hurt) through the old glow material
    const win = tower.getObjectByName('keep_tower_window_glow') as THREE.Mesh | undefined;
    if (win) { win.layers.enable(2); win.material = this.kingGlow.material; this.kingGlow.visible = false; }
    // the gate: the kit door rides on the old door (which keeps its hit shakes and break logic)
    (this.gateDoor.material as THREE.Material).visible = false;
    const door = put('gate_door', new THREE.Vector3(-0.44 * M, 0, 0.2), { parent: this.gateDoor });
    door.updateWorldMatrix(true,true);
    const bounds = new THREE.Box3().setFromObject(door);
    for (const scar of this.scars) scar.position.z = this.gateDoor.worldToLocal(bounds.max.clone()).z + .12;
    door.scale.multiplyScalar(1 / Math.max(0.01, this.gateDoor.scale.y));
    door.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !m.userData.ink) { const mat = finish((m.material as THREE.MeshToonMaterial).clone(), 'wood', 1.4); this.doorMats.push(mat); m.material = mat; }
    });
    // overgrowth on the walls
    put('vine_a', new THREE.Vector3(gx - span - 30, 86 - 2.62 * M + 4, -3.2));
    put('vine_b', new THREE.Vector3(gx - 40, 86 - 1.67 * M + 2, -3.1), { s: 0.9 });
    put('vine_a', new THREE.Vector3(gx - 2 * span + 18, 70 - 2.62 * M, -3.0), { s: 0.8 });
    put('vine_b', ground(452, -9.6).setY(110 - 1.67 * M), { s: 0.8 });
    // courtyard: ritual circle, the Kader Sunağı altar, candles
    put('ritual_circle', ground(384, -4), { s: 0.85, sy: 0.35 });
    const altar = put('altar', ground(392, 13), { s: 0.9 });
    this.altarTop = altar.position.clone().setY(0.88 * M * 0.9);
    put('candle_cluster_a', ground(372, 15), { s: 0.9 });
    put('candle_cluster_b', ground(414, -7));
    put('candle_cluster_c', ground(408, 16), { s: 0.8 });
    put('candle_cluster_c', ground(268, -2), { s: 0.7 });
    // the road side: skull posts, mushrooms, rubble from the broken wall
    put('skull_post', ground(36, -10), { s: 0.75 });
    put('skull_post', ground(176, -7), { s: 0.7, ry: 0.4 });
    put('mushroom_cluster_a', ground(118, -2));
    put('mushroom_cluster_b', ground(222, -1), { s: 0.9 });
    put('mushroom_cluster_c', ground(470, -6));
    put('mushroom_cluster_c', ground(14, 1), { s: 0.8 });
    put('wall_broken_chunk_1', ground(96, 0));
    put('wall_broken_chunk_2', ground(140, 1), { ry: 0.7 });
    put('wall_broken_chunk_3', ground(160, -1), { ry: 1.9 });
    // the castle grows with the kingdom: a watchtower in act II, the broken wall rebuilt in act III
    const watch = put('keep_tower', ground(128, -70), { s: 0.55 });
    this.growth.push({ obj: watch, night: 7, label: T('Batıya bir gözcü kulesi dikildi.') });
    const rebuilt = put('wall_straight', new THREE.Vector3(gx - 2 * span, 0, wz));
    const ruinBits = g.children.filter((c) => c.name.startsWith('wall_broken'));
    this.growth.push({ obj: rebuilt, night: 11, label: T('Yıkık sur yeniden örüldü.'), hides: ruinBits });
    this.growDirty = true;
    this.applyForts(kit);
    this.buildChest(kit);
    this.applyVillage(kit);
    this.castShadows();
  }

  /**
   * Solid lit meshes cast and receive the sun's shadow. Ink shells (back faces),
   * see-through cards and the paper puppets stay out: the puppets keep their blob shadows.
   */
  private castShadows() {
    this.scene.traverse((o) => {
      // lights join the glow pass too: if they drop out of it, three.js re-checks every lit material twice a frame
      if ((o as THREE.Light).isLight) o.layers.enable(2);
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.Material[];
      const lit = mats.every((mt) => (mt instanceof THREE.MeshToonMaterial || mt instanceof THREE.MeshStandardMaterial || mt instanceof THREE.MeshLambertMaterial || mt instanceof THREE.MeshPhongMaterial) && mt.side !== THREE.BackSide && !mt.transparent);
      if (!lit) return;
      const g = m.geometry as THREE.BufferGeometry;
      const flat = g.type === 'PlaneGeometry';
      m.castShadow = !flat;
      m.receiveShadow = true;
    });
  }

  /** The Blender houses replace the plain ones; which look shows follows each house's hp. */
  private applyVillage(kit: RuinsKit) {
    const v = this.village;
    if (!v) return;
    const old = new Set(v.houses);
    this.growth = this.growth.filter((it) => !old.has(it.obj));
    v.houses.forEach((h) => (h.visible = false));
    const ground = (sx: number, z: number) => this.at(sx, GROUND_Y, z).setY(this.groundY);
    HOUSES.forEach(([sx, z, sc], i) => {
      const kind = ['a', 'b', 'c'][i % 3]!;
      const looks = ['burnt', 'damaged', 'intact'].map((st) => {
        const p = kit.piece(`house_${kind}_${st}`);
        p.scale.setScalar(KIT_SCALE * 0.62 * sc);
        p.position.copy(ground(sx, z));
        p.rotation.y = ((i * 37) % 10) / 20 - 0.25;
        p.visible = false;
        this.home.add(p);
        return p;
      });
      this.kitHouses.push(looks);
      for (const [fx, fy, fs] of [[-0.45, 2.1, 22], [0.4, 2.35, 16]] as const) {
        const f = this.vfx.flame(fs * sc);
        f.sp.layers.enable(2);
        f.sp.visible = false;
        this.home.add(f.sp);
        this.houseFlames.push({ owner: looks[1]!, at: new THREE.Vector3(fx, fy, 0.35), f });
      }
    });
    const SPOTS: [number, number][] = [[420, -200], [215, -250], [520, -215], [578, -100], [360, -268], [486, -232], [150, -252], [588, -180], [440, -262]];
    for (const def of this.game.reg.content.relics.filter((r) => r.building)) {
      const p = kit.piece(def.id);
      p.scale.setScalar(KIT_SCALE * 0.7);
      p.visible = false;
      this.home.add(p);
      this.kitBuildings.set(def.id, p);
    }
    this.villageSpots = SPOTS.map(([sx, z]) => ground(sx, z));
    this.houseShown = [];
  }

  private villageSpots: THREE.Vector3[] = [];
  /** Kit house chimney tops (model space, found in the meshes; house_c has none). */
  private static CHIMNEY: Record<string, THREE.Vector3 | undefined> = { a: new THREE.Vector3(0.55, 2.95, -0.3), b: new THREE.Vector3(-0.5, 3.25, -0.3) };

  /** Houses follow their hp (a new one pops in); buildings stand where they were built, in build order. */
  private updateVillage() {
    if (!this.kitHouses.length) return;
    const s = this.game.state;
    this.kitHouses.forEach((looks, i) => {
      const hp = s.houses[i];
      const prev = this.houseShown[i];
      looks.forEach((o, k) => (o.visible = hp === k));
      if (hp !== undefined && prev === undefined && this.houseShown.length && s.night > 1) {
        const o = looks[hp]!;
        o.userData.base ??= o.scale.clone();
        this.pops.push({ obj: o, t0: this.now, base: o.userData.base });
        o.scale.setScalar(0.001);
        this.later(0.25, () => this.burst(o.position.clone().add(new THREE.Vector3(0, 4, 0)), ['#c9b8a0', '#e8dcc0', '#8a7a6a'], 14, { speed: 26, grav: 40, size: 2.4 }));
      }
      this.houseShown[i] = hp as number;
    });
    if (!this.houseShown.length) this.houseShown = [...s.houses];
    for (const [id, o] of this.kitBuildings) {
      const k = s.buildings.indexOf(id);
      o.visible = k >= 0;
      if (k >= 0) o.position.copy(this.villageSpots[k % this.villageSpots.length]!);
    }
  }

  private housePos(i: number): THREE.Vector3 | null {
    const looks = this.kitHouses[i];
    return looks ? looks[2]!.position.clone() : null;
  }

  /** The three Blender forts replace the plain palisade; the act picks which one stands. */
  private applyForts(kit: RuinsKit) {
    const f = this.fort;
    if (!f) return;
    for (const c of f.children) c.visible = false;
    const cx = f.userData.cx as number;
    const M = KIT_SCALE;
    const wallZ = -6 - 0.65 * M;
    for (const pre of ['raider', 'plague', 'black']) {
      const g = new THREE.Group();
      g.name = `fort_${pre}`;
      g.visible = false;
      const put = (name: string, x: number, z: number, o: { s?: number; ry?: number; y?: number } = {}) => {
        const p = kit.piece(name);
        p.scale.setScalar(M * (o.s ?? 1));
        p.position.set(x, o.y ?? 0, z);
        if (o.ry) p.rotation.y = o.ry;
        g.add(p);
        return p;
      };
      // gatehouse across the road, its door (+X) facing our army
      const gh = put(`${pre}_gatehouse`, cx - 0.6 * M, ENEMY_Z - 4);
      const door = gh.getObjectByName(`${pre}_door`);
      if (door) door.name = 'fortDoor';
      const wallX = cx - 1.3 * M - 2.85 * M;
      put(`${pre}_wall`, wallX, wallZ);
      put(`${pre}_tower`, cx - 2.3 * M, wallZ - 0.5 * M);
      put(`${pre}_tower`, wallX - 2.4 * M, wallZ - 0.4 * M, { s: 0.9 });
      if (pre === 'raider') {
        put('raider_campfire', cx - 2.0 * M, 3);
        put('raider_barrels', cx - 3.3 * M, -1, { ry: 0.3 });
        put('raider_sacks', cx - 4.3 * M, 0);
        put('raider_horned_pole', cx - 1.4 * M, -2);
        put('raider_banner', cx - 3.0 * M, wallZ, { y: 3.3 * M });
        put('raider_wheel', cx - 5.2 * M, 2, { ry: 0.6 });
      } else if (pre === 'plague') {
        put('plague_cauldron', cx - 2.0 * M, 3);
        put('plague_graves', cx - 3.6 * M, -1);
        put('plague_mushrooms', cx - 1.4 * M, 2);
        put('plague_raven', cx - 3.2 * M, wallZ, { y: 3.45 * M, s: 0.8 });
        put('plague_mushrooms', cx - 4.8 * M, 1, { s: 0.8 });
      } else {
        put('black_brazier', cx - 1.8 * M, 3);
        put('black_brazier', cx - 4.4 * M, 2);
        put('black_spikes', cx - 3.1 * M, 0);
        put('black_banner', cx - 3.0 * M, wallZ, { y: 3.5 * M });
      }
      // the fort's own material: an emissive floor keeps its dark timber/stone readable at night
      const fill = pre === 'plague' ? '#2c3a2a' : pre === 'black' ? '#34343f' : '#4a3020';
      const mats = new Map<THREE.Material, THREE.MeshToonMaterial>();
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || m.userData.ink || !(m.material as THREE.MeshToonMaterial).isMeshToonMaterial) return;
        let c = mats.get(m.material as THREE.Material);
        if (!c) { c = (m.material as THREE.MeshToonMaterial).clone(); c.emissive.set(fill); mats.set(m.material as THREE.Material, c); }
        m.material = c;
      });
      const tint = pre === 'plague' ? '#8fe070' : pre === 'black' ? '#ff6a4a' : '#ffb070';
      const lamp = new THREE.PointLight(tint, pre === 'black' ? 900 : 650, 260, 1.4);
      lamp.position.set(cx - 2 * M, 70, ENEMY_Z + 40);
      // the lamp lives in the scene, always on the light list, and is dimmed rather than hidden:
      // a changing light count recompiles the shared kit material mid-game, which could drop the
      // whole castle from the frame
      lamp.userData.base = lamp.intensity;
      lamp.intensity = 0;
      this.scene.add(lamp);
      this.fortLamps[pre] = lamp;
      if (pre === 'black') {
        // the iron fort drowns in its own red glow: a cold moon fill picks out its stone and spikes
        const moon = new THREE.PointLight('#a8b8ff', 650, 190, 1.6);
        moon.position.set(cx - 2.5 * M, 110, ENEMY_Z + 90);
        moon.userData.base = moon.intensity;
        moon.intensity = 0;
        this.scene.add(moon);
        this.fortLamps['black_moon'] = moon;
      }
      f.add(g);
      this.fortThemes[pre] = g;
    }
  }

  /** Hazine Sandığı: the Blender chest that drops in at dawn, bursts its chains and opens. */
  private buildChest(kit: RuinsKit) {
    const c = new THREE.Group();
    c.name = 'chest';
    const body = kit.piece('chest_body');
    body.scale.setScalar(KIT_SCALE * 2.3);
    c.add(body);
    const gemO = body.getObjectByName('gem') as THREE.Mesh | undefined;
    if (gemO) gemO.material = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    c.visible = false;
    c.position.copy(this.at(W / 2, 92, 16));
    this.chest = c;
    this.scene.add(c);
  }

  private chestPart(name: string): THREE.Object3D | undefined {
    return this.chest?.getObjectByName(name) ?? undefined;
  }

  private chestOpen(gem: 'common' | 'rare' | 'legendary', golden: boolean, reroll: boolean) {
    if (!this.chest) return;
    const gemO = this.chestPart('gem') as THREE.Mesh | undefined;
    if (gemO) (gemO.material as THREE.MeshBasicMaterial).color.set(RARITY_3D[gem]).multiplyScalar(1.6);
    if (reroll) { this.chestShake = 0.5; return; }
    this.chestT = 0;
    this.chestGone = -1;
    this.chest.visible = true;
    this.chestChains = [];
    for (const n of ['chain_a', 'chain_b', 'chain_lock']) {
      const o = this.chestPart(n);
      if (!o) continue;
      o.visible = true;
      o.userData.home ??= { p: o.position.clone(), r: o.rotation.clone() };
      o.position.copy(o.userData.home.p);
      o.rotation.copy(o.userData.home.r);
    }
    const lid = this.chestPart('chest_lid');
    if (lid) lid.rotation.x = 0;
    const body = this.chestPart('chest_body');
    body?.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !m.userData.ink && /chest_body|chest_lid/.test(m.name) && golden) {
        if (!m.userData.goldMat) { m.userData.plain = m.material; m.userData.goldMat = (m.material as THREE.MeshToonMaterial).clone(); (m.userData.goldMat as THREE.MeshToonMaterial).color.set('#ffd86a'); }
      }
      if (m.isMesh && m.userData.plain) m.material = golden ? m.userData.goldMat : m.userData.plain;
    });
  }

  private updateChest(dt: number) {
    const c = this.chest;
    if (!c || this.chestT < 0) return;
    this.chestT += dt;
    const t = this.chestT;
    // the Lord's gift floats down in front of the wall and hovers there, bobbing
    const base = this.at(W / 2, 92, 16).add(new THREE.Vector3(0, Math.sin(t * 2.4) * 1.2, 0));
    const fall = Math.min(1, t / 0.35);
    const land = t > 0.35 ? Math.max(0, 1 - (t - 0.35) / 0.25) : 0;
    c.position.set(base.x, base.y + (1 - fall * fall) * 120, base.z);
    c.scale.set(1 + land * 0.15, 1 - land * 0.18, 1 + land * 0.15);
    if (t > 0.35 && t - dt <= 0.35) { this.kick = Math.max(this.kick, 0.3); this.burst(base.clone(), ['#c89cf0', '#f2c84b', '#efe6cf'], 18, { speed: 30, grav: 10, size: 2.5 }); }
    // chains snap and fly
    if (t > 0.55 && !this.chestChains.length) {
      for (const n of ['chain_a', 'chain_b', 'chain_lock']) {
        const o = this.chestPart(n);
        if (o) this.chestChains.push({ o, v: new THREE.Vector3((Math.random() - 0.5) * 3, 3 + Math.random() * 2, 1.5), spin: (Math.random() - 0.5) * 12 });
      }
      this.vfx.star(base.clone().setY(base.y + 18), 16);
      this.burst(base.clone().setY(base.y + 14), ['#f2c84b', '#fff1a8', '#c89cf0'], 26, { speed: 45, grav: 50, size: 2.6 });
    }
    for (const ch of this.chestChains) {
      ch.v.y -= dt * 9;
      ch.o.position.addScaledVector(ch.v, dt);
      ch.o.rotation.z += ch.spin * dt;
      if (ch.o.position.y < -1) ch.o.visible = false;
    }
    // the lid swings open; the reel frame rises out of the chest
    const lid = this.chestPart('chest_lid');
    const open = easeOutBack(Math.max(0, Math.min(1, (t - 0.65) / 0.4)));
    const closing = this.chestGone >= 0 ? Math.min(1, this.chestGone / 0.35) : 0;
    if (lid) lid.rotation.x = -1.9 * open * (1 - closing);
    const frame = this.chestPart('reel_frame');
    if (frame) frame.position.y = 0.09 + (open * 0.75 - 0.42) * (1 - closing);
    if (this.chestShake > 0) { this.chestShake = Math.max(0, this.chestShake - dt); c.rotation.z = Math.sin(t * 50) * this.chestShake * 0.08; } else c.rotation.z = 0;
    const gemO = this.chestPart('gem');
    if (gemO) gemO.rotation.y += dt * 2.5;
    if (this.chestGone >= 0) {
      this.chestGone += dt;
      const k = Math.min(1, this.chestGone / 0.6);
      c.scale.setScalar(1 - k * k);
      if (k >= 1) { c.visible = false; this.chestT = -1; this.chestGone = -1; }
    }
    // gone without a take (new run, defeat)
    const s = this.game.state;
    if (!s.treasure && this.chestGone < 0 && t > 0.2) this.chestGone = 0;
  }

  // ---------- growth: the village and castle build up over the nights ----------
  private village?: Village;
  private growth: (GrowItem & { hides?: THREE.Object3D[] })[] = [];
  private growDirty = true;
  private growNight = -1;
  private pops: { obj: THREE.Object3D; t0: number; base: THREE.Vector3 }[] = [];

  private updateGrowth() {
    const night = this.game.state.night;
    if (night === this.growNight && !this.growDirty) {
      if (this.pops.length) this.animatePops();
      return;
    }
    // a fresh run (or the kit just arrived) snaps into place; a new dawn pops things in
    const instant = this.growDirty || night < this.growNight || this.growNight < 0;
    this.growDirty = false;
    this.growNight = night;
    let said = false;
    for (const it of this.growth) {
      const show = night >= it.night;
      const o = it.obj;
      o.userData.base ??= o.scale.clone();
      if (show && !o.visible || show && instant) {
        o.visible = true;
        if (!instant) {
          this.pops.push({ obj: o, t0: this.now + Math.random() * 0.3, base: o.userData.base });
          o.scale.setScalar(0.001);
          this.later(0.25, () => this.burst(o.position.clone().add(new THREE.Vector3(0, 4, 0)), ['#c9b8a0', '#e8dcc0', '#8a7a6a'], 14, { speed: 26, grav: 40, size: 2.4 }));
          if (it.label && !said) { said = true; this.later(0.6, () => this.fx?.say(it.label!)); }
        } else o.scale.copy(o.userData.base);
      } else if (!show) o.visible = false;
      it.hides?.forEach((h) => (h.visible = !show));
    }
    this.animatePops();
  }

  private animatePops() {
    this.pops = this.pops.filter((p) => {
      const t = (this.now - p.t0) / 0.7;
      if (t < 0) return true;
      const k = t >= 1 ? 1 : 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);
      p.obj.scale.copy(p.base).multiplyScalar(Math.max(0.001, k));
      return t < 1;
    });
  }

  /**
   * Hücum nights happen at the lord's door, not ours: the castle and village are packed away
   * and the army waits in a war camp under our banner, with the enemy fort alone on the left.
   */
  private buildCamp() {
    const g = new THREE.Group();
    g.name = 'camp';
    const ground = (sx: number, z: number) => this.at(sx, GROUND_Y, z).setY(this.groundY);
    const canvasCol = ['#d8c7a2', '#c9b08a', '#b89a74'];
    const tent = (sx: number, z: number, sc: number, k: number) => {
      const t = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(14 * sc, 22 * sc, 4, 1, true), toon(canvasCol[k % 3]!, { side: THREE.DoubleSide }));
      body.rotation.y = Math.PI / 4;
      body.position.y = 11 * sc;
      t.add(inked(body, 0.5));
      const flap = new THREE.Mesh(new THREE.PlaneGeometry(7 * sc, 13 * sc), toon('#3a2a24'));
      flap.position.set(0, 6.5 * sc, 9.6 * sc);
      t.add(flap);
      const stripe = new THREE.Mesh(new THREE.ConeGeometry(14.2 * sc, 5 * sc, 4, 1, true), toon('#9b2a2a', { side: THREE.DoubleSide }));
      stripe.rotation.y = Math.PI / 4;
      stripe.position.y = 19.5 * sc;
      t.add(stripe);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 8 * sc, 5), toon('#3b2a20'));
      pole.position.y = 24 * sc;
      t.add(pole);
      t.position.copy(ground(sx, z));
      t.rotation.y = ((k * 53) % 10) / 20 - 0.25;
      g.add(t);
    };
    tent(258, -62, 1.2, 0);
    tent(300, -44, 1.35, 1);
    tent(338, -70, 1.5, 2);
    tent(222, -80, 1.0, 1);
    tent(352, -30, 1.1, 0);
    // our banner: a tall pole by the road where the army forms up
    const bannerTex = paint(64, 160, (x) => {
      x.fillStyle = '#9b2a2a'; x.beginPath(); x.moveTo(4, 0); x.lineTo(60, 0); x.lineTo(60, 150); x.lineTo(32, 128); x.lineTo(4, 150); x.closePath(); x.fill();
      x.lineWidth = 5; x.strokeStyle = '#1b1020'; x.stroke();
      x.fillStyle = '#c94a3a'; x.fillRect(8, 4, 10, 130);
      x.fillStyle = '#f2c84b'; x.beginPath(); x.arc(32, 50, 13, 0, 7); x.fill(); x.stroke();
      x.fillStyle = '#1b1020'; x.fillRect(29, 40, 6, 20); x.fillRect(24, 46, 16, 5);
      x.fillStyle = '#f2c84b'; x.fillRect(4, 0, 56, 8);
    });
    const bp = ground(312, -14);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 70, 7), toon('#4a3020'));
    pole.position.set(bp.x, bp.y + 35, bp.z);
    g.add(inked(pole, 0.3));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), toon('#f2c84b'));
    cap.position.set(bp.x, bp.y + 71, bp.z);
    g.add(inked(cap, 0.3));
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 18, 5), toon('#4a3020'));
    bar.rotation.z = Math.PI / 2;
    bar.position.set(bp.x + 8, bp.y + 66, bp.z);
    g.add(bar);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(16, 40, 6, 10), puppetMat(bannerTex));
    cloth.geometry.translate(0, -20, 0);
    cloth.position.set(bp.x + 9, bp.y + 66, bp.z + 0.3);
    cloth.name = 'campBanner';
    g.add(cloth);
    this.banners.push(cloth);
    // campfire with a warm light
    const fp = ground(282, -16);
    for (let i = 0; i < 6; i++) {
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 0), toon('#6a6070'));
      const a = (i / 6) * Math.PI * 2;
      st.position.set(fp.x + Math.cos(a) * 5, fp.y + 0.8, fp.z + Math.sin(a) * 5);
      g.add(st);
    }
    for (const r of [0.5, -0.6]) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 9, 6), toon('#5a3a22'));
      log.rotation.set(Math.PI / 2, 0, r);
      log.position.set(fp.x, fp.y + 1, fp.z);
      g.add(log);
    }
    const fire = this.vfx.flame(16);
    fire.sp.layers.enable(2);
    fire.sp.position.set(fp.x, fp.y + 5, fp.z);
    g.add(fire.sp);
    this.campFire = fire;
    const light = new THREE.PointLight('#ffa050', 1100, 160, 1.6);
    light.position.set(fp.x, fp.y + 14, fp.z + 6);
    g.add(light);
    // crates, a weapon rack and a cart: a camp, not a home
    for (const [sx, z, sc] of [[240, -36, 1], [247, -40, 0.8], [330, -12, 0.9]] as const) {
      const cr = new THREE.Mesh(new THREE.BoxGeometry(6 * sc, 6 * sc, 6 * sc), toon('#8a5a32'));
      cr.position.copy(ground(sx, z)).setY(this.groundY + 3 * sc);
      cr.rotation.y = sx * 0.1;
      g.add(inked(cr, 0.3));
    }
    const rp = ground(212, -46);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 20, 4), toon('#5e4a36'));
      sp.position.set(rp.x - 6 + i * 4, rp.y + 10, rp.z);
      sp.rotation.z = 0.12;
      g.add(sp);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3, 4), toon('#c8c8d0'));
      tip.position.set(rp.x - 6 + i * 4 - 1.2, rp.y + 21, rp.z);
      g.add(tip);
    }
    g.visible = false;
    this.camp = g;
    this.scene.add(g);
  }
  private campFire?: Flame;

  /**
   * A new run (an heir, a resumed save) must never inherit the last run's scene: the camp, a falling
   * fort or a half-finished travel would otherwise leave the castle packed away for good.
   */
  private resetScene() {
    const s = this.game.state;
    this.fortFall = -1;
    this.fortKick = 0;
    if (this.fort) { this.fort.position.set(0, 0, 0); this.fort.rotation.z = 0; }
    const camp = !!s.assault;
    this.atCamp = camp;
    this.home.visible = !camp;
    if (this.camp) this.camp.visible = camp;
    this.travel = 0;
    this.travelDir = 0;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Swap home and camp behind a quick dip to dark when a Hücum begins or ends. */
  private updateCamp(dt: number) {
    const s = this.game.state;
    const want = !!s.assault || this.fortFall >= 0;
    if (want !== this.atCamp && this.travelDir === 0) this.travelDir = 1;
    if (this.travelDir > 0) {
      this.travel = Math.min(1, this.travel + dt * 3);
      if (this.travel >= 1) {
        this.atCamp = want;
        this.home.visible = !want;
        if (this.camp) this.camp.visible = want;
        this.renderer.shadowMap.needsUpdate = true;
        this.travelDir = -1;
      }
    } else if (this.travelDir < 0) {
      this.travel = Math.max(0, this.travel - dt * 2);
      if (this.travel <= 0) this.travelDir = 0;
    }
    if (this.campFire && this.atCamp) this.vfx.flicker(this.campFire, this.now);
    // safety net: outside a Hücum night the castle is home, whatever happened before
    if (!want && this.travelDir === 0 && (this.atCamp || !this.home.visible)) { this.atCamp = false; this.home.visible = true; if (this.camp) this.camp.visible = false; }
  }

  /** The fort the army storms on Hücum nights: a timber palisade facing the camera, two watchtowers and a gatehouse on the road. */
  private buildFort() {
    const g = new THREE.Group();
    const cx = this.at(toScreenX(FORT_X), GROUND_Y, ENEMY_Z).x;
    const wood = '#b07a44', dark = '#7a5230';
    const log = (x: number, z: number, h: number) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, h, 6), toon(wood));
      m.position.set(x, h / 2, z);
      g.add(inked(m, 0.35));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.4, 6), toon(dark));
      tip.position.set(x, h + 1.7, z);
      g.add(inked(tip, 0.3));
    };
    // palisade along the road, behind it, like our own curtain wall
    for (let x = cx - 70; x <= cx - 8; x += 3.4) log(x, -6, 26 + ((Math.round(x) * 7) % 5));
    const walk = new THREE.Mesh(new THREE.BoxGeometry(64, 2, 6), toon(dark));
    walk.position.set(cx - 39, 22, -9);
    g.add(inked(walk, 0.4));
    // watchtowers
    for (const tx of [cx - 66, cx - 6]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(12, 40, 12), toon(dark));
      tower.position.set(tx, 20, -6);
      g.add(inked(tower, 0.5));
      const roof = new THREE.Mesh(new THREE.ConeGeometry(10, 12, 4), toon('#9b2a2a'));
      roof.position.set(tx, 46, -6); roof.rotation.y = Math.PI / 4;
      g.add(inked(roof, 0.4));
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshBasicMaterial({ color: '#c94a3a', side: THREE.DoubleSide }));
      flag.position.set(tx + 5, 58, -6);
      g.add(flag);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 14, 5), toon('#3b2a20'));
      pole.position.set(tx, 56, -6);
      g.add(pole);
    }
    // gatehouse across the road, its door facing our army
    const gh = new THREE.Mesh(new THREE.BoxGeometry(10, 34, 24), toon(dark));
    gh.position.set(cx - 6, 17, ENEMY_Z - 2);
    g.add(inked(gh, 0.5));
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.5, 20, 13), toon('#5e3a1e'));
    door.position.set(cx, 10, ENEMY_Z);
    door.name = 'fortDoor';
    g.add(inked(door, 0.5));
    for (const y of [4, 10, 16]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.2, 13.4), toon('#3b3346'));
      band.position.set(cx + 0.2, y, ENEMY_Z);
      g.add(band);
    }
    // torches, so the fort reads at night
    for (const [tx, ty, tz] of [[cx + 2, 24, ENEMY_Z + 8], [cx + 2, 24, ENEMY_Z - 8], [cx - 36, 30, -3], [cx - 60, 30, -3]] as const) {
      const flame = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb347' }));
      flame.position.set(tx, ty, tz);
      g.add(flame);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(4.5, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff9a3a', transparent: true, opacity: 0.25, depthWrite: false }));
      halo.position.copy(flame.position);
      g.add(halo);
    }
    const light = new THREE.PointLight('#ffb070', 900, 140, 1.6);
    light.position.set(cx - 10, 34, ENEMY_Z + 14);
    light.name = 'fortLight';
    g.add(light);
    g.visible = false;
    g.userData.cx = cx;
    this.fort = g;
    this.scene.add(g);
  }

  /** Show the fort before and during a Hücum; shake it when hit, bring it down when it falls. */
  private updateFort(dt: number) {
    const f = this.fort;
    if (!f) return;
    const s = this.game.state;
    const coming = s.phase === 'day' && !!this.game.nightDef()?.assault;
    const show = !!s.assault || coming || this.fortFall >= 0;
    f.visible = show;
    for (const [k, l] of Object.entries(this.fortLamps)) l.intensity = show && k.split('_')[0] === this.fortLook ? (l.userData.base as number) : 0;
    if (!show) return;
    if (this.fortFall < 0) this.fortLook = ['raider', 'plague', 'black'][Math.min(2, Math.max(0, (this.game.nightDef()?.act ?? 1) - 1))]!;
    for (const [k, g] of Object.entries(this.fortThemes)) g.visible = k === this.fortLook;
    const theme = this.fortThemes[this.fortLook];
    const bell = theme?.getObjectByName('plague_bell');
    if (bell) bell.rotation.z = Math.sin(this.now * 2.2) * (0.2 + this.fortKick * comfort.shake * 0.6);
    const port = theme?.getObjectByName('black_portcullis');
    if (port) port.position.y = this.fortFall >= 0 ? Math.min(2, this.fortFall * 3) : 0;
    this.fortKick = Math.max(0, this.fortKick - dt * 4);
    const shake = this.fortKick > 0 ? Math.sin(this.now * 60) * comfort.shake * this.fortKick * 1.2 : 0;
    if (this.fortFall >= 0) {
      this.fortFall += dt;
      const t = Math.min(1, this.fortFall / 1.2);
      f.position.set(shake, -t * t * 30, 0);
      f.rotation.z = -t * 0.15;
      if (this.fortFall > 3 && !s.assault) { this.fortFall = -1; f.position.set(0, 0, 0); f.rotation.z = 0; }
    } else { f.position.set(shake, 0, 0); f.rotation.z = 0; }
    const door = (theme ?? f).getObjectByName('fortDoor');
    if (door && s.assault) door.scale.y = 0.4 + 0.6 * (s.assault.fortHp / s.assault.fortMax);
    else if (door) door.scale.y = 1;
  }

  private fortGatePos(): THREE.Vector3 {
    return new THREE.Vector3((this.fort?.userData.cx as number | undefined) ?? 0, 10, ENEMY_Z);
  }

  private buildCastle() {
    const s = this.home;
    const stone = stoneTex();
    // curtain wall: front face at z=-4, top where wall units stand
    const wl = this.at(246, GROUND_Y, -4).x, wr = this.at(336, GROUND_Y, -4).x;
    const wallTop = this.at(290, 68, ZONE_Z.wall).y;
    const depth = 18, fz = -4;
    const wallTex = stone.clone(); wallTex.repeat.set((wr - wl) / 46, wallTop / 46); wallTex.needsUpdate = true;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(wr - wl, wallTop, depth), toon(wallTex));
    wall.position.set((wl + wr) / 2, wallTop / 2, fz - depth / 2);
    s.add(this.proc(inked(wall, 0.5)));
    // battlements on the front edge
    for (let bx = wl + 3; bx < wr - 2; bx += 8) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 3), finish(toon('#9893ad'), 'stone'));
      m.position.set(bx, wallTop + 2.5, fz - 1.5);
      s.add(this.proc(inked(m, 0.4)));
    }
    this.debris.addBox(new THREE.Vector3((wl + wr) / 2, wallTop / 2, fz - depth / 2), new THREE.Vector3(wr - wl, wallTop, depth));

    // gate arch + door
    const gsx = toScreenX(this.game0Gate()) - 6;
    const gl = this.at(gsx - 1, GROUND_Y, fz + 0.2).x, gr = this.at(gsx + 15, GROUND_Y, fz + 0.2).x;
    const gh = this.at(gsx, 104, fz + 0.2).y;
    const arch = new THREE.Mesh(new THREE.PlaneGeometry(gr - gl + 3, gh + 3), new THREE.MeshBasicMaterial({ color: '#140c14', fog: true }));
    arch.position.set((gl + gr) / 2, (gh + 3) / 2, fz + 0.1);
    s.add(this.proc(arch));
    this.gateTex = [0, 1, 2, 3].map((k) => woodTex(k));
    this.gateDoor = new THREE.Mesh(new THREE.PlaneGeometry(gr - gl, gh), toon(this.gateTex[0]!));
    this.gateDoor.geometry.translate(0, gh / 2, 0);
    this.gateDoor.position.set((gl + gr) / 2, 0, fz + 0.3);
    s.add(this.gateDoor);
    for (let i=0; i<3; i++) {
      const map = paint(128,256,x => {
        const soot = x.createRadialGradient(64,180,5,64,180,115);
        soot.addColorStop(0,'rgba(28,12,10,.56)');
        soot.addColorStop(1,'rgba(28,12,10,0)');
        x.fillStyle = soot; x.fillRect(0,0,128,256);
        x.translate(22+i*38, 78+i*35);
        x.rotate(i===1 ? .47 : -.3);
        x.beginPath(); x.moveTo(0,-50); x.lineTo(11,5); x.lineTo(-9,28);
        x.lineTo(4,43); x.lineTo(-4,87);
        x.strokeStyle = '#ffb969'; x.lineWidth = 10; x.stroke();
        x.strokeStyle = '#241219'; x.lineWidth = 7; x.stroke();
        x.fillStyle = '#241219';
        x.beginPath(); x.moveTo(-9,28); x.lineTo(28,15); x.lineTo(-6,37); x.fill();
      });
      const scar = new THREE.Mesh(this.gateDoor.geometry,new THREE.MeshBasicMaterial({map, transparent:true, depthWrite:false}));
      scar.position.z = .12;
      scar.visible = false;
      this.scars.push(scar);
      this.gateDoor.add(scar);
    }

    // keep tower
    const tl = this.at(404, GROUND_Y, -10).x, tr = this.at(464, GROUND_Y, -10).x;
    const towerTop = this.at(430, 42, ZONE_Z.tower).y;
    const tTex = stone.clone(); tTex.repeat.set((tr - tl) / 46, towerTop / 46); tTex.needsUpdate = true;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(tr - tl, towerTop, 16), toon(tTex));
    tower.position.set((tl + tr) / 2, towerTop / 2, -10 - 8);
    s.add(this.proc(inked(tower, 0.5)));
    for (let bx = tl + 3; bx < tr - 2; bx += 8) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 3), finish(toon('#9893ad'), 'stone'));
      m.position.set(bx, towerTop + 2.5, -11.5);
      s.add(this.proc(inked(m, 0.4)));
    }
    this.debris.addBox(new THREE.Vector3((tl + tr) / 2, towerTop / 2, -18), new THREE.Vector3(tr - tl, towerTop, 16));
    // turret with a red cone roof at the back corner
    const tur = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 26, 12), toon('#8f8aa3'));
    tur.position.set(tr - 10, towerTop + 13, -22);
    s.add(this.proc(inked(tur, 0.5)));
    const roof = new THREE.Mesh(new THREE.ConeGeometry(11, 20, 12), finish(toon('#b23a3a'), 'roof'));
    roof.position.set(tr - 10, towerTop + 36, -22);
    s.add(this.proc(inked(roof, 0.5)));
    // king's window: warm glow, flashes red when the king is hurt
    const wy = this.at(434, 93, -9.8).y;
    this.kingGlow = new THREE.Mesh(new THREE.PlaneGeometry(22, 18), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.6), fog: false, toneMapped: false }));
    this.kingGlow.position.set((tl + tr) / 2, wy, -9.7);
    this.kingGlow.layers.enable(2);
    s.add(this.kingGlow);
    const crown = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ map: tex(spriteCanvas('sym.crown')), transparent: true, fog: false }));
    crown.position.set((tl + tr) / 2, wy - 1, -9.6);
    s.add(this.proc(crown));

    // flags
    const flagGeo = new THREE.PlaneGeometry(14, 8, 10, 2);
    flagGeo.translate(7, 0, 0);
    for (const [fx, fy, fzz, col] of [[tr - 10, towerTop + 56, -22, '#c94a3a']] as const) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 22, 6), toon('#5e3a26'));
      pole.position.set(fx, fy - 7, fzz);
      s.add(this.proc(pole));
      const f = new THREE.Mesh(flagGeo.clone(), toon(col, { side: THREE.DoubleSide }));
      f.position.set(fx, fy + 1, fzz);
      s.add(this.proc(f));
      this.flags.push(f);
    }

    // long cloth banners hanging on the wall face
    const bannerTex = paint(64, 160, (x) => {
      x.fillStyle = '#9b2a2a'; x.beginPath(); x.moveTo(4, 0); x.lineTo(60, 0); x.lineTo(60, 150); x.lineTo(32, 128); x.lineTo(4, 150); x.closePath(); x.fill();
      x.lineWidth = 5; x.strokeStyle = '#1b1020'; x.stroke();
      x.fillStyle = '#c94a3a'; x.fillRect(8, 4, 10, 130);
      x.fillStyle = '#f2c84b'; x.beginPath(); x.arc(32, 50, 13, 0, 7); x.fill(); x.stroke();
      x.fillStyle = '#1b1020'; x.fillRect(29, 40, 6, 20); x.fillRect(24, 46, 16, 5);
      x.fillStyle = '#f2c84b'; x.fillRect(4, 0, 56, 8);
    });
    for (const sx of [281, 319]) {
      const top = this.at(sx, 84, fz + 0.3);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(9, 22), puppetMat(bannerTex));
      b.geometry.translate(0, -11, 0);
      b.position.set(top.x, wallTop - 2, fz + 0.35);
      s.add(b);
      this.banners.push(b);
    }

    // torches with flickering lights
    const flameTex = softDot();
    for (const sx of [262, 300, 380]) {
      const p = this.at(sx, 78, sx === 380 ? -9 : -3.5);
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: new THREE.Color(3, 1.5, 0.4), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
      flame.position.copy(p);
      flame.scale.set(6, 8, 1);
      s.add(flame);
      flame.layers.enable(2);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(39, 32), new THREE.MeshBasicMaterial({
        map: softDotCache(), color: '#ff8c32', blending: THREE.AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false,
      }));
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(p.x, this.groundY + 0.25, p.z + 5);
      s.add(pool);
      this.torchPools.push(pool.material);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.4, 5, 6), toon('#3b2a20'));
      stick.position.set(p.x, p.y - 4, p.z);
      s.add(stick);
      const light = new THREE.PointLight('#ff9a4a', 0, 90, 1.6);
      light.position.set(p.x, p.y + 2, p.z + 6);
      s.add(light);
      this.torches.push({ light, flame, base: 1 });
    }

    // moat
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(gl - wl - 2, 4.5, 8, 2), new THREE.MeshToonMaterial({ color: '#3d6fa0', gradientMap: toonRamp(), emissive: '#1a3050' }));
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.set((wl + gl) / 2 - 1, 0.12, fz + 2.4);
    s.add(this.water);
    (this.water.material as THREE.Material).onBeforeCompile = shader => {
      shader.uniforms.waveTime = this.ripples;
      shader.uniforms.skyGlint = this.reflectedSky;
      shader.uniforms.moonMix = this.reflection;
      shader.vertexShader = 'varying vec2 waterUV;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwaterUV = uv;');
      shader.fragmentShader = 'varying vec2 waterUV; uniform vec3 skyGlint; uniform float waveTime, moonMix;\n' + shader.fragmentShader.replace(
        '#include <opaque_fragment>', `
          vec2 q = waterUV*vec2(136.,13.);
          float glint = sin(q.y*.63+waveTime+sin(q.x*.07))+sin(q.x*.12-waveTime*.7);
          float bank = smoothstep(.28,.5,abs(waterUV.y-.5));
          outgoingLight *= 1. - .34 * bank;
          outgoingLight += .38*(1.-bank)*smoothstep(1.2,1.95,glint)*mix(vec3(.95,.62,.38),skyGlint,moonMix);
          #include <opaque_fragment>`);
    };
    const veil = (w: number, h: number, color: string) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({
        color, map: softDotCache(), transparent: true, fog: false, depthWrite: false,
      }));
      this.air.push(m);
      s.add(m);
      return m;
    };
    veil(1550,85,'#ffffff').position.set(W/2,12,-153);
    for (const angle of [.46,.69,.87]) {
      const ray = veil(angle === .69 ? 14 : 38,170,'#ffb557');
      ray.rotation.z = angle;
      ray.material.blending = THREE.AdditiveBlending;
      ray.position.set(W/2-146+77*Math.sin(angle),61-77*Math.cos(angle),-136);
    }
    veil(gl-wl,6,'#bbe4ff').position.copy(this.water.position).y = 2;
  }

  private game0Gate() {
    return 200; // balance.zoneX.gate (default content); the world is built once, before any run exists
  }

  private buildProps() {
    const s = new THREE.Group();
    this.scene.add(s);
    rng = 777;
    const pine = (x: number, z: number, h: number) => {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, h * 0.25, 6), toon('#4a3326'));
      trunk.position.y = h * 0.12;
      g.add(trunk);
      for (let k = 0; k < 3; k++) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(h * (0.32 - k * 0.07), h * 0.42, 7), toon(['#2f5a46', '#36664e', '#3e7356'][k]!));
        c.position.y = h * (0.35 + k * 0.2);
        g.add(inked(c, 0.45));
      }
      g.position.set(x, 0, z);
      g.rotation.y = rand() * 3;
      s.add(g);
    };
    for (let i = 0; i < 26; i++) pine(-40 + rand() * 330, -30 - rand() * 90, 26 + rand() * 30);
    // right of the keep is the village clearing: only a few pines far behind it
    for (let i = 0; i < 6; i++) pine(W + 20 + rand() * 160, -200 - rand() * 60, 34 + rand() * 30);
    // a few foreground trees frame the shot (left edge)
    pine(-30, 40, 60); pine(-8, 62, 46);

    // gravestones and mushrooms: a little macabre storybook flavour along the road
    for (let i = 0; i < 9; i++) {
      const gx = 10 + rand() * 210, gz = -14 - rand() * 18;
      const stoneM = new THREE.Mesh(new THREE.BoxGeometry(4, 6, 1.4), toon('#8a8599'));
      stoneM.position.set(gx, 3, gz);
      stoneM.rotation.z = (rand() - 0.5) * 0.4;
      s.add(inked(stoneM, 0.35));
    }
    for (let i = 0; i < 14; i++) {
      const mx = rand() * 300, mz = 16 + rand() * 20;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), toon(i % 3 ? '#d9453b' : '#e8c07a'));
      cap.position.set(mx, 1.4, mz);
      s.add(inked(cap, 0.3));
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 1.5, 6), toon('#efe6cf'));
      stem.position.set(mx, 0.7, mz);
      s.add(stem);
    }
    for (let i = 0; i < 16; i++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5 + rand() * 2.5, 0), toon('#7f7a93'));
      r.position.set(rand() * 460, 0.6, -10 + (rand() > 0.5 ? 24 + rand() * 30 : -rand() * 30));
      r.scale.y = 0.6;
      s.add(inked(r, 0.35));
    }
    bakeStatic(s, toonRamp());
  }

  private setupParticles() {
    const mk = (geo: THREE.BufferGeometry, additive: boolean) => {
      geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(MAX_PARTICLES * 3), 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(MAX_PARTICLES * 4), 4));
      geo.setAttribute('size', new THREE.Float32BufferAttribute(new Float32Array(MAX_PARTICLES), 1));
      const m = new THREE.ShaderMaterial({
        uniforms: { map: { value: softDot() }, scale: { value: 1 } },
        vertexShader: `attribute float size; attribute vec4 color; varying vec4 vC; uniform float scale;
          void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale * (300.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform sampler2D map; varying vec4 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a);
#include <colorspace_fragment>
}`,
        transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const pts = new THREE.Points(geo, m);
      pts.frustumCulled = false;
      this.scene.add(pts);
      if (additive) pts.layers.enable(2);
      return m;
    };
    this.pMat = mk(this.pGeo, false);
    this.pGlowMat = mk(this.pGlowGeo, true);
  }
  private pMat!: THREE.ShaderMaterial;
  private pGlowMat!: THREE.ShaderMaterial;

  // ---------- binding a run ----------

  attach(game: Game, fx: Fx) {
    this.unsub.forEach((f) => f());
    this.unsub = [];
    for (const a of this.actors.values()) this.removeActor(a);
    this.actors.clear();
    for (const p of this.projectiles) { this.scene.remove(p.mesh); disposeTree(p.mesh); }
    this.projectiles = [];
    this.particles = [];
    this.debris.clear(this.scene);
    this.vfx.clear();
    for (const r of this.rays) { this.scene.remove(r.sp); r.sp.material.dispose(); }
    this.rays = [];
    this.growDirty = true;
    this.kingDie ??= new KingDie(this.scene, softDotCache());
    this.kingDie.clear();
    this.kingDie.onLand = (at) => {
      this.vfx.star(at.clone().add(new THREE.Vector3(0, 3, 2)), 12);
      this.vfx.shock(at.clone().setY(this.groundY), 7, 0.35);
      this.burst(at.clone(), ['#f2c84b', '#fff2b0', '#e8dcc0'], 14, { speed: 26, grav: 40, glow: false, size: 2 });
      this.kick = Math.max(this.kick, 0.25);
      this.onDieLand(this.toScreen(at));
    };
    this.game = game;
    this.standEnd = this.standLight = this.revengeLight = 0;
    this.fx = fx;
    this.resetScene();
    const bus = game.bus;
    const on = <T extends Parameters<typeof bus.on>[0]>(t: T, f: Parameters<typeof bus.on<T>>[1]) => this.unsub.push(bus.on(t, f));

    on('unitAttacked', (e) => {
      const a = this.actors.get(`u${e.uid}`);
      const en = this.actors.get(`e${e.eid}`);
      const u = game.unit(e.uid);
      if (!a || !u) return;
      const role = game.reg.unit(u.def).role;
      const target = en ? en.pos.clone().add(new THREE.Vector3(0, 6 * en.scale + (en.lift ?? 0), 0)) : null;
      const style = attackStyle(a.rig.key, role === 'ranged' ? 'bow' : role === 'splash' ? 'throw' : 'slash');
      const at = this.act(a, style);
      if (role === 'melee') {
        this.later(at, () => { if (en) this.impact(a, en, style); });
      } else if (role === 'ranged' && target) {
        this.later(at, () => this.shoot('arrow', this.handPos(a), target, 0.22, 6, () => en && this.hitEnemy(en, a.facing)));
      } else if (role === 'splash' && target) {
        const cat = a.kind === 'catapult';
        this.later(at, () => this.shoot(cat ? 'boulder' : 'flask', this.handPos(a, cat ? 14 : 3), target, cat ? 0.55 : 0.4, cat ? 40 : 18, () => {
          this.burst(target, cat ? ['#9893ad', '#6f6a7d', '#c9b8a0'] : ['#7ad66a', '#b6ff6a', '#3f8a3a'], cat ? 22 : 18, { speed: 30, grav: cat ? 60 : 10, glow: !cat, size: cat ? 2.6 : 3 });
          this.vfx.shock(target.clone().setY(0), cat ? 9 : 6, 0.3);
          if (cat) { this.vfx.dustRing(target.clone().setY(0.5), 7, 5); this.vfx.puff(target.clone().setY(6), 12, 'smoke', { vel: new THREE.Vector3(0, 14, 0), life: 0.8 }); }
          if (cat) this.kick = Math.max(this.kick, 0.35);
          if (en) this.hitEnemy(en, a.facing);
        }));
      }
    });
    on('unitHealed', (e) => {
      const a = this.actors.get(`u${e.uid}`);
      const t = this.actors.get(`u${e.target}`);
      if (a) this.act(a, 'cast');
      const p = (t ?? a)?.pos;
      if (p) this.burst(p.clone().add(new THREE.Vector3(0, 8, 0)), ['#b6ff6a', '#fff2b0', '#7ad66a'], 10, { speed: 10, grav: -18, glow: true, size: 2.2, life: 0.9 });
      this.react(t ?? a, 'love', 1.4, Math.random() < 0.5 ? 'heart' : undefined);
    });
    on('enemyAttacked', (e) => {
      const en = this.actors.get(`e${e.eid}`);
      if (!en) return;
      const def = game.reg.enemy(game.state.enemies.find((x) => x.eid === e.eid)?.def ?? 'raider');
      const style = attackStyle(en.rig.key, def.ranged ? 'xbow' : 'slash');
      const at = this.act(en, style, en.heavy ? 1.15 : 1);
      if (e.target === 'unit' && e.uid !== undefined) {
        const u = this.actors.get(`u${e.uid}`);
        if (!u) return;
        if (def.ranged) this.later(at, () => this.shoot('bolt', this.handPos(en), u.pos.clone().add(new THREE.Vector3(0, 7, 0)), 0.2, 3, () => this.hitUnit(u)));
        else if (style === 'cast') this.later(at, () => { this.ring(u.pos, '#b6ff6a', 20); this.hitUnit(u); });
        else this.later(at, () => this.impact(en, u, style));
      } else if (e.target === 'gate') {
        this.later(at, () => {
          this.gateKick = 1;
          const p = this.gateDoor.position.clone().add(new THREE.Vector3(-3, 6 + Math.random() * 10, 2));
          this.burst(p, ['#8a5a34', '#6e4426', '#c9a477'], en.kind === 'ram' ? 14 : 6, { speed: 26, grav: 70, size: 1.8 });
          this.burst(p, ['#a39bb0','#716874'], 5, {direction:-1, speed:22, grav:85, size:2.4});
          this.vfx.puff(p, 8, 'dust', {life:.38});
          this.swingFx(en, style, p);
          this.vfx.star(p, en.kind === 'ram' ? 14 : 9);
          en.stop = en.heavy || en.kind === 'ram' ? 0.12 : 0.06;
          this.kick = Math.max(this.kick, en.kind === 'ram' ? 0.6 : 0.12);
        });
      }
    });
    on('enemyDied', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      if (!a) return;
      this.killActor(a, 1, game.reg.enemy(e.def).boss ?? false);
    });
    on('enemyKnocked', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      if (!a) return;
      a.dispX += toScreenX(e.dx) - toScreenX(0);
      this.burst(a.pos.clone().setY(1), ['#c9b8a0', '#8a7a68'], 8, { speed: 18, grav: 60, size: 2 });
      this.vfx.dustRing(a.pos.clone(), 5 * a.scale / PUPPET, 3);
      this.react(a, 'fear', 0.6);
    });
    on('unitStunned', (e) => {
      const a = this.actors.get(`u${e.uid}`);
      if (!a) return;
      this.vfx.star(a.pos.clone().add(new THREE.Vector3(0, 14 * a.scale, 2)), 10);
      this.react(a, 'fear', e.seconds, 'sweat');
    });
    on('enemyExploded', (e) => {
      const at = this.at(toScreenX(e.x), GROUND_Y, laneZ(e.z)).setY(4);
      this.burst(at, ['#ffb03a', '#ff6a2a', '#fff2b0', '#3b2a20'], 40, { speed: 46, grav: 30, glow: true, size: 3.2 });
      this.vfx.shock(at.clone().setY(0.2), e.radius * 0.7, 0.45);
      this.vfx.boom(at.clone().setY(8), 22);
      this.kick = Math.max(this.kick, 0.7);
      this.chromaKick = Math.max(this.chromaKick, 0.3);
    });
    on('enemyStole', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      const king = this.actors.get('king');
      if (king) this.react(king, 'fear', 1.4, '!');
      const from = (king ?? a)?.pos.clone().add(new THREE.Vector3(0, 10, 0));
      if (from) this.burst(from, ['#f2c84b', '#fff2b0', '#c28f2a'], 10 + e.gold, { speed: 24, grav: 50, glow: false, size: 2 });
      if (a) this.react(a, 'joy', 1.5, 'star');
    });
    on('enemyBlinked', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      if (!a) return;
      this.burst(a.pos.clone().add(new THREE.Vector3(0, 6, 0)), ['#2a2230', '#4a3a63', '#7a5aa0'], 22, { speed: 20, grav: -10, size: 3.4, life: 0.8 });
      a.dispX = NaN;
    });
    on('enemySurfaced', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      if (a) this.act(a, 'pop');
    });
    on('enemyRaised', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      if (!a) return;
      this.act(a, 'cast');
      this.ring(a.pos, '#9fffd8', 26);
      this.burst(a.pos.clone().add(new THREE.Vector3(0, 12, 0)), ['#9fffd8', '#5aa88a', '#e8fff4'], 14, { speed: 14, grav: -14, glow: true, size: 2.2 });
    });
    on('enemySplit', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      if (a) this.burst(a.pos.clone().add(new THREE.Vector3(0, 6, 0)), ['#9893ad', '#6a6680', '#7ad8ff'], 26, { speed: 34, grav: 70, size: 2.8 });
      this.kick = Math.max(this.kick, 0.3);
    });
    on('enemyBombarded', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      if (!a) return;
      this.act(a, 'fling');
      const to = this.gateDoor.position.clone().add(new THREE.Vector3(-4, 2, 0));
      this.shoot('boulder', a.pos.clone().add(new THREE.Vector3(0, 14, 0)), to, 0.8, 50, () => {
        this.burst(to, ['#9893ad', '#6f6a7d', '#c9b8a0'], 22, { speed: 30, grav: 60, size: 2.6 });
        this.vfx.shock(to.clone().setY(0.2), 10, 0.35);
        this.vfx.dustRing(to.clone().setY(1), 8, 5);
        this.gateKick = 1;
        this.kick = Math.max(this.kick, 0.4);
      });
    });
    on('curseHexed', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      if (a) { this.act(a, 'cast'); this.ring(a.pos, '#b06aff', 22); }
      this.react(this.actors.get('king'), 'fear', 1, 'sweat');
    });
    on('assaultStarted', () => {
      this.later(0.4, () => this.react(this.actors.get('king'), 'joy', 2, '!'));
      this.later(0.8, () => this.fx?.say(quip('assault')));
    });
    on('fortHit', (e) => {
      const a = this.actors.get(`u${e.uid}`);
      if (!a) return;
      const u = game.unit(e.uid);
      const role = u ? game.reg.unit(u.def).role : 'melee';
      const at = this.act(a, attackStyle(a.rig.key, role === 'ranged' ? 'bow' : role === 'splash' ? 'throw' : 'slash'));
      const gate = this.fortGatePos().add(new THREE.Vector3(2, (Math.random() - 0.3) * 8, (Math.random() - 0.5) * 8));
      const land = () => {
        this.fortKick = Math.min(1, this.fortKick + 0.35);
        this.burst(gate, ['#8a5a34', '#6e4426', '#c9a477'], role === 'splash' ? 12 : 5, { speed: 24, grav: 70, size: 1.8 });
        this.vfx.star(gate, role === 'splash' ? 12 : 7);
      };
      if (role === 'melee') this.later(at, land);
      else this.later(at, () => this.shoot(role === 'splash' ? 'boulder' : 'arrow', this.handPos(a), gate, role === 'splash' ? 0.5 : 0.22, role === 'splash' ? 30 : 6, land));
    });
    on('houseHit', (e) => {
      const p = this.housePos(e.index);
      if (!p) return;
      this.burst(p.clone().setY(p.y + 20), ['#ff7a2a', '#ffb347', '#e0483a', '#3a2a2a'], 40, { speed: 35, grav: -20, size: 3.2, life: 1.6 });
      this.vfx.boom(p.clone().setY(p.y + 16), 16);
      this.kick = Math.max(this.kick, 0.25);
    });
    on('buildingBuilt', (e) => {
      const o = this.kitBuildings.get(e.building);
      if (!o) return;
      this.later(0.05, () => {
        o.userData.base ??= o.scale.clone();
        this.pops.push({ obj: o, t0: this.now, base: o.userData.base });
        o.scale.setScalar(0.001);
        this.burst(o.position.clone().add(new THREE.Vector3(0, 6, 0)), ['#f2c84b', '#c9b8a0', '#e8dcc0'], 24, { speed: 30, grav: 40, size: 2.6 });
      });
    });
    on('treasureRolled', (e) => this.chestOpen(e.gem, e.golden, e.reroll));
    on('treasureTaken', (e) => {
      if (!this.chest) return;
      this.chestGone = 0;
      const p = this.chest.position.clone().setY(this.chest.position.y + 16);
      this.burst(p, e.copies >= 3 || e.reward === 'crown' ? ['#f2c84b', '#fff1a8', '#ffd86a'] : ['#f2c84b', '#c9a227', '#efe6cf'], 30 + e.copies * 12, { speed: 55, grav: 70, size: 2.8 });
    });
    on('fortFallen', () => {
      this.fortFall = 0;
      const p = this.fortGatePos();
      this.burst(p.clone().setY(12), ['#8a5a34', '#6e4426', '#c9a477', '#f2c84b'], 60, { speed: 50, grav: 60, size: 3 });
      this.vfx.shock(p.clone().setY(0.5), 30, 0.6);
      this.vfx.boom(p.clone().setY(14), 34);
      for (let k = 0; k < 3; k++) this.later(0.15 + k * 0.12, () => this.vfx.dustRing(p.clone().add(new THREE.Vector3((k - 1) * 18, 1, 4)), 10, 5));
      this.kick = Math.max(this.kick, 0.9);
      for (const a of this.actors.values()) if (a.id.startsWith('u')) this.react(a, 'joy', 2, Math.random() < 0.4 ? 'star' : undefined);
      this.react(this.actors.get('king'), 'fear', 2, 'sweat');
      this.later(0.6, () => this.fx?.say(quip('alive')));
    });
    on('kingDefied', () => {
      const king = this.actors.get('king');
      if (king) { this.vfx.star(king.pos.clone().add(new THREE.Vector3(0, 20, 2)), 20); this.react(king, 'fear', 2.5, 'sweat'); }
      this.later(0.5, () => this.fx?.say(quip('defied')));
    });
    on('enemyLeaked', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      if (!a) return;
      this.burst(a.pos.clone().add(new THREE.Vector3(0, 6, 0)), ['#2a2230', '#4a3a63', '#c94a3a'], 18, { speed: 22, grav: -6, size: 3 });
      this.removeActor(a);
      this.actors.delete(a.id);
    });
    on('unitFell', (e) => {
      const a = this.actors.get(`u${e.uid}`);
      if (!a) return;
      a.state.down = { t0: a.clock };
      if (a.bubble) { this.scene.remove(a.bubble); a.bubble.material.dispose(); a.bubble = undefined; }
      this.setXEyes(a, true);
      // friends nearby gasp
      for (const b of this.actors.values()) if (b !== a && b.id.startsWith('u') && Math.abs(b.pos.x - a.pos.x) < 60 && Math.random() < 0.6) this.react(b, 'fear', 1.2, Math.random() < 0.5 ? '!' : undefined);
      this.burst(a.pos.clone().add(new THREE.Vector3(0, 6, 0)), ['#8b8599', '#5a5470', '#e8dcc0'], 12, { speed: 22, grav: 60, size: 2 });
    });
    on('unitSummoned', (e) => { this.pendingPop.add(e.uid); this.pendingMood.set(e.uid, 'joy'); });
    on('unitMerged', (e) => {
      const a = this.actors.get(`u${e.uid}`);
      if (a) {
        this.burst(a.pos.clone().add(new THREE.Vector3(0, 8, 0)), ['#f2d45c', '#fff2b0', '#c9a227'], 26, { speed: 26, grav: 10, glow: false, size: 2.4 });
        this.growMoment(a);
      } else { this.pendingPop.add(e.uid); this.pendingMood.set(e.uid, 'grow'); }
    });
    on('unitPlaced', (e) => this.pendingPop.add(e.uid));
    // Emdirme: a violet swirl and a grow; Sınıf: a golden pillar
    for (const kind of ['unitAbsorbed', 'unitPromoted'] as const) on(kind, (e) => {
      const a = this.actors.get(`u${e.uid}`);
      if (!a) return;
      const promo = kind === 'unitPromoted';
      this.burst(a.pos.clone().add(new THREE.Vector3(0, 8, 0)), promo ? ['#f2d45c', '#fff2b0', '#ffffff'] : ['#b07cf0', '#c89cf0', '#e8dcc0'], promo ? 40 : 22, { speed: promo ? 30 : 20, grav: promo ? -20 : 10, glow: false, size: 2.4 });
      this.growMoment(a);
    });
    on('gateBroken', () => {
      const p = this.gateDoor.position.clone();
      const h = this.gateDoor.geometry.parameters.height, w = this.gateDoor.geometry.parameters.width;
      if (this.kit) {
        for (let i = 1; i <= 4; i++) {
          const piece = this.kit.piece(`gate_door_broken_${i}`);
          piece.scale.setScalar(KIT_SCALE);
          piece.position.set(p.x - w / 2 + (i - 0.5) * (w / 4), 0, p.z + 1);
          this.scene.add(piece);
          this.debris.throw(piece, new THREE.Vector3(-20 - Math.random() * 30, 24 + Math.random() * 20, 10 + Math.random() * 20), 2.6);
        }
      } else for (let i = 0; i < 8; i++) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(w / 4, h / 2.2, 1), toon('#7a4e2c'));
        plank.position.set(p.x - w / 2 + (i % 4 + 0.5) * (w / 4), (i < 4 ? 0.25 : 0.75) * h, p.z + 1);
        this.scene.add(plank);
        this.debris.throw(plank, new THREE.Vector3(-20 - Math.random() * 30, 20 + Math.random() * 20, 10 + Math.random() * 20), 2.6);
      }
      this.burst(p.clone().add(new THREE.Vector3(0, h / 2, 2)), ['#8a5a34', '#c9a477', '#3a2a2a'], 40, { speed: 40, grav: 60, size: 2.4 });
      this.chromaKick = 1;
      for (const b of this.actors.values()) if (b.id.startsWith('u') || b.id === 'king') this.react(b, 'fear', 1.8, Math.random() < 0.4 ? '!' : 'sweat');
    });
    on('lastStand', () => {
      this.standEnd = this.game.state.buff.untilTick;
      const king = this.actors.get('king');
      if (!king) return;
      const foot = king.pos.clone().setY(this.groundY + .3);
      if (comfort.flash >= 1) this.vfx.shock(foot.clone(), 54, .85);
      if (!this.low) this.vfx.dustRing(foot, 16, 9);
    });
    on('kingDamaged', () => {
      this.kingHurt = 1;
      const k = this.actors.get('king');
      if (k) { this.act(k, 'hurt'); this.react(k, 'fear', 1.2, k.bubble ? undefined : '!'); }
      this.react(this.actors.get('heir'), 'fear', 1.6, 'sweat');
    });
    on('dieThrown', (e) => {
      const k = this.actors.get('king');
      if (!k || !this.kingDie) return;
      const at = this.act(k, 'throw');
      this.react(k, null, 1.6, '?');
      const faces = game.state.die.map((f) => game.reg.symbol(f).sprite);
      this.later(at, () => this.kingDie!.throw(this.handPos(k, 2), this.altarTop?.clone() ?? this.at(380, GROUND_Y, 24), faces, e.face, 13));
    });
    on('auraPulse', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      if (a) this.ring(a.pos, '#b6ff6a', 60);
    });
    on('bossSummoned', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      if (a) { this.act(a, 'cast'); this.burst(a.pos.clone().add(new THREE.Vector3(0, 10, 0)), ['#c94a3a', '#f2d45c'], 24, { speed: 30, grav: 20, glow: false, size: 2.6 }); }
    });
    on('bossFrenzy', (e) => {
      const a = this.actors.get(`e${e.eid}`);
      if (a) {
        a.frenzy = true; this.chromaKick = 0.8; this.ring(a.pos, '#ff3b2f', 40);
        for (const b of this.actors.values()) if (b.id.startsWith('u') && Math.random() < 0.5) this.react(b, 'fear', 1.5, Math.random() < 0.5 ? 'sweat' : undefined);
      }
    });
    on('edictUsed', (e) => {
      const ed = game.reg.edict(e.edict);
      if (ed.effect.type === 'oil') {
        const p = this.gateDoor.position.clone();
        for (let k = 0; k < 4; k++) this.later(k * 0.06, () => this.burst(p.clone().add(new THREE.Vector3(-10 - k * 6, 30, 4)), ['#ff9a3a', '#ffcf6a', '#2a1a14'], 30, { speed: 30, grav: 120, glow: true, size: 3 }));
        this.chromaKick = 0.7;
      } else if (ed.effect.type === 'rally') {
        for (const a of this.actors.values()) if (a.id.startsWith('u')) { this.act(a, 'cheer'); this.react(a, 'joy', 1.6); this.burst(a.pos.clone().add(new THREE.Vector3(0, 10, 0)), ['#f2d45c', '#fff2b0'], 8, { speed: 18, grav: -10, glow: false, size: 2 }); }
      } else if (ed.effect.type === 'frost' || ed.effect.type === 'stun') {
        const cols = ed.effect.type === 'frost' ? ['#bfe6ff', '#ffffff', '#7fb4e0'] : ['#f2d45c', '#fff2b0'];
        for (const a of this.actors.values()) if (a.id.startsWith('e')) this.burst(a.pos.clone().add(new THREE.Vector3(0, 10, 0)), cols, 6, { speed: 14, grav: ed.effect.type === 'frost' ? 20 : -6, glow: true, size: 2 });
        if (ed.effect.type === 'stun') this.chromaKick = 0.4;
      } else if (ed.effect.type === 'warcry') {
        for (const a of this.actors.values()) if (a.id.startsWith('u')) { this.act(a, 'cheer'); this.react(a, 'joy', 1.2); }
      } else {
        this.burst(this.gateDoor.position.clone().add(new THREE.Vector3(0, 12, 3)), ['#f2d45c', '#c9a477', '#fff2b0'], 30, { speed: 20, grav: -8, glow: false, size: 2.2 });
      }
    });
    on('nightWon', () => {
      for (const a of this.actors.values()) if ((a.id.startsWith('u') || a.id === 'king' || a.id === 'heir') && !a.state.down) {
        startAction(a.state, 'cheer', a.clock + Math.random() * 0.3);
        this.react(a, 'joy', 2.6, Math.random() < 0.35 ? 'star' : undefined);
      }
    });
    on('gambled', (e) => this.later(0.6, () => this.react(this.actors.get('king'), e.won ? 'joy' : 'fear', 1.4, e.won ? 'star' : 'sweat')));
    on('streakBonus', (e) => { if (e.streak >= 3) this.later(1.2, () => this.react(this.actors.get('king'), 'joy', 1.2)); });
    on('stormStarted', () => { this.chromaKick = 0.5; this.react(this.actors.get('king'), 'joy', 1.5, 'star'); });
    on('symbolWon', (e) => { if (e.symbol === 'skull') this.react(this.actors.get('king'), 'fear', 1.2, 'sweat'); });
    on('runeFizzled', () => this.react(this.actors.get('king'), 'fear', 0.9, 'sweat'));
  }

  /** Start an action on the actor's own clock; returns seconds until it lands. */
  private act(a: Actor, kind: ActionKind, durScale = 1): number {
    startAction(a.state, kind, a.clock, durScale);
    return ACTION_DUR[kind] * durScale * IMPACT[kind];
  }

  /** A melee blow lands: smear, impact star, hit-stop on both, camera kick. */
  private impact(from: Actor, to: Actor, style: ActionKind) {
    if (!this.actors.has(to.id)) return;
    const hitAt = to.pos.clone().add(new THREE.Vector3(0, 7 * to.scale, 1.5));
    this.swingFx(from, style, hitAt);
    this.vfx.star(hitAt, 7 + 3 * from.scale);
    const heavy = from.heavy || style === 'slam' || style === 'chop';
    this.burst(hitAt, ['#ffc260','#fff4ba','#cc5728'], heavy ? 13 : 6,
      { direction: from.facing, speed: 52, life: .31, grav: 94, size: 1.6 });
    if (heavy) {
      this.vfx.puff(hitAt, 9, 'smoke', { life:.42, vel:new THREE.Vector3(12*from.facing,14,0) });
      this.vfx.shock(to.pos, 14*from.scale, .42);
    }
    from.stop = to.stop = heavy ? 0.11 : 0.065;
    this.kick = Math.max(this.kick, heavy ? 0.4 : 0.12);
    if (to.id.startsWith('e')) this.hitEnemy(to, from.facing); else this.hitUnit(to);
  }

  /** The weapon trail for an attack style, drawn in front of the attacker. */
  private swingFx(a: Actor, style: ActionKind, target: THREE.Vector3) {
    const tone = a.id.startsWith('e') ? 'blood' : 'light';
    const front = a.pos.clone().add(new THREE.Vector3(a.facing * 6 * a.scale, 7 * a.scale, 2));
    const mid = front.clone().lerp(target, 0.4);
    const size = 24 * a.scale;
    if (style === 'thrust' || style === 'stab') {
      this.vfx.streak(mid, a.facing, size * 0.9, tone);
      if (style === 'stab') this.later(0.14, () => this.vfx.streak(mid.clone().add(new THREE.Vector3(0, -2, 0)), a.facing, size * 0.8, tone));
    } else if (style === 'chop') this.vfx.slash(mid, a.facing, size * 1.1, tone, 'down');
    else if (style === 'slam') {
      this.vfx.slash(mid, a.facing, size * 1.2, tone, 'down');
      const ground = a.pos.clone().add(new THREE.Vector3(a.facing * 8 * a.scale, 0, 0));
      this.vfx.shock(ground, 10 * a.scale);
      this.burst(ground.clone().setY(1), ['#8a6e52', '#c9b8a0', '#5a4a3a'], 14, { speed: 30, grav: 80, size: 2 });
      this.vfx.dustRing(ground, 6 * a.scale / PUPPET, 4);
    } else if (style === 'bash' || style === 'ram') this.vfx.shock(a.pos.clone().add(new THREE.Vector3(a.facing * 6 * a.scale, 0, 0)), 5 * a.scale, 0.25);
    else this.vfx.slash(mid, a.facing, size, tone, 'h');
  }

  /** ✕ eyes over a puppet's face (knocked out or dying). */
  private setXEyes(a: Actor, on: boolean) {
    if (!a.head) return;
    if (!on) { if (a.xeyes) { a.head.remove(a.xeyes); disposeTree(a.xeyes); a.xeyes = undefined; } return; }
    if (a.xeyes) return;
    const g = new THREE.Group();
    const hp = a.rig.head!;
    const mat = new THREE.MeshBasicMaterial({ map: xEyeTex(), transparent: true, depthWrite: false });
    for (const [u, v] of a.rig.eyes ?? GLOW_EYES) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), mat);
      m.position.set((u - hp.px) * hp.w, (v - hp.py) * hp.h, 0.5);
      g.add(m);
    }
    a.head.add(g);
    a.xeyes = g;
  }

  /** Show an expression for a while; optionally a reaction bubble. */
  private react(a: Actor | undefined, mood: Mood | null, dur: number, bubble?: BubbleKind) {
    if (!a || a.state.down || !this.actors.has(a.id)) return;
    if (mood) { a.mood = mood; a.moodUntil = this.now + dur; }
    if (bubble) {
      if (a.bubble) { this.scene.remove(a.bubble); a.bubble.material.dispose(); }
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex(bubble), transparent: true, depthWrite: false, depthTest: false, fog: false }));
      sp.renderOrder = 20;
      sp.scale.set(0.01, 0.01, 1);
      this.scene.add(sp);
      a.bubble = sp; a.bubbleAt = this.now; a.bubbleUntil = this.now + Math.max(0.9, dur);
    }
  }

  /** The merge moment: the puppet swells, a sunburst spins behind it, then it settles. */
  /** Give a unit its Rütbe ring and crest; a rank that rose gets a flourish. */
  private setRank(a: Actor, rank: number) {
    if (a.rank === rank) return;
    const rose = a.rank !== undefined && rank > a.rank;
    a.rank = rank;
    for (const o of [a.rankRing, a.crest]) if (o) { this.scene.remove(o); disposeTree(o); }
    a.rankRing = undefined; a.crest = undefined;
    if (rank <= 0) return;
    a.rankRing = groundRing(ringTex(rank), 0.85);
    this.scene.add(a.rankRing);
    a.crest = new THREE.Sprite(new THREE.SpriteMaterial({ map: crestTex(rank), transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false }));
    a.crest.renderOrder = 5;
    this.scene.add(a.crest);
    a.crestAt = this.now;
    if (rose) {
      const r = RANKS[rank]!;
      this.burst(a.pos.clone().add(new THREE.Vector3(0, 10, 0)), [r.color, r.light, '#ffffff'], 26 + rank * 6, { speed: 26, grav: -10, glow: true, size: 2.4 });
      this.react(a, 'joy', 1.6, 'star');
      const sp = this.toScreen(a.pos.clone().add(new THREE.Vector3(0, 24 * a.scale, 0)));
      this.fx?.text(sp.x, sp.y, `${r.name}!`, r.light, 1.6, 0.15);
    }
  }

  private selRing?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private selHalo?: THREE.Sprite;

  /** Per frame: the rank ring and crest follow the unit; the picked unit glows; Emdirme targets get a violet ring. */
  private placeRankFx(a: Actor, sc: number, ui: WorldUi, sel: boolean) {
    const down = !!a.state.down || !a.root.visible;
    const t = this.now;
    if (a.rankRing) {
      const k = 15 * a.scale * (a.kind === 'humanoid' ? 1 : 1.6);
      a.rankRing.visible = !down;
      a.rankRing.position.set(a.pos.x, a.pos.y + 0.15, a.pos.z);
      a.rankRing.scale.set(k, k, 1);
      a.rankRing.rotation.z = t * (0.3 + (a.rank ?? 0) * 0.08);
      a.rankRing.material.opacity = 0.85 + 0.15 * comfort.flash * Math.sin(t * 2.5 + a.pos.x);
    }
    if (a.crest) {
      a.crest.visible = !down && !a.bubble && !this.cine;
      const anchor = a.head ?? a.body;
      anchor.getWorldPosition(this.tmpV);
      const age = t - (a.crestAt ?? -9);
      const pop = age < 0.35 ? 1 + Math.sin((age / 0.35) * Math.PI) * 0.6 : 1;
      const s = (12 + (a.rank ?? 0) * 0.8) * pop;
      a.crest.scale.set(s * 1.33, s, 1);
      a.crest.position.set(this.tmpV.x, this.tmpV.y + (a.head ? 28 : 25) * sc + Math.sin(t * 2 + a.pos.x) * 0.5, this.tmpV.z + 2);
    }
    // Emdirme: every other castle unit can take the selected one's power
    const pick = !!ui.absorbPick && ui.selected !== null && !sel && a.id.startsWith('u') && !down;
    if (pick && !a.pickRing) { a.pickRing = groundRing(ringTex('pick'), 0.9); this.scene.add(a.pickRing); }
    if (a.pickRing) {
      a.pickRing.visible = pick;
      if (pick) {
        const k = 19 * a.scale * (1 + 0.08 * Math.sin(t * 6 + a.pos.x));
        a.pickRing.position.set(a.pos.x, a.pos.y + 0.2, a.pos.z);
        a.pickRing.scale.set(k, k, 1);
        a.pickRing.rotation.z = -t * 1.2;
      }
    }
    if (!sel) return;
    if (!this.selRing) {
      this.selRing = groundRing(ringTex('sel'), 1);
      this.selHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDotCache(), color: new THREE.Color(2.2, 1.7, 0.6), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
      this.scene.add(this.selRing, this.selHalo);
    }
    this.selSeenAt = t;
    const k = 24 * a.scale * (1 + 0.1 * Math.sin(t * 7));
    this.selRing.visible = this.selHalo!.visible = !down;
    this.selRing.position.set(a.pos.x, a.pos.y + 0.25, a.pos.z);
    this.selRing.scale.set(k, k, 1);
    this.selRing.rotation.z = t * 2;
    a.body.getWorldPosition(this.tmpV);
    const h = 30 * a.scale * (1 + 0.12 * Math.sin(t * 5));
    this.selHalo!.position.set(this.tmpV.x, this.tmpV.y + 2 * sc, this.tmpV.z - 2);
    this.selHalo!.scale.set(h, h * 1.25, 1);
    this.selHalo!.material.opacity = 0.55 + 0.2 * Math.sin(t * 7);
  }
  private selSeenAt = -9;

  private growMoment(a: Actor) {
    a.growAt = this.now;
    const rays = new THREE.Sprite(new THREE.SpriteMaterial({ map: raysTex(), color: new THREE.Color(2.4, 1.8, 0.7), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    const at = a.pos.clone().add(new THREE.Vector3(0, 9 * a.scale, -1.5));
    rays.position.copy(at);
    this.scene.add(rays);
    this.rays.push({ sp: rays, t0: this.now, size: 46 * a.scale });
    this.ring(a.pos, '#f2d45c', 26);
    this.vfx.star(at.clone().add(new THREE.Vector3(0, 2, 3)), 16);
    this.react(a, 'joy', 2.2, 'star');
  }
  private rays: { sp: THREE.Sprite; t0: number; size: number }[] = [];
  private updateRays() {
    this.rays = this.rays.filter((r) => {
      const t = (this.now - r.t0) / 1.1;
      if (t >= 1) { this.scene.remove(r.sp); r.sp.material.dispose(); return false; }
      const s = r.size * (t < 0.2 ? easeBack(t / 0.2) : 1 + 0.15 * t);
      r.sp.scale.set(s, s, 1);
      r.sp.material.rotation = this.now * 1.4;
      r.sp.material.opacity = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
      return true;
    });
  }

  private tmpV = new THREE.Vector3();
  private pendingPop = new Set<number>();
  private pendingMood = new Map<number, Mood | 'grow'>();
  private timers: { at: number; f: () => void }[] = [];
  private later(sec: number, f: () => void) { this.timers.push({ at: this.now + sec, f }); }

  // ---------- actors ----------

  private makeActor(id: string, key: string, facing: 1 | -1, heavy: boolean): Actor {
    const rig = rigFor(key);
    const root = new THREE.Group();
    root.rotation.x = -PITCH * 0.85; // lean back to face the camera, like paper cut-outs on a diorama
    const pivot = new THREE.Group();
    root.add(pivot);
    const kind: RigKind = rig.machine ?? 'humanoid';
    const mk = (p: PartTex | undefined, z: number) => { if (!p) return undefined; const m = partMesh(p); m.position.z = z; pivot.add(m); return m; };
    const back = mk(rig.back, -0.6);
    const footL = mk(rig.foot, -0.3)!;
    const body = mk(rig.body, 0)!;
    const footR = mk(rig.foot, 0.15)!;
    const head = mk(rig.head, 0.3);
    const blink = mk(rig.blink, 0.31);
    let moodHeads: Actor['moodHeads'];
    if (rig.moods) {
      moodHeads = {};
      for (const m of MOODS) { const h = mk(rig.moods[m], 0.32); if (h) { h.visible = false; moodHeads[m] = h; } }
    }
    const weapon = mk(rig.weapon, kind === 'catapult' ? 0.2 : 0.5);
    const off = mk(rig.off, 0.7);
    if (blink) blink.visible = false;
    let glow: THREE.Group | undefined;
    if (rig.glow && head) {
      glow = new THREE.Group();
      const g = new THREE.SpriteMaterial({ map: softDotCache(), color: new THREE.Color(rig.glow).multiplyScalar(3), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      for (const [u, v] of rig.eyes ?? GLOW_EYES) {
        const sp = new THREE.Sprite(g);
        const hp = rig.head!;
        sp.position.set((u - hp.px) * hp.w, (v - hp.py) * hp.h, 0.4);
        sp.scale.set(2.2, 2.2, 1);
        glow.add(sp);
      }
      head.add(glow);
    }
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTexCache(), transparent: true, depthWrite: false, fog: true }));
    shadow.rotation.x = -Math.PI / 2;
    this.scene.add(shadow);
    this.scene.add(root);
    const a: Actor = {
      id, rig, kind, root, pivot, head, blink, body, weapon, off, back, footL, footR, glow, shadow,
      state: { seed: (hash(id) % 1000) / 1000, walking: false, speed: 10, gait: GAIT[key] ?? (kind === 'humanoid' ? 'hop' : 'roll'), stride: (hash(id) % 100) / 10, walkAmt: 0 },
      facing, scale: rig.scale * PUPPET, lastX: NaN, seen: true, heavy, pos: new THREE.Vector3(), frenzy: false, clock: this.now, stop: 0, dispX: NaN, spd: 0, lastMoveAt: -9,
      moodHeads, moodUntil: 0, bubbleAt: 0, bubbleUntil: 0, growAt: -9,
    };
    return a;
  }

  private removeActor(a: Actor) {
    if (a.bubble) { this.scene.remove(a.bubble); a.bubble.material.dispose(); a.bubble = undefined; }
    this.scene.remove(a.root);
    this.scene.remove(a.shadow);
    disposeTree(a.root);
    disposeTree(a.shadow);
    for (const o of [a.rankRing, a.crest, a.pickRing]) if (o) { this.scene.remove(o); disposeTree(o); }
  }

  /** Death: the puppet comes apart and its pieces tumble (rapier), a soul wisp rises. */
  private killActor(a: Actor, dir: number, boss: boolean) {
    this.setXEyes(a, true);
    this.vfx.splat(a.pos.clone(), (boss ? 26 : 12) * a.scale);
    this.vfx.shock(a.pos.clone(), (boss ? 14 : 6) * a.scale, 0.3);
    this.vfx.star(a.pos.clone().add(new THREE.Vector3(0, 7 * a.scale, 2)), (boss ? 26 : 13) * a.scale);
    this.vfx.dustRing(a.pos.clone(), (boss ? 12 : 6) * a.scale / PUPPET, boss ? 7 : 4);
    this.vfx.puff(a.pos.clone().add(new THREE.Vector3(0, 10 * a.scale / PUPPET, 2)), (boss ? 20 : 9) * a.scale / PUPPET, 'ghost', { vel: new THREE.Vector3(0, 16, 0), life: 0.9, delay: 0.1 });
    this.kick = Math.max(this.kick, boss ? 1 : 0.18);
    if (a.head) { a.head.visible = true; if (a.moodHeads) for (const m of MOODS) if (a.moodHeads[m]) a.moodHeads[m]!.visible = false; }
    if (a.bubble) { this.scene.remove(a.bubble); a.bubble.material.dispose(); a.bubble = undefined; }
    const parts = [a.head, a.body, a.weapon, a.off, a.back].filter(Boolean) as THREE.Mesh[];
    a.root.updateMatrixWorld(true);
    for (const m of parts) {
      const wp = new THREE.Vector3(); const wq = new THREE.Quaternion(); const ws = new THREE.Vector3();
      m.matrixWorld.decompose(wp, wq, ws);
      a.pivot.remove(m);
      m.position.copy(wp); m.quaternion.copy(wq); m.scale.copy(ws);
      (m.material as THREE.ShaderMaterial).uniforms.flash!.value = comfort.flash * 0.6;
      this.scene.add(m);
      const k = boss ? 1.6 : 1;
      this.debris.throw(m, new THREE.Vector3((-25 - Math.random() * 35) * dir * k, (30 + Math.random() * 30) * k, (Math.random() - 0.3) * 40), boss ? 3.2 : 2.2);
    }
    const p = a.pos.clone().add(new THREE.Vector3(0, 7 * a.scale, 0));
    this.burst(p, boss ? ['#f2d45c', '#c94a3a', '#fff2b0'] : ['#c94a3a', '#8e2b2b', '#2a1a1a'], boss ? 60 : 16, { speed: boss ? 50 : 30, grav: 70, size: boss ? 3 : 2.2 });
    // soul wisp
    this.burst(p, ['#c9b8ff', '#9fd8ff'], boss ? 24 : 6, { speed: 4, grav: -26, glow: true, size: 3.2, life: 1.4, drag: 1.5 });
    this.burst(p, ['#f2d45c'], boss ? 16 : 4, { speed: 18, grav: 40, glow: false, size: 1.6 }); // coins
    if (boss) this.chromaKick = 1;
    this.removeActor(a);
    this.actors.delete(a.id);
  }

  private hitEnemy(a: Actor, dir: number) {
    if (!this.actors.has(a.id)) return;
    this.act(a, 'hurt');
    this.burst(a.pos.clone().add(new THREE.Vector3(1 * dir, 7 * a.scale, 1)), ['#fff2dc', '#c94a3a'], 5, { speed: 26, grav: 50, size: 1.6 });
  }

  private hitUnit(a: Actor) {
    if (!this.actors.has(a.id)) return;
    this.act(a, 'hurt');
    this.react(a, 'fear', 0.7, !a.bubble && Math.random() < 0.15 ? '!' : undefined);
    this.burst(a.pos.clone().add(new THREE.Vector3(0, 7, 1)), ['#fff2dc', '#8b8599'], 4, { speed: 22, grav: 50, size: 1.5 });
  }

  private handPos(a: Actor, up = 0): THREE.Vector3 {
    return a.pos.clone().add(new THREE.Vector3(a.rig.hand[0] * a.facing * a.scale, (a.rig.hand[1] + up) * a.scale, 1));
  }

  private shoot(kind: 'arrow' | 'bolt' | 'boulder' | 'flask', from: THREE.Vector3, to: THREE.Vector3, dur: number, arc: number, land?: () => void) {
    let mesh: THREE.Object3D;
    if (kind === 'boulder') {
      mesh = inked(new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 0), toon('#8f8aa3')), 0.4);
    } else if (kind === 'flask') {
      mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(rigFor('unit.alchemist').weapon!.canvas), depthWrite: false }));
      mesh.scale.set(4, 5.5, 1);
    } else {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.4), new THREE.MeshBasicMaterial({ map: arrowTexCache(kind === 'bolt'), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      mesh = m;
    }
    mesh.position.copy(from);
    this.scene.add(mesh);
    this.projectiles.push({ mesh, from: from.clone(), to: to.clone(), t: 0, dur, arc, spin: kind === 'boulder' || kind === 'flask' ? 10 : 0, orient: kind === 'arrow' || kind === 'bolt', land });
  }

  private ring(center: THREE.Vector3, color: string, radius: number) {
    const n = 36;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      this.particles.push({
        p: center.clone().add(new THREE.Vector3(0, 1, 0)), v: new THREE.Vector3(Math.cos(ang) * radius, 2, Math.sin(ang) * radius * 0.6),
        color: new THREE.Color(color), size: 3, age: 0, life: 0.7, drag: 2.2, grav: 0, glow: true,
      });
    }
  }

  /** A foot plants (stride crosses a half cycle): kick up a little dust. Heavy feet always, light ones now and then. */
  private footfall(a: Actor, prev: number) {
    const gait = a.state.gait ?? 'hop';
    if (gait === 'glide' || Math.floor(prev / Math.PI) === Math.floor((a.state.stride ?? 0) / Math.PI)) return;
    const heavy = gait === 'trudge' || gait === 'roll' || a.scale > PUPPET * 1.3;
    if (!heavy && Math.random() > (gait === 'scurry' ? 0.3 : 0.18)) return;
    if (a.heavy) {
      this.vfx.shock(a.pos, 10*a.scale, .4);
      this.vfx.dustRing(a.pos, 5*a.scale, this.low ? 2 : 5);
    }
    const s = (heavy ? 9 : 4.5) * Math.max(0.8, a.scale / PUPPET);
    this.vfx.puff(a.pos.clone().add(new THREE.Vector3(-a.facing * 3 * a.scale / PUPPET, s * 0.3, 1)), s, 'dust', { vel: new THREE.Vector3(-a.facing * 8, 4, 0), life: 0.4 });
  }

  burst(at: THREE.Vector3, colors: string[], n: number, o: { direction?: number; speed?: number; grav?: number; glow?: boolean; size?: number; life?: number; drag?: number } = {}) {
    n = Math.min(this.low ? Math.ceil(n*.42) : n, this.low ? 32 : 110);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.1, Math.random() - 0.5).normalize().multiplyScalar((o.speed ?? 20) * (0.4 + Math.random() * 0.8));
      if (o.direction) v.x = o.direction * (Math.abs(v.x)+12);
      this.particles.push({ p: at.clone(), v, color: new THREE.Color(colors[i % colors.length]!), size: (o.size ?? 2) * (0.6 + Math.random() * 0.7), age: 0, life: (o.life ?? 0.7) * (0.6 + Math.random() * 0.7), drag: o.drag ?? 0.6, grav: o.grav ?? 50, glow: !!o.glow });
    }
    if (this.particles.length > MAX_PARTICLES) this.particles.splice(0, this.particles.length - MAX_PARTICLES);
  }

  // ---------- per-frame ----------

  /** Low quality: no sun shadows, no bloom, 1× canvas. */
  low = false;
  setQuality(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.vfx.low = low;
    this.debris.low = low;
    this.renderer.shadowMap.enabled = !low;
    this.sun.castShadow = !low;
    this.optics.enabled = !low;
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (m) for (const mt of Array.isArray(m) ? m : [m]) mt.needsUpdate = true;
    });
    if (this.lastSize) this.resize(...this.lastSize);
  }
  private lastSize?: [number, number, number];

  resize(cssW: number, cssH: number, dpr: number) {
    this.lastSize = [cssW, cssH, dpr];
    if (this.low) dpr = 1;
    this.renderer.setPixelRatio(Math.min(dpr, 2));
    this.renderer.setSize(cssW, cssH, false);
    this.composer.setSize(cssW, cssH, false);
    this.emitters.setSize(Math.max(1,this.renderer.domElement.width >> 1), Math.max(1,this.renderer.domElement.height >> 1));
    this.grunge.uniforms.get('aspect')!.value = cssW / Math.max(1, cssH);
    this.pMat.uniforms.scale!.value = (cssH * Math.min(dpr, 2)) / SCENE_H / 3.2;
    this.pGlowMat.uniforms.scale!.value = this.pMat.uniforms.scale!.value;
  }

  render(dt: number, ui: WorldUi) {
    if (!this.game) return;
    this.now += dt;
    const g = this.game;
    const s = g.state;
    // timers
    if (this.timers.length) {
      const due = this.timers.filter((t) => t.at <= this.now);
      this.timers = this.timers.filter((t) => t.at > this.now);
      due.forEach((t) => t.f());
    }

    this.syncActors(dt);
    this.updateFort(dt);
    this.updateCamp(dt);
    this.updateChest(dt);
    this.updateVillage();
    this.updateLordWheel(dt);
    this.animateActors(dt, ui);
    if (this.selRing && this.selSeenAt !== this.now) { this.selRing.visible = false; this.selHalo!.visible = false; }
    this.updateProjectiles(dt);
    this.kingDie?.update(dt);
    this.updateRays();
    this.updateGrowth();
    this.debris.step(dt, this.scene);
    this.updateEnvironment(dt, s.phase === 'night');
    this.shadowTimer -= dt;
    if (this.shadowTimer <= 0) { this.shadowTimer = 0.5; this.renderer.shadowMap.needsUpdate = true; }
    this.updateParticles(dt);
    this.vfx.update(dt, s.phase !== 'night');

    // camera: gentle breathing drift + shake
    this.kick = Math.max(0, this.kick - dt * 3.5);
    const shake = ((this.fx?.shake ?? 0) + this.kick * 0.6) * comfort.shake;
    // Hücum: the camera slides left so the enemy fort sits in frame instead of under the HUD
    const panTo = s.assault || this.fortFall >= 0 ? FORT_PAN : 0;
    this.pan += (panTo - this.pan) * (1 - Math.exp(-dt * 2.2));
    this.camera.position.set(
      this.camBase.x + this.pan + Math.sin(this.now * 0.21) * 1.2 + (shake > 0 ? (Math.random() - 0.5) * shake * 6 : 0),
      this.camBase.y + Math.sin(this.now * 0.17) * 0.6 + (shake > 0 ? (Math.random() - 0.5) * shake * 4 : 0),
      this.camBase.z,
    );
    this.camera.lookAt(this.camTarget.x + this.pan + Math.sin(this.now * 0.21) * 1.2, this.camTarget.y, this.camTarget.z);
    if (this.cine) {
      const c = this.cine;
      const jx = shake > 0 ? (Math.random() - 0.5) * shake * 4 : 0, jy = shake > 0 ? (Math.random() - 0.5) * shake * 3 : 0;
      this.camera.position.set(c.pos[0] + jx, c.pos[1] + jy, c.pos[2]);
      this.camera.fov = c.fov ?? this.baseCam!.fov;
      this.camera.aspect = c.aspect ?? ASPECT;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(c.look[0], c.look[1], c.look[2]);
      this.zoomApplied = -1; // re-apply the game zoom once the trailer camera lets go
    } else {
      if (this.camera.aspect !== ASPECT) { this.camera.aspect = ASPECT; this.camera.updateProjectionMatrix(); this.zoomApplied = -1; }
      this.applyZoom();
    }
    this.chromaKick = Math.max(0, this.chromaKick - dt * 2.5);
    this.chroma.offset.set(0.004 * comfort.shake * this.chromaKick, 0.002 * comfort.shake * this.chromaKick);
    this.mood += (this.moodTarget - this.mood) * Math.min(1, dt * 7);
    this.hue.saturation = 0.065 - 1.0 * this.mood;
    this.bc.brightness = -0.28 * this.mood - 0.9 * this.travel * this.travel;
    this.bc.contrast = 0.035 - 0.025 * this.mood;
    this.composer.render(dt);
  }

  /** Final act: the Lord's giant reel looms behind the battlefield, wrapped in his unbroken chains. */
  private lordWheel?: { group: THREE.Group; wheel: THREE.Group; links: THREE.Mesh[]; shown: number };
  private updateLordWheel(dt: number) {
    const chains = this.game.state.lordChains;
    if (chains === undefined && !this.lordWheel) return;
    if (!this.lordWheel) {
      const group = new THREE.Group();
      const wheel = new THREE.Group();
      const c0 = this.at(toScreenX(60), GROUND_Y - 62, -60);
      const c1 = this.at(toScreenX(60) + 42, GROUND_Y - 62, -60);
      const R = c0.distanceTo(c1);
      const gold = new THREE.MeshStandardMaterial({ color: '#8a6a2a', metalness: 0.6, roughness: 0.45, emissive: new THREE.Color('#3a2408') });
      const dark = new THREE.MeshStandardMaterial({ color: '#2a2030', metalness: 0.3, roughness: 0.7, emissive: new THREE.Color('#1a0a24') });
      const steel = new THREE.MeshStandardMaterial({ color: '#9a96a8', metalness: 0.8, roughness: 0.35, emissive: new THREE.Color('#2a2638') });
      const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.9, 0.6) });
      wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R, R * 0.07, 8, 48), gold));
      wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R * 0.35, R * 0.06, 8, 24), gold));
      for (let i = 0; i < 12; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(R * 0.05, R * 0.66, R * 0.05), dark);
        const a = (i / 12) * Math.PI * 2;
        spoke.position.set(Math.cos(a) * R * 0.67, Math.sin(a) * R * 0.67, 0);
        spoke.rotation.z = a - Math.PI / 2;
        wheel.add(spoke);
        const pip = new THREE.Mesh(new THREE.SphereGeometry(R * 0.05, 8, 6), glow);
        pip.position.set(Math.cos(a) * R, Math.sin(a) * R, R * 0.06);
        wheel.add(pip);
      }
      const eye = new THREE.Mesh(new THREE.SphereGeometry(R * 0.16, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.5, 0.7) }));
      wheel.add(eye);
      group.add(wheel);
      // the chains: one dark link loop per unbroken chain, slung across the wheel
      const links: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(R * 0.95, R * 0.045, 6, 40, Math.PI * 0.9), steel);
        link.rotation.z = (i / 5) * Math.PI * 2;
        link.rotation.x = 0.35;
        link.position.z = R * 0.12;
        group.add(link);
        links.push(link);
      }
      group.position.copy(c0);
      group.scale.setScalar(0.01);
      this.scene.add(group);
      this.lordWheel = { group, wheel, links, shown: 0 };
    }
    const lw = this.lordWheel;
    const want = chains === undefined ? 0 : 1;
    lw.shown += (want - lw.shown) * (1 - Math.exp(-dt * 1.5));
    lw.group.visible = lw.shown > 0.02;
    lw.group.scale.setScalar(Math.max(0.01, lw.shown));
    const night = this.game.state.phase === 'night';
    lw.wheel.rotation.z -= dt * (night ? 0.9 : 0.25);
    lw.links.forEach((l, i) => {
      const keep = i < (chains ?? 0);
      const k = keep ? 1 : Math.max(0, l.scale.x - dt * 2);
      l.scale.setScalar(k);
      l.visible = k > 0.02;
      if (!keep && k > 0) l.position.y -= dt * 40;
    });
  }

  /** Finds a tower's roof floor: the middle third of its footprint, a little behind the front merlons, height by a ray cast down. */
  private deckOf(tower: THREE.Object3D) {
    tower.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(tower);
    const w = box.max.x - box.min.x, d = box.max.z - box.min.z;
    const x0 = box.min.x + w * 0.16, x1 = box.max.x - w * 0.18;
    const z = box.max.z - d * 0.34;
    this.ray.set(new THREE.Vector3((x0 + x1) / 2, box.max.y + 50, z), new THREE.Vector3(0, -1, 0));
    const hit = this.ray.intersectObject(tower, true)[0];
    if (!hit) return null;
    return { x0, x1, y: hit.point.y, z };
  }

  private syncActors(dt: number) {
    const g = this.game;
    const s = g.state;
    for (const a of this.actors.values()) a.seen = false;
    // defenders in zones (bench units live in the 2D panel)
    for (const z of ZONES) {
      const rects = slotRects(z, g.balance, g.slotCapacity(z));
      const units = s.units.filter((u) => u.slot === z).sort((a, b) => a.uid - b.uid);
      units.forEach((u: UnitInstance, i) => {
        const r = rects[i];
        if (!r) return;
        const id = `u${u.uid}`;
        let a = this.actors.get(id);
        const key = unitLook(g.reg.unit(u.def).sprite, u.combo);
        if (a && a.rig.key !== key) { this.removeActor(a); this.actors.delete(id); a = undefined; }
        if (!a) {
          a = this.makeActor(id, key, -1, false);
          this.actors.set(id, a);
          this.act(a, 'pop');
        }
        if (this.pendingPop.delete(u.uid)) {
          this.act(a, 'pop');
          const m = this.pendingMood.get(u.uid);
          this.pendingMood.delete(u.uid);
          if (m === 'grow') this.later(0.25, () => this.growMoment(a)); else if (m) this.react(a, m, 1.2);
        }
        a.seen = true;
        a.scale = a.rig.scale * PUPPET * (1 + 0.08 * (u.tier - 1));
        this.setRank(a, rankOf(u));
        if (s.assault && u.x !== undefined) {
          // Hücum: the army marches down the road toward the fort
          const tx = toScreenX(u.x);
          const prev = a.dispX;
          if (!Number.isFinite(a.dispX)) a.dispX = this.at(r.x + r.w / 2, GROUND_Y, 0).x;
          a.dispX += (this.at(tx, GROUND_Y, 0).x - a.dispX) * (1 - Math.exp(-dt * 10));
          const moving = Number.isFinite(prev) && Math.abs(a.dispX - prev) > dt * 2;
          a.pos.set(a.dispX, 0, laneZ(marchZ(s, u)));
          a.state.walkAmt = (a.state.walkAmt ?? 0) + ((moving ? 1 : 0) - (a.state.walkAmt ?? 0)) * (1 - Math.exp(-dt * 9));
          const st0 = a.state.stride ?? 0;
          a.state.stride = st0 + dt * Math.PI * CADENCE[a.state.gait ?? 'hop'] * (moving ? 1 : 0.4);
          if (moving) this.footfall(a, st0);
          a.state.walking = moving;
          a.state.speed = 12;
        } else if (z === 'tower' && this.towerDeck) {
          // stand on the keep tower's roof: under the slot on screen, kept on the roof floor
          a.dispX = NaN;
          const d = this.towerDeck;
          const p = this.atHeight(r.x + r.w / 2, r.y + r.h, d.y);
          a.pos.set(THREE.MathUtils.clamp(p.x, d.x0, d.x1), d.y, THREE.MathUtils.clamp(p.z, d.z - 12, d.z + 6) + (i % 2 ? -2.5 : 2.5));
        } else {
          a.dispX = NaN;
          a.pos.copy(this.at(r.x + r.w / 2, r.y + r.h, ZONE_Z[z] + (i % 2 ? -2.5 : 2.5)));
        }
        if (u.alive && a.state.down) { a.state.down = undefined; this.setXEyes(a, false); }
        if (!u.alive && !a.state.down) { a.state.down = { t0: a.clock - 1 }; this.setXEyes(a, true); }
        a.stunned = u.stunUntil !== undefined && s.tick < u.stunUntil;
        a.poisoned = !!u.poison && s.tick < u.poison.until;
        if (!s.assault) a.state.walking = false;
      });
    }
    // raiders
    for (const e of s.enemies) {
      const id = `e${e.eid}`;
      const def = g.reg.enemy(e.def);
      let a = this.actors.get(id);
      if (!a) {
        a = this.makeActor(id, def.sprite, 1, !!def.boss || e.def === 'brute');
        // the Lord of the Reel towers over everything on the field
        if (e.def === 'reel_lord') a.scale *= 1.7;
        this.actors.set(id, a);
        this.act(a, 'pop');
      }
      a.seen = true;
      const spr = spriteCanvas(def.sprite);
      const sc = def.boss ? 2 : 1;
      const sx = toScreenX(e.x) - (spr.width * sc) / 2;
      const lane = laneZ(e.z);
      const tick = s.tick;
      a.lift = def.fly ? 16 : 0;
      a.fade = def.phantom ? 0.45 : 1;
      if (a.under && !e.under) this.burst(this.at(a.dispX, GROUND_Y, lane).setY(1), ['#6a4a30', '#8a6a48', '#3b2a20'], 16, { speed: 24, grav: 70, size: 2.4 });
      a.under = !!e.under;
      a.stunned = e.stunUntil !== undefined && tick < e.stunUntil;
      a.slowed = e.slowUntil !== undefined && tick < e.slowUntil;
      // the sim moves in whole ticks; glide the puppet between them so it never stutters
      const prev = a.dispX;
      if (!Number.isFinite(a.dispX) || Math.abs(sx - a.dispX) > 40) a.dispX = sx;
      else a.dispX += (sx - a.dispX) * (1 - Math.exp(-dt * 14));
      const v = Number.isFinite(prev) && dt > 0 ? Math.abs(a.dispX - prev) / dt : 0;
      a.spd += (v - a.spd) * (1 - Math.exp(-dt * 6));
      if (Number.isFinite(a.lastX) && Math.abs(e.x - a.lastX) > 1e-4) a.lastMoveAt = this.now;
      a.lastX = e.x;
      const lz = Number.isFinite(a.dispZ) ? a.dispZ! + (lane - a.dispZ!) * (1 - Math.exp(-dt * 6)) : lane;
      a.dispZ = lz;
      a.pos.copy(this.at(a.dispX, GROUND_Y, lz));
      a.pos.y = 0;
      const walking = this.now - a.lastMoveAt < 0.25 && a.spd > 0.6;
      a.state.walking = walking;
      a.state.walkAmt = (a.state.walkAmt ?? 0) + ((walking ? 1 : 0) - (a.state.walkAmt ?? 0)) * (1 - Math.exp(-dt * 9));
      a.state.speed = a.spd;
      // footsteps follow distance travelled, not wall time: no foot sliding, no phase jumps
      const gait = a.state.gait ?? 'hop';
      const st0 = a.state.stride ?? 0;
      a.state.stride = st0 + dt * Math.PI * CADENCE[gait] * Math.min(2.6, Math.max(0.6, a.spd / 22)) * (walking ? 1 : 0.4);
      if (walking) this.footfall(a, st0);
      if (e.frenzy) a.frenzy = true;
    }
    // the ruler stands before the keep all day and night
    let king = this.actors.get('king');
    if (king && king.rig.key !== this.rulerKey) { this.removeActor(king); this.actors.delete('king'); king = undefined; }
    if (!king) {
      king = this.makeActor('king', this.rulerKey, -1, false);
      this.actors.set('king', king);
      this.act(king, 'pop');
    }
    king.seen = true;
    king.scale = king.rig.scale * PUPPET * 1.45;
    if (s.assault) {
      // the king marches at the front: he came here to die, and he will be disappointed
      const xs = s.units.filter((u) => u.alive && u.x !== undefined).map((u) => u.x!);
      const front = xs.length ? Math.min(...xs) : 176;
      // he holds the ground he has won: when the front line falls he waits there for the army
      this.kingMarch = Math.min(this.kingMarch, front);
      const tx = this.at(toScreenX(this.kingMarch + 4), GROUND_Y, 0).x;
      const prevK = king.pos.x;
      king.pos.set(king.pos.x + (tx - king.pos.x) * (1 - Math.exp(-dt * 3)), 0, ENEMY_Z + 9);
      const mv = Math.abs(king.pos.x - prevK) > dt * 2;
      king.state.walking = mv;
      king.state.walkAmt = (king.state.walkAmt ?? 0) + ((mv ? 1 : 0) - (king.state.walkAmt ?? 0)) * (1 - Math.exp(-dt * 9));
      const ks0 = king.state.stride ?? 0;
      king.state.stride = ks0 + dt * Math.PI * CADENCE[king.state.gait ?? 'trudge'] * (mv ? 1 : 0.4);
      if (mv) this.footfall(king, ks0);
    } else {
      this.kingMarch = Infinity;
      king.pos.copy(this.at(446, GROUND_Y, 4));
      king.state.walking = false;
    }
    // the heir: the next ruler, a child at the king's side; the die passes to them
    let heir = this.actors.get('heir');
    if (heir && heir.rig.key !== this.heirKey) { this.removeActor(heir); this.actors.delete('heir'); heir = undefined; }
    if (!heir) {
      heir = this.makeActor('heir', this.heirKey, -1, false);
      this.actors.set('heir', heir);
      this.act(heir, 'pop');
    }
    heir.seen = true;
    heir.scale = heir.rig.scale * PUPPET * 0.85;
    heir.pos.copy(this.at(470, GROUND_Y, -4));
    heir.state.walking = false;
    for (const a of [...this.actors.values()]) {
      if (!a.seen) {
        // sold / benched / merged away: a little puff, no corpse
        this.burst(a.pos.clone().add(new THREE.Vector3(0, 6, 0)), ['#e8dcc0', '#8b8599'], 8, { speed: 14, grav: -4, size: 2.6, life: 0.5 });
        this.vfx.puff(a.pos.clone().add(new THREE.Vector3(0, 7, 2)), 13, 'smoke', { life: 0.45 });
        this.removeActor(a);
        this.actors.delete(a.id);
      }
    }
  }

  private animateActors(dt: number, ui: WorldUi) {
    const night = this.nightK;
    const day = new THREE.Color(1, 0.97, 0.93), dark = new THREE.Color(0.62, 0.66, 0.95);
    for (const a of this.actors.values()) {
      if (a.stop > 0) a.stop -= dt; else a.clock += dt;
      const p = pose(a.state, a.clock, a.kind, a.heavy);
      const sc = a.scale * p.grow * growPulse(this.now - a.growAt);
      const fly = a.lift ? a.lift + Math.sin(a.clock * 5 + a.pos.x) * 1.6 : 0;
      a.root.position.set(a.pos.x, a.pos.y + fly, a.pos.z);
      a.root.visible = !a.under;
      if (a.stunned && Math.random() < dt * 4) this.vfx.star(a.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 15 * a.scale + fly, 2)), 4);
      if (a.under && Math.random() < dt * 6) this.burst(a.pos.clone().setY(0.5), ['#6a4a30', '#8a6a48'], 2, { speed: 8, grav: 40, size: 1.8, life: 0.5 });
      a.pivot.position.set(p.x * a.facing * a.scale, p.y * a.scale, 0);
      a.pivot.rotation.z = -p.rot * a.facing;
      a.pivot.scale.set(sc * p.sx * a.facing, sc * p.sy, sc);
      const r = a.rig;
      if (a.kind === 'humanoid') {
        a.body.position.set(0, 0.6, 0);
        if (a.head) { a.head.position.set(r.neck[0] + p.headX, r.neck[1] + p.headY, 0.3); a.head.rotation.z = p.headRot; }
        const moodOn = a.mood && this.now < a.moodUntil && !a.state.down ? a.moodHeads?.[a.mood] : undefined;
        if (a.head) a.head.scale.setScalar(HEAD_BIG);
        if (a.blink) { a.blink.position.copy(a.head!.position); a.blink.rotation.z = p.headRot; a.blink.scale.setScalar(HEAD_BIG); a.blink.visible = p.blink && !moodOn; a.head!.visible = !p.blink && !moodOn; }
        if (a.moodHeads) for (const m of MOODS) {
          const h = a.moodHeads[m];
          if (!h) continue;
          h.visible = h === moodOn;
          if (h.visible) { h.position.copy(a.head!.position); h.rotation.z = p.headRot; h.scale.setScalar(HEAD_BIG); }
        }
        if (a.weapon) { a.weapon.position.set(r.hand[0] + p.weaponX, r.hand[1] + p.weaponY, 0.5); a.weapon.rotation.z = -p.weaponRot - (r.key === 'unit.bannerman' ? 0 : 0.25); }
        if (a.off) { a.off.position.set(3.4 + p.offX, 5.2, 0.7); a.off.rotation.z = p.offRot; }
        if (a.back) { a.back.position.set(-0.5, 8.6, -0.6); a.back.rotation.z = p.backRot; }
        a.footL.position.set(p.footL[0], p.footL[1], -0.3); a.footL.rotation.z = p.footL[2];
        a.footR.position.set(p.footR[0], p.footR[1], 0.15); a.footR.rotation.z = p.footR[2];
      } else {
        a.body.position.set(0, 0.4, 0);
        a.footL.position.set(p.footL[0], p.footL[1], 0.4); a.footL.rotation.z = p.footL[2];
        a.footR.position.set(p.footR[0], p.footR[1], 0.4); a.footR.rotation.z = p.footR[2];
        if (a.weapon) { a.weapon.position.set(r.hand[0], r.hand[1], 0.2); a.weapon.rotation.z = -p.weaponRot; }
      }
      // tint: night blue, with warm torchlight near the castle; frenzy pulses red
      const tint = day.clone().lerp(dark, night);
      if (night > 0) {
        const warm = THREE.MathUtils.clamp(1 - Math.abs(a.pos.x - 330) / 120, 0, 1) * night * 0.5;
        tint.r += warm * 0.5; tint.g += warm * 0.25;
      }
      if (a.id === 'king' || a.id.startsWith('u')) {
        tint.lerp(this.rallyGold, this.standLight * (a.id === 'king' ? .85 : .58));
      }
      if (a.frenzy) tint.lerp(new THREE.Color(1.4, 0.4, 0.35), 0.35 + 0.25 * comfort.flash * Math.sin(this.now * 12));
      if (a.slowed) tint.lerp(new THREE.Color(0.55, 0.8, 1.3), 0.4);
      if (a.poisoned) tint.lerp(new THREE.Color(0.6, 1.25, 0.45), 0.3 + 0.15 * Math.sin(this.now * 6));
      if (a.stunned) tint.lerp(new THREE.Color(1.2, 1.15, 0.7), 0.25);
      const alpha = p.alpha * (a.fade ?? 1) * (a.fade !== undefined && a.fade < 1 ? 0.85 + 0.15 * Math.sin(this.now * 3 + a.pos.x) : 1);
      const sel = ui.selected !== null && a.id === `u${ui.selected}`;
      if (sel) tint.multiplyScalar(1.35 + 0.2 * Math.sin(this.now * 7));
      this.placeRankFx(a, sc, ui, sel);
      a.pivot.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
        if (m?.uniforms?.tint) { m.uniforms.tint.value.copy(tint); m.uniforms.flash!.value = comfort.flash * p.flash; m.uniforms.opacity!.value = alpha; }
      });
      if (a.glow) a.glow.visible = !p.blink && !a.state.down;
      if (a.bubble) {
        const t = this.now - a.bubbleAt, left = a.bubbleUntil - this.now;
        if (left <= 0 || a.state.down) { this.scene.remove(a.bubble); a.bubble.material.dispose(); a.bubble = undefined; }
        else {
          const pop = t < 0.18 ? easeBack(t / 0.18) : 1, out = Math.min(1, left / 0.15);
          const s = 16 * pop * out;
          a.bubble.scale.set(s, s, 1);
          const anchor = a.head ?? a.body;
          anchor.getWorldPosition(this.tmpV);
          const up = (a.head ? 17 : 14) * sc;
          a.bubble.position.set(this.tmpV.x + 6 * sc, this.tmpV.y + up + Math.sin(t * 5) * 0.6, this.tmpV.z + 3);
          a.bubble.material.opacity = p.alpha;
        }
      }
      // blob shadow shrinks as the puppet hops
      const hop = Math.max(0, p.y);
      const sw = (a.heavy ? 1.52 : 1) * (a.kind === 'humanoid' ? 10 : 20) * a.scale * (1 - Math.min(0.4, hop * 0.05));
      a.shadow.scale.set(sw, sw * 0.5, 1);
      a.shadow.position.set(a.pos.x, a.pos.y + 0.08, a.pos.z);
      if (a.lift) a.shadow.scale.multiplyScalar(0.7);
      if (a.under) a.shadow.scale.set(12 * a.scale, 5 * a.scale, 1);
      (a.shadow.material as THREE.MeshBasicMaterial).opacity = a.under ? 0.9 : alpha * (a.lift ? 0.5 : 1);
    }
  }

  private updateProjectiles(dt: number) {
    for (const pr of this.projectiles) {
      pr.t += dt / pr.dur;
      const t = Math.min(1, pr.t);
      const pos = pr.from.clone().lerp(pr.to, t);
      pos.y += Math.sin(t * Math.PI) * pr.arc;
      if (pr.orient) {
        const next = pr.from.clone().lerp(pr.to, Math.min(1, t + 0.05));
        next.y += Math.sin(Math.min(1, t + 0.05) * Math.PI) * pr.arc;
        pr.mesh.rotation.z = Math.atan2(next.y - pos.y, next.x - pos.x);
      } else pr.mesh.rotation.z += pr.spin * dt;
      pr.mesh.position.copy(pos);
      if (pr.t >= 1) { pr.land?.(); this.scene.remove(pr.mesh); disposeTree(pr.mesh); }
    }
    this.projectiles = this.projectiles.filter((p) => p.t < 1);
  }

  private updateEnvironment(dt: number, night: boolean) {
    // day ↔ night crossfade over ~1.5s
    this.nightK += ((night ? 1 : 0) - this.nightK) * Math.min(1, dt * 1.6);
    const k = this.nightK;
    const lerpC = (a: string, b: string) => new THREE.Color(a).lerp(new THREE.Color(b), k);
    // each act has its own light: autumn dusk, plague mist, burning ash
    const actN = this.game.nightDef()?.act ?? 1;
    const ap = ACT_PAL[(Math.max(1, actN) - 1) % ACT_PAL.length]!;
    const ease = this.pal ? Math.min(1, dt * 1.2) : 1;
    this.pal ??= Object.fromEntries(PAL_KEYS.map((key) => [key, new THREE.Color()])) as Record<PalKey, THREE.Color>;
    for (const key of PAL_KEYS) this.pal[key].lerp(lerpC(ap.day[key], ap.night[key]), ease);
    const pc = this.pal;
    if (!night) this.standEnd = 0;
    const remaining = this.standEnd - this.game.state.tick;
    const rally = night ? THREE.MathUtils.clamp(remaining / 10, 0, 1) : 0;
    this.standLight += (rally - this.standLight) * Math.min(1, dt * (comfort.flash < 1 ? 3 : 6));
    const revenge = night && this.game.revengeTonight() ? 1 : 0;
    this.revengeLight += (revenge - this.revengeLight) * ease;
    this.sky.uniforms.top!.value.copy(pc.top);
    this.sky.uniforms.bottom!.value.copy(pc.bottom).lerp(this.bloodSky, .72 * this.revengeLight);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(pc.fog).lerp(this.wineMist, .58 * this.revengeLight);
    this.fogNear += (ap.fog[0] - this.fogNear) * ease; this.fogFar += (ap.fog[1] - this.fogFar) * ease;
    fog.near = this.fogNear; fog.far = this.fogFar;
    this.renderer.setClearColor(fog.color);
    this.sun.color.copy(pc.sun).lerp(this.bloodSky, .32 * this.revengeLight).lerp(this.rallyGold, .32 * this.standLight);
    this.sun.intensity = 2.65 - 1.18 * k;
    this.hemi.color.copy(pc.hemi);
    this.hemi.groundColor.copy(pc.under);
    this.hemi.intensity = 1.42 - 0.23 * k;
    this.groundMat?.color.copy(pc.grass);
    this.actMotes = ap.motes;
    (this.stars.material as THREE.PointsMaterial).opacity = k;
    this.starPhase.value = comfort.flash < 1 ? 0 : this.now * 1.6;
    this.sky.uniforms.drift!.value = this.low ? 0 : this.now * .001;
    this.sky.uniforms.night!.value = k;
    (this.moon.material as THREE.MeshBasicMaterial).color.copy(lerpC('#ffd8a0', '#dfe8ff'));
    // a tenth of the way towards the camera: the sprite leans with it, and its top would sink behind the sky
    this.moon.position.set(W / 2 - 146, 61 + 14 * k, -211).lerp(this.camera.position, 0.1);
    this.bloom.intensity = (.44 + .38 * k) * (.5 + .5 * comfort.flash);
    // torches flicker, much brighter at night
    this.torches.forEach((t, i) => {
      const f = 0.8 + 0.2 * comfort.flash * Math.sin(this.now * 13 + i * 2) + 0.1 * comfort.flash * Math.sin(this.now * 31 + i);
      t.light.intensity = (25 + 140 * k) * f;
      t.flame.scale.set(5 * f, 7.5 * f, 1);
    });
    // flags wave
    for (const fl of this.flags) {
      const pos = fl.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        pos.setZ(i, Math.sin(x * 0.6 - this.now * 5) * x * 0.12);
      }
      pos.needsUpdate = true;
    }
    const bt = new THREE.Color(1, 0.95, 0.9).lerp(new THREE.Color(0.55, 0.55, 0.85), k);
    this.banners.forEach((b) => ((b.material as THREE.ShaderMaterial).uniforms.tint!.value as THREE.Color).copy(bt));
    this.banners.forEach((b, i) => { b.rotation.z = Math.sin(this.now * 1.3 + i * 2) * 0.03; b.rotation.x = Math.sin(this.now * 1.7 + i) * 0.015; });
    // torch light on the ground: a hint by day, a soft glow by night
    for (const m of this.torchPools) m.opacity = 0.05 + 0.17 * k;
    // water bob
    this.ripples.value = this.low ? 0 : this.now * 1.3;
    this.reflection.value = k;
    this.reflectedSky.value.setRGB(.5, .8, 1).lerp(this.bloodSky, .78 * this.revengeLight);
    this.water.position.y = 0.12 + Math.sin(this.ripples.value) * 0.05;
    this.air.forEach((m,i) => {
      m.visible = !this.low;
      if (!i) {
        m.material.color.copy(pc.bottom);
        m.material.opacity = .39;
      } else if (i === 4) {
        m.position.x = this.water.position.x + Math.sin(this.now*.32)*3;
        m.material.opacity = .1 + k*.12;
      } else m.material.opacity = .18*(1-k);
    });
    // gate damage → door texture swaps, shakes when hit
    const ratio = Math.min(1, this.game.state.gateHp / this.game.gateMax());
    const stage = ratio <= 0 ? 4 : ratio < .15 ? 3 : ratio < 0.33 ? 2 : ratio < 0.66 ? 1 : 0;
    this.gateDoor.visible = stage < 4;
    this.scars.forEach((scar,i) => { scar.visible = stage > i; });
    const mat = this.gateDoor.material as THREE.MeshToonMaterial;
    const want = this.gateTex[Math.min(3, stage)]!;
    if (mat.map !== want) { mat.map = want; mat.needsUpdate = true; }
    const dark = [1, 0.82, 0.66, 0.5][Math.min(3, stage)]!;
    for (const dm of this.doorMats) dm.color.setRGB(dark, dark * 0.95, dark * 0.95);
    this.gateKick = Math.max(0, this.gateKick - dt * 5);
    this.gateDoor.rotation.z = Math.sin(this.now * 60) * 0.02 * comfort.shake * this.gateKick;
    this.gateDoor.scale.set(1 - 0.04 * comfort.shake * this.gateKick, 1, 1);
    // king window
    this.kingHurt = Math.max(0, this.kingHurt - dt * 1.5);
    (this.kingGlow.material as THREE.MeshBasicMaterial).color.setRGB(2.4 + comfort.flash * this.kingHurt * 2, 1.6 - comfort.flash * this.kingHurt * 1.2, 0.6 - comfort.flash * this.kingHurt * 0.4).multiplyScalar(0.36 + 0.2 * k + 0.05 * comfort.flash * Math.sin(this.now * 7));
    // village windows light up after dusk; chimneys smoke
    this.village?.windows.forEach((m, i) => {
      const f = 0.85 + 0.15 * Math.sin(this.now * (3 + (i % 4)) + i * 2.1);
      m.color.setRGB(0.16 + (1.5 - 0.16) * k * f, 0.12 + (0.86 - 0.12) * k * f, 0.14 + (0.26 - 0.14) * k * f);
    });
    for (const h of this.houseFlames) {
      h.f.sp.visible = h.owner.visible;
      if (!h.owner.visible) continue;
      h.f.sp.position.copy(h.owner.localToWorld(h.at.clone()));
      this.vfx.flicker(h.f, this.now);
    }
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0 && this.village) {
      this.smokeTimer = this.low ? 1.35 : 0.5;
      const live: { at: THREE.Vector3; owner: THREE.Object3D; dark?: boolean }[] = this.village.chimneys.filter((c) => c.owner.visible && c.owner.scale.y > 0.5);
      // Blender houses: intact ones smoke from the chimney, scorched ones smoulder from the roof
      this.kitHouses.forEach((looks, i) => {
        const at = World3D.CHIMNEY[['a', 'b', 'c'][i % 3]!];
        if (looks[2]!.visible && at) live.push({ at, owner: looks[2]! });
        else if (looks[1]!.visible) live.push({ at: new THREE.Vector3(0, 2.2, 0), owner: looks[1]!, dark: true });
      });
      for (const c of live) {
        if (Math.random() < 0.3) continue;
        this.burst(c.owner.localToWorld(c.at.clone()), c.dark ? ['#3a3238', '#2a2428', '#4a4048'] : ['#b0a8b4', '#8a8094', '#d0c8d4'], 1, { speed: 3, grav: -10, size: c.dark ? 30 : 24, life: 3.4, drag: 0.6 });
      }
    }
    // candle flames: always lit, brighter after dusk, each flickering on its own
    this.kit?.glows.forEach((m, i) => m.color.copy((m.userData.base as THREE.Color | undefined) ?? WARM_GLOW).multiplyScalar((0.55 + 0.45 * k) * (0.85 + 0.15 * comfort.flash * Math.sin(this.now * (9 + (i % 3)) + i * 1.7))));
    // ambient life: fireflies at night, drifting pollen in the day, embers from torches
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = this.low ? .23 : .08;
      const m = this.actMotes;
      if (m === 'ash') {
        // ash drifts down by day and night; embers rise at night
        this.burst(new THREE.Vector3(Math.random() * W * 1.2 - 40, 90 + Math.random() * 40, -40 + Math.random() * 70), k > 0.5 ? ['#ff9a4a', '#ffcf6a'] : ['#b8b0b8', '#8a8090'], 1, { speed: 3, grav: k > 0.5 ? -6 : 7, glow: k > 0.5, size: k > 0.5 ? 1.2 : 1.4, life: 4, drag: 0.3 });
      } else if (m === 'spores') {
        this.burst(new THREE.Vector3(Math.random() * W, 2 + Math.random() * 40, -30 + Math.random() * 60), k > 0.5 ? ['#a8ff6a', '#6ad68a'] : ['#c8e89a', '#e8f2c0'], 1, { speed: 2, grav: -1.5, glow: false, size: 1.4, life: 3.2, drag: 0.2 });
      }
      if (k > 0.5) {
        if (m === 'motes') this.burst(new THREE.Vector3(Math.random() * W, 4 + Math.random() * 30, -20 + Math.random() * 50), ['#d8ff8a', '#fff2b0'], 1, { speed: 3, grav: -1, glow: false, size: 1.6, life: 2.6, drag: 0.2 });
        const t = this.torches[Math.floor(Math.random() * this.torches.length)]!;
        this.burst(t.flame.position.clone(), ['#ffb04a', '#ff7a2a'], 1, { speed: 4, grav: -20, glow: true, size: 1.1, life: 1.1, drag: 0.5 });
      } else if (m === 'motes') {
        this.burst(new THREE.Vector3(Math.random() * W, 10 + Math.random() * 60, -40 + Math.random() * 60), ['#fff6dc'], 1, { speed: 2, grav: -0.5, glow: false, size: 0.9, life: 3, drag: 0.1 });
      }
    }
  }

  private updateParticles(dt: number) {
    let count = 0;
    const live = this.particles;
    for (const p of this.particles) {
      p.age += dt;
      if (p.age >= p.life) continue;
      p.v.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.v.y -= p.grav * dt;
      p.p.addScaledVector(p.v, dt);
      if (p.p.y < 0.2 && p.grav > 0) { p.p.y = 0.2; p.v.y *= -0.3; p.v.x *= 0.6; p.v.z *= 0.6; }
      live[count++] = p;
    }
    live.length = count;
    const cap = this.low ? 320 : MAX_PARTICLES;
    if (count > cap) live.splice(0,count-cap);
    const fill = (geo: THREE.BufferGeometry, glowing: boolean) => {
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const col = geo.attributes.color as THREE.BufferAttribute;
      const size = geo.attributes.size as THREE.BufferAttribute;
      let n = 0;
      for (const p of live) {
        if (p.glow !== glowing) continue;
        const i = n++;
        const fade = 1 - p.age / p.life;
        pos.setXYZ(i, p.p.x, p.p.y, p.p.z);
        const boost = p.glow ? 1 + 1.2*comfort.flash : 1;
        col.setXYZW(i, p.color.r * boost, p.color.g * boost, p.color.b * boost, THREE.MathUtils.smoothstep(fade,0,.55) * (p.life > 2 ? THREE.MathUtils.smoothstep(1-fade,0,.16) : 1));
        size.setX(i, p.size * (p.glow ? 1 : 0.8 + 0.2 * fade));
      }
      geo.setDrawRange(0, n);
      pos.needsUpdate = col.needsUpdate = size.needsUpdate = true;
    };
    fill(this.pGeo, false);
    fill(this.pGlowGeo, true);
  }
}

// ---------- small shared caches ----------

let _soft: THREE.Texture | null = null;
const softDotCache = () => (_soft ??= softDot());
let _shadow: THREE.Texture | null = null;
const shadowTexCache = () => (_shadow ??= shadowTex());
const _arrows: Record<string, THREE.Texture> = {};
function arrowTexCache(bolt: boolean) {
  const k = bolt ? 'b' : 'a';
  return (_arrows[k] ??= paint(64, 12, (x) => {
    x.lineCap = 'round';
    x.strokeStyle = '#1b1020'; x.lineWidth = 6; x.beginPath(); x.moveTo(4, 6); x.lineTo(58, 6); x.stroke();
    x.strokeStyle = bolt ? '#5a4a3a' : '#c9a477'; x.lineWidth = 3; x.stroke();
    x.fillStyle = '#d9dbe6'; x.beginPath(); x.moveTo(64, 6); x.lineTo(54, 1); x.lineTo(54, 11); x.fill();
    x.fillStyle = bolt ? '#2a2230' : '#e8dcc0'; x.fillRect(2, 2, 8, 3); x.fillRect(2, 7, 8, 3);
  }));
}

/** Free per-object GPU buffers. Textures are shared through caches and stay alive. */
export function disposeTree(o: THREE.Object3D) {
  o.traverse((c) => {
    if (c.userData.shared) return; // shared with other objects (ruins kit)
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
  });
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
}
