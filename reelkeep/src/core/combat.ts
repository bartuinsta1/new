// Night combat: a deterministic 1D siege simulation, one tick at a time.
// Enemies walk in from the left (x = spawnX) toward the gate, courtyard and king.

import type { EventBus } from './events';
import type { Registry } from './registry';
import type { EnemyInstance, RunState, UnitInstance } from './types';
import type { Modifiers } from './relics';
import { effectiveStats } from './units';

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
    const st = effectiveStats(def, u.tier, u.slot, b, m);
    const atk = s.tick < s.buff.untilTick ? Math.round(st.atk * (1 + s.buff.atk)) : st.atk;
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
          : [target];
        for (const e of hits) {
          const dmg = Math.max(1, atk - (reg.enemy(e.def).armor ?? 0));
          e.hp -= dmg;
          bus.emit({ type: 'unitAttacked', uid: u.uid, eid: e.eid, damage: dmg });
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
  for (const e of s.enemies) {
    const def = reg.enemy(e.def);
    const gateUp = s.gateHp > 0;
    const aliveIn = (slot: 'wall' | 'tower' | 'gate' | 'courtyard'): UnitInstance | undefined =>
      s.units.filter((u) => u.alive && u.slot === slot).sort((a, c) => a.uid - c.uid)[0];

    // healers pulse on a fixed rhythm whether walking or fighting
    if (def.heal && s.tick % (def.cooldown * 2) === 0) {
      for (const o of s.enemies) {
        if (o.hp > 0 && o.hp < o.maxHp && Math.abs(o.x - e.x) <= b.healRadius) o.hp = Math.min(o.maxHp, o.hp + def.heal);
      }
    }

    let stopX: number;
    let target: { kind: 'unit'; unit: UnitInstance } | { kind: 'gate' } | { kind: 'king' };
    const sniperMark = gateUp && def.ranged ? aliveIn('wall') ?? aliveIn('tower') : undefined;
    if (sniperMark && def.ranged) {
      // shoot wall/tower defenders from range; with nobody up there, walk in like everyone else
      stopX = b.zoneX.gate - def.ranged;
      target = { kind: 'unit', unit: sniperMark };
    } else if (gateUp) {
      stopX = b.zoneX.gate - STOP_OFFSET;
      const guard = def.siege ? undefined : aliveIn('gate');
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
      e.x = Math.min(stopX, e.x + def.speed * DT);
      continue;
    }
    if (e.cd > 0) e.cd--;
    if (e.cd > 0) continue;
    e.cd = def.cooldown;

    if (target.kind === 'unit') {
      const u = target.unit;
      const dmg = Math.round(def.atk * fury);
      u.hp -= dmg;
      bus.emit({ type: 'enemyAttacked', eid: e.eid, target: 'unit', uid: u.uid, damage: dmg });
      if (u.hp <= 0) {
        u.hp = 0;
        u.alive = false;
        bus.emit({ type: 'unitFell', uid: u.uid });
      }
    } else if (target.kind === 'gate') {
      const dmg = Math.round(def.atk * fury);
      s.gateHp = Math.max(0, s.gateHp - dmg);
      bus.emit({ type: 'enemyAttacked', eid: e.eid, target: 'gate', damage: dmg });
      if (s.gateHp === 0) bus.emit({ type: 'gateBroken' });
    } else {
      s.kingHp = Math.max(0, s.kingHp - def.kingDamage);
      bus.emit({ type: 'enemyAttacked', eid: e.eid, target: 'king', damage: def.kingDamage });
      bus.emit({ type: 'kingDamaged', hp: s.kingHp, damage: def.kingDamage });
      if (s.kingHp === 0) return { nightOver: true, kingDead: true };
    }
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
    bus.emit({ type: 'enemyDied', eid: e.eid, def: e.def, bounty: def.bounty });
    bus.emit({ type: 'goldChanged', gold: s.gold, delta: def.bounty, reason: 'bounty' });
  }
}
