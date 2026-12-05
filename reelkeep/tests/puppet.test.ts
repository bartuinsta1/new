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
    expect(pose(s, 0.001).flash).toBeGreaterThan(0.9);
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
