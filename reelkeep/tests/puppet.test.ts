import { describe, expect, it } from 'vitest';
import { ACTION_DUR, easeBack, keys, pose, startAction, type PuppetState } from '../src/render3d/puppet';

const fresh = (): PuppetState => ({ seed: 0.3, walking: false, speed: 10 });
const finite = (p: ReturnType<typeof pose>) => Object.values(p).flat().every((v) => typeof v === 'boolean' || Number.isFinite(v));

describe('puppet poses', () => {
  it('idle breathes but stays planted', () => {
    const s = fresh();
    for (let t = 0; t < 5; t += 0.07) {
      const p = pose(s, t);
      expect(finite(p)).toBe(true);
      expect(p.y).toBe(0);
      expect(Math.abs(p.sy - 1)).toBeLessThan(0.05);
    }
  });

  it('walking hops off the ground and lands with a squash', () => {
    const s = { ...fresh(), walking: true };
    let maxY = 0, minSy = 2;
    for (let t = 0; t < 2; t += 0.01) { const p = pose(s, t); maxY = Math.max(maxY, p.y); minSy = Math.min(minSy, p.sy); }
    expect(maxY).toBeGreaterThan(1);
    expect(minSy).toBeLessThan(0.95);
  });

  it('a strike winds up backwards before swinging forward, then settles', () => {
    const s = fresh();
    startAction(s, 'strike', 0);
    const d = ACTION_DUR.strike;
    const windUp = pose(s, d * 0.38), swing = pose(s, d * 0.52);
    expect(windUp.weaponRot).toBeGreaterThan(1);   // raised back
    expect(windUp.x).toBeLessThan(0);              // leans away first (anticipation)
    expect(swing.weaponRot).toBeLessThan(-1);      // smear forward
    expect(swing.x).toBeGreaterThan(2);            // lunge
    pose(s, d + 0.01);
    expect(s.action).toBeUndefined();              // action ends on time
  });

  it('a hurt flashes white and does not interrupt a landing swing', () => {
    const s = fresh();
    startAction(s, 'hurt', 0);
    expect(pose(s, 0.001).flash).toBeGreaterThan(0.8);
    const t = fresh();
    startAction(t, 'strike', 0);
    startAction(t, 'hurt', ACTION_DUR.strike * 0.3);
    expect(t.action?.kind).toBe('strike');
  });

  it('pop-in overshoots then settles at full size', () => {
    expect(Math.max(...Array.from({ length: 50 }, (_, i) => easeBack(i / 49)))).toBeGreaterThan(1.05);
    const s = fresh();
    startAction(s, 'pop', 0);
    expect(pose(s, 0).grow).toBeCloseTo(0, 5);
    expect(pose(s, ACTION_DUR.pop * 0.999).grow).toBeCloseTo(1, 1);
  });

  it('knocked-out units tip over and stay down', () => {
    const s = { ...fresh(), down: { t0: 0 } };
    const p = pose(s, 2);
    expect(p.rot).toBeGreaterThan(1.3);
    expect(p.alpha).toBeLessThan(1);
  });

  it('machines roll their wheels instead of hopping', () => {
    const s = { ...fresh(), walking: true, speed: 20 };
    const a = pose(s, 0.5, 'ram'), b = pose(s, 1, 'ram');
    expect(a.footL[2]).not.toBe(b.footL[2]);
    expect(a.y).toBeLessThan(0.5);
  });

  it('every action stays finite across its whole duration', () => {
    for (const kind of Object.keys(ACTION_DUR) as (keyof typeof ACTION_DUR)[]) {
      for (const rig of ['humanoid', 'catapult', 'ram'] as const) {
        const s = fresh();
        startAction(s, kind, 0);
        for (let t = 0; t <= ACTION_DUR[kind]; t += 0.02) expect(finite(pose(s, t, rig))).toBe(true);
      }
    }
  });

  it('keyframes interpolate and clamp', () => {
    const k: [number, number][] = [[0, 0], [0.5, 10], [1, 0]];
    expect(keys(-1, k)).toBe(0);
    expect(keys(0.5, k)).toBe(10);
    expect(keys(2, k)).toBe(0);
    expect(keys(0.25, k)).toBeGreaterThan(0);
  });
});

describe('character attack styles', () => {
  const styles = ['slash', 'thrust', 'chop', 'bash', 'slam', 'stab', 'bow', 'xbow', 'throw', 'banner', 'lunge'] as const;
  it('every style stays finite, lands at its impact beat and ends on time', async () => {
    const { IMPACT } = await import('../src/render3d/puppet');
    for (const k of styles) {
      const s = fresh();
      startAction(s, k, 0);
      for (let t = 0; t < ACTION_DUR[k]; t += 0.01) expect(finite(pose(s, t))).toBe(true);
      expect(IMPACT[k]).toBeGreaterThan(0);
      expect(IMPACT[k]).toBeLessThan(1);
      pose(s, ACTION_DUR[k] + 0.01);
      expect(s.action).toBeUndefined();
    }
  });
  it('melee styles move the body toward the target at impact', () => {
    for (const k of ['slash', 'thrust', 'chop', 'bash', 'slam', 'lunge'] as const) {
      const s = fresh();
      startAction(s, k, 0);
      // a few frames after impact the puppet is clearly forward
      const imp = { slash: 0.5, thrust: 0.46, chop: 0.52, bash: 0.45, slam: 0.56, lunge: 0.5 }[k];
      expect(pose(s, ACTION_DUR[k] * imp).x).toBeGreaterThan(2);
    }
  });
  it('every character has its own style, and enemies attack too', async () => {
    const { STYLE } = await import('../src/render3d/puppet');
    expect(STYLE['enemy.raider']).toBe('chop');
    expect(STYLE['enemy.brute']).toBe('slam');
    expect(new Set(Object.values(STYLE)).size).toBeGreaterThan(10);
  });
  it('a hit during a swing still flashes but keeps the swing', () => {
    const s = fresh();
    startAction(s, 'chop', 0);
    startAction(s, 'hurt', 0.2);
    expect(s.action?.kind).toBe('chop');
    expect(pose(s, 0.21).flash).toBeGreaterThan(0.4);
  });
  it('a delayed start waits instead of being dropped', () => {
    const s = fresh();
    startAction(s, 'cheer', 0.5);
    pose(s, 0.1);
    expect(s.action?.kind).toBe('cheer');
  });
});

describe('gaits', () => {
  const gaits = ['hop', 'march', 'trudge', 'scurry', 'glide'] as const;
  it('every gait is finite, blends in from standing and lifts the feet', async () => {
    for (const g of gaits) {
      const s: PuppetState = { ...fresh(), gait: g, walking: true, walkAmt: 0, stride: 0 };
      const still = pose(s, 0);
      s.walkAmt = 1;
      let lift = 0;
      for (let ph = 0; ph < Math.PI * 2; ph += 0.1) { s.stride = ph; const p = pose(s, 0); expect(finite(p)).toBe(true); lift = Math.max(lift, p.footL[1], p.footR[1], p.y); }
      expect(lift).toBeGreaterThan(0.3);
      expect(finite(still)).toBe(true);
    }
  });
  it('the phase comes from distance travelled, so a speed change never jumps the cycle', () => {
    const s: PuppetState = { ...fresh(), gait: 'march', walking: true, walkAmt: 1, stride: 1.2, speed: 5 };
    const a = pose(s, 100);
    s.speed = 50;
    const b = pose(s, 100);
    expect(b.y).toBeCloseTo(a.y, 6);
  });
  it('heavy trudge sways more than a march, scurry leans further forward', () => {
    const sway = (g: 'march' | 'trudge') => Math.max(...Array.from({ length: 40 }, (_, i) => pose({ ...fresh(), gait: g, walking: true, walkAmt: 1, stride: i * 0.16 }, 0).rot));
    expect(sway('trudge')).toBeGreaterThan(sway('march'));
    const lean = pose({ ...fresh(), gait: 'scurry', walking: true, walkAmt: 1, stride: 0 }, 0).rot;
    expect(lean).toBeGreaterThan(0.12);
  });
});
