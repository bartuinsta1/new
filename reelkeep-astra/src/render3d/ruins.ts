import { finish } from './surface';
// The Blender-made ruined monastery kit (src/assets/models, see
// docs/09-blender-brief.md). Loads the .glb files, gives every piece the
// diorama's look (cel shading from its baked vertex colours, an ink outline,
// glowing `_glow` parts) and hands out ready-to-place copies.
//
// Modelled at 1 m = 1 unit; the game world is 20 units to the metre.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import kitUrl from '../assets/models/ruins_kit.glb?inline';
import dieUrl from '../assets/models/die_altar.glb?inline';
import fortsUrl from '../assets/models/forts_kit.glb?inline';
import chestUrl from '../assets/models/treasure_chest.glb?inline';
import villageUrl from '../assets/models/village_kit.glb?inline';

export const KIT_SCALE = 20;

/** Ink outline: the back faces pushed out along their normals (inverted hull). */
export function outlineMat(width: number): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color: '#1b1020', side: THREE.BackSide, fog: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.inkW = { value: width };
    sh.vertexShader = 'uniform float inkW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(normal) * inkW;');
  };
  return m;
}

export interface RuinsKit {
  /** A fresh copy of a named piece (children included), in kit metres. */
  piece(name: string): THREE.Object3D;
  /** Every `_glow` material, so the world can flicker them at night. */
  glows: THREE.MeshBasicMaterial[];
}

/** Glow tint by theme: the plague monastery burns sickly green, the black outpost red, the rest warm. */
function glowColor(name: string): THREE.Color {
  if (name.startsWith('plague_')) return new THREE.Color(1.1, 2.6, 0.7);
  if (name.startsWith('black_')) return new THREE.Color(3, 0.55, 0.4);
  return new THREE.Color(3, 1.7, 0.6);
}

async function parse(url: string): Promise<THREE.Group> {
  // decode the inlined data: URL by hand; sandboxed hosts may block fetch() of data URLs
  const b64 = url.slice(url.indexOf(',') + 1);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const buf = bytes.buffer;
  return new Promise((ok, fail) => new GLTFLoader().parse(buf, '', (g) => ok(g.scene), fail));
}

export async function loadRuins(ramp: THREE.Texture): Promise<RuinsKit> {
  const [kit, die, forts, chest, village] = await Promise.all([parse(kitUrl), parse(dieUrl), parse(fortsUrl), parse(chestUrl), parse(villageUrl)]);
  const body = finish(new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true, gradientMap: ramp }), 'stone', 2);
  const ink = outlineMat(0.03);
  const glows: THREE.MeshBasicMaterial[] = [];
  const pieces = new Map<string, THREE.Object3D>();
  for (const root of [kit, die, forts, chest, village]) {
    const meshes: THREE.Mesh[] = [];
    root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    meshes.forEach((m) => {
      if (/_glow/.test(m.name)) {
        const g = new THREE.MeshBasicMaterial({ color: glowColor(m.name), fog: false, toneMapped: false });
        g.userData.base = g.color.clone();
        glows.push(g);
        m.material = g;
        return;
      }
      m.material = body;
      const hull = new THREE.Mesh(m.geometry, ink);
      hull.name = `${m.name}__ink`;
      hull.userData.ink = true;
      m.add(hull);
    });
    for (const c of [...root.children]) pieces.set(c.name, c);
  }
  return {
    glows,
    piece(name) {
      const src = pieces.get(name);
      if (!src) throw new Error(`ruins kit has no piece "${name}"`);
      const copy = src.clone(true);
      // glow materials are per copy, so each candle can flicker on its own
      copy.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && /_glow/.test(m.name)) { const g = (m.material as THREE.MeshBasicMaterial).clone(); g.userData.base = g.color.clone(); glows.push(g); m.material = g; }
        // geometry and toon/ink materials are shared by every copy of the kit: never dispose them
        else o.userData.shared = true;
      });
      return copy;
    },
  };
}
