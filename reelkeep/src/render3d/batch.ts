import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Bakes scenery that never moves into one toon mesh and one ink mesh, so a whole
 * forest costs two draw calls instead of hundreds. Only for plain-coloured toon
 * shapes and their ink shells: each colour moves into the vertices, and the
 * picture stays the same. Anything else in the group is left as it is.
 */
export function bakeStatic(group: THREE.Group, gradientMap: THREE.Texture): void {
  group.updateMatrixWorld(true);
  const toWorld = new THREE.Matrix4(), home = group.matrixWorld.clone().invert();
  const lit: THREE.BufferGeometry[] = [], ink: THREE.BufferGeometry[] = [];
  let shell: THREE.MeshBasicMaterial | undefined;
  const used: THREE.Mesh[] = [];
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const mat = m.material;
    const toon = mat instanceof THREE.MeshToonMaterial && !mat.map && mat.side === THREE.FrontSide && !mat.transparent;
    const back = mat instanceof THREE.MeshBasicMaterial && !mat.map && mat.side === THREE.BackSide && !mat.transparent;
    if (!toon && !back) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.clearGroups();
    g.applyMatrix4(toWorld.multiplyMatrices(home, m.matrixWorld));
    if (toon) {
      const n = g.attributes.position!.count, c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) mat.color.toArray(c, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      lit.push(g);
    } else { shell ??= mat as THREE.MeshBasicMaterial; ink.push(g); }
    used.push(m);
  });
  const shellMat = shell?.clone();
  for (const m of used) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  for (const c of [...group.children]) if (!(c as THREE.Mesh).isMesh && !c.children.some((k) => k.children.length || (k as THREE.Mesh).isMesh)) c.removeFromParent();
  if (lit.length) group.add(new THREE.Mesh(mergeGeometries(lit)!, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap })));
  if (ink.length) group.add(new THREE.Mesh(mergeGeometries(ink)!, shellMat));
  [...lit, ...ink].forEach((g) => g.dispose());
}
