// Puppet animation: pure functions from (state, time) to a pose. No three.js
// here, so every motion curve is unit-testable. world.ts applies the pose to
// the paper-rig meshes (head, body, weapon, feet...).
//
// Principles used: anticipation before a hit, a fast smear frame, follow-through,
// squash & stretch on landings and impacts, overlapping action (the head lags
// the body), and per-actor phase offsets so a crowd never moves in lockstep.

export type ActionKind = 'strike' | 'shoot' | 'cast' | 'fling' | 'hurt' | 'pop' | 'cheer' | 'ram';
export type RigKind = 'humanoid' | 'catapult' | 'ram';

export interface PuppetState {
  seed: number;
  walking: boolean;
  /** world units per second, drives step frequency */
  speed: number;
  action?: { kind: ActionKind; t0: number; dur: number };
  /** units knocked out for the rest of the night */
  down?: { t0: number };
}

export interface Pose {
  x: number; y: number; rot: number; sx: number; sy: number;
  headX: number; headY: number; headRot: number;
  weaponRot: number; weaponX: number; weaponY: number;
  offRot: number;
  backRot: number;
  footL: [number, number, number];
  footR: [number, number, number];
  blink: boolean;
  flash: number;
  /** 0..1 overall scale for pop-in */
  grow: number;
  alpha: number;
}

export const ACTION_DUR: Record<ActionKind, number> = {
  strike: 0.42, shoot: 0.5, cast: 0.65, fling: 0.8, hurt: 0.28, pop: 0.5, cheer: 0.9, ram: 0.6,
};

// ---- easing
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const easeIn = (t: number) => t * t * t;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** overshoots past 1 then settles: for pop-ins */
export const easeBack = (t: number) => { const c = 2.2; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
export const elastic = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-9 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1);

/** Piecewise keyframes: [time 0..1, value][] with an ease per segment. */
export function keys(t: number, k: [number, number][], ease: (t: number) => number = easeInOut): number {
  if (t <= k[0]![0]) return k[0]![1];
  for (let i = 1; i < k.length; i++) {
    const [t1, v1] = k[i]!;
    const [t0, v0] = k[i - 1]!;
    if (t <= t1) return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0 || 1));
  }
  return k[k.length - 1]![1];
}

export function startAction(s: PuppetState, kind: ActionKind, now: number, durScale = 1): void {
  // a hurt never cancels a swing that is already landing (keeps attacks readable)
  if (kind === 'hurt' && s.action && s.action.kind !== 'hurt' && s.action.kind !== 'pop' && now - s.action.t0 < s.action.dur * 0.6) {
    return;
  }
  s.action = { kind, t0: now, dur: ACTION_DUR[kind] * durScale };
}

export function rest(): Pose {
  return {
    x: 0, y: 0, rot: 0, sx: 1, sy: 1, headX: 0, headY: 0, headRot: 0,
    weaponRot: 0, weaponX: 0, weaponY: 0, offRot: 0, backRot: 0,
    footL: [-2.4, 0, 0], footR: [2.2, 0, 0], blink: false, flash: 0, grow: 1, alpha: 1,
  };
}

export function pose(s: PuppetState, now: number, kind: RigKind = 'humanoid', heavy = false): Pose {
  const p = rest();
  const t = now + s.seed * 7.31;
  const slow = heavy ? 0.7 : 1;

  if (kind === 'catapult' || kind === 'ram') {
    p.footL = [-6, 2.2, 0];
    p.footR = [6, 2.2, 0];
    p.weaponRot = kind === 'catapult' ? -0.9 : 0;
  }

  if (s.down) {
    // knocked out: tip over with a little bounce, then lie still
    const a = clamp01((now - s.down.t0) / 0.5);
    p.rot = 1.45 * easeOut(a);
    p.y = Math.abs(Math.sin(a * Math.PI)) * 2;
    p.x = -3 * easeOut(a);
    p.alpha = 0.6;
    p.blink = true;
    p.weaponRot = 0.6 * a;
    return p;
  }

  // ---- idle breathing (always on underneath)
  const b = Math.sin(t * 2.4 * slow);
  p.sy = 1 + 0.035 * b;
  p.sx = 1 - 0.02 * b;
  p.headY = 0.28 * Math.sin(t * 2.4 * slow - 0.7);
  p.headRot = 0.05 * Math.sin(t * 1.3 + 1);
  p.weaponRot = (kind === 'catapult' ? -0.9 : 0) + 0.06 * Math.sin(t * 2.4 * slow - 0.4);
  p.backRot = 0.04 * Math.sin(t * 1.7);
  p.blink = (t % 3.9) < 0.13;

  // ---- walking: bouncy hop-step with a waddle (paper puppets don't stride, they bob)
  if (s.walking) {
    const freq = Math.min(16, 6 + s.speed * 0.35) * slow;
    const ph = t * freq;
    const hop = Math.abs(Math.sin(ph));
    if (kind === 'humanoid') {
      p.y = hop * (heavy ? 1.1 : 1.8);
      p.rot = 0.13 * Math.sin(ph);
      const land = 1 - hop; // squash when the feet hit the ground
      p.sy *= 1 - 0.09 * land ** 4 + 0.05 * hop;
      p.sx *= 1 + 0.07 * land ** 4;
      p.footL = [-2.4 + 1.8 * Math.sin(ph), Math.max(0, Math.cos(ph)) * 1.2 - p.y, 0.3 * Math.sin(ph)];
      p.footR = [2.2 - 1.8 * Math.sin(ph), Math.max(0, -Math.cos(ph)) * 1.2 - p.y, -0.3 * Math.sin(ph)];
      p.headY += -0.5 * hop;
      p.headRot += 0.08 * Math.sin(ph - 0.6);
      p.weaponRot += 0.18 * Math.sin(ph - 0.5);
      p.backRot += 0.25 * hop;
    } else {
      // wheels roll, the frame rattles
      const roll = -(now * s.speed) / 2.5;
      p.footL[2] = roll; p.footR[2] = roll;
      p.y = 0.35 * Math.abs(Math.sin(ph * 1.3));
      p.rot = 0.025 * Math.sin(ph);
    }
  }

  // ---- one-shot actions
  const a = s.action;
  if (a) {
    const u = (now - a.t0) / a.dur;
    if (u >= 1 || u < 0) s.action = undefined;
    else applyAction(p, a.kind, u, kind);
  }
  return p;
}

function applyAction(p: Pose, kind: ActionKind, u: number, rig: RigKind) {
  switch (kind) {
    case 'strike': {
      // wind-up (lean back, weapon high) → smear swing → follow-through → settle
      p.weaponRot += keys(u, [[0, 0], [0.38, 1.5], [0.52, -1.8], [0.7, -1.4], [1, 0]]);
      p.rot += keys(u, [[0, 0], [0.38, -0.14], [0.52, 0.22], [1, 0]]);
      p.x += keys(u, [[0, 0], [0.38, -0.8], [0.52, 2.8], [1, 0]]);
      const smear = u > 0.4 && u < 0.6 ? 1 : 0;
      p.sx *= 1 + 0.14 * smear;
      p.sy *= keys(u, [[0, 1], [0.38, 0.9], [0.52, 1.08], [0.7, 1], [1, 1]]);
      p.headRot += keys(u, [[0, 0], [0.38, -0.1], [0.55, 0.12], [1, 0]]);
      break;
    }
    case 'shoot': {
      // draw (lean back, squash), release kick, recover
      p.rot += keys(u, [[0, 0], [0.55, -0.1], [0.62, 0.08], [1, 0]]);
      p.x += keys(u, [[0, 0], [0.55, -0.6], [0.62, -1.4], [1, 0]]);
      p.sy *= keys(u, [[0, 1], [0.55, 0.93], [0.62, 1.07], [1, 1]]);
      p.weaponRot += keys(u, [[0, 0], [0.55, -0.12], [0.62, 0.18], [1, 0]]);
      break;
    }
    case 'cast': {
      // gather (crouch) → raise staff high and stretch → settle
      p.weaponRot += keys(u, [[0, 0], [0.3, 0.5], [0.5, -1.1], [0.8, -0.9], [1, 0]]);
      p.sy *= keys(u, [[0, 1], [0.3, 0.88], [0.5, 1.14], [0.8, 1.05], [1, 1]]);
      p.sx *= keys(u, [[0, 1], [0.3, 1.08], [0.5, 0.93], [1, 1]]);
      p.y += keys(u, [[0, 0], [0.5, 1.6], [1, 0]]);
      p.headY += keys(u, [[0, 0], [0.5, 0.6], [1, 0]]);
      break;
    }
    case 'fling': {
      if (rig === 'catapult') {
        // arm cocked further back, then whips forward and wobbles
        p.weaponRot = keys(u, [[0, -0.9], [0.35, -1.25], [0.48, 1.0], [0.62, 0.55], [0.75, 0.8], [1, -0.9]]);
        p.rot += keys(u, [[0, 0], [0.48, 0], [0.55, -0.05], [0.7, 0.03], [1, 0]]);
        p.sy *= keys(u, [[0, 1], [0.35, 0.95], [0.5, 1.05], [1, 1]]);
      } else {
        // overhand throw
        p.weaponRot += keys(u, [[0, 0], [0.35, 2.2], [0.5, -1.2], [1, 0]]);
        p.rot += keys(u, [[0, 0], [0.35, -0.15], [0.5, 0.15], [1, 0]]);
        p.y += keys(u, [[0, 0], [0.45, 1.2], [1, 0]]);
      }
      break;
    }
    case 'ram': {
      // back up, then charge into the gate
      p.x += keys(u, [[0, 0], [0.45, -3], [0.6, 3.5], [1, 0]]);
      p.rot += keys(u, [[0, 0], [0.45, -0.04], [0.6, 0.05], [1, 0]]);
      break;
    }
    case 'hurt': {
      p.flash = Math.max(p.flash, 1 - easeOut(clamp01(u * 1.6)));
      p.sx *= keys(u, [[0, 1.18], [0.3, 0.92], [0.6, 1.03], [1, 1]], easeOut);
      p.sy *= keys(u, [[0, 0.84], [0.3, 1.08], [0.6, 0.98], [1, 1]], easeOut);
      p.rot += keys(u, [[0, -0.22], [0.5, 0.05], [1, 0]], easeOut);
      p.x += keys(u, [[0, -1.6], [1, 0]], easeOut);
      p.headRot += keys(u, [[0, -0.25], [1, 0]], easeOut);
      break;
    }
    case 'pop': {
      p.grow = easeBack(clamp01(u));
      p.y += keys(u, [[0, 6], [0.6, 0], [1, 0]], easeOut);
      p.flash = Math.max(p.flash, 1 - clamp01(u * 2.5));
      break;
    }
    case 'cheer': {
      p.y += Math.abs(Math.sin(u * Math.PI * 2)) * 3;
      p.weaponRot += -1.2 * Math.sin(u * Math.PI);
      p.sy *= 1 + 0.08 * Math.sin(u * Math.PI * 4);
      break;
    }
  }
}
