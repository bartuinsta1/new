import { finish } from './surface';
// The village the king protects: it sits behind and beside the keep and is mostly
// revealed as the camera pulls back over the nights. It grows as the nights pass:
// a new house after every night survived, a bell tower once the second act begins.
// Everything here is cosmetic and built from simple toon shapes with ink outlines.

import * as THREE from 'three';
import { T } from '../i18n/index';

export interface VillageDeps {
  toon: (color: string) => THREE.MeshToonMaterial;
  inked: (mesh: THREE.Mesh, thickness?: number) => THREE.Group;
  /** world point on the ground under layout screen x at depth z */
  ground: (sx: number, z: number) => THREE.Vector3;
}

/** Something that appears on a given night (pops in with a little bounce). */
export interface GrowItem { obj: THREE.Object3D; night: number; label?: string }

export interface Village {
  items: GrowItem[];
  /** the procedural houses, in HOUSES order (hidden once the Blender kit arrives) */
  houses: THREE.Object3D[];
  /** window panes: lit at night */
  windows: THREE.MeshBasicMaterial[];
  /** chimney tops (with the house that owns them) for smoke */
  chimneys: { at: THREE.Vector3; owner: THREE.Object3D }[];
}

const WALLS = ['#e8dcc0', '#d8c4a0', '#cdb48c', '#e0d0b4'];
const ROOFS = ['#b23a3a', '#8e2f4a', '#6f4826', '#9a4a2a', '#5f6a8a'];

// [layout x, depth z, scale, night it appears]
export const HOUSES: [number, number, number, number][] = [
  // there from the first night: roofs over the curtain wall, a cottage by the king
  [330, -230, 1.5, 1], [395, -250, 1.5, 1], [478, -120, 1.1, 1],
  // the clearing beside the keep fills up; the farther ones show as the camera pulls back
  [462, -70, 1.0, 2], [250, -240, 1.4, 3], [500, -40, 1.0, 4],
  [505, -150, 1.1, 5], [180, -235, 1.3, 7], [528, -90, 1.0, 8],
  [540, -190, 1.1, 9], [452, -170, 1.0, 10], [555, -40, 0.95, 12],
  [290, -260, 1.5, 13], [560, -140, 1.0, 14],
]

export function buildVillage(scene: THREE.Object3D, d: VillageDeps): Village {
  const v: Village = { items: [], houses: [], windows: [], chimneys: [] };
  let seed = 77;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  HOUSES.forEach(([sx, z, s, night], i) => {
    const h = house(d, v, WALLS[i % WALLS.length]!, ROOFS[(i * 3) % ROOFS.length]!, rnd);
    h.position.copy(d.ground(sx, z));
    h.scale.setScalar(s);
    h.rotation.y = (rnd() - 0.5) * 0.5;
    scene.add(h);
    v.items.push({ obj: h, night, label: night > 1 ? T('Köye yeni bir ev kuruldu.') : undefined });
    v.houses.push(h);
  });

  // bell tower (a small chapel) once the second act begins
  const chapel = bellTower(d, v);
  chapel.position.copy(d.ground(300, -215));
  chapel.scale.setScalar(1.3);
  scene.add(chapel);
  v.items.push({ obj: chapel, night: 6, label: T('Köye çan kulesi dikildi.') });

  // a well, haystacks and lamp posts: the life of the place
  const well = wellMesh(d);
  well.position.copy(d.ground(490, -18));
  scene.add(well);
  v.items.push({ obj: well, night: 1 });
  for (const [sx, z, n] of [[470, -30, 2], [520, -120, 5], [540, -60, 9]] as const) {
    const hay = d.inked(new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 6, 8), d.toon('#d9b45a')), 0.5);
    hay.position.copy(d.ground(sx, z)).setY(3);
    scene.add(hay);
    v.items.push({ obj: hay, night: n });
  }
  return v;
}

function house(d: VillageDeps, v: Village, wall: string, roof: string, rnd: () => number): THREE.Group {
  const g = new THREE.Group();
  const w = 22 + rnd() * 8, dep = 16 + rnd() * 6, h = 15 + rnd() * 6;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, dep), d.toon(wall));
  body.position.y = h / 2;
  g.add(d.inked(body, 0.5));
  // timber frame strips on the front
  const beam = finish(d.toon('#6f4826'), 'wood');
  for (const bx of [-w / 2 + 1.2, w / 2 - 1.2]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, h, 0.6), beam);
    b.position.set(bx, h / 2, dep / 2 + 0.2);
    g.add(b);
  }
  // pitched roof: a triangular prism
  const rh = h * 0.7;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 - 2.5, 0); shape.lineTo(w / 2 + 2.5, 0); shape.lineTo(0, rh); shape.closePath();
  const rg = new THREE.ExtrudeGeometry(shape, { depth: dep + 3, bevelEnabled: false });
  rg.translate(0, 0, -(dep + 3) / 2);
  const r = new THREE.Mesh(rg, finish(d.toon(roof), 'roof', 16));
  r.position.y = h;
  g.add(d.inked(r, 0.5));
  // chimney
  const cx = (rnd() - 0.5) * w * 0.5;
  const ch = new THREE.Mesh(new THREE.BoxGeometry(3.5, rh * 0.9, 3.5), d.toon('#8a7a7a'));
  ch.position.set(cx, h + rh * 0.55, -dep * 0.15);
  g.add(d.inked(ch, 0.4));
  v.chimneys.push({ at: new THREE.Vector3(cx, h + rh, -dep * 0.15), owner: g });
  // door and two windows that glow at night
  const door = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 7.5), new THREE.MeshBasicMaterial({ color: '#3a2418', fog: true }));
  door.position.set(-w * 0.18, 3.75, dep / 2 + 0.3);
  g.add(door);
  const pane = new THREE.MeshBasicMaterial({ color: '#2a1e24', toneMapped: false, fog: true });
  v.windows.push(pane);
  for (const wx of [w * 0.2, -w * 0.38 + 9]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), pane);
    win.position.set(wx, h * 0.62, dep / 2 + 0.3);
    if (Math.abs(wx - -w * 0.18) > 4) g.add(win);
  }
  return g;
}

function bellTower(d: VillageDeps, v: Village): THREE.Group {
  const g = new THREE.Group();
  const stone = d.toon('#9893ad');
  const body = new THREE.Mesh(new THREE.BoxGeometry(18, 60, 18), stone);
  body.position.y = 30;
  g.add(d.inked(body, 0.6));
  const top = new THREE.Mesh(new THREE.BoxGeometry(21, 4, 21), d.toon('#6f6a7d'));
  top.position.y = 62;
  g.add(d.inked(top, 0.5));
  const spire = new THREE.Mesh(new THREE.ConeGeometry(14, 30, 4), d.toon('#5f6a8a'));
  spire.position.y = 79;
  spire.rotation.y = Math.PI / 4;
  g.add(d.inked(spire, 0.6));
  const bell = new THREE.Mesh(new THREE.SphereGeometry(3.4, 10, 8, 0, Math.PI * 2, 0, Math.PI / 1.6), finish(d.toon('#f2c84b'), 'metal'));
  bell.position.set(0, 52, 9.3);
  g.add(bell);
  const pane = new THREE.MeshBasicMaterial({ color: '#2a1e24', toneMapped: false, fog: true });
  v.windows.push(pane);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(6, 10), pane);
  win.position.set(0, 32, 9.2);
  g.add(win);
  return g;
}

function wellMesh(d: VillageDeps): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.5, 5, 12), d.toon('#9893ad'));
  ring.position.y = 2.5;
  g.add(d.inked(ring, 0.4));
  const wood = finish(d.toon('#a8743e'), 'wood');
  for (const x of [-4.5, 4.5]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1, 10, 1), wood); p.position.set(x, 7, 0); g.add(p); }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7, 4, 4), d.toon('#b23a3a'));
  roof.position.y = 13.5; roof.rotation.y = Math.PI / 4;
  g.add(d.inked(roof, 0.4));
  return g;
}
