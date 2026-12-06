// Kuşatma senaryoları: each act opens with a choice of two scenarios (a goal, a
// rule, a reward). Pure helpers; the rules themselves live where they bite
// (spawning, combat, dawn).

import type { Registry } from './registry';
import { Rng } from './rng';
import type { RunState, ScenarioDef } from './types';

/** The scenario running now, if any. */
export function scenarioOf(s: Pick<RunState, 'scenario'>, reg: Registry): ScenarioDef | undefined {
  return s.scenario ? reg.content.scenarios?.find((x) => x.id === s.scenario) : undefined;
}

/**
 * Two scenarios for an act, from their own rng (so the run's spins stay the same).
 * Act I always offers the plain raid first, so a run that never chooses plays it plain.
 */
export function rollScenarios(reg: Registry, seed: number, act: number): string[] {
  const pool = (reg.content.scenarios ?? []).filter((x) => x.act === act).map((x) => x.id);
  if (pool.length <= 2) return pool;
  const rng = new Rng((seed * 31 + act * 977) >>> 0);
  if (act === 1 && pool.includes('raid')) {
    const rest = pool.filter((id) => id !== 'raid');
    return ['raid', rest[rng.int(rest.length)]!];
  }
  const a = pool.splice(rng.int(pool.length), 1)[0]!;
  const b = pool[rng.int(pool.length)]!;
  return [a, b];
}

/** Enemy speed factor from the scenario at this tick of the night. */
export function scenarioSpeed(sc: ScenarioDef | undefined, seconds: number): number {
  if (!sc) return 1;
  const ramp = sc.speedRamp ? Math.min(sc.speedRampMax ?? 0.4, sc.speedRamp * seconds) : 0;
  return (1 + (sc.enemySpeed ?? 0)) * (1 + ramp);
}
