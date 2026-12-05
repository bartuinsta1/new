// Visual effects driven purely by game events. Effects never touch game state.

import type { Game } from '../core/game';
import { toScreenX, GROUND_Y } from './layout';

export interface FloatText { x: number; y: number; text: string; color: string; age: number; life: number }
export interface Bolt { x1: number; y1: number; x2: number; y2: number; color: string; age: number; life: number }

export class Fx {
  texts: FloatText[] = [];
  bolts: Bolt[] = [];
  winCells = new Set<number>();
  winAge = 999;
  shake = 0;
  flash = { color: '', age: 999, life: 0.5 };
  toast = { text: '', age: 999 };
  spinAnim = 999; // seconds since last spin

  constructor(game: Game, private unitPos: (uid: number) => { x: number; y: number } | null) {
    const bus = game.bus;
    bus.on('spun', () => {
      this.spinAnim = 0;
      this.winCells.clear();
      this.winAge = 0;
    });
    bus.on('lineWon', (e) => {
      e.line.forEach((i) => this.winCells.add(i));
      if (e.symbol === 'crown') this.flashScreen('#f2d45c', 'TAÇ ÜÇLÜSÜ! Kahraman geldi.');
      if (e.symbol === 'skull') this.flashScreen('#8e2b2b', 'Lanet hattı: Lanetli Şövalye uyandı.');
    });
    bus.on('unitMerged', (e) => {
      const p = this.unitPos(e.uid);
      if (p) this.text(p.x + 7, p.y - 4, `★${e.tier}`, '#f2d45c', 1.2);
    });
    bus.on('unitAutoSold', () => this.say('Yedek dolu: birim kaçtı.'));
    bus.on('goldChanged', (e) => {
      if (e.reason === 'bounty' || e.delta === 0) return;
      this.text(150, 176, `${e.delta > 0 ? '+' : ''}${e.delta}`, e.delta > 0 ? '#f2d45c' : '#c94a3a', 0.9);
    });
    bus.on('unitAttacked', (e) => {
      const from = this.unitPos(e.uid);
      const en = game.state.enemies.find((x) => x.eid === e.eid);
      if (!from || !en) return;
      const role = game.reg.unit(game.unit(e.uid)?.def ?? 'archer').role;
      const ex = toScreenX(en.x), ey = GROUND_Y - 8;
      if (role !== 'melee') this.bolts.push({ x1: from.x + 7, y1: from.y + 6, x2: ex, y2: ey, color: role === 'splash' ? '#7aa35a' : '#e8dcc0', age: 0, life: 0.15 });
      this.text(ex, ey - 10, String(e.damage), '#e8dcc0', 0.5);
    });
    bus.on('unitHealed', (e) => {
      const p = this.unitPos(e.target);
      if (p) this.text(p.x + 7, p.y - 2, `+${e.amount}`, '#7aa35a', 0.6);
    });
    bus.on('enemyDied', (e) => this.text(150, 176, `+${e.bounty}`, '#f2d45c', 0.6));
    bus.on('enemyAttacked', (e) => {
      if (e.target === 'gate') this.shake = Math.max(this.shake, 0.12);
      // ranged enemies (crossbows) show their bolt flying to the defender
      const en = game.state.enemies.find((x) => x.eid === e.eid);
      if (!en || !game.reg.enemy(en.def).ranged || e.target !== 'unit' || e.uid === undefined) return;
      const to = this.unitPos(e.uid);
      if (to) this.bolts.push({ x1: toScreenX(en.x) + 6, y1: GROUND_Y - 10, x2: to.x + 6, y2: to.y + 6, color: '#c94a3a', age: 0, life: 0.2 });
    });
    bus.on('gateBroken', () => this.flashScreen('#c94a3a', 'KAPI DÜŞTÜ!'));
    bus.on('kingDamaged', (e) => {
      this.shake = 0.25;
      this.say(`Kral yaralandı: ${e.hp} can kaldı.`);
    });
    bus.on('enemiesEnraged', () => this.flashScreen('#c94a3a', 'Düşman öfkelendi: saldırıları güçleniyor!'));
    bus.on('bossSummoned', () => this.say('Boss takviye çağırdı!'));
    bus.on('auraPulse', (e) => { this.text(214, 110, `-${e.damage} zehir`, '#7aa35a', 0.8); });
    bus.on('bossFrenzy', (e) => this.flashScreen('#c94a3a', `${game.reg.enemy(game.state.enemies.find((x) => x.eid === e.eid)?.def ?? 'black_knight').name} çılgına döndü!`));
    bus.on('nightWon', (e) => this.say(`Gece atlatıldı! +${e.reward} altın`));
    bus.on('forgeBought', (e) => this.say(`${game.reg.symbol(e.symbol).name} çarka eklendi.`));
    bus.on('forgeRemoved', (e) => this.say(`${game.reg.symbol(e.symbol).name} çarktan söküldü.`));
    bus.on('forgeGilded', (e) => this.say(`${game.reg.symbol(e.symbol).name} altın varaklandı: küme sayısı ×2.`));
    bus.on('offersRolled', () => this.say('Demirci yeni semboller getirdi.'));
    bus.on('relicsOffered', () => this.say('Şafak söktü: bir rölik seç.'));
    bus.on('relicGained', (e) => this.flashScreen('#c9a227', `${game.reg.relic(e.relic).name} kazanıldı.`));
    bus.on('edictUsed', (e) => {
      const ed = game.reg.edict(e.edict);
      this.flashScreen(ed.effect.type === 'oil' ? '#c94a3a' : '#f2d45c', `FERMAN: ${ed.name}!`);
      if (ed.effect.type === 'oil') this.shake = 0.3;
    });
    bus.on('commandRejected', (e) => this.say(e.error));
  }

  private text(x: number, y: number, text: string, color: string, life: number) {
    this.texts.push({ x, y, text, color, age: 0, life });
  }

  say(text: string) {
    this.toast = { text, age: 0 };
  }

  flashScreen(color: string, text: string) {
    this.flash = { color, age: 0, life: 0.6 };
    this.say(text);
  }

  update(dt: number) {
    for (const t of this.texts) { t.age += dt; t.y -= dt * 14; }
    for (const b of this.bolts) b.age += dt;
    this.texts = this.texts.filter((t) => t.age < t.life);
    this.bolts = this.bolts.filter((b) => b.age < b.life);
    this.winAge += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.flash.age += dt;
    this.toast.age += dt;
    this.spinAnim += dt;
  }
}
