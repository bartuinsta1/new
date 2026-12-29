import { TREASURE, treasureText, type TreasureSym } from '../core/treasure';
// Visual effects driven purely by game events. Effects never touch game state.

import type { Game } from '../core/game';
import { toScreenX, GROUND_Y } from './layout';
import { ReelShow } from './reelshow';
import { T } from '../i18n/index';

export interface FloatText {
  x: number; y: number; text: string; color: string; age: number; life: number;
  /** 'pop': chunky outlined number that bounces in (hits, heals); size scales with the blow */
  kind?: 'pop'; size?: number; vx?: number;
}
export interface Bolt { x1: number; y1: number; x2: number; y2: number; color: string; age: number; life: number }
export interface Particle { x: number; y: number; vx: number; vy: number; color: string; age: number; life: number }

export class Fx {
  texts: FloatText[] = [];
  bolts: Bolt[] = [];
  winCells = new Set<number>();
  winAge = 999;
  shake = 0;
  flash = { color: '', age: 999, life: 0.5 };
  toast = { text: '', age: 999 };
  spinAnim = 999; // seconds since last spin
  particles: Particle[] = [];
  /** seconds since: a unit/enemy was hit, a unit struck, a unit appeared */
  hitUnit = new Map<number, number>();
  hitEnemy = new Map<number, number>();
  lunge = new Map<number, number>();
  pop = new Map<number, number>();
  phaseAge = 999;
  /** the slot reel's reveal (stops, lines, coins, flights) */
  reel: ReelShow;
  /** last double-or-nothing flip, for the coin animation */
  gamble = { age: 999, won: false, stake: 0 };
  private seed = 1;

  constructor(game: Game, private unitPos: (uid: number) => { x: number; y: number } | null) {
    const bus = game.bus;
    this.reel = new ReelShow(game, unitPos);
    this.reel.flash = (c, t) => this.flashScreen(c, t);
    this.reel.say = (t) => this.say(t);
    this.reel.kick = () => (this.shake = Math.max(this.shake, 0.15));
    bus.on('streakBonus', (e) => this.text(150, 178, T('+{0} seri ×{1}', e.gold, e.streak), '#ff9a4a', 1.4, this.reel.revealIn() + 0.2));
    bus.on('gambled', (e) => {
      this.gamble = { age: 0, won: e.won, stake: e.stake };
      // the verdict lands once the coin stops spinning
      this.text(54, 132, e.won ? `+${e.stake}` : `−${e.stake}`, e.won ? '#f2d45c' : '#e8394a', 1.2, 0.6);
    });
    bus.on('spun', () => {
      this.spinAnim = 0;
      // the pull lands like a blow: the camera jolts, the whole screen kicks
      this.shake = Math.max(this.shake, 0.32);
      this.winCells.clear();
      this.winAge = 0;
    });

    bus.on('unitSummoned', (e) => this.pop.set(e.uid, 0));
    bus.on('phaseChanged', () => (this.phaseAge = 0));
    bus.on('unitFell', (e) => {
      const p = this.unitPos(e.uid);
      if (p) this.burst(p.x + 6, p.y + 8, ['#8b8599', '#5a5470', '#e8dcc0'], 8);
    });
    bus.on('gateBroken', () => this.burst(toScreenX(game.balance.zoneX.gate), GROUND_Y - 18, ['#6b4a2f', '#a07444', '#3a2a2a'], 18));
    bus.on('enemyDied', (e) => {
      const boss = game.reg.enemy(e.def).boss;
      this.burst(toScreenX(e.x) - 5, GROUND_Y - 8, boss ? ['#f2d45c', '#c94a3a', '#e8dcc0'] : ['#c94a3a', '#8e2b2b', '#3a2a2a'], boss ? 40 : 7);
      if (boss) this.shake = 0.5;
    });
    bus.on('unitMerged', (e) => {
      this.pop.set(e.uid, 0);
      const pm = this.unitPos(e.uid);
      if (pm) this.burst(pm.x + 6, pm.y + 6, ['#f2d45c', '#c9a227'], 10);
      const p = this.unitPos(e.uid);
      if (p) this.text(p.x + 7, p.y - 4, `★${e.tier}`, '#f2d45c', 1.2);
    });
    bus.on('unitAbsorbed', (e) => {
      this.pop.set(e.uid, 0);
      const p = this.unitPos(e.uid);
      if (p) {
        this.burst(p.x + 6, p.y + 6, ['#b07cf0', '#c89cf0', '#f2d45c'], 16);
        this.text(p.x + 7, p.y - 4, T('Sv.{0}', e.lvl), '#c89cf0', 1.3);
      }
      const cb = e.combo ? game.reg.content.combos?.find((d) => d.id === e.combo) : undefined;
      const who = game.unit(e.uid);
      if (cb && who) return void this.flashScreen('#f2c84b', T('Kaynaştı: {0} artık {1}! {2}', game.reg.unit(who.def).name, cb.name, cb.desc));
      const t = e.trait ? game.reg.content.traits?.find((d) => d.id === e.trait) : undefined;
      this.say(t ? T('Emdirildi: {0}{1} izi geçti, Sv.{2}.', t.name, (e.traitLv ?? 1) > 1 ? T(' II') : '', e.lvl) : T('Emdirildi: Sv.{0}.', e.lvl));
    });
    bus.on('unitPromoted', (e) => {
      const c = game.reg.content.classes?.find((d) => d.id === e.cls);
      const u = game.unit(e.uid);
      if (c && u) this.flashScreen('#f2c84b', T('{0} artık {1}!', game.reg.unit(u.def).name, c.name));
    });
    bus.on('korChanged', (e) => {
      if (e.delta <= 0 || e.reason === 'near') return; // the reel says it when the near miss shows
      const why = { near: T('kıl payı'), assault: T('kale düştü'), boss: T('perde sonu'), act: T('perde sonu'), sell: T('satış'), relic: T('rölik'), buy: '', reroll: '' }[e.reason];
      this.say(T('+{0} Kor{1} · toplam {2}', e.delta, why ? ` (${why})` : '', e.kor));
    });
    bus.on('gearBought', (e) => {
      const d = game.reg.content.armyGear?.find((x) => x.id === e.id);
      if (d) this.say(`${d.name} ${['', 'I', T('II'), T('III')][e.lvl] ?? e.lvl}: ${d.desc}`);
    });
    bus.on('unitAutoSold', () => this.say(T('Yedek dolu: birim kaçtı.')));
    bus.on('goldChanged', (e) => {
      if (e.reason === 'bounty' || e.delta === 0 || e.reason === 'coins' || e.reason === 'coinLine') return; // coins fly to the purse instead
      this.text(150, 176, `${e.delta > 0 ? '+' : ''}${e.delta}`, e.delta > 0 ? '#f2d45c' : '#c94a3a', 0.9);
    });
    bus.on('unitAttacked', (e) => {
      const from = this.unitPos(e.uid);
      const en = game.state.enemies.find((x) => x.eid === e.eid);
      if (!from || !en) return;
      const role = game.reg.unit(game.unit(e.uid)?.def ?? 'archer').role;
      this.hitEnemy.set(e.eid, 0);
      if (role === 'melee') this.lunge.set(e.uid, 0);
      const ex = toScreenX(en.x), ey = GROUND_Y - 8;
      if (role !== 'melee') this.bolts.push({ x1: from.x + 7, y1: from.y + 6, x2: ex, y2: ey, color: role === 'splash' ? '#7aa35a' : '#e8dcc0', age: 0, life: 0.15 });
      this.popText(ex, ey - 10, String(e.damage), '#fff4dc', e.damage);
    });
    bus.on('unitHealed', (e) => {
      const p = this.unitPos(e.target);
      if (p) this.popText(p.x + 7, p.y - 2, `+${e.amount}`, '#9fe07a', e.amount * 0.6);
    });
    bus.on('enemyDied', (e) => this.text(150, 176, `+${e.bounty}`, '#f2d45c', 0.6));
    bus.on('enemyAttacked', (e) => {
      if (e.target === 'gate') this.shake = Math.max(this.shake, 0.12);
      if (e.uid !== undefined) this.hitUnit.set(e.uid, 0);
      // ranged enemies (crossbows) show their bolt flying to the defender
      const en = game.state.enemies.find((x) => x.eid === e.eid);
      if (!en || !game.reg.enemy(en.def).ranged || e.target !== 'unit' || e.uid === undefined) return;
      const to = this.unitPos(e.uid);
      if (to) this.bolts.push({ x1: toScreenX(en.x) + 6, y1: GROUND_Y - 10, x2: to.x + 6, y2: to.y + 6, color: '#c94a3a', age: 0, life: 0.2 });
    });
    bus.on('gateBroken', () => this.flashScreen('#c94a3a', T('KAPI DÜŞTÜ!')));
    bus.on('kingDamaged', (e) => {
      this.shake = 0.25;
      this.say(T('Kral yaralandı: {0} can kaldı.', e.hp));
    });
    bus.on('enemiesEnraged', () => this.flashScreen('#c94a3a', T('Düşman öfkelendi: saldırıları güçleniyor!')));
    bus.on('bossSummoned', (e) => { if (!game.reg.enemy(game.state.enemies.find((x) => x.eid === e.eid)?.def ?? 'raider').summon?.reel) this.say(T('Boss takviye çağırdı!')); });
    // the Lord of the Reel
    bus.on('lordAwakes', (e) => this.flashScreen('#b98cff', T('ÇARKIN EFENDİSİ UYANDI · {0} zincir onu koruyor', e.chains)));
    bus.on('lordChainBroken', (e) => this.flashScreen('#f2d45c', e.left ? T('ZİNCİR KIRILDI! {0} kaldı', e.left) : T('SON ZİNCİR KIRILDI! Efendi korumasız')));
    bus.on('dieStolen', () => this.flashScreen('#b98cff', T('Efendi zarını çaldı. "Benimdi zaten."')));
    bus.on('lordSpun', (e) => this.say(T('Efendi çarkını çevirdi: {0}× {1}', e.count, game.reg.enemy(e.enemy).name)));
    bus.on('lordSlain', () => this.flashScreen('#f2d45c', T('ÇARKIN EFENDİSİ DÜŞTÜ')));
    bus.on('lastStand', () => { this.flashScreen('#f2d45c', T('SON DİRENİŞ! Kral düşmeyi reddetti: ordu 8 saniye öfkeli!')); this.shake = 0.6; });
    bus.on('revengeNight', () => this.flashScreen('#c94a3a', T('ÖÇ GECESİ! Atan bu gece düşmüştü: ordu +%25 saldırı')));
    bus.on('avenged', () => this.flashScreen('#f2d45c', T('ÖÇ ALINDI! +5 şan ve sabaha nadir bir rölik')));
    bus.on('auraPulse', (e) => { this.text(214, 110, T('-{0} zehir', e.damage), '#7aa35a', 0.8); });
    bus.on('bossFrenzy', (e) => this.flashScreen('#c94a3a', T('{0} çılgına döndü!', game.reg.enemy(game.state.enemies.find((x) => x.eid === e.eid)?.def ?? 'black_knight').name)));
    let lastInterest = 0;
    bus.on('goldChanged', (e) => { if (e.reason === 'interest') lastInterest = e.delta; });
    bus.on('nightWon', (e) => { this.say(T('Gece atlatıldı! +{0} altın{1}', e.reward, lastInterest ? T(' · faiz +{0}', lastInterest) : '')); lastInterest = 0; });
    bus.on('forgeBought', (e) => this.say(T('{0} çarka eklendi.', game.reg.symbol(e.symbol).name)));
    bus.on('forgeRemoved', (e) => this.say(T('{0} çarktan söküldü.', game.reg.symbol(e.symbol).name)));
    bus.on('forgeGilded', (e) => this.say(T('{0} altın varaklandı: küme sayısı ×2.', game.reg.symbol(e.symbol).name)));
    bus.on('offersRolled', () => this.say(T('Pazar kuruldu: yeni eşyalar ve semboller.')));
    bus.on('relicsOffered', () => this.say(T('Şafak söktü: bir rölik seç.')));
    bus.on('relicGained', (e) => this.flashScreen('#c9a227', T('{0} kazanıldı.', game.reg.relic(e.relic).name)));
    bus.on('edictUsed', (e) => {
      const ed = game.reg.edict(e.edict);
      const hard = ed.effect.type === 'oil' || ed.effect.type === 'volley' || ed.effect.type === 'ram';
      this.flashScreen(hard ? '#c94a3a' : '#f2d45c', T('FERMAN: {0}!', ed.name));
      if (hard) this.shake = 0.3;
    });
    bus.on('commandRejected', (e) => this.say(e.error));
    bus.on('assaultStarted', () => this.flashScreen('#c9a227', `${game.nightDef()?.name ?? T('Hücum')}!`));
    bus.on('assaultWave', (e) => {
      if (e.wave === 1) return; // the first one comes out with the march's own banner
      this.text(240, 72, T('DALGA {0}/{1} · {2} savunucu', e.wave, e.waves, e.count), '#ff9a4a', 1.6);
    });
    bus.on('assaultWaveBroken', (e) => this.text(240, 84, T('Dalga {0} kırıldı! +1 altın', e.wave), '#f2d45c', 1.4));
    bus.on('fortSpoils', () => this.say(game.state.avenged && game.options.legacy?.revenge === game.state.night - 1 ? T('ÖÇ ALINDI! +5 şan ve sabaha nadir bir rölik') : T('Lordun hazine odası açıldı: bir rölik seç.')));
    bus.on('fortFallen', (e) => this.flashScreen('#f2d45c', T('Karakol düştü! Hazine +{0} altın', e.treasury)));
    bus.on('assaultFailed', (e) => this.flashScreen('#c94a3a', e.captured.length ? T('Geri çekildik. {0} asker esir düştü.', e.captured.length) : T('Geri çekildik.')));
    bus.on('treasureTaken', (e) => {
      const name = TREASURE[e.reward as TreasureSym]?.name ?? e.reward;
      if (e.reward === 'gold' || e.reward === 'heal' || e.reward === 'symbol' || e.reward === 'unit') this.flashScreen(e.copies >= 3 ? '#f2c84b' : '#c9a227', `${name}${e.copies > 1 ? ` ×${e.copies}` : ''}: ${treasureText(e.reward as TreasureSym, e.copies)}`);
      else if (e.reward === 'curse') this.say(T('Efendi: "Lanetini al. Ertesi sandık daha cömert olur."'));
    });
    bus.on('houseHit', (e) => this.say(e.hp === 0 ? T('Bir ev yanıp kül oldu!') : T('Sızan düşman bir evi ateşe verdi!')));
    bus.on('buildingBuilt', (e) => {
      const b = game.reg.relic(e.building);
      this.flashScreen('#c9a227', T('Köye {0} kuruldu: {1}', b.name, b.desc));
      // every unit the building lifts shows what it got
      game.state.units.forEach((u, i) => {
        const role = game.reg.unit(u.def).role;
        let atk = 0, hp = 0, range = 0;
        for (const ef of b.effects) {
          const hit = (ef.type === 'roleStat' && ef.role === role) || (ef.type === 'zoneStat' && ef.zone === u.slot);
          if (!hit) continue;
          if (ef.stat === 'atk') atk += ef.amount; else if (ef.stat === 'hp') hp += ef.amount; else range += ef.amount;
        }
        const tag = [atk ? T('+%{0} güç', Math.round(atk * 100)) : '', hp ? T('+%{0} can', Math.round(hp * 100)) : '', range ? T('+{0} menzil', range) : ''].filter(Boolean).join(' ');
        const p = this.unitPos(u.uid);
        if (!tag || !p) return;
        this.pop.set(u.uid, 0);
        this.burst(p.x + 6, p.y + 6, ['#f2c84b', '#ffe9a8', '#c9a227'], 10);
        this.text(p.x + 7, p.y - 4, tag, '#f2c84b', 1.8, 0.25 + i * 0.06);
      });
    });
    bus.on('houseRepaired', (e) => this.say(e.hp === 2 ? T('Ev onarıldı.') : T('Yanık ev yeniden çatıldı.')));
    bus.on('scenarioChosen', (e) => { const d = game.reg.content.scenarios?.find((x) => x.id === e.scenario); if (d) this.flashScreen('#c9a227', T('Kuşatma: {0}. {1}', d.name, d.rule)); });
    bus.on('scenarioDone', (e) => { const d = game.reg.content.scenarios?.find((x) => x.id === e.scenario); if (d) this.flashScreen('#f2c84b', T('{0} tamamlandı! {1}', d.name, d.reward)); });
    bus.on('convoyPassed', (e) => this.flashScreen('#9fd88a', T('Konvoy köye ulaştı: +1 ev, +{0} altın.', e.gold)));
    bus.on('vigilKept', (e) => this.say(e.kept ? T('Nöbet tutuldu: kral çizik almadı. Altın sandık!') : T('Kral yaralandı: bu sabah sandık yok.')));
    bus.on('itemBought', (e) => this.say(T('{0} takıldı: {1}.', game.reg.item(e.item).name, game.reg.unit(game.unit(e.uid)?.def ?? 'archer').name)));
    bus.on('phaseChanged', (e) => { const lore = game.nightDef()?.lore; if (e.phase === 'day' && lore) this.say(lore); });
  }

  /** A hit/heal number: bigger for bigger blows, nudged sideways so a flurry fans out. */
  private popText(x: number, y: number, text: string, color: string, amount: number) {
    const size = Math.min(12, 7 + Math.max(0, Math.log2(Math.max(1, amount) / 8)) * 1.6);
    this.seed = (this.seed * 16807) % 2147483647;
    const vx = ((this.seed % 1000) / 1000 - 0.5) * 16;
    this.texts.push({ x, y, text, color, age: 0, life: 0.7, kind: 'pop', size, vx });
  }

  text(x: number, y: number, text: string, color: string, life: number, delay = 0) {
    this.texts.push({ x, y, text, color, age: -delay, life });
  }

  say(text: string) {
    this.toast = { text, age: 0 };
  }

  flashScreen(color: string, text: string) {
    this.flash = { color, age: 0, life: 0.6 };
    this.say(text);
  }

  /** Deterministic-looking spray of pixels (cosmetic only: own seed, not the game rng). */
  burst(x: number, y: number, colors: string[], n: number) {
    for (let i = 0; i < n; i++) {
      this.seed = (this.seed * 16807) % 2147483647;
      const a = (this.seed % 628) / 100;
      const sp = 20 + (this.seed % 40);
      this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 25, color: colors[i % colors.length]!, age: 0, life: 0.5 + (this.seed % 30) / 100 });
    }
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
  }

  update(dt: number) {
    for (const p of this.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const m of [this.hitUnit, this.hitEnemy, this.lunge, this.pop]) {
      for (const [k, v] of m) { if (v > 0.4) m.delete(k); else m.set(k, v + dt); }
    }
    this.phaseAge += dt;
    for (const t of this.texts) {
      t.age += dt;
      if (t.age <= 0) continue;
      // pops hop up and settle; plain texts drift up
      if (t.kind === 'pop') { t.y -= dt * (t.age < 0.15 ? 60 : 8); t.x += (t.vx ?? 0) * dt; } else t.y -= dt * 14;
    }
    this.gamble.age += dt;
    if (this.gamble.age > 0.6 && this.gamble.age - dt <= 0.6) {
      if (this.gamble.won) { this.flashScreen('#f2d45c', T('KATLANDI! +{0}', this.gamble.stake)); this.shake = Math.max(this.shake, 0.12); }
      else this.flashScreen('#c94a3a', T('Yazı geldi: −{0}', this.gamble.stake));
    }
    for (const b of this.bolts) b.age += dt;
    this.texts = this.texts.filter((t) => t.age < t.life);
    this.bolts = this.bolts.filter((b) => b.age < b.life);
    this.winAge += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.flash.age += dt;
    this.toast.age += dt;
    this.spinAnim += dt;
    this.reel.update(dt);
  }
}
