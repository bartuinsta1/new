// Night combat: a deterministic 1D siege simulation, one tick at a time.
// Enemies walk in from the left (x = spawnX) toward the gate, courtyard and king.

import type { EventBus } from './events';
import type { Registry } from './registry';
import type { EnemyInstance, RunState, UnitInstance } from './types';
import type { Modifiers } from './relics';
import { effectiveStats, zoneAura } from './units';

export const TICKS_PER_SECOND = 10;
const DT = 1 / TICKS_PER_SECOND;
/** Enemies stop this far before the line they are attacking. */
const STOP_OFFSET = 4;

export interface CombatResult {
  nightOver: boolean;
  kingDead: boolean;
}

export function stepNight(s: RunState, reg: Registry, bus: EventBus, m: Modifiers): CombatResult {
  const b = reg.content.balance;

  // 1. spawns
  while (s.pending.length && s.pending[0]!.atTick <= s.tick) {
    const p = s.pending.shift()!;
    const def = reg.enemy(p.enemy);
    const maxHp = Math.round(def.hp * p.hpMult * (1 + b.curseHpPerStack * s.curse * (1 - m.curseWard)));
    const e: EnemyInstance = { eid: s.nextUid++, def: def.id, x: b.spawnX, hp: maxHp, maxHp, cd: 0 };
    s.enemies.push(e);
    bus.emit({ type: 'enemySpawned', eid: e.eid, def: e.def });
  }

  // 2. defenders act
  const living = () => s.enemies.filter((e) => e.hp > 0);
  for (const u of s.units) {
    if (!u.alive || u.slot === 'bench') continue;
    const def = reg.unit(u.def);
    if (def.role === 'support') continue; // banners only lift the others
    const st = effectiveStats(def, u.tier, u.slot, b, m, u, s.curse);
    const lifted = Math.round(st.atk * (1 + zoneAura(s.units, u.slot, reg, m)));
    const atk = s.tick < s.buff.untilTick ? Math.round(lifted * (1 + s.buff.atk)) : lifted;
    if (!st.active) continue;
    if (u.cd > 0) u.cd--;
    if (u.cd > 0) continue;
    const ux = b.zoneX[u.slot];
    let acted = false;

    if (def.role === 'healer') {
      const target = s.units
        .filter((o) => o.alive && o.slot !== 'bench')
        .map((o) => ({ o, max: effectiveStats(reg.unit(o.def), o.tier, o.slot, b, m).maxHp }))
        .filter(({ o, max }) => o.hp < max)
        .sort((x, y) => x.o.hp / x.max - y.o.hp / y.max)[0];
      if (target) {
        const amount = Math.min(atk, target.max - target.o.hp);
        target.o.hp += amount;
        bus.emit({ type: 'unitHealed', uid: u.uid, target: target.o.uid, amount });
        acted = true;
      }
    } else {
      // closest enemy to the castle that is within range
      const inRange = living().filter((e) => Math.abs(ux - e.x) <= st.range);
      const target = inRange.sort((x, y) => y.x - x.x)[0];
      if (target) {
        const hits = def.role === 'splash'
          ? living().filter((e) => Math.abs(e.x - target.x) <= (def.splash ?? 0))
          : def.pierce ? inRange.slice(0, def.pierce) : [target];
        for (const e of hits) {
          const dmg = Math.max(1, atk - (reg.enemy(e.def).armor ?? 0));
          const wasAlive = e.hp > 0;
          e.hp -= dmg;
          bus.emit({ type: 'unitAttacked', uid: u.uid, eid: e.eid, damage: dmg });
          if (def.slow) { e.slowUntil = s.tick + 3 * TICKS_PER_SECOND; e.slowBy = def.slow; }
          if (def.killGrow && wasAlive && e.hp <= 0) u.kills = (u.kills ?? 0) + 1;
        }
        acted = true;
      }
    }
    if (acted) u.cd = st.cooldown;
  }
  collectDead(s, reg, bus);

  // 3. enemies move / attack
  const enrageTick = b.enrageAfter * TICKS_PER_SECOND;
  if (s.tick === enrageTick && s.enemies.length) bus.emit({ type: 'enemiesEnraged' });
  const fury = s.tick > enrageTick ? 1 + (b.enragePerSecond * (s.tick - enrageTick)) / TICKS_PER_SECOND : 1;
  const spawned: EnemyInstance[] = [];
  const leaked: EnemyInstance[] = [];
  // gate guards each hold up to `gateBlock` enemies standing at the gate; the rest batter the gate
  const guards = s.units.filter((u) => u.alive && u.slot === 'gate').sort((a, c) => a.uid - c.uid);
  let held = 0;
  for (const e of s.enemies) {
    const def = reg.enemy(e.def);
    const gateUp = s.gateHp > 0;
    const aliveIn = (slot: 'wall' | 'tower' | 'gate' | 'courtyard'): UnitInstance | undefined =>
      s.units.filter((u) => u.alive && u.slot === slot).sort((a, c) => a.uid - c.uid)[0];

    // healers pulse on a fixed rhythm whether walking or fighting
    const pulse = s.tick > 0 && s.tick % (def.cooldown * 2) === 0;
    if (def.heal && pulse) {
      for (const o of s.enemies) {
        if (o.hp > 0 && o.hp < o.maxHp && Math.abs(o.x - e.x) <= b.healRadius) o.hp = Math.min(o.maxHp, o.hp + def.heal);
      }
    }
    // boss: plague aura hurts everyone fighting at the gate and in the courtyard
    if (def.aura && pulse && e.hp > 0) {
      let hits = 0;
      const dmg = Math.round(def.aura * fury);
      for (const u of s.units) {
        if (!u.alive || (u.slot !== 'gate' && u.slot !== 'courtyard')) continue;
        u.hp -= dmg;
        hits++;
        if (u.hp <= 0) {
          u.hp = 0;
          u.alive = false;
          bus.emit({ type: 'unitFell', uid: u.uid });
        }
      }
      if (hits) bus.emit({ type: 'auraPulse', eid: e.eid, damage: dmg, hits });
    }
    // boss: reinforcements, as strong as the boss's night
    if (def.summon && e.hp > 0 && s.tick > 0 && s.tick % Math.round(def.summon.every * TICKS_PER_SECOND) === 0) {
      const sdef = reg.enemy(def.summon.enemy);
      const mult = e.maxHp / def.hp;
      const n = 2;
      for (let i = 0; i < n; i++) {
        const hp = Math.round(sdef.hp * mult);
        spawned.push({ eid: s.nextUid++, def: sdef.id, x: b.spawnX - i * 8, hp, maxHp: hp, cd: 0 });
      }
      bus.emit({ type: 'bossSummoned', eid: e.eid, count: n });
    }
    // boss: frenzy below a share of hp
    if (def.frenzyBelow && !e.frenzy && e.hp > 0 && e.hp < e.maxHp * def.frenzyBelow) {
      e.frenzy = true;
      bus.emit({ type: 'bossFrenzy', eid: e.eid });
    }
    const rage = e.frenzy ? 2 : 1;
    const slowed = e.slowUntil !== undefined && s.tick < e.slowUntil ? 1 - (e.slowBy ?? 0) : 1;
    const speed = def.speed * (e.frenzy ? 1.5 : 1) * slowed;

    let stopX: number;
    let target: { kind: 'unit'; unit: UnitInstance } | { kind: 'gate' } | { kind: 'king' };
    const sniperMark = gateUp && def.ranged ? aliveIn('wall') ?? aliveIn('tower') : undefined;
    if (sniperMark && def.ranged) {
      // shoot wall/tower defenders from range; with nobody up there, walk in like everyone else
      stopX = b.zoneX.gate - def.ranged;
      target = { kind: 'unit', unit: sniperMark };
    } else if (gateUp) {
      stopX = b.zoneX.gate - STOP_OFFSET;
      const atGate = e.x >= stopX;
      const alive = guards.filter((u) => u.alive);
      let guard: UnitInstance | undefined;
      if (!def.siege && alive.length) {
        if (!atGate) guard = alive[0];
        else if (held < alive.length * b.gateBlock) guard = alive[held++ % alive.length];
      }
      target = guard ? { kind: 'unit', unit: guard } : { kind: 'gate' };
    } else {
      const guard = def.siege ? undefined : aliveIn('courtyard');
      if (guard) {
        stopX = b.zoneX.courtyard - STOP_OFFSET;
        target = { kind: 'unit', unit: guard };
      } else {
        stopX = b.kingX - STOP_OFFSET;
        target = { kind: 'king' };
      }
    }

    if (e.x < stopX) {
      e.x = Math.min(stopX, e.x + speed * DT);
      continue;
    }
    if (e.cd > 0) e.cd--;
    if (e.cd > 0) continue;
    e.cd = def.cooldown;

    if (target.kind === 'unit') {
      const u = target.unit;
      const dmg = Math.round(def.atk * fury * rage);
      u.hp -= dmg;
      bus.emit({ type: 'enemyAttacked', eid: e.eid, target: 'unit', uid: u.uid, damage: dmg });
      if (u.hp <= 0) {
        u.hp = 0;
        u.alive = false;
        bus.emit({ type: 'unitFell', uid: u.uid });
      }
    } else if (target.kind === 'gate') {
      const dmg = Math.round(def.atk * fury * rage);
      s.gateHp = Math.max(0, s.gateHp - dmg);
      bus.emit({ type: 'enemyAttacked', eid: e.eid, target: 'gate', damage: dmg });
      if (s.gateHp === 0) bus.emit({ type: 'gateBroken' });
    } else {
      // reaching the king: one blow, then the enemy is gone (a leak, like lives in a tower defense)
      s.kingHp = Math.max(0, s.kingHp - def.kingDamage);
      leaked.push(e);
      bus.emit({ type: 'enemyAttacked', eid: e.eid, target: 'king', damage: def.kingDamage });
      bus.emit({ type: 'enemyLeaked', eid: e.eid, def: e.def, damage: def.kingDamage });
      bus.emit({ type: 'kingDamaged', hp: s.kingHp, damage: def.kingDamage });
      if (s.kingHp === 0) return { nightOver: true, kingDead: true };
    }
  }
  if (leaked.length) s.enemies = s.enemies.filter((e) => !leaked.includes(e));
  for (const e of spawned) {
    s.enemies.push(e);
    bus.emit({ type: 'enemySpawned', eid: e.eid, def: e.def });
  }

  s.tick++;
  const nightOver = s.pending.length === 0 && s.enemies.length === 0;
  return { nightOver, kingDead: false };
}

export function collectDead(s: RunState, reg: Registry, bus: EventBus): void {
  const dead = s.enemies.filter((e) => e.hp <= 0);
  if (!dead.length) return;
  s.enemies = s.enemies.filter((e) => e.hp > 0);
  for (const e of dead) {
    const def = reg.enemy(e.def);
    s.gold += def.bounty;
    s.stats.kills++;
    bus.emit({ type: 'enemyDied', eid: e.eid, def: e.def, bounty: def.bounty, x: e.x });
    bus.emit({ type: 'goldChanged', gold: s.gold, delta: def.bounty, reason: 'bounty' });
  }
}
