// Hücum: the army marches out and storms the region lord's fort. The same 2D
// field turned around: our units walk left from the castle, the fort stands at
// the far end of the road, its guards hold the gate and its archers the wall.
// Melee walk in front, shooters keep behind them, healers and banners follow.
// When the front line falls the shooters press on alone, and guards under fire charge:
// neither side may ever stand and wait for the other (tests/standoff.test.ts).
// The fort falls when its gate breaks; the march fails if every soldier falls
// or time runs out. The king walks along to die gloriously and, as always, can't.
//
// Pure and deterministic like combat.ts: Game owns the start and the end.

import { collectDead, finish, heavyBlow, LANE_W, phoenixRise, TICKS_PER_SECOND, type CombatResult } from './combat';
import type { EventBus } from './events';
import type { Registry } from './registry';
import type { Modifiers } from './relics';
import { synergy } from './synergy';
import type { EnemyInstance, Formation, NightDef, PendingSpawn, RunState, UnitInstance } from './types';
import { effectiveStats, gearOf, wornDef, zoneAura } from './units';
import { T } from '../i18n/index';

const DT = 1 / TICKS_PER_SECOND;
/** Where the fort's gate stands, and where its guards and archers wait. */
export const FORT_X = 48;
export const POST_X = { gate: 60, wall: 38 } as const;
/** How far gate guards step out to meet an army that is still coming. A wounded guard, a
 *  reinforcement, or any guard facing an army without a front line charges past this. */
const SALLY = 60;
/** Where the army sets off (just outside our own gate). */
export const MARCH_FROM = 176;
export const ASSAULT_SECONDS = 100;
const MARCH_SPEED = 11;

/**
 * Reinforcement waves. While the fort stands it keeps sending defenders out of its gate, wave
 * after wave, on a fixed and announced rhythm, so the march is a race: break the gate before
 * the waves wear the army down. Kept fair three ways: the rhythm never speeds up, a wave is never
 * more than WAVE_MAX strong, and the more the gate is cracked the weaker the defenders it can
 * still send (see waveHp). Breaking a whole wave pays a little gold.
 */
export const WAVE_FIRST = 8;
export const WAVE_EVERY = 13;
export const WAVE_MAX = 4;
/** Reinforcements are lighter than the posted guards. */
const WAVE_HP = 0.6;
export const WAVE_BOUNTY = 1;

/** The night's reinforcement waves: the enemy kinds of its groups (and gate posts), in turn. */
export function assaultWaves(night: NightDef, hpMult: number, atkMult: number): PendingSpawn[] {
  const a = night.assault!;
  const kinds = [...new Set([...night.groups.map((g) => g.enemy), ...a.posts.filter((p) => p.post === 'gate').map((p) => p.enemy)])];
  const out: PendingSpawn[] = [];
  for (let k = 0; WAVE_FIRST + k * WAVE_EVERY <= ASSAULT_SECONDS - 15; k++) {
    const n = Math.min(WAVE_MAX, 2 + Math.floor(k / 2));
    for (let i = 0; i < n; i++) {
      out.push({ enemy: kinds[(k + i) % kinds.length]!, atTick: Math.round((WAVE_FIRST + k * WAVE_EVERY + i * 0.7) * TICKS_PER_SECOND), hpMult: hpMult * WAVE_HP, atkMult, wave: k + 1 });
    }
  }
  return out;
}

/** A cracked gate sends weaker defenders: full strength at a whole gate, 60% at a broken one. */
export const waveHp = (fortHp: number, fortMax: number) => 0.6 + 0.4 * Math.max(0, fortHp) / Math.max(1, fortMax);

/** The day's march order: what each formation trades. */
export const FORMATION_DEFS: Record<Formation, { name: string; text: string; march: number; atk: number; taken: number; fort: number }> = {
  wall: { name: T('Kalkan Duvarı'), text: T('Kalkanlar önde, oklar arkada. Dengeli yürüyüş.'), march: 1, atk: 1, taken: 1, fort: 1 },
  storm: { name: T('Yıldırım Hücumu'), text: T('Koşarak gider, sert vurur (+%20); ama darbeler de sert gelir (+%25).'), march: 1.6, atk: 1.2, taken: 1.25, fort: 1 },
  siege: { name: T('Kuşatma Düzeni'), text: T('Yavaş yürür, kapıya %60 fazla vurur; muhafızlara %20 az.'), march: 0.75, atk: 0.8, taken: 1, fort: 1.6 },
};

const dist2 = (x1: number, z1: number, x2: number, z2: number) => Math.hypot(x1 - x2, (z1 - z2) * LANE_W);

/** A marching unit's depth: units of a zone spread over the lanes. */
export function marchZ(s: RunState, u: UnitInstance): number {
  const mates = s.units.filter((o) => o.slot === u.slot).sort((a, b) => a.uid - b.uid);
  const i = mates.indexOf(u), n = mates.length;
  return n <= 1 ? 0 : -0.8 + (1.6 * i) / (n - 1);
}

/** Set the field: guards at their posts, soldiers lined up for the march. */
export function setupAssault(s: RunState, reg: Registry, night: NightDef, hpMult: number, atkMult: number): void {
  const a = night.assault!;
  s.enemies = [];
  for (const p of a.posts) {
    for (let i = 0; i < p.count; i++) {
      const def = reg.enemy(p.enemy);
      const eid = s.nextUid++;
      const hp = Math.round(def.hp * hpMult);
      const z = p.count <= 1 ? 0 : -0.9 + (1.8 * i) / (p.count - 1);
      const e: EnemyInstance = { eid, def: def.id, x: POST_X[p.post] + ((i * 5) % 9), z, hp, maxHp: hp, cd: (i * 3) % 10, post: p.post };
      if (atkMult !== 1) e.pow = atkMult;
      s.enemies.push(e);
    }
  }
  const fortMax = Math.round(a.fortHp * hpMult);
  const waves = s.pending.reduce((n, p) => Math.max(n, p.wave ?? 0), 0);
  s.assault = { fortHp: fortMax, fortMax, ticksLeft: ASSAULT_SECONDS * TICKS_PER_SECOND, wave: 0, waves, nextWaveTick: s.pending[0]?.atTick };
  // melee lead, shooters behind, healers and banners at the rear
  const back = { gate: 0, courtyard: 6, wall: 22, tower: 30 } as const;
  for (const u of s.units) if (u.slot !== 'bench') u.x = MARCH_FROM + back[u.slot];
}

export function stepAssault(s: RunState, reg: Registry, bus: EventBus, m: Modifiers): CombatResult {
  const b = reg.content.balance;
  const a = s.assault!;
  const syn = synergy(s.units, reg);
  const f = FORMATION_DEFS[s.formation ?? 'wall'];
  s.tick++;
  a.ticksLeft--;

  const hurtUnit = (u: UnitInstance, dmg: number) => {
    if (!u.alive) return;
    u.hp -= dmg * f.taken;
    if (u.hp <= 0 && syn.kutsal >= 3 && !u.revived && (reg.unit(u.def).tags ?? []).includes('kutsal')) {
      u.revived = true;
      u.hp = Math.round(effectiveStats(wornDef(reg, u, syn), u.tier, u.slot, b, m, u, s.curse).maxHp / 2);
      bus.emit({ type: 'unitRevived', uid: u.uid });
      return;
    }
    if (u.hp <= 0 && phoenixRise(s, reg, bus, m, u, syn)) return;
    if (u.hp <= 0) { u.hp = 0; u.alive = false; bus.emit({ type: 'unitFell', uid: u.uid }); }
  };

  // reinforcement waves pour out of the fort's gate while it stands
  while (a.fortHp > 0 && s.pending.length && s.pending[0]!.atTick <= s.tick) {
    const p = s.pending.shift()!;
    const def = reg.enemy(p.enemy);
    const eid = s.nextUid++;
    const hp = Math.max(1, Math.round(def.hp * p.hpMult * waveHp(a.fortHp, a.fortMax)));
    const e: EnemyInstance = { eid, def: def.id, x: FORT_X + 4, z: ((eid * 7919) % 13) / 6 - 1, hp, maxHp: hp, cd: 0, post: 'gate' };
    if (p.atkMult && p.atkMult !== 1) e.pow = p.atkMult;
    if (p.wave) {
      e.wave = p.wave;
      if (p.wave > (a.wave ?? 0)) {
        a.wave = p.wave;
        bus.emit({ type: 'assaultWave', wave: p.wave, waves: a.waves ?? p.wave, count: s.pending.filter((q) => q.wave === p.wave).length + 1 });
      }
    }
    s.enemies.push(e);
    bus.emit({ type: 'enemySpawned', eid, def: def.id });
  }
  a.nextWaveTick = s.pending.find((q) => (q.wave ?? 0) > (a.wave ?? 0))?.atTick;

  const army = () => s.units.filter((u) => u.alive && u.slot !== 'bench' && u.x !== undefined);
  const living = () => s.enemies.filter((e) => e.hp > 0);
  const roleOf = (u: UnitInstance) => reg.unit(u.def).role;
  const fighters = army().filter((u) => roleOf(u) !== 'healer' && roleOf(u) !== 'support');
  const melee = fighters.filter((u) => roleOf(u) === 'melee');
  const led = melee.length > 0; // a front line still leads the march
  const front = Math.min(...(led ? melee : fighters.length ? fighters : army()).map((u) => u.x!), MARCH_FROM);
  const stride = MARCH_SPEED * f.march * DT;
  /** healers and banners walk to their place behind the front, never jump there */
  const follow = (u: UnitInstance, x: number) => { u.x = u.x! + Math.max(-stride * 1.3, Math.min(stride * 1.3, x - u.x!)); };

  // 1. the army
  for (const u of army()) {
    if (u.poison) { if (s.tick < u.poison.until) hurtUnit(u, u.poison.perTick); else u.poison = undefined; if (!u.alive) continue; }
    if (u.stunUntil !== undefined && s.tick < u.stunUntil) continue;
    const def = wornDef(reg, u, syn);
    const gear = gearOf(reg, u);
    const st = effectiveStats(def, u.tier, u.slot, b, m, u, s.curse);
    const atk0 = Math.round(st.atk * (1 + zoneAura(s.units, u.slot, reg, m)));
    const atk1 = s.tick < s.buff.untilTick ? Math.round(atk0 * (1 + s.buff.atk)) : atk0;
    const atk = gear?.fury && u.hp < st.maxHp / 2 ? Math.round(atk1 * (1 + gear.fury)) : atk1;
    if (gear?.regen && u.hp < st.maxHp) u.hp = Math.min(st.maxHp, u.hp + st.maxHp * gear.regen * DT);
    const uz = marchZ(s, u);
    const isMelee = def.role === 'melee';
    const reach = isMelee ? b.meleeReach : st.range;
    const canHit = (e: EnemyInstance) => isMelee
      ? !reg.enemy(e.def).fly && Math.abs(u.x! - e.x) <= reach
      : dist2(u.x!, uz, e.x, e.z) <= reach + 2;
    // arrows pass through phantoms: never waste a shot on (or halt for) what cannot be hurt
    const harmless = (e: EnemyInstance) => isMelee ? !!reg.enemy(e.def).fly : def.role === 'ranged' && !def.holy && !!reg.enemy(e.def).phantom;
    const targets = living().filter((e) => !harmless(e) && canHit(e)).sort((p, q) => q.x - p.x);
    const fortInReach = a.fortHp > 0 && u.x! - FORT_X <= reach;
    // walk on while nothing is in reach; shooters never pass a living front line
    if (!targets.length && !fortInReach && def.role !== 'support' && def.role !== 'healer') {
      const blocked = living().some((e) => !harmless(e) && e.x <= u.x! && u.x! - e.x < (isMelee ? reach - 1 : 4));
      const limit = isMelee || !led ? FORT_X + reach - 2 : front + 10;
      if (!blocked && u.x! > limit) u.x = Math.max(limit, u.x! - stride * (def.id === 'rider' ? 1.5 : 1));
    }
    if (def.role === 'support') { follow(u, Math.max(front + 8, Math.min(u.x!, front + 14))); continue; }
    if (def.role === 'healer' && u.x! > front + 18) follow(u, front + 18);
    if (u.cd > 0) u.cd--;
    if (u.cd > 0) continue;
    let acted = false;
    if (def.role === 'healer') {
      const t = army().map((o) => ({ o, max: effectiveStats(wornDef(reg, o, syn), o.tier, o.slot, b, m, o, s.curse).maxHp }))
        .filter(({ o, max }) => o.hp < max || o.poison).sort((p, q) => p.o.hp / p.max - q.o.hp / q.max)[0];
      if (t) {
        const amount = Math.min(atk, t.max - t.o.hp);
        t.o.hp += amount; t.o.poison = undefined;
        bus.emit({ type: 'unitHealed', uid: u.uid, target: t.o.uid, amount });
        acted = true;
      }
    } else if (targets.length) {
      const target = targets[0]!;
      const hits = def.role === 'splash' ? living().filter((e) => dist2(e.x, e.z, target.x, target.z) <= (def.splash ?? 0))
        : def.pierce ? targets.slice(0, def.pierce) : [target];
      const heavy = heavyBlow(m, u);
      for (const e of hits) {
        const edef = reg.enemy(e.def);
        let dmg = Math.max(1, Math.round(atk * f.atk * heavy * (edef.boss ? 1 + m.bossSlayer : 1)) - (edef.armor ?? 0));
        if (edef.phantom && def.role === 'ranged' && !def.holy) dmg = 0;
        const was = e.hp > 0;
        e.hp -= dmg;
        if (dmg > 0) finish(m, gear, e, edef);
        bus.emit({ type: 'unitAttacked', uid: u.uid, eid: e.eid, damage: dmg, ...(dmg === 0 ? { blocked: true } : {}) });
        if (def.slow) { e.slowUntil = s.tick + 3 * TICKS_PER_SECOND; e.slowBy = def.slow; }
        if (def.killGrow && was && e.hp <= 0) u.kills = (u.kills ?? 0) + 1;
        const drink = (gear?.lifesteal ?? 0) + (m.vamp[def.role] ?? 0);
        if (drink && dmg > 0) u.hp = Math.min(st.maxHp, u.hp + Math.max(1, Math.round(dmg * drink)));
        if (m.chill && def.role === 'ranged' && dmg > 0) { e.slowUntil = Math.max(e.slowUntil ?? 0, s.tick + 2 * TICKS_PER_SECOND); e.slowBy = Math.max(e.slowBy ?? 0, m.chill); }
        if (gear?.bounty && was && e.hp <= 0) { s.gold += gear.bounty; bus.emit({ type: 'goldChanged', gold: s.gold, delta: gear.bounty, reason: 'bounty' }); }
      }
      acted = true;
    } else if (fortInReach) {
      // stone and fire break gates best
      const dmg = Math.round(atk * f.fort * (def.role === 'splash' ? 1.6 : 1));
      a.fortHp = Math.max(0, a.fortHp - dmg);
      bus.emit({ type: 'fortHit', uid: u.uid, damage: dmg, fortHp: a.fortHp });
      acted = true;
    }
    if (acted) u.cd = st.cooldown;
  }
  const before = new Set(s.enemies.filter((e) => e.wave).map((e) => e.wave!));
  collectDead(s, reg, bus, m);
  for (const w of before) {
    if (s.enemies.some((e) => e.wave === w) || s.pending.some((p) => p.wave === w)) continue;
    s.gold += WAVE_BOUNTY;
    bus.emit({ type: 'goldChanged', gold: s.gold, delta: WAVE_BOUNTY, reason: 'wave' });
    bus.emit({ type: 'assaultWaveBroken', wave: w });
  }

  // 2. the fort's guards
  for (const e of living()) {
    const def = reg.enemy(e.def);
    if (def.regen) e.hp = Math.min(e.maxHp, e.hp + def.regen * DT);
    if (def.heal && s.tick % (def.cooldown * 2) === 0) {
      for (const o of living()) if (o !== e && Math.abs(o.x - e.x) < 40) o.hp = Math.min(o.maxHp, o.hp + def.heal);
    }
    if (def.hex && s.tick % Math.round(def.hex * TICKS_PER_SECOND) === 0) {
      s.curse++;
      bus.emit({ type: 'curseHexed', eid: e.eid, curse: s.curse });
    }
    if (e.stunUntil !== undefined && s.tick < e.stunUntil) continue;
    const soldiers = army();
    if (!soldiers.length) break;
    const range = def.bombard ? def.bombard.range + 20 : def.ranged ? def.ranged + (e.post === 'wall' ? 25 : 0) : b.meleeReach;
    const near = soldiers.map((u) => ({ u, d: def.ranged || def.bombard ? dist2(e.x, e.z, u.x!, marchZ(s, u)) : Math.abs(u.x! - e.x) }))
      .sort((p, q) => p.d - q.d)[0];
    // gate guards step out to meet the army; once hurt, or with no front line to fear, they charge
    if (!def.ranged && !def.bombard && e.post === 'gate' && near && near.d > range) {
      const slow = e.slowUntil !== undefined && s.tick < e.slowUntil ? 1 - (e.slowBy ?? 0) : 1;
      const roused = e.hp < e.maxHp || !!e.wave || !led;
      const way = Math.sign(near.u.x! - e.x);
      if (way < 0 || roused || e.x < POST_X.gate + SALLY) e.x += way * Math.min(def.speed * DT * slow, near.d);
      if (def.flank) e.z += Math.sign(marchZ(s, near.u) - e.z) * 0.05;
    }
    if (e.cd > 0) e.cd--;
    if (e.cd > 0 || !near || near.d > range) continue;
    e.cd = def.cooldown;
    let dmg = Math.round(def.atk * (e.pow ?? 1));
    if (def.charge && !e.used) { dmg *= def.charge; e.used = true; }
    if (def.explode) {
      for (const u of soldiers) if (dist2(e.x, e.z, u.x!, marchZ(s, u)) <= def.explode.radius) hurtUnit(u, Math.round(def.explode.damage * (e.pow ?? 1) * 0.6));
      bus.emit({ type: 'enemyExploded', eid: e.eid, x: e.x, z: e.z, radius: def.explode.radius });
      e.hp = 0;
      continue;
    }
    if (def.bombard) {
      for (const u of soldiers) if (dist2(near.u.x!, marchZ(s, near.u), u.x!, marchZ(s, u)) <= def.bombard.splash) hurtUnit(u, Math.round(dmg * 0.6));
      bus.emit({ type: 'enemyBombarded', eid: e.eid, x: near.u.x!, z: marchZ(s, near.u) });
      continue;
    }
    const u = near.u;
    hurtUnit(u, dmg);
    bus.emit({ type: 'enemyAttacked', eid: e.eid, target: 'unit', uid: u.uid, damage: dmg });
    const gear = gearOf(reg, u);
    if (gear?.thorns && !def.ranged) e.hp -= Math.max(1, Math.round(dmg * gear.thorns));
    if (def.stun && u.alive && !gear?.ward) { u.stunUntil = s.tick + Math.round(def.stun * TICKS_PER_SECOND); bus.emit({ type: 'unitStunned', uid: u.uid, seconds: def.stun }); }
    if (def.poison && u.alive && !gear?.ward) u.poison = { perTick: def.poison * DT, until: s.tick + 4 * TICKS_PER_SECOND };
  }
  collectDead(s, reg, bus, m);

  if (a.fortHp <= 0) return { nightOver: true, kingDead: false };
  // healers and banners cannot take a fort alone: the march is over with the last fighter
  if (!army().some((u) => roleOf(u) !== 'healer' && roleOf(u) !== 'support') || a.ticksLeft <= 0) return { nightOver: true, kingDead: false };
  return { nightOver: false, kingDead: false };
}
