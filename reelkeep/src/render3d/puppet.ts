// Puppet animation: pure functions from (state, time) to a pose. No three.js
// here, so every motion curve is unit-testable. world.ts applies the pose to
// the paper-rig meshes (head, body, weapon, feet...).
//
// Principles used: anticipation before a hit, a fast smear frame, follow-through,
// squash & stretch on landings and impacts, overlapping action (the head lags
// the body), and per-actor phase offsets so a crowd never moves in lockstep.

export type ActionKind =
  | 'strike' | 'shoot' | 'cast' | 'fling' | 'hurt' | 'pop' | 'cheer' | 'ram'
  // character attack styles (see STYLE): each reads differently at a glance
  | 'slash' | 'thrust' | 'chop' | 'bash' | 'slam' | 'stab' | 'bow' | 'xbow' | 'throw' | 'banner' | 'lunge';
export type RigKind = 'humanoid' | 'catapult' | 'ram';

/** How a character walks. Each reads as a different body at a glance. */
export type Gait = 'hop' | 'march' | 'trudge' | 'scurry' | 'glide' | 'roll';
export const GAIT: Record<string, Gait> = {
  'enemy.raider': 'march', 'enemy.runner': 'scurry', 'enemy.brute': 'trudge', 'enemy.man_at_arms': 'march',
  'enemy.crossbow': 'march', 'enemy.shaman': 'glide', 'enemy.plague_mother': 'glide', 'enemy.ram': 'roll',
  'enemy.black_knight': 'trudge', 'enemy.baron': 'trudge', 'enemy.siege_master': 'trudge', 'enemy.rat_king': 'glide', 'enemy.raven_queen': 'glide',
  'enemy.wolf': 'scurry', 'enemy.bomber': 'scurry', 'enemy.thief': 'scurry', 'enemy.shieldwall': 'trudge', 'enemy.necro': 'glide',
  'enemy.skeleton': 'march', 'enemy.standard': 'march', 'enemy.berserker': 'hop', 'enemy.ogre': 'trudge', 'enemy.witch': 'glide',
  'enemy.harpy': 'glide', 'enemy.sapper': 'march', 'enemy.mangonel': 'roll', 'enemy.ghost': 'glide', 'enemy.troll': 'trudge',
  'enemy.assassin': 'scurry', 'enemy.golem': 'trudge', 'enemy.pebble': 'hop', 'enemy.lancer': 'hop', 'enemy.drummer': 'march', 'enemy.rat': 'scurry',
  'unit.knight': 'march', 'unit.spearman': 'march', 'unit.shieldbearer': 'trudge', 'unit.paladin': 'trudge',
  'unit.revenant': 'glide', 'unit.archer': 'hop', 'unit.priest': 'glide', 'unit.alchemist': 'hop',
  'unit.bannerman': 'march', 'unit.catapult': 'roll',
  'unit.penitent': 'glide', 'unit.heretic': 'glide', 'unit.leaky': 'hop', 'unit.flask_cat': 'roll', 'unit.usurer': 'trudge',
  'unit.vain_ghoul': 'glide', 'unit.weeping': 'march', 'unit.poet': 'hop', 'unit.princess': 'hop',
  'unit.militia': 'hop', 'unit.arbalest': 'march', 'unit.hunter': 'march', 'unit.rider': 'hop', 'unit.digger': 'trudge', 'unit.pyro': 'hop',
  'combo.pikethrower': 'march', 'combo.templar': 'trudge', 'combo.crusher': 'trudge', 'combo.standardbearer': 'march', 'combo.blessedbow': 'hop',
  'combo.firearcher': 'hop', 'combo.scout': 'scurry', 'combo.alchemist': 'glide', 'combo.siegemaster': 'trudge', 'combo.abbot': 'glide',
};
/** Steps (half-cycles of the phase) per second at a normal walking speed. */
export const CADENCE: Record<Gait, number> = { hop: 9, march: 8, trudge: 5.2, scurry: 15, glide: 4, roll: 6 };

export interface PuppetState {
  seed: number;
  walking: boolean;
  /** world units per second, drives step frequency */
  speed: number;
  action?: { kind: ActionKind; t0: number; dur: number };
  /** units knocked out for the rest of the night */
  down?: { t0: number };
  /** last hit that could not interrupt a swing: still flashes */
  flashAt?: number;
  gait?: Gait;
  /** accumulated walk phase (radians), advanced by the world from distance moved */
  stride?: number;
  /** 0..1 blend between standing and walking, eased by the world */
  walkAmt?: number;
}

export interface Pose {
  x: number; y: number; rot: number; sx: number; sy: number;
  headX: number; headY: number; headRot: number;
  weaponRot: number; weaponX: number; weaponY: number;
  offRot: number;
  offX: number;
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
  strike: 0.42, shoot: 0.5, cast: 0.65, fling: 0.8, hurt: 0.3, pop: 0.5, cheer: 0.9, ram: 0.7,
  slash: 0.48, thrust: 0.44, chop: 0.6, bash: 0.44, slam: 0.82, stab: 0.46, bow: 0.58, xbow: 0.56, throw: 0.62, banner: 0.8, lunge: 0.56,
};

/** Fraction of an action where the blow lands / the shot leaves (VFX + hit timing). */
export const IMPACT: Record<ActionKind, number> = {
  strike: 0.5, shoot: 0.6, cast: 0.5, fling: 0.48, hurt: 0, pop: 0, cheer: 0, ram: 0.6,
  slash: 0.5, thrust: 0.46, chop: 0.52, bash: 0.45, slam: 0.56, stab: 0.32, bow: 0.6, xbow: 0.52, throw: 0.5, banner: 0.5, lunge: 0.5,
};

/** Which attack each character uses. Units and raiders all read differently. */
export const STYLE: Record<string, ActionKind> = {
  'unit.spearman': 'thrust', 'unit.knight': 'slash', 'unit.shieldbearer': 'bash', 'unit.paladin': 'slam',
  'unit.revenant': 'lunge', 'unit.archer': 'bow', 'unit.catapult': 'fling', 'unit.priest': 'cast',
  'unit.alchemist': 'throw', 'unit.bannerman': 'banner',
  'unit.penitent': 'cast', 'unit.heretic': 'cast', 'unit.leaky': 'throw', 'unit.flask_cat': 'fling', 'unit.usurer': 'bash',
  'unit.vain_ghoul': 'slash', 'unit.weeping': 'slash', 'unit.poet': 'banner', 'unit.princess': 'bow',
  'unit.militia': 'thrust', 'unit.arbalest': 'xbow', 'unit.hunter': 'bow', 'unit.rider': 'slash', 'unit.digger': 'slam', 'unit.pyro': 'throw',
  'combo.pikethrower': 'thrust', 'combo.templar': 'slash', 'combo.crusher': 'slam', 'combo.standardbearer': 'banner', 'combo.blessedbow': 'bow',
  'combo.firearcher': 'bow', 'combo.scout': 'xbow', 'combo.alchemist': 'throw', 'combo.siegemaster': 'slam', 'combo.abbot': 'cast',
  'enemy.raider': 'chop', 'enemy.runner': 'stab', 'enemy.brute': 'slam', 'enemy.man_at_arms': 'slash',
  'enemy.crossbow': 'xbow', 'enemy.shaman': 'cast', 'enemy.plague_mother': 'cast', 'enemy.ram': 'ram',
  'enemy.black_knight': 'chop', 'enemy.baron': 'slam', 'enemy.siege_master': 'slam', 'enemy.rat_king': 'cast', 'enemy.raven_queen': 'cast',
  'enemy.wolf': 'stab', 'enemy.bomber': 'throw', 'enemy.thief': 'stab', 'enemy.shieldwall': 'thrust', 'enemy.necro': 'cast',
  'enemy.skeleton': 'slash', 'enemy.standard': 'banner', 'enemy.berserker': 'chop', 'enemy.ogre': 'slam', 'enemy.witch': 'cast',
  'enemy.harpy': 'lunge', 'enemy.sapper': 'slam', 'enemy.mangonel': 'fling', 'enemy.ghost': 'lunge', 'enemy.troll': 'slam',
  'enemy.assassin': 'stab', 'enemy.golem': 'slam', 'enemy.pebble': 'bash', 'enemy.lancer': 'thrust', 'enemy.drummer': 'bash', 'enemy.rat': 'stab',
};
export const attackStyle = (key: string, fallback: ActionKind = 'slash'): ActionKind => STYLE[key] ?? fallback;
const ATTACKS = new Set<ActionKind>(['strike', 'shoot', 'cast', 'fling', 'ram', 'slash', 'thrust', 'chop', 'bash', 'slam', 'stab', 'bow', 'xbow', 'throw', 'banner', 'lunge']);
export const isAttack = (k: ActionKind) => ATTACKS.has(k);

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
  if (kind === 'hurt' && s.action && isAttack(s.action.kind) && now - s.action.t0 < s.action.dur * 0.8) {
    s.flashAt = now;
    return;
  }
  s.action = { kind, t0: now, dur: ACTION_DUR[kind] * durScale };
}

export function rest(): Pose {
  return {
    x: 0, y: 0, rot: 0, sx: 1, sy: 1, headX: 0, headY: 0, headRot: 0,
    weaponRot: 0, weaponX: 0, weaponY: 0, offRot: 0, offX: 0, backRot: 0,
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

  // ---- walking: each gait is its own body language
  const amt = s.walkAmt ?? (s.walking ? 1 : 0);
  if (amt > 0.01) {
    const freq = Math.min(16, 6 + s.speed * 0.35) * slow;
    const ph = s.stride ?? t * freq;
    if (kind === 'humanoid') walkPose(p, s.gait ?? 'hop', ph, amt, heavy, t);
    else {
      // wheels roll, the frame rattles
      const roll = -(s.stride ?? now * s.speed) / 2.5;
      p.footL[2] = roll; p.footR[2] = roll;
      p.y = 0.35 * Math.abs(Math.sin(ph * 1.3)) * amt;
      p.rot = 0.025 * Math.sin(ph) * amt;
    }
  }
  // standing idles that match the gait
  const still = 1 - amt;
  if (still > 0.01 && kind === 'humanoid') {
    if (s.gait === 'glide') {
      p.y += (1.3 + 0.7 * Math.sin(t * 1.7)) * still;
      p.backRot += 0.12 * Math.sin(t * 1.7 - 0.6) * still;
      p.footL[1] -= 0.5 * still; p.footR[1] -= 0.5 * still;
    } else if (s.gait === 'trudge') {
      p.sy *= 1 + 0.025 * Math.sin(t * 1.5) * still;
      p.rot += 0.03 * Math.sin(t * 0.9) * still;
      p.weaponRot += 0.25 * still;
    } else if (s.gait === 'scurry') {
      p.y += Math.abs(Math.sin(t * 5)) * 0.6 * still;
      p.headRot += 0.06 * Math.sin(t * 3.1) * still;
    }
  }

  if (s.flashAt !== undefined) {
    const f = 1 - (now - s.flashAt) / 0.1;
    if (f > 0) p.flash = Math.max(p.flash, 0.8 * f); else s.flashAt = undefined;
  }

  // ---- one-shot actions
  const a = s.action;
  if (a) {
    const u = (now - a.t0) / a.dur;
    if (u >= 1) s.action = undefined;
    else if (u >= 0) applyAction(p, a.kind, u, kind);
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
      // gather (crouch) → float up with the staff raised high → settle
      p.weaponRot += keys(u, [[0, 0], [0.3, 0.6], [0.5, -1.5], [0.8, -1.2], [1, 0]]);
      p.sy *= keys(u, [[0, 1], [0.3, 0.82], [0.5, 1.2], [0.8, 1.06], [1, 1]]);
      p.sx *= keys(u, [[0, 1], [0.3, 1.12], [0.5, 0.9], [1, 1]]);
      p.y += keys(u, [[0, 0], [0.3, 0], [0.5, 3.4], [0.8, 2.6], [1, 0]]);
      p.headY += keys(u, [[0, 0], [0.5, 0.8], [1, 0]]);
      p.headRot += keys(u, [[0, 0], [0.5, -0.2], [1, 0]]);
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
      // back up, then charge into the gate and bounce off
      p.x += keys(u, [[0, 0], [0.45, -6], [0.6, 6], [0.75, 3], [1, 0]]);
      p.rot += keys(u, [[0, 0], [0.45, -0.06], [0.6, 0.1], [0.75, -0.04], [1, 0]]);
      p.sx *= keys(u, [[0, 1], [0.45, 1.05], [0.6, 0.85], [0.75, 1.06], [1, 1]]);
      p.sy *= keys(u, [[0, 1], [0.6, 1.12], [0.75, 0.96], [1, 1]]);
      break;
    }
    case 'slash': {
      // big horizontal sword arc: coil back, smear through, hold the follow-through
      p.weaponRot += keys(u, [[0, 0], [0.4, 2.3], [0.5, -2.3], [0.72, -2.0], [1, 0]]);
      p.rot += keys(u, [[0, 0], [0.4, -0.22], [0.5, 0.3], [0.72, 0.22], [1, 0]]);
      p.x += keys(u, [[0, 0], [0.4, -1.6], [0.5, 4.2], [0.72, 3.4], [1, 0]]);
      p.sx *= keys(u, [[0, 1], [0.4, 0.9], [0.5, 1.28], [0.6, 1.05], [1, 1]]);
      p.sy *= keys(u, [[0, 1], [0.4, 0.88], [0.5, 0.94], [0.72, 1.02], [1, 1]]);
      p.headRot += keys(u, [[0, 0], [0.4, -0.15], [0.52, 0.2], [1, 0]]);
      p.offRot += keys(u, [[0, 0], [0.4, 0.4], [0.5, -0.3], [1, 0]]);
      break;
    }
    case 'thrust': {
      // spear: pull back level, then lunge the whole body behind the point
      p.weaponRot += keys(u, [[0, 0], [0.3, -1.35], [0.46, -1.45], [0.75, -1.4], [1, 0]]);
      p.weaponX += keys(u, [[0, 0], [0.3, -3.5], [0.46, 5.5], [0.75, 4], [1, 0]]);
      p.weaponY += keys(u, [[0, 0], [0.3, -1.5], [0.46, -1.8], [1, 0]]);
      p.x += keys(u, [[0, 0], [0.3, -2.6], [0.46, 5], [0.75, 3.6], [1, 0]]);
      p.rot += keys(u, [[0, 0], [0.3, -0.12], [0.46, 0.2], [1, 0]]);
      p.sx *= keys(u, [[0, 1], [0.3, 0.86], [0.46, 1.3], [0.6, 1.06], [1, 1]]);
      p.sy *= keys(u, [[0, 1], [0.3, 1.06], [0.46, 0.9], [1, 1]]);
      p.footR = [p.footR[0] + keys(u, [[0, 0], [0.46, 3], [0.8, 2], [1, 0]]), p.footR[1], p.footR[2]];
      break;
    }
    case 'chop': {
      // overhead axe: rise on the toes with the blade behind the head, then crash down
      p.weaponRot += keys(u, [[0, 0], [0.42, 2.9], [0.52, -2.1], [0.78, -1.9], [1, 0]]);
      p.y += keys(u, [[0, 0], [0.42, 2.6], [0.52, 0], [1, 0]]);
      p.sy *= keys(u, [[0, 1], [0.42, 1.14], [0.52, 0.76], [0.66, 1.04], [1, 1]]);
      p.sx *= keys(u, [[0, 1], [0.42, 0.9], [0.52, 1.24], [0.66, 0.98], [1, 1]]);
      p.rot += keys(u, [[0, 0], [0.42, -0.3], [0.52, 0.38], [0.78, 0.3], [1, 0]]);
      p.x += keys(u, [[0, 0], [0.42, -1], [0.52, 3.2], [1, 0]]);
      p.headRot += keys(u, [[0, 0], [0.42, -0.25], [0.52, 0.3], [1, 0]]);
      break;
    }
    case 'bash': {
      // shield charge: crouch behind the shield, then ram it forward
      p.offX += keys(u, [[0, 0], [0.32, -1.5], [0.45, 5], [0.7, 3], [1, 0]]);
      p.offRot += keys(u, [[0, 0], [0.32, 0.25], [0.45, -0.35], [1, 0]]);
      p.x += keys(u, [[0, 0], [0.32, -2.2], [0.45, 4.6], [0.7, 3], [1, 0]]);
      p.sx *= keys(u, [[0, 1], [0.32, 0.86], [0.45, 1.3], [0.58, 0.96], [1, 1]]);
      p.sy *= keys(u, [[0, 1], [0.32, 0.9], [0.45, 0.84], [0.58, 1.05], [1, 1]]);
      p.rot += keys(u, [[0, 0], [0.32, 0.12], [0.45, 0.22], [1, 0]]);
      p.weaponRot += keys(u, [[0, 0], [0.32, 0.6], [1, 0]]);
      break;
    }
    case 'slam': {
      // heavy leap: crouch, jump with the weapon behind the back, crash down and shake
      p.sy *= keys(u, [[0, 1], [0.3, 0.74], [0.45, 1.22], [0.56, 0.66], [0.7, 1.08], [0.82, 0.97], [1, 1]]);
      p.sx *= keys(u, [[0, 1], [0.3, 1.2], [0.45, 0.84], [0.56, 1.4], [0.7, 0.95], [1, 1]]);
      p.y += keys(u, [[0, 0], [0.3, 0], [0.45, 9], [0.56, 0], [1, 0]]);
      p.x += keys(u, [[0, 0], [0.3, -1.4], [0.56, 4.5], [0.8, 4], [1, 0]]);
      p.weaponRot += keys(u, [[0, 0], [0.3, 1.4], [0.45, 3], [0.56, -2.4], [0.8, -2.2], [1, 0]]);
      p.rot += keys(u, [[0, 0], [0.3, 0.1], [0.45, -0.25], [0.56, 0.32], [0.8, 0.25], [1, 0]]);
      p.headY += keys(u, [[0, 0], [0.45, 1], [0.56, -1.2], [0.7, 0], [1, 0]]);
      break;
    }
    case 'stab': {
      // quick double jab with a hop between
      p.x += keys(u, [[0, 0], [0.16, -1.5], [0.32, 4], [0.44, 0.6], [0.6, 4.6], [0.78, 0], [1, 0]]);
      p.weaponRot += keys(u, [[0, 0], [0.16, 0.9], [0.32, -1.5], [0.44, 0.6], [0.6, -1.6], [0.78, 0], [1, 0]]);
      p.sx *= keys(u, [[0, 1], [0.16, 0.88], [0.32, 1.22], [0.44, 0.94], [0.6, 1.24], [0.8, 1], [1, 1]]);
      p.y += keys(u, [[0, 0], [0.38, 1.6], [0.5, 0], [1, 0]]);
      p.rot += keys(u, [[0, 0], [0.32, 0.18], [0.44, -0.05], [0.6, 0.2], [1, 0]]);
      break;
    }
    case 'bow': {
      // draw (lean back, squash), hold a beat, snap release, recoil
      p.rot += keys(u, [[0, 0], [0.5, -0.14], [0.6, -0.16], [0.66, 0.12], [1, 0]]);
      p.x += keys(u, [[0, 0], [0.5, -1.2], [0.6, -1.3], [0.68, -2.6], [1, 0]]);
      p.sy *= keys(u, [[0, 1], [0.5, 0.9], [0.6, 0.89], [0.66, 1.1], [0.8, 0.98], [1, 1]]);
      p.sx *= keys(u, [[0, 1], [0.5, 1.08], [0.66, 0.94], [1, 1]]);
      p.weaponRot += keys(u, [[0, 0], [0.5, -0.2], [0.66, 0.28], [1, 0]]);
      p.headRot += keys(u, [[0, 0], [0.5, -0.12], [0.66, 0.08], [1, 0]]);
      break;
    }
    case 'xbow': {
      // shoulder it, fire with a big kick up, crank back down
      p.weaponRot += keys(u, [[0, 0], [0.4, -0.5], [0.52, 0.55], [0.75, -0.2], [1, 0]]);
      p.rot += keys(u, [[0, 0], [0.4, 0.06], [0.52, -0.26], [0.7, 0.05], [1, 0]]);
      p.x += keys(u, [[0, 0], [0.4, 0.4], [0.52, -3.2], [1, 0]]);
      p.sy *= keys(u, [[0, 1], [0.4, 0.94], [0.52, 1.1], [0.7, 0.96], [1, 1]]);
      p.y += keys(u, [[0, 0], [0.52, 1.4], [0.65, 0], [1, 0]]);
      break;
    }
    case 'throw': {
      // overhand lob with a skip
      p.weaponRot += keys(u, [[0, 0], [0.38, 2.6], [0.5, -1.6], [0.7, -1.2], [1, 0]]);
      p.rot += keys(u, [[0, 0], [0.38, -0.22], [0.5, 0.22], [1, 0]]);
      p.y += keys(u, [[0, 0], [0.38, 0.6], [0.5, 2.6], [0.66, 0], [1, 0]]);
      p.x += keys(u, [[0, 0], [0.38, -1.2], [0.5, 2], [1, 0]]);
      p.sy *= keys(u, [[0, 1], [0.38, 0.88], [0.5, 1.14], [0.66, 0.9], [1, 1]]);
      break;
    }
    case 'banner': {
      // plant and wave the banner twice
      p.weaponRot += Math.sin(u * Math.PI * 4) * 0.55 * Math.sin(u * Math.PI);
      p.y += Math.abs(Math.sin(u * Math.PI * 2)) * 2.2;
      p.sy *= 1 + 0.08 * Math.sin(u * Math.PI * 4);
      p.headRot += 0.15 * Math.sin(u * Math.PI * 2);
      break;
    }
    case 'lunge': {
      // the revenant blinks forward through its target and drifts back
      p.x += keys(u, [[0, 0], [0.36, -2.4], [0.5, 8], [0.78, 6.5], [1, 0]]);
      p.weaponRot += keys(u, [[0, 0], [0.36, 1.8], [0.5, -2.4], [0.78, -2.1], [1, 0]]);
      p.sx *= keys(u, [[0, 1], [0.36, 0.8], [0.5, 1.5], [0.62, 1.05], [1, 1]]);
      p.sy *= keys(u, [[0, 1], [0.36, 1.12], [0.5, 0.78], [0.62, 1], [1, 1]]);
      p.rot += keys(u, [[0, 0], [0.36, -0.2], [0.5, 0.35], [1, 0]]);
      p.alpha = keys(u, [[0, 1], [0.44, 1], [0.48, 0.35], [0.56, 1], [1, 1]]);
      break;
    }
    case 'hurt': {
      p.flash = Math.max(p.flash, 0.85 * (1 - easeOut(clamp01(u * 3.2))));
      p.sx *= keys(u, [[0, 1.3], [0.25, 0.86], [0.55, 1.05], [1, 1]], easeOut);
      p.sy *= keys(u, [[0, 0.74], [0.25, 1.12], [0.55, 0.97], [1, 1]], easeOut);
      p.rot += keys(u, [[0, -0.36], [0.5, 0.06], [1, 0]], easeOut);
      p.x += keys(u, [[0, -3], [1, 0]], easeOut);
      p.headRot += keys(u, [[0, -0.4], [0.5, 0.1], [1, 0]], easeOut);
      p.blink = u < 0.5; // squeezed-shut eyes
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

/** Walk cycle for a gait. ph: phase in radians (one footstep per π), amt: 0..1 blend in/out. */
function walkPose(p: Pose, gait: Gait, ph: number, amt: number, heavy: boolean, t: number) {
  const step = Math.sin(ph);
  const hop = Math.abs(step);
  const land = (1 - hop) ** 4; // spikes when a foot hits the ground
  const feet = (stride: number, lift: number, y: number) => {
    p.footL = [-2.4 + stride * step * amt, (Math.max(0, Math.cos(ph)) * lift - y) * amt, 0.35 * step * amt];
    p.footR = [2.2 - stride * step * amt, (Math.max(0, -Math.cos(ph)) * lift - y) * amt, -0.35 * step * amt];
  };
  switch (gait) {
    case 'march': {
      // upright soldier step: knees up, chin bobbing a beat late, weapon shouldered
      p.y = hop * 1.3 * amt;
      p.rot += (0.07 * step + 0.05) * amt;
      p.sy *= 1 - 0.08 * land * amt + 0.04 * hop * amt;
      p.sx *= 1 + 0.06 * land * amt;
      feet(2.2, 2.0, p.y);
      p.headY += (-0.6 * Math.abs(Math.sin(ph - 0.5))) * amt;
      p.headRot += 0.06 * Math.sin(ph - 0.7) * amt;
      p.weaponRot += (0.12 * Math.sin(ph * 2 - 0.4) - 0.15) * amt;
      p.offRot += 0.1 * step * amt;
      p.backRot += 0.22 * hop * amt;
      break;
    }
    case 'trudge': {
      // heavy: slow side-to-side rock, deep landing squash, weapon dragging
      const rock = Math.sin(ph);
      p.y = hop ** 1.6 * (heavy ? 0.55 : 1.1) * amt;
      p.rot += (0.17 * rock + 0.06) * amt;
      p.x += 0.5 * rock * amt;
      p.sy *= 1 - 0.14 * land * amt + 0.03 * hop * amt;
      p.sx *= 1 + 0.12 * land * amt;
      feet(heavy ? 3.6 : 2.8, 1.1, p.y);
      p.headY += -1.0 * land * amt;
      p.headRot += 0.1 * Math.sin(ph - 1) * amt;
      p.weaponRot += (0.35 + 0.1 * Math.sin(ph - 0.8)) * amt;
      p.offRot += -0.12 * rock * amt;
      p.backRot += 0.3 * land * amt;
      break;
    }
    case 'scurry': {
      // fast and low, leaning in, arms pumping, head jittering
      p.y = hop * 1.5 * amt;
      p.rot += (0.2 + 0.08 * step) * amt;
      p.sy *= 1 - 0.1 * land * amt + 0.06 * hop * amt;
      p.sx *= 1 + 0.08 * land * amt;
      feet(1.8, 1.6, p.y);
      p.headRot += (0.08 * Math.sin(ph * 2) - 0.08) * amt;
      p.headY += -0.4 * hop * amt;
      p.weaponRot += 0.55 * Math.sin(ph + 0.6) * amt;
      p.offRot += -0.4 * Math.sin(ph + 0.6) * amt;
      p.backRot += 0.35 * hop * amt;
      break;
    }
    case 'glide': {
      // robed casters hover: slow bob, hem sways, feet barely shuffle
      const bob = Math.sin(ph * 0.5);
      p.y = (1.4 + 0.9 * bob) * amt;
      p.rot += (0.05 * Math.sin(ph * 0.5 + 0.8) + 0.04) * amt;
      p.sy *= 1 + 0.03 * bob * amt;
      feet(0.6, 0.4, 0);
      p.footL[1] -= 0.6 * amt; p.footR[1] -= 0.6 * amt;
      p.headY += 0.3 * Math.sin(ph * 0.5 - 0.6) * amt;
      p.headRot += 0.07 * Math.sin(ph * 0.5 - 1) * amt;
      p.weaponRot += -0.15 * Math.sin(ph * 0.5 + 0.4) * amt;
      p.backRot += 0.25 * Math.sin(ph * 0.5 - 0.5) * amt;
      break;
    }
    default: {
      // hop: the light bouncy paper-puppet waddle
      p.y = hop * (heavy ? 1.1 : 1.8) * amt;
      p.rot += 0.13 * step * amt;
      p.sy *= 1 - 0.09 * land * amt + 0.05 * hop * amt;
      p.sx *= 1 + 0.07 * land * amt;
      feet(1.8, 1.2, p.y);
      p.headY += -0.5 * hop * amt;
      p.headRot += 0.08 * Math.sin(ph - 0.6) * amt;
      p.weaponRot += 0.18 * Math.sin(ph - 0.5) * amt;
      p.backRot += 0.25 * hop * amt;
    }
  }
  void t;
}
