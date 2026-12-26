// Night combat (Savaş 2.0): a deterministic siege on a 2D field, one tick at a time.
// Enemies walk in from the left (x = spawnX) toward the gate, courtyard and king,
// each on its own depth lane z (-1 near .. 1 far). The stage is 3D, the battle reads
// like 2D: distances for shots and blasts use x and depth, melee steps sideways.
//
// Everything interacts: shields knock raiders back, ogres stun guards, bombers blow
// up at the gate, harpies fly over it, sappers dig under it, thieves climb it, shield
// walls cover the ones behind, necromancers raise the fallen, drummers hurry the rest.

import type { EventBus } from './events';
import type { Registry } from './registry';
import type { EnemyDef, EnemyInstance, GearPatch, RunState, UnitInstance, ZoneId } from './types';
import type { Modifiers } from './relics';
import { effectiveStats, gearOf, wornDef, zoneAura } from './units';
import { scenarioOf, scenarioSpeed } from './scenario';
import { synergy, type Synergy } from './synergy';

export const TICKS_PER_SECOND = 10;
const DT = 1 / TICKS_PER_SECOND;
/** Enemies stop this far before the line they are attacking. */
const STOP_OFFSET = 4;
/** One unit of depth (z) in px, for 2D distances. */
export const LANE_W = 18;
/** Most risen dead a necromancer keeps walking at once. */
const RAISE_MAX = 2;

export interface CombatResult {
  nightOver: boolean;
  kingDead: boolean;
}

/** Deterministic spawn depth from an id: raiders spread over the lanes. */
export const laneOf = (eid: number) => ((eid * 7919) % 13) / 6 - 1;

/** Where a defender stands: its zone's x and a depth spread over the zone's slots. */
export function unitZ(s: RunState, u: UnitInstance): number {
  const mates = s.units.filter((o) => o.slot === u.slot).sort((a, c) => a.uid - c.uid);
  const i = mates.indexOf(u), n = mates.length;
  return n <= 1 ? 0 : -0.8 + (1.6 * i) / (n - 1);
}

const dist2 = (x1: number, z1: number, x2: number, z2: number) => Math.hypot(x1 - x2, (z1 - z2) * LANE_W);

export function stepNight(s: RunState, reg: Registry, bus: EventBus, m: Modifiers): CombatResult {
  const b = reg.content.balance;
  const syn = synergy(s.units, reg);
  const sc = scenarioOf(s, reg);
  const scSpeed = scenarioSpeed(sc, s.tick / TICKS_PER_SECOND);
  const hurtUnit = (u: UnitInstance, dmg: number) => {
    if (!u.alive) return;
    u.hp -= dmg;
    if (u.hp <= 0 && syn.kutsal >= 3 && !u.revived && (reg.unit(u.def).tags ?? []).includes('kutsal')) {
      // Kutsal 6: the fallen holy rise once a night, at half strength
      u.revived = true;
      u.hp = Math.round(effectiveStats(wornDef(reg, u, syn), u.tier, u.slot, b, m, u, s.curse).maxHp / 2);
      bus.emit({ type: 'unitRevived', uid: u.uid });
      return;
    }
    if (u.hp <= 0 && phoenixRise(s, reg, bus, m, u, syn)) return;
    if (u.hp <= 0) {
      u.hp = 0;
      u.alive = false;
      bus.emit({ type: 'unitFell', uid: u.uid });
    }
  };

  // 1. spawns
  while (s.pending.length && s.pending[0]!.atTick <= s.tick) {
    const p = s.pending.shift()!;
    const def = reg.enemy(p.enemy);
    const maxHp = Math.round(def.hp * p.hpMult * (1 + (syn.lanetli >= 3 ? 0 : b.curseHpPerStack * s.curse * (1 - m.curseWard))));
    const eid = s.nextUid++;
    const e: EnemyInstance = { eid, def: def.id, x: b.spawnX, z: laneOf(eid), hp: maxHp, maxHp, cd: 0 };
    if (p.atkMult && p.atkMult !== 1) e.pow = p.atkMult;
    if (def.burrow) e.under = true;
    s.enemies.push(e);
    bus.emit({ type: 'enemySpawned', eid: e.eid, def: e.def });
  }

  // 2. defenders act
  const living = () => s.enemies.filter((e) => e.hp > 0 && !e.under);
  for (const u of s.units) {
    if (!u.alive || u.slot === 'bench') continue;
    // poison ticks even on the stunned
    if (u.poison) {
      if (s.tick < u.poison.until) hurtUnit(u, u.poison.perTick);
      else u.poison = undefined;
      if (!u.alive) continue;
    }
    if (u.stunUntil !== undefined && s.tick < u.stunUntil) continue;
    const def = wornDef(reg, u, syn);
    const gear = gearOf(reg, u);
    if (def.role === 'support') continue; // banners only lift the others
    const st = effectiveStats(def, u.tier, u.slot, b, m, u, s.curse);
    const lifted = Math.round(st.atk * (1 + zoneAura(s.units, u.slot, reg, m)));
    const calm = s.tick < s.buff.untilTick ? Math.round(lifted * (1 + s.buff.atk)) : lifted;
    const atk = gear?.fury && u.hp < st.maxHp / 2 ? Math.round(calm * (1 + gear.fury)) : calm;
    if (gear?.regen && u.hp < st.maxHp) u.hp = Math.min(st.maxHp, u.hp + st.maxHp * gear.regen * DT);
    if (!st.active) continue;
    if (u.cd > 0) u.cd--;
    if (u.cd > 0) continue;
    const ux = b.zoneX[u.slot], uz = unitZ(s, u);
    let acted = false;

    if (def.role === 'healer') {
      const target = s.units
        .filter((o) => o.alive && o.slot !== 'bench')
        .map((o) => ({ o, max: effectiveStats(wornDef(reg, o, syn), o.tier, o.slot, b, m, o, s.curse).maxHp }))
        .filter(({ o, max }) => o.hp < max || o.poison)
        .sort((x, y) => x.o.hp / x.max - y.o.hp / y.max)[0];
      if (target) {
        const amount = Math.min(atk, target.max - target.o.hp);
        target.o.hp += amount;
        target.o.poison = undefined; // a healer's touch cures poison
        bus.emit({ type: 'unitHealed', uid: u.uid, target: target.o.uid, amount });
        acted = true;
      }
    } else {
      const melee = def.role === 'melee';
      // melee steps sideways (x only) but cannot reach flyers; shots measure x and depth
      const reach = (e: EnemyInstance) => melee
        ? !reg.enemy(e.def).fly && Math.abs(ux - e.x) <= st.range
        : dist2(ux, uz, e.x, e.z) <= st.range + 2;
      const inRange = living().filter(reach).sort((x, y) => y.x - x.x || Math.abs(x.z - uz) - Math.abs(y.z - uz));
      const target = inRange[0];
      if (target) {
        const hits = def.role === 'splash'
          ? living().filter((e) => dist2(e.x, e.z, target.x, target.z) <= (def.splash ?? 0))
          : def.pierce ? inRange.slice(0, def.pierce) : [target];
        const heavy = heavyBlow(m, u);
        for (const e of hits) {
          const edef = reg.enemy(e.def);
          let dmg = Math.max(1, Math.round(atk * heavy * (edef.boss ? 1 + m.bossSlayer : 1)) - (edef.armor ?? 0));
          let blocked = false;
          // phantoms: plain shots pass through; blades, blasts and the holy hurt them
          if (edef.phantom && def.role === 'ranged' && !def.holy) { dmg = 0; blocked = true; }
          // a shield wall in front (closer to the castle, same lane) soaks up shots
          if (!blocked && (def.role === 'ranged' || def.role === 'splash')) {
            const wall = living().find((w) => w !== e && (reg.enemy(w.def).shieldWall ?? 0) > 0 && w.x > e.x && w.x - e.x < 26 && Math.abs(w.z - e.z) < 0.45);
            if (wall) { dmg = Math.max(1, Math.round(dmg * (1 - reg.enemy(wall.def).shieldWall!))); blocked = true; }
          }
          // Demir Yürüyüş: the first wound on each enemy glances off the plate
          if (sc?.armor && !e.dented && dmg > 0) { dmg = Math.max(1, Math.ceil(dmg / 2)); e.dented = true; }
          // the Lord of the Reel: every unbroken chain turns a share of the blow aside
          if (edef.chainWard && s.lordChains && dmg > 0) dmg = Math.max(1, Math.round(dmg * Math.max(0, 1 - edef.chainWard * s.lordChains)));
          const wasAlive = e.hp > 0;
          e.hp -= dmg;
          if (dmg > 0) finish(m, gear, e, edef);
          if (m.chill && def.role === 'ranged' && dmg > 0 && (e.slowUntil ?? 0) < s.tick + 2 * TICKS_PER_SECOND) { e.slowUntil = s.tick + 2 * TICKS_PER_SECOND; e.slowBy = Math.max(e.slowBy ?? 0, m.chill); }
          bus.emit({ type: 'unitAttacked', uid: u.uid, eid: e.eid, damage: dmg, ...(blocked ? { blocked: true } : {}) });
          if (def.slow) { e.slowUntil = s.tick + 3 * TICKS_PER_SECOND; e.slowBy = def.slow; }
          if (def.knockback && !edef.boss && !edef.siege && edef.hp < 250 && e.hp > 0) {
            const before = e.x;
            e.x = Math.max(b.spawnX, e.x - def.knockback);
            if (e.x < before) bus.emit({ type: 'enemyKnocked', eid: e.eid, dx: e.x - before });
          }
          if (def.killGrow && wasAlive && e.hp <= 0) u.kills = (u.kills ?? 0) + 1;
          const drink = (gear?.lifesteal ?? 0) + (m.vamp[def.role] ?? 0);
          if (drink && dmg > 0) {
            u.hp = Math.min(st.maxHp, u.hp + Math.max(1, Math.round(dmg * drink)));
          }
          if (gear?.bounty && wasAlive && e.hp <= 0) {
            s.gold += gear.bounty;
            bus.emit({ type: 'goldChanged', gold: s.gold, delta: gear.bounty, reason: 'bounty' });
          }
        }
        acted = true;
      }
    }
    if (acted) u.cd = st.cooldown;
  }
  collectDead(s, reg, bus, m);

  // 3. enemies move / attack
  const enrageTick = b.enrageAfter * TICKS_PER_SECOND;
  if (s.tick === enrageTick && s.enemies.length) bus.emit({ type: 'enemiesEnraged' });
  const fury = s.tick > enrageTick ? 1 + (b.enragePerSecond * (s.tick - enrageTick)) / TICKS_PER_SECOND : 1;
  const spawned: EnemyInstance[] = [];
  const leaked: EnemyInstance[] = [];
  const drums = 1 + s.enemies.reduce((a, e) => a + (e.hp > 0 ? reg.enemy(e.def).drums ?? 0 : 0), 0);
  // gate guards each hold up to `gateBlock` enemies; raiders go to the guard nearest their lane
  const guards = s.units.filter((u) => u.alive && u.slot === 'gate');
  const held = new Map<number, number>();
  const aliveIn = (slot: ZoneId, z = 0): UnitInstance | undefined =>
    s.units.filter((u) => u.alive && u.slot === slot).sort((a, c) => Math.abs(unitZ(s, a) - z) - Math.abs(unitZ(s, c) - z) || a.uid - c.uid)[0];
  const insideX = b.zoneX.gate + 2; // past the gate line

  for (const e of s.enemies) {
    const def = reg.enemy(e.def);
    const gateUp = s.gateHp > 0;
    const pulse = s.tick > 0 && s.tick % (def.cooldown * 2) === 0;

    if (def.regen && e.hp > 0 && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + def.regen * DT);
    // healers pulse on a fixed rhythm whether walking or fighting
    if (def.heal && pulse) {
      for (const o of s.enemies) {
        if (o.hp > 0 && o.hp < o.maxHp && dist2(o.x, o.z, e.x, e.z) <= b.healRadius) o.hp = Math.min(o.maxHp, o.hp + def.heal);
      }
    }
    // witches: the curse thickens while they live
    if (def.hex && s.tick > 0 && s.tick % Math.round(def.hex * TICKS_PER_SECOND) === 0) {
      s.curse++;
      bus.emit({ type: 'curseChanged', curse: s.curse });
      bus.emit({ type: 'curseHexed', eid: e.eid, curse: s.curse });
    }
    // necromancers raise the fallen
    if (def.raise && s.graves.length && s.tick > 0 && s.tick % Math.round(def.raise.every * TICKS_PER_SECOND) === 0) {
      const risen = s.enemies.filter((o) => o.def === def.raise!.enemy).length;
      const n = Math.min(RAISE_MAX - risen, s.graves.length, 2);
      if (n > 0) {
        const rdef = reg.enemy(def.raise.enemy);
        const mult = e.maxHp / def.hp;
        for (let i = 0; i < n; i++) {
          const g = s.graves.pop()!;
          const hp = Math.round(rdef.hp * mult);
          spawned.push({ eid: s.nextUid++, def: rdef.id, x: g.x, z: g.z, hp, maxHp: hp, cd: 10, ...(e.pow ? { pow: e.pow } : {}) });
        }
        bus.emit({ type: 'enemyRaised', eid: e.eid, count: n });
      }
    }
    // boss: plague aura hurts everyone fighting at the gate and in the courtyard
    if (def.aura && pulse && e.hp > 0) {
      let hits = 0;
      const dmg = Math.round(def.aura * fury);
      for (const u of s.units) {
        if (!u.alive || (u.slot !== 'gate' && u.slot !== 'courtyard')) continue;
        hurtUnit(u, dmg);
        hits++;
      }
      if (hits) bus.emit({ type: 'auraPulse', eid: e.eid, damage: dmg, hits });
    }
    // boss: reinforcements, as strong as the boss's night
    if (def.summon && e.hp > 0 && s.tick > 0 && s.tick % Math.round(def.summon.every * TICKS_PER_SECOND) === 0) {
      const reel = def.summon.reel;
      const turn = Math.round(s.tick / Math.round(def.summon.every * TICKS_PER_SECOND));
      const sdef = reg.enemy(reel?.length ? reel[(turn + e.eid) % reel.length]! : def.summon.enemy);
      const mult = e.maxHp / def.hp;
      const n = def.summon.count ?? 2;
      for (let i = 0; i < n; i++) {
        const hp = Math.round(sdef.hp * mult);
        const eid = s.nextUid++;
        spawned.push({ eid, def: sdef.id, x: b.spawnX - i * 8, z: laneOf(eid), hp, maxHp: hp, cd: 0, ...(e.pow ? { pow: e.pow } : {}) });
      }
      bus.emit({ type: 'bossSummoned', eid: e.eid, count: n });
      if (reel?.length) bus.emit({ type: 'lordSpun', eid: e.eid, enemy: sdef.id, count: n });
    }
    // boss: frenzy below a share of hp
    if (def.frenzyBelow && !e.frenzy && e.hp > 0 && e.hp < e.maxHp * def.frenzyBelow) {
      e.frenzy = true;
      bus.emit({ type: 'bossFrenzy', eid: e.eid });
    }
    if (e.stunUntil !== undefined && s.tick < e.stunUntil) continue;

    // speed and might from frenzy, slows, drums, rallying banners and rage
    const hurt = 1 - e.hp / e.maxHp;
    const rally = s.enemies.filter((o) => o !== e && o.hp > 0 && reg.enemy(o.def).rally && dist2(o.x, o.z, e.x, e.z) <= reg.enemy(o.def).rally!.radius)
      .map((o) => reg.enemy(o.def).rally!);
    const rAtk = rally.reduce((a, r) => a + r.atk, 0), rSpd = rally.reduce((a, r) => a + r.speed, 0);
    const berserk = 1 + (def.berserk ?? 0) * hurt;
    const rage = (e.frenzy ? 2 : 1) * berserk * (1 + rAtk);
    const slowed = e.slowUntil !== undefined && s.tick < e.slowUntil ? 1 - (e.slowBy ?? 0) : 1;
    const speed = def.speed * (e.frenzy ? 1.5 : 1) * slowed * drums * (1 + rSpd) * (def.berserk ? 1 + 0.5 * def.berserk * hurt : 1) * scSpeed
      // the long walk in from the edge, out of every defender's reach, is quick
      * (e.x < (b.approachX ?? 0) ? (b.approachSprint ?? 1) : 1);

    let stopX: number;
    let target: { kind: 'unit'; unit: UnitInstance } | { kind: 'gate' } | { kind: 'king' };
    const inside = e.x >= insideX;
    const toInside = () => {
      const guard = def.fly || def.steal ? undefined : aliveIn('courtyard', e.z);
      if (guard) { stopX = Math.max(e.x, b.zoneX.courtyard - STOP_OFFSET); target = { kind: 'unit', unit: guard }; }
      else { stopX = b.kingX - STOP_OFFSET; target = { kind: 'king' }; }
    };

    if (e.under) {
      // sappers dig toward the courtyard, then break the surface
      stopX = b.zoneX.courtyard - STOP_OFFSET;
      if (e.x < stopX) { e.x = Math.min(stopX, e.x + speed * DT); continue; }
      e.under = false;
      bus.emit({ type: 'enemySurfaced', eid: e.eid });
      continue;
    }
    if (def.fly) {
      // harpies swoop on the wall and tower, then on the king
      const prey = aliveIn('wall', e.z) ?? aliveIn('tower', e.z);
      if (prey) { stopX = b.zoneX.wall - STOP_OFFSET; target = { kind: 'unit', unit: prey }; }
      else { stopX = b.kingX - STOP_OFFSET; target = { kind: 'king' }; }
    } else if (def.steal || inside || !gateUp) {
      // thieves climb over unseen; the blinked and the surfaced are already in
      if (!gateUp && !inside && !def.steal) {
        const guard = def.siege ? undefined : aliveIn('courtyard', e.z);
        if (guard) { stopX = b.zoneX.courtyard - STOP_OFFSET; target = { kind: 'unit', unit: guard }; }
        else { stopX = b.kingX - STOP_OFFSET; target = { kind: 'king' }; }
      } else toInside();
    } else if (def.bombard) {
      // siege engines stop far out and lob stones at the gate
      stopX = b.zoneX.gate - def.bombard.range;
      target = { kind: 'gate' };
    } else if (def.ranged && (aliveIn('wall') || aliveIn('tower'))) {
      // shoot wall/tower defenders from range; with nobody up there, walk in like everyone else
      stopX = b.zoneX.gate - def.ranged;
      target = { kind: 'unit', unit: (aliveIn('wall', e.z) ?? aliveIn('tower', e.z))! };
    } else {
      stopX = b.zoneX.gate - STOP_OFFSET;
      const atGate = e.x >= stopX;
      if (def.blink && atGate && !e.used) {
        // a puff of smoke: through the gate and into the courtyard
        e.used = true;
        e.x = insideX + 2;
        bus.emit({ type: 'enemyBlinked', eid: e.eid });
        continue;
      }
      let guard: UnitInstance | undefined;
      if (!def.siege && guards.length) {
        const byLane = [...guards].sort((a, c) => Math.abs(unitZ(s, a) - e.z) - Math.abs(unitZ(s, c) - e.z) || a.uid - c.uid);
        if (!atGate) guard = byLane[0];
        else guard = byLane.find((g) => (held.get(g.uid) ?? 0) < b.gateBlock);
        if (guard && atGate) held.set(guard.uid, (held.get(guard.uid) ?? 0) + 1);
      }
      target = guard ? { kind: 'unit', unit: guard } : { kind: 'gate' };
      // packs slide over to the lane of their prey
      if (def.flank && guard) e.z += Math.sign(unitZ(s, guard) - e.z) * Math.min(Math.abs(unitZ(s, guard) - e.z), 0.6 * DT);
    }

    if (e.x < stopX!) {
      e.x = Math.min(stopX!, e.x + speed * DT);
      continue;
    }
    if (e.cd > 0) e.cd--;
    if (e.cd > 0) continue;
    e.cd = def.cooldown;

    let dmg = Math.round(def.atk * (e.pow ?? 1) * fury * rage);
    if (def.charge && !e.used) { dmg = Math.round(dmg * def.charge); e.used = true; }

    if (def.explode) {
      // the bomber's last act: the target and everyone near the blast
      const bx = target!.kind === 'gate' ? b.zoneX.gate : e.x;
      if (target!.kind === 'gate') s.gateHp = Math.max(0, s.gateHp - Math.round(def.explode.damage * (e.pow ?? 1)));
      for (const u of s.units) {
        if (!u.alive || u.slot === 'bench') continue;
        if (dist2(b.zoneX[u.slot], unitZ(s, u), bx, e.z) <= def.explode.radius) hurtUnit(u, Math.round(def.explode.damage * (e.pow ?? 1) * 0.6));
      }
      bus.emit({ type: 'enemyExploded', eid: e.eid, x: bx, z: e.z, radius: def.explode.radius });
      if (target!.kind === 'gate' && s.gateHp === 0) bus.emit({ type: 'gateBroken' });
      if (target!.kind === 'king') {
        s.kingHp = Math.max(0, s.kingHp - def.kingDamage);
        bus.emit({ type: 'kingDamaged', hp: s.kingHp, damage: def.kingDamage });
        if (s.kingHp === 0) { e.hp = 0; return { nightOver: true, kingDead: true }; }
      }
      e.hp = 0;
      continue;
    }

    if (target!.kind === 'unit') {
      const u = target!.unit;
      hurtUnit(u, dmg);
      bus.emit({ type: 'enemyAttacked', eid: e.eid, target: 'unit', uid: u.uid, damage: dmg });
      const gear = gearOf(reg, u);
      if (gear?.thorns && !def.ranged) e.hp -= Math.max(1, Math.round(dmg * gear.thorns));
      if (def.stun && u.alive && !gear?.ward) { u.stunUntil = s.tick + Math.round(def.stun * TICKS_PER_SECOND); bus.emit({ type: 'unitStunned', uid: u.uid, seconds: def.stun }); }
      if (def.poison && u.alive && !gear?.ward) u.poison = { perTick: def.poison * DT, until: s.tick + 4 * TICKS_PER_SECOND };
    } else if (target!.kind === 'gate') {
      const gdmg = def.bombard ? Math.round(dmg * 0.7) : dmg;
      s.gateHp = Math.max(0, s.gateHp - (syn.demir >= 3 ? Math.round(gdmg * 0.7) : gdmg));
      bus.emit({ type: 'enemyAttacked', eid: e.eid, target: 'gate', damage: gdmg });
      if (m.gateThorns && !def.bombard) e.hp -= Math.max(1, Math.round(gdmg * m.gateThorns));
      if (def.bombard) {
        // the stone bursts over the gate guards
        for (const u of s.units) if (u.alive && u.slot === 'gate' && dist2(b.zoneX.gate, unitZ(s, u), b.zoneX.gate, e.z) <= def.bombard.splash) hurtUnit(u, Math.round(dmg * 0.5));
        bus.emit({ type: 'enemyBombarded', eid: e.eid, x: b.zoneX.gate, z: e.z });
      }
      if (s.gateHp === 0) bus.emit({ type: 'gateBroken' });
    } else if (def.steal) {
      // the thief empties a purse and slips away (no blood, just shame)
      const gold = Math.min(s.gold, def.steal);
      s.gold -= gold;
      leaked.push(e);
      bus.emit({ type: 'enemyStole', eid: e.eid, gold });
      if (gold) bus.emit({ type: 'goldChanged', gold: s.gold, delta: -gold, reason: 'stolen' });
    } else {
      // reaching the king: one blow, then the enemy is gone (a leak, like lives in a tower defense).
      // On the way it torches the newest standing house (lost tax, a ruin to mend).
      const hurt = def.kingDamage;
      let h = s.houses.length - 1;
      while (h >= 0 && s.houses[h]! <= 0) h--;
      if (h >= 0) {
        s.houses[h]!--;
        bus.emit({ type: 'houseHit', index: h, hp: s.houses[h]!, eid: e.eid });
      }
      s.kingHp = Math.max(0, s.kingHp - hurt);
      leaked.push(e);
      bus.emit({ type: 'enemyAttacked', eid: e.eid, target: 'king', damage: hurt });
      bus.emit({ type: 'enemyLeaked', eid: e.eid, def: e.def, damage: hurt });
      bus.emit({ type: 'kingDamaged', hp: s.kingHp, damage: hurt });
      if (s.kingHp === 0) { s.enemies = s.enemies.filter((o) => !leaked.includes(o)); return { nightOver: true, kingDead: true }; }
    }
  }
  if (leaked.length) s.enemies = s.enemies.filter((e) => !leaked.includes(e));
  collectDead(s, reg, bus, m);
  for (const e of spawned) {
    s.enemies.push(e);
    bus.emit({ type: 'enemySpawned', eid: e.eid, def: e.def });
  }

  s.tick++;
  const nightOver = s.pending.length === 0 && s.enemies.length === 0;
  return { nightOver, kingDead: false };
}

/** Üçüncü Göz: every n-th blow of a unit lands harder. */
export function heavyBlow(m: Modifiers, u: UnitInstance): number {
  if (!m.nthHit) return 1;
  u.hits = (u.hits ?? 0) + 1;
  return u.hits % m.nthHit.n === 0 ? m.nthHit.mult : 1;
}

/** Kasap Kancası, Cellat Baltası: a raider under the threshold dies at the touch (never a boss). */
export function finish(m: Modifiers, gear: GearPatch | undefined, e: EnemyInstance, def: EnemyDef): void {
  const below = Math.max(m.execute, gear?.execute ?? 0);
  if (below && !def.boss && e.hp > 0 && e.hp < e.maxHp * below) e.hp = 0;
}

/** Anka Tüyü: the night's first fallen soldiers rise again at half strength. */
export function phoenixRise(s: RunState, reg: Registry, bus: EventBus, m: Modifiers, u: UnitInstance, syn: Synergy): boolean {
  if (!(s.phoenix ?? 0) || u.revived) return false;
  s.phoenix!--;
  u.revived = true;
  u.hp = Math.round(effectiveStats(wornDef(reg, u, syn), u.tier, u.slot, reg.content.balance, m, u, s.curse).maxHp / 2);
  bus.emit({ type: 'unitRevived', uid: u.uid });
  return true;
}

export function collectDead(s: RunState, reg: Registry, bus: EventBus, m?: Modifiers): void {
  const dead = s.enemies.filter((e) => e.hp <= 0);
  if (!dead.length) return;
  s.enemies = s.enemies.filter((e) => e.hp > 0);
  for (const e of dead) {
    const def = reg.enemy(e.def);
    s.gold += def.bounty;
    s.stats.kills++;
    // Mahzen Anahtarı: every few raiders one carries a coin
    if (m?.killGold && s.stats.kills % m.killGold === 0) { s.gold++; bus.emit({ type: 'goldChanged', gold: s.gold, delta: 1, reason: 'relic' }); }
    if (!def.boss && !def.raise && s.graves.length < 12) s.graves.push({ x: e.x, z: e.z });
    bus.emit({ type: 'enemyDied', eid: e.eid, def: e.def, bounty: def.bounty, x: e.x, z: e.z });
    bus.emit({ type: 'goldChanged', gold: s.gold, delta: def.bounty, reason: 'bounty' });
    if (def.split) splitInto(s, reg, bus, e, def);
  }
}

/** A golem breaks into pebbles that keep coming. */
function splitInto(s: RunState, reg: Registry, bus: EventBus, e: EnemyInstance, def: EnemyDef) {
  const kid = reg.enemy(def.split!.enemy);
  const mult = e.maxHp / def.hp;
  for (let i = 0; i < def.split!.count; i++) {
    const hp = Math.round(kid.hp * mult);
    const k: EnemyInstance = { eid: s.nextUid++, def: kid.id, x: e.x - 4 - i * 5, z: Math.max(-1, Math.min(1, e.z + (i - (def.split!.count - 1) / 2) * 0.4)), hp, maxHp: hp, cd: 6, ...(e.pow ? { pow: e.pow } : {}) };
    s.enemies.push(k);
    bus.emit({ type: 'enemySpawned', eid: k.eid, def: k.def });
  }
  bus.emit({ type: 'enemySplit', eid: e.eid, count: def.split!.count });
}
