// Kader Zarı in the diorama: the ruler's die leaves the king's hand, tumbles
// across the courtyard with two bounces and settles showing the face the game
// already rolled (the result is decided by the core; this only performs it).

import { comfort } from '../app/prefs';
import * as THREE from 'three';
import { icon } from '../render/art';
import { spriteCanvas } from '../render/sprites';

const faceCache = new Map<string, THREE.Texture>();

/** A die face: bone-white tile, ink rim, the symbol in the middle. */
function faceTex(sprite: string, win: boolean): THREE.Texture {
  const id = `${sprite}:${win}`;
  const hit = faceCache.get(id);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#120a10'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = win ? '#fff4d6' : '#efe6cf';
  x.beginPath(); x.roundRect(6, 6, 116, 116, 20); x.fill();
  x.strokeStyle = win ? '#e9b949' : '#bfb093'; x.lineWidth = 5;
  x.beginPath(); x.roundRect(14, 14, 100, 100, 14); x.stroke();
  const img = icon(sprite) ?? spriteCanvas(sprite);
  x.imageSmoothingEnabled = true;
  x.drawImage(img, 24, 24, 80, 80);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  faceCache.set(id, t);
  return t;
}

const TUMBLE = 1.0; // seconds from the hand to rest
const REST = 1.5; // seconds it lies there before it fades

export class KingDie {
  private mesh: THREE.Mesh | null = null;
  private glow: THREE.Sprite | null = null;
  private t = 0;
  private from = new THREE.Vector3();
  private to = new THREE.Vector3();
  private spin = new THREE.Vector3();
  private size = 4;
  /** Called the moment the die settles (screen effects, the symbol's flight). */
  onLand: (at: THREE.Vector3) => void = () => {};
  private landed = false;

  constructor(private scene: THREE.Scene, private glowTex: THREE.Texture) {}

  /** Throw: `faces` are the six symbol sprites, `face` the index it lands on. */
  throw(from: THREE.Vector3, to: THREE.Vector3, faces: string[], face: number, size: number) {
    this.clear();
    // the winning face goes on +z (towards the camera); the rest around it
    const others = faces.filter((_, i) => i !== face);
    const order = [others[0], others[1], others[2], others[3], faces[face], others[4]] as string[];
    const mats = order.map((s, i) => new THREE.MeshBasicMaterial({ map: faceTex(s, i === 4), fog: false }));
    this.size = size;
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), mats);
    this.mesh.renderOrder = 6;
    this.scene.add(this.mesh);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: new THREE.Color(3, 2.2, 0.8), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false }));
    this.glow.scale.setScalar(size * 2.6);
    this.scene.add(this.glow);
    this.from.copy(from);
    this.to.copy(to);
    // whole turns, so it ends exactly face-up towards the camera
    this.spin.set((3 + Math.floor(Math.random() * 2)) * Math.PI * 2, (2 + Math.floor(Math.random() * 2)) * Math.PI * 2, Math.PI * 2);
    this.t = 0;
    this.landed = false;
  }

  get active() { return !!this.mesh; }

  update(dt: number) {
    const m = this.mesh;
    if (!m) return;
    this.t += dt;
    const u = Math.min(1, this.t / TUMBLE);
    // a long arc, then two shrinking hops
    const hop = (a: number, b: number, h: number) => (u >= a && u < b ? Math.sin(((u - a) / (b - a)) * Math.PI) * h : 0);
    const y = hop(0, 0.6, 14) + hop(0.6, 0.85, 4) + hop(0.85, 1, 1.2);
    const ex = 1 - (1 - u) ** 2;
    m.position.set(this.from.x + (this.to.x - this.from.x) * ex, this.to.y + this.size / 2 + y + (this.from.y - this.to.y) * Math.max(0, 1 - u / 0.3) * (1 - u), this.from.z + (this.to.z - this.from.z) * ex);
    const r = 1 - (1 - u) ** 3;
    m.rotation.set(this.spin.x * (1 - r), this.spin.y * (1 - r), this.spin.z * (1 - r));
    // land: a squash, then a slow gold glow
    if (u >= 1 && !this.landed) { this.landed = true; this.onLand(m.position.clone()); }
    const after = this.t - TUMBLE;
    const sq = after > 0 && after < 0.18 ? Math.sin((after / 0.18) * Math.PI) * 0.25 : 0;
    m.scale.set(1 + sq, 1 - sq, 1 + sq);
    if (this.glow) {
      this.glow.position.copy(m.position);
      (this.glow.material as THREE.SpriteMaterial).opacity = after > 0 ? Math.min(0.55, after * 3) * (0.7 + 0.3 * comfort.flash * Math.sin(after * 9)) : 0;
    }
    if (after > REST) {
      const f = Math.min(1, (after - REST) / 0.3);
      m.scale.setScalar(1 - f);
      if (this.glow) (this.glow.material as THREE.SpriteMaterial).opacity *= 1 - f;
      if (f >= 1) this.clear();
    }
  }

  clear() {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      (this.mesh.material as THREE.Material[]).forEach((x) => x.dispose());
      this.mesh = null;
    }
    if (this.glow) { this.scene.remove(this.glow); this.glow.material.dispose(); this.glow = null; }
  }
}
