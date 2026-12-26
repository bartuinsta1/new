// Cosmetic physics: when a puppet dies its paper parts (head, body, weapon...)
// fly apart and tumble on the ground. Uses Rapier (WASM), loaded in the
// background; until it is ready (or if it fails) a simple ballistic fallback
// runs instead. Never touches game state, so it can't affect determinism.

import type * as THREE from 'three';

type RapierModule = typeof import('@dimforge/rapier3d-compat');

interface Piece {
  mesh: THREE.Object3D;
  body?: import('@dimforge/rapier3d-compat').RigidBody;
  // fallback motion
  v?: THREE.Vector3;
  w?: THREE.Vector3;
  age: number;
  life: number;
}

const MAX_PIECES = 70;

/** clone() leaves the shader patch behind, so carry it over by hand. */
function ownCopy(src: THREE.Material): THREE.Material {
  const m = src.clone();
  m.onBeforeCompile = src.onBeforeCompile;
  m.customProgramCacheKey = src.customProgramCacheKey;
  return m;
}

export class Debris {
  private R: RapierModule | null = null;
  private world: import('@dimforge/rapier3d-compat').World | null = null;
  private pieces: Piece[] = [];
  private boxes: { c: THREE.Vector3; s: THREE.Vector3 }[] = [];
  ready = false;

  constructor() {
    import('@dimforge/rapier3d-compat')
      .then(async (R) => {
        await R.init();
        this.R = R;
        const w = new R.World({ x: 0, y: -90, z: 0 });
        // ground slab + castle blocks so pieces land on the wall top too
        w.createCollider(R.ColliderDesc.cuboid(2000, 5, 2000).setTranslation(240, -5, 0).setFriction(0.9).setRestitution(0.25));
        for (const b of this.boxes) w.createCollider(R.ColliderDesc.cuboid(b.s.x / 2, b.s.y / 2, b.s.z / 2).setTranslation(b.c.x, b.c.y, b.c.z));
        this.world = w;
        this.ready = true;
      })
      .catch((err) => console.warn('Rapier unavailable, using simple debris', err));
  }

  addBox(c: THREE.Vector3, s: THREE.Vector3) {
    this.boxes.push({ c: c.clone(), s: s.clone() });
    if (this.world && this.R) this.world.createCollider(this.R.ColliderDesc.cuboid(s.x / 2, s.y / 2, s.z / 2).setTranslation(c.x, c.y, c.z));
  }

  /** Hand a mesh (already in the scene, world transform set) over to physics. */
  low = false;
  throw(mesh: THREE.Object3D, impulse: THREE.Vector3, life = 2.2) {
    const piece: Piece = { mesh, age: 0, life };
    // kit pieces share one material with the whole castle: fade a copy, or the castle fades away with the rubble
    mesh.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!o.userData.shared || !m.material) return;
      m.material = Array.isArray(m.material) ? m.material.map(ownCopy) : ownCopy(m.material);
    });
    if (this.world && this.R) {
      const R = this.R;
      const q = mesh.quaternion;
      const body = this.world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(mesh.position.x, mesh.position.y, mesh.position.z)
          .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
          .setLinvel(impulse.x, impulse.y, impulse.z)
          .setAngvel({ x: (Math.random() - 0.5) * 8, y: (Math.random() - 0.5) * 8, z: (Math.random() - 0.5) * 16 })
          .setLinearDamping(0.3)
          .setAngularDamping(0.6),
      );
      const box = new (mesh.position.constructor as typeof THREE.Vector3)();
      const geo = (mesh as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (geo) { geo.computeBoundingBox(); geo.boundingBox!.getSize(box); } else box.set(3, 3, 3);
      const s = mesh.scale;
      this.world.createCollider(
        R.ColliderDesc.cuboid(Math.max(0.4, (box.x * Math.abs(s.x)) / 2), Math.max(0.4, (box.y * Math.abs(s.y)) / 2), Math.max(0.5, (box.z * Math.abs(s.z)) / 2))
          .setRestitution(0.35).setFriction(0.8).setDensity(1),
        body,
      );
      piece.body = body;
    } else {
      piece.v = impulse.clone();
      piece.w = new (impulse.constructor as typeof THREE.Vector3)((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 14);
    }
    this.pieces.push(piece);
    while (this.pieces.length > (this.low ? 24 : MAX_PIECES)) this.drop(this.pieces.shift()!, mesh.parent);
  }

  step(dt: number, scene: THREE.Object3D) {
    if (!this.pieces.length) return;
    if (this.world) {
      this.world.timestep = Math.min(1 / 30, Math.max(1 / 240, dt));
      this.world.step();
    }
    const keep: Piece[] = [];
    for (const p of this.pieces) {
      p.age += dt;
      if (p.body) {
        const t = p.body.translation();
        const r = p.body.rotation();
        p.mesh.position.set(t.x, t.y, t.z);
        p.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      } else if (p.v && p.w) {
        p.v.y -= 90 * dt;
        p.mesh.position.addScaledVector(p.v, dt);
        p.mesh.rotation.x += p.w.x * dt; p.mesh.rotation.y += p.w.y * dt; p.mesh.rotation.z += p.w.z * dt;
        if (p.mesh.position.y < 0.5) { p.mesh.position.y = 0.5; p.v.y *= -0.35; p.v.x *= 0.6; p.v.z *= 0.6; p.w.multiplyScalar(0.6); }
      }
      // fade out at the end of life
      const fade = Math.min(1, (p.life - p.age) / 0.5);
      p.mesh.traverse((o) => {
        const m = (o as THREE.Mesh).material as (THREE.Material & { uniforms?: Record<string, { value: number }> }) | undefined;
        if (!m) return;
        if (m.uniforms?.opacity) { m.uniforms.opacity.value = fade; if (m.uniforms.flash) m.uniforms.flash.value *= 0.9; }
        else { m.transparent = true; m.opacity = fade; }
      });
      if (p.age < p.life) keep.push(p);
      else this.drop(p, scene);
    }
    this.pieces = keep;
  }

  private drop(p: Piece, scene: THREE.Object3D | null) {
    (p.mesh.parent ?? scene)?.remove(p.mesh);
    p.mesh.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!c.userData.shared) m.geometry?.dispose(); // kit pieces share their geometry with the castle
      (m.material as THREE.Material | undefined)?.dispose?.();
    });
    if (p.body && this.world) this.world.removeRigidBody(p.body);
  }

  clear(scene: THREE.Object3D) {
    for (const p of this.pieces) this.drop(p, scene);
    this.pieces = [];
  }
}
