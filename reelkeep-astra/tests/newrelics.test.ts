// Every relic and item does something, and the ones that bend a rule bend it as their text says.
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTENT as C } from '../src/core/data/content';
import { vaultRelics } from '../src/core/dynasty';
import { Game } from '../src/core/game';
import type { NightDef, UnitInstance } from '../src/core/types';
import { contentWith, runNight } from './helpers';

const nights: NightDef[] = [
  { id: 'a', name: 'a', groups: [{ enemy: 'raider', count: 6, start: 0, every: 1.5 }] },
  { id: 'b', name: 'b', groups: [{ enemy: 'raider', count: 6, start: 0, every: 1.5 }] },
];
const unit = (uid: number, def: string, slot: UnitInstance['slot'], tier = 1): UnitInstance => ({ uid, def, tier, slot, hp: 9999, cd: 0, alive: true });
function make(relics: string[], units: UnitInstance[] = [], over = {}) {
  const g = new Game(5, contentWith(over, { nights }));
  g.state.relics.push(...relics);
  g.state.units.push(...units);
  for (const u of g.state.units) u.hp = g.unitStats(u).maxHp;
  return g;
}
const atk = (g: Game, uid: number) => g.unitStats(g.unit(uid)!).atk;

describe('content size', () => {
  it('66 relics and 24 items, all ids unique', () => {
    expect(vaultRelics(C).length).toBe(66);
    expect(C.items.length).toBe(24);
    for (const list of [C.relics, C.items]) expect(new Set(list.map((r) => r.id)).size).toBe(list.length);
  });
});

describe('economy relics', () => {
  it('Sabah Yıldızı: the first spin of the day is free, the second is not', () => {
    const g = make(['morning_star']);
    expect(g.spinCost()).toBe(0);
    g.dispatch({ type: 'spin' });
    expect(g.spinCost()).toBeGreaterThan(0);
  });
  it('Tüccar Yüzüğü lowers prices; Şeytan Sözleşmesi costs the king 5 hp', () => {
    expect(make(['merchant_ring']).itemPrice('mail')).toBeLessThan(make([]).itemPrice('mail'));
    expect(make(['devils_contract']).kingMax()).toBe(make([]).kingMax() - 5);
  });
  it('Birlik Yüzüğü pays for merges', () => {
    const gold = (r: string[]) => {
      const g = make(r, [unit(901, 'archer', 'bench'), unit(902, 'archer', 'bench')]);
      const before = g.state.gold;
      let merges = 0;
      g.bus.on('unitMerged', () => merges++);
      g.state.gold += 500;
      for (let i = 0; i < 25; i++) g.dispatch({ type: 'spin' });
      return { gold: g.state.gold - before, merges };
    };
    const a = gold([]), b = gold(['union_ring']);
    expect(b.merges).toBe(a.merges);
    expect(b.merges).toBeGreaterThan(0);
    expect(b.gold).toBe(a.gold + 2 * b.merges);
  });
});

describe('battle relics', () => {
  const army = () => [unit(901, 'shieldbearer', 'gate', 3), unit(902, 'archer', 'wall', 3), unit(903, 'archer', 'wall', 2)];
  it('attack relics lift what their text says', () => {
    const base = make([], army());
    expect(atk(make(['devils_contract'], army()), 902)).toBeGreaterThan(atk(base, 902));
    expect(atk(make(['star_map'], army()), 902)).toBeGreaterThan(atk(base, 902));
    expect(make(['hourglass'], army()).unitStats(make([], army()).unit(902)!).cooldown).toBeLessThanOrEqual(base.unitStats(base.unit(902)!).cooldown);
  });
  it('every new relic survives a full fight and the night ends', () => {
    for (const r of vaultRelics(C).slice(30)) {
      const g = make([r.id], army());
      g.dispatch({ type: 'startNight' });
      runNight(g);
      expect(['day', 'victory', 'defeat'], r.id).toContain(g.state.phase);
      expect(Number.isFinite(g.state.gold), r.id).toBe(true);
    }
  });
  it('Anka Tüyü raises the first soldier to fall', () => {
    const fallen = (r: string[]) => {
      const g = make(r, [unit(901, 'archer', 'gate')]);
      let up = 0;
      g.bus.on('unitRevived', () => up++);
      g.dispatch({ type: 'startNight' });
      runNight(g);
      return up;
    };
    expect(fallen([])).toBe(0);
    expect(fallen(['phoenix_feather'])).toBe(1);
  });
  it('Şifalı Pınar and Kor Feneri pay at dawn', () => {
    const dawn = (r: string[]) => {
      const g = make(r, army());
      g.state.kingHp = 10;
      g.dispatch({ type: 'startNight' });
      runNight(g);
      return g.state;
    };
    expect(dawn(['healing_spring']).kingHp).toBe(dawn([]).kingHp + 2);
    expect(dawn(['ember_lantern']).kor).toBe((dawn([]).kor ?? 0) + 1);
  });
});

describe('new items', () => {
  it('every new item can be worn by some unit and changes it or its fight', () => {
    for (const it of C.items.slice(12)) {
      const def = C.units.find((u) => u.role !== 'support' && (!it.roles || it.roles.includes(u.role)))!;
      const zone = def.role === 'melee' ? 'gate' : 'wall';
      const g = make([], [unit(901, def.id, zone, 2)]);
      const before = JSON.stringify(g.unitStats(g.unit(901)!));
      g.unit(901)!.item = it.id;
      const special = it.regen || it.execute || it.fury || it.thorns || it.bounty || it.slow || it.knockback || it.holy;
      expect(JSON.stringify(g.unitStats(g.unit(901)!)) !== before || !!special, it.id).toBe(true);
      g.dispatch({ type: 'startNight' });
      runNight(g);
      expect(['day', 'victory', 'defeat'], it.id).toContain(g.state.phase);
    }
  });
});
