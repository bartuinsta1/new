// Draws the current RunState. Reads state + layout + sprite manifest; never
// changes game state. Swap art by editing sprites.ts; swap layout in layout.ts.

import type { Game } from '../core/game';
import type { UnitInstance, ZoneId } from '../core/types';
import { ZONES } from '../core/types';
import { enemyInfo, nightPreview, sortPreview, symbolInfo, unitInfo, type Info } from '../core/describe';
import { gildBlocker, poolSize, removeBlocker } from '../core/forge';
import { button as drawButton, label as drawLabel, sprite as drawSprite, wrap as drawWrap } from './draw';
import { icon, portrait } from './art';
import type { Fx } from './fx';
import {
  pauseRect, PAUSE_ITEMS, BTN_PAUSE, previewRect, relicCardRect, relicIconRect, BTN_ENDLESS, BTN_FORGE, BTN_NIGHT, BTN_SELL, BTN_SPEED, BTN_SPIN, FORGE_PANEL, forgeOfferRects, forgePoolRects, FORGE_POOL_CELLS, GROUND_Y, H, INFO, inRect, reelCellRect, SCENE_H,
  slotRects, toScreenX, W, ZONE_ANCHORS, type Rect,
} from './layout';
import { flashCanvas, PALETTE as C, spriteCanvas } from './sprites';

import { FONT, font } from './draw';
export { FONT };

export interface UiState {
  selected: number | null;
  hoverX: number;
  hoverY: number;
  speed: 1 | 2 | 4;
  time: number;
  forgeOpen: boolean;
  /** glory earned, shown on the end screen */
  endNote: string;
  /** first-run hint text, empty when none */
  hint: string;
  paused: boolean;
  confirmAbandon: boolean;
  volume: number;
}

export class Renderer {
  /** world3d: a WebGL diorama draws the scene and its actors; this renderer only adds UI on top. */
  constructor(private ctx: CanvasRenderingContext2D, private game: Game, private fx: Fx, private world3d = false) {}

  /** Screen position of a unit (top-left of its slot), or null if not drawn. */
  unitPos(uid: number): { x: number; y: number } | null {
    const u = this.game.unit(uid);
    if (!u) return null;
    const peers = this.game.state.units.filter((x) => x.slot === u.slot).sort((a, b) => a.uid - b.uid);
    const r = slotRects(u.slot, this.game.balance, this.game.slotCapacity(u.slot))[peers.indexOf(u)];
    return r ? { x: r.x + (u.slot === 'bench' ? 11 : 0), y: r.y + (u.slot === 'bench' ? 8 : 0) } : null;
  }

  draw(ui: UiState): void {
    const x = this.ctx;
    x.save();
    x.imageSmoothingEnabled = false;
    if (this.fx.shake > 0) x.translate(Math.round(Math.sin(ui.time * 90) * 2), 0);
    this.scene(ui);
    this.enemies(ui);
    this.zoneUnits(ui);
    this.effects();
    x.restore();
    this.panel(ui);
    this.hud();
    if (ui.forgeOpen && this.game.state.phase === 'day') this.forge(ui);
    if (this.game.state.relicChoices.length && this.game.state.phase === 'day') this.relicChoice(ui);
    this.relicTooltip(ui);
    this.overlays(ui);
  }

  // ---------- scene ----------

  private scene(ui: UiState) {
    if (this.world3d) return this.slots(ui);
    const x = this.ctx;
    const night = this.game.state.phase === 'night';
    const sky = night ? ['#0e0b14', '#141020', '#1a1529', '#1f1a2e'] : ['#2a2340', '#3b3152', '#4a3d63', '#5a4a6e'];
    sky.forEach((c, i) => { x.fillStyle = c; x.fillRect(0, i * 35, W, 35); });
    x.fillStyle = night ? '#1b1628' : '#3a3050';
    for (let i = 0; i < W; i += 2) {
      const h = 108 + Math.round(Math.sin(i / 37) * 8 + Math.sin(i / 13) * 3);
      x.fillRect(i, h, 2, GROUND_Y - h);
    }
    x.fillStyle = '#1a2418'; x.fillRect(0, GROUND_Y, W, SCENE_H - GROUND_Y);
    // stars at night
    if (night) for (let i = 0; i < 30; i++) { x.fillStyle = (i + Math.floor(ui.time)) % 5 ? C.s! : C.w!; x.fillRect((i * 97) % W, (i * 37) % 90, 1, 1); }
    x.fillStyle = C.m!; for (let i = 0; i < W; i += 4) x.fillRect(i, GROUND_Y, 2, 1);
    // moat
    x.fillStyle = C.b!; x.fillRect(toScreenX(176), GROUND_Y, 26, 5);

    // curtain wall + battlements (archer platform)
    const wallL = 246, wallR = 336;
    this.stone(wallL, 68, wallR - wallL, GROUND_Y - 68);
    for (let i = wallL; i < wallR; i += 8) this.stone(i, 62, 5, 6);
    // gate
    const gx = toScreenX(this.game.balance.zoneX.gate) - 6;
    const gateRatio = Math.min(1, this.game.state.gateHp / this.game.gateMax());
    x.fillStyle = C.k!; x.fillRect(gx - 1, 104, 16, GROUND_Y - 104);
    if (gateRatio > 0) {
      x.fillStyle = gateRatio > 0.5 ? C.n! : '#4a3020';
      x.fillRect(gx, 105 + Math.round((1 - gateRatio) * 20), 14, GROUND_Y - 105 - Math.round((1 - gateRatio) * 20));
      x.fillStyle = C.N!; for (let i = gx + 1; i < gx + 14; i += 4) x.fillRect(i, 106 + Math.round((1 - gateRatio) * 20), 1, 30);
      // cracks as the gate weakens
      x.fillStyle = C.k!;
      if (gateRatio < 0.66) { x.fillRect(gx + 4, 118, 1, 6); x.fillRect(gx + 5, 124, 1, 4); x.fillRect(gx + 3, 128, 1, 3); }
      if (gateRatio < 0.33) { x.fillRect(gx + 10, 112, 1, 5); x.fillRect(gx + 9, 117, 1, 6); x.fillRect(gx + 11, 123, 1, 5); }
    }
    // keep tower with the reel window and the king
    this.stone(404, 38, 60, GROUND_Y - 38);
    for (let i = 404; i < 464; i += 8) this.stone(i, 32, 5, 6);
    x.fillStyle = C.r!; x.fillRect(434, 6, 10, 6); x.fillStyle = C.n!; x.fillRect(433, 6, 1, 26);
    x.fillStyle = 'rgba(242,212,92,0.25)'; x.fillRect(418, 78, 32, 30);
    x.fillStyle = C.k!; x.fillRect(422, 82, 24, 22);
    x.drawImage(spriteCanvas('sym.crown'), 430, 88);
    // torches
    for (const tx of [262, 300, 380]) {
      x.fillStyle = C.n!; x.fillRect(tx, 76, 1, 5);
      x.fillStyle = (Math.floor(ui.time * 8 + tx) % 2) ? C.R! : C.G!; x.fillRect(tx - 1, 73, 3, 3);
    }
    // dusk/dawn veil for a moment after the phase flips
    if (this.fx.phaseAge < 0.8) {
      x.fillStyle = night ? '#000' : '#f2d45c';
      x.globalAlpha = (night ? 0.5 : 0.25) * (1 - this.fx.phaseAge / 0.8);
      x.fillRect(0, 0, W, SCENE_H);
      x.globalAlpha = 1;
    }
    this.slots(ui);
  }

  /** Zone slots, outlined only in the day when placing matters. */
  private slots(ui: UiState) {
    const x = this.ctx;
    if (this.game.state.phase === 'day') {
      for (const z of ZONES) {
        const rects = slotRects(z, this.game.balance, this.game.slotCapacity(z));
        const sel = ui.selected !== null ? this.game.unit(ui.selected) : undefined;
        const good = sel ? this.game.reg.unit(sel.def).zoneBonus[z] !== undefined : false;
        rects.forEach((r) => {
          x.strokeStyle = good ? C.G! : 'rgba(232,220,192,0.35)';
          x.setLineDash([2, 2]);
          x.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
          x.setLineDash([]);
        });
        const a = ZONE_ANCHORS[z];
        // the tower's slots sit right under the HUD bar, so its label goes beside them
        if (a.y < 30) this.label(a.label, a.x - 4, a.y + 12, good ? C.G! : C.S!, 7, 'right');
        else this.label(a.label, a.x, a.y - 6, good ? C.G! : C.S!, 7);
      }
    }
  }

  private stone(px: number, py: number, w: number, h: number) {
    const x = this.ctx;
    x.fillStyle = C.s!; x.fillRect(px, py, w, h);
    x.fillStyle = '#4a4560';
    for (let yy = py + 3; yy < py + h; yy += 5) for (let xx = px + ((yy / 5) % 2 ? 0 : 3); xx < px + w; xx += 7) x.fillRect(xx, yy, 2, 1);
    x.fillStyle = C.S!; x.fillRect(px, py, w, 1);
  }

  private enemies(ui: UiState) {
    const x = this.ctx;
    for (const e of this.game.state.enemies) {
      const def = this.game.reg.enemy(e.def);
      const spr = spriteCanvas(def.sprite);
      const scale = def.boss ? 2 : 1;
      const sx = toScreenX(e.x) - spr.width * scale;
      const bob = Math.round(Math.sin(ui.time * 10 + e.eid) * 1);
      if (this.world3d) {
        // the 3D puppet stands here; only its health bar is UI
        const r = this.enemyRect(e);
        if (e.hp < e.maxHp || def.boss) this.bar(r.x, r.y - 3, r.w, e.hp / e.maxHp, def.boss ? C.G! : C.R!, def.boss ? 3 : 2);
        continue;
      }
      const sy = GROUND_Y - spr.height * scale + bob;
      x.drawImage(spr, sx, sy, spr.width * scale, spr.height * scale);
      const hit = this.fx.hitEnemy.get(e.eid);
      if (hit !== undefined && hit < 0.08) x.drawImage(flashCanvas(def.sprite), sx, sy, spr.width * scale, spr.height * scale);
      if (e.frenzy) { x.fillStyle = (Math.floor(ui.time * 10) % 2) ? C.R! : C.G!; x.fillRect(sx + spr.width * scale / 2 - 1, sy - 8, 3, 3); }
      this.bar(sx, sy - 3, spr.width * scale, e.hp / e.maxHp, C.R!);
    }
  }

  private zoneUnits(ui: UiState) {
    for (const z of ZONES) this.drawUnitsIn(z, ui);
  }

  private drawUnitsIn(z: ZoneId, ui: UiState) {
    const units = this.game.state.units.filter((u) => u.slot === z).sort((a, b) => a.uid - b.uid);
    const rects = slotRects(z, this.game.balance, this.game.slotCapacity(z));
    units.forEach((u, i) => {
      const r = rects[i];
      if (r) this.unit(u, r.x + 1, r.y + 3, ui);
    });
  }

  private unit(u: UnitInstance, px: number, py: number, ui: UiState) {
    const x = this.ctx;
    const def = this.game.reg.unit(u.def);
    const st = this.game.unitStats(u);
    x.globalAlpha = u.alive ? 1 : 0.3;
    if (!st.active && u.slot !== 'bench') x.globalAlpha *= 0.6;
    const lunge = this.fx.lunge.get(u.uid);
    const dx = lunge !== undefined && lunge < 0.15 ? -Math.round(Math.sin((lunge / 0.15) * Math.PI) * 3) : 0;
    const pop = this.fx.pop.get(u.uid);
    const k = pop !== undefined && pop < 0.25 ? 1 + 0.5 * (1 - pop / 0.25) : 1;
    const spr = spriteCanvas(def.sprite);
    if (u.slot === 'bench' && icon(def.sprite)) {
      // storybook portrait, bobbing gently on the bench
      const bw = Math.round(35 * k), bh = Math.round(40 * k);
      const bob = Math.sin(ui.time * 2.4 + u.uid) * 0.8;
      x.save();
      x.imageSmoothingEnabled = true;
      x.drawImage(portrait(def.sprite), px + 6 - bw / 2, py + 33 - bh + bob, bw, bh);
      x.restore();
    } else if (!this.world3d || u.slot === 'bench') {
      const w = Math.round(spr.width * k), h = Math.round(spr.height * k);
      const dxk = px + dx - Math.round((w - spr.width) / 2), dyk = py - (h - spr.height);
      x.drawImage(spr, dxk, dyk, w, h);
      const hit = this.fx.hitUnit.get(u.uid);
      if (hit !== undefined && hit < 0.1) x.drawImage(flashCanvas(def.sprite), dxk, dyk, w, h);
    }
    x.globalAlpha = 1;
    for (let t = 0; t < u.tier; t++) { x.fillStyle = C.G!; x.fillRect(px + t * 3, py - 2, 2, 2); }
    if (this.game.state.phase === 'night' && u.slot !== 'bench' && u.alive && (!this.world3d || u.hp < st.maxHp)) this.bar(px, py + 18, 12, u.hp / st.maxHp, C.M!);
    if (ui.selected === u.uid) {
      x.strokeStyle = C.G!;
      x.strokeRect(px - 1.5, py - 3.5, 15, 21);
    }
  }

  private effects() {
    const x = this.ctx;
    if (!this.world3d) for (const p of this.fx.particles) {
      x.globalAlpha = Math.max(0, 1 - p.age / p.life);
      x.fillStyle = p.color;
      x.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    }
    x.globalAlpha = 1;
    if (!this.world3d) for (const b of this.fx.bolts) {
      x.strokeStyle = b.color;
      x.globalAlpha = 1 - b.age / b.life;
      x.beginPath(); x.moveTo(b.x1, b.y1); x.lineTo(b.x2, b.y2); x.stroke();
    }
    x.globalAlpha = 1;
    for (const t of this.fx.texts) {
      x.globalAlpha = 1 - t.age / t.life;
      this.label(t.text, t.x, t.y, t.color, 8, 'center');
    }
    x.globalAlpha = 1;
  }

  // ---------- bottom panel ----------

  private panel(ui: UiState) {
    const x = this.ctx;
    const s = this.game.state;
    const pg = x.createLinearGradient(0, SCENE_H, 0, H);
    pg.addColorStop(0, '#2a1f38'); pg.addColorStop(1, '#170f1f');
    x.fillStyle = pg; x.fillRect(0, SCENE_H, W, H - SCENE_H);
    x.fillStyle = '#120a16'; x.fillRect(0, SCENE_H, W, 2);
    x.fillStyle = C.g!; x.globalAlpha = 0.55; x.fillRect(0, SCENE_H + 2, W, 1); x.globalAlpha = 1;

    // reel
    const spinning = this.fx.spinAnim < 0.45;
    x.fillStyle = C.n!; x.fillRect(4, 162, 100, 102);
    x.fillStyle = C.k!; x.fillRect(6, 164, 96, 98);
    for (let i = 0; i < 9; i++) {
      const r = reelCellRect(i);
      const col = i % 3;
      const stillSpinning = spinning && this.fx.spinAnim < 0.15 + col * 0.15;
      const win = this.fx.winCells.has(i) && !spinning;
      x.fillStyle = win ? C.G! : s.grid[i] === 'skull' && !stillSpinning ? '#d9b3a8' : C.w!;
      x.fillRect(r.x, r.y, r.w, r.h);
      const sym = stillSpinning
        ? this.game.reg.content.symbols[Math.floor(ui.time * 30 + i * 3) % this.game.reg.content.symbols.length]!.id
        : s.grid[i]!;
      drawSprite(x, this.game.reg.symbol(sym).sprite, r.x + 3, r.y + 3, 24, 24);
      if (!stillSpinning && s.gridGilded[i]) {
        x.strokeStyle = C.g!;
        x.lineWidth = 2;
        x.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
        x.lineWidth = 1;
      }
    }

    // info column
    const ix = INFO.x;
    this.label('ALTIN', ix, 172, C.S!, 7);
    this.label(String(s.gold), ix, 184, C.G!, 12);
    const intr = this.game.interest();
    if (s.phase === 'day' || s.phase === 'night') this.label(intr ? `faiz +${intr}` : `faiz: ${this.game.balance.interestPer}'da 1`, ix + 26, 184, intr ? C.M! : C.s!, 6);
    this.label('MÜHÜR', ix, 200, C.S!, 7);
    for (let i = 0; i < this.game.sealMax(); i++) {
      x.fillStyle = i < s.seal ? C.G! : C.k!;
      x.fillRect(ix + i * 10, 204, 8, 6);
      x.strokeStyle = C.g!; x.strokeRect(ix + i * 10 + 0.5, 204.5, 7, 5);
    }
    this.label('LANET', ix, 222, C.S!, 7);
    this.label(s.curse ? `${s.curse} (+${Math.round(s.curse * this.game.balance.curseHpPerStack * 100)}% can)` : '0', ix, 234, s.curse ? C.R! : C.w!, 8);
    this.label('YEDEK', ix, 252, C.S!, 7);

    // bench
    const bench = slotRects('bench', this.game.balance, this.game.slotCapacity('bench'));
    const benchUnits = s.units.filter((u) => u.slot === 'bench').sort((a, b) => a.uid - b.uid);
    bench.forEach((r, i) => {
      x.fillStyle = C.k!; x.fillRect(r.x, r.y, r.w, r.h);
      x.strokeStyle = inRect(r, ui.hoverX, ui.hoverY) ? C.g! : C.p!;
      x.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      const u = benchUnits[i];
      if (u) this.unit(u, r.x + 11, r.y + 8, ui);
    });

    // buttons
    const day = s.phase === 'day';
    this.button(BTN_SPIN, `ÇEVİR · ${this.game.spinCost()} altın`, day && s.gold >= this.game.spinCost(), ui, C.r!);
    if (day) this.button(BTN_NIGHT, 'GECEYİ BAŞLAT', !s.relicChoices.length, ui, C.b!);
    else {
      const edict = this.game.reg.edict(s.edict);
      this.button(BTN_NIGHT, s.edictUsed ? `${edict.name} okundu` : `FERMAN: ${edict.name}`, s.phase === 'night' && !s.edictUsed, ui, C.g!);
    }
    this.button(BTN_SPEED, `×${ui.speed}`, true, ui, C.p!);
    this.button(BTN_SELL, 'SAT', day && ui.selected !== null, ui, C.n!);
    this.button(BTN_FORGE, ui.forgeOpen && day ? 'KAPAT' : 'DEMİRCİ', day, ui, C.m!);
  }

  private button(r: Rect, text: string, enabled: boolean, ui: UiState, color: string, size = 8) {
    drawButton(this.ctx, r, text, enabled, ui, color, size);
  }

  // ---------- Relics ----------

  private relicChoice(ui: UiState) {
    const x = this.ctx;
    x.fillStyle = 'rgba(14,11,20,0.92)'; x.fillRect(6, 18, 468, 140);
    this.label('ŞAFAK SÖKTÜ · BİR RÖLİK SEÇ', W / 2, 29, C.G!, 9, 'center');
    this.game.state.relicChoices.forEach((id, j) => {
      const def = this.game.reg.relic(id);
      const r = relicCardRect(j);
      const hover = inRect(r, ui.hoverX, ui.hoverY);
      x.fillStyle = hover ? C.p! : C.d!; x.fillRect(r.x, r.y, r.w, r.h);
      x.strokeStyle = hover ? C.G! : C.g!; x.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      drawSprite(x, def.sprite, r.x + r.w / 2 - 12, r.y + 10, 24, 24);
      this.label(def.name, r.x + r.w / 2, r.y + 48, C.G!, 9, 'center');
      this.wrap(def.desc, r.x + r.w / 2, r.y + 64, r.w - 14, 10, C.w!, 8);
      this.label('SEÇ', r.x + r.w / 2, r.y + r.h - 8, hover ? C.G! : C.S!, 8, 'center');
    });
  }

  private relicTooltip(ui: UiState) {
    const s = this.game.state;
    const i = s.relics.findIndex((_, k) => inRect(relicIconRect(k), ui.hoverX, ui.hoverY));
    if (i < 0) return;
    const def = this.game.reg.relic(s.relics[i]!);
    const x = this.ctx;
    x.fillStyle = 'rgba(14,11,20,0.95)'; x.fillRect(200, 18, 200, 26);
    this.label(def.name, 204, 28, C.G!, 8);
    this.label(def.desc, 204, 39, C.w!, 7);
  }

  private wrap(text: string, cx: number, y: number, maxW: number, lineH: number, color: string, size: number) {
    drawWrap(this.ctx, text, cx, y, maxW, lineH, color, size);
  }

  // ---------- Blacksmith ----------

  private forge(ui: UiState) {
    const x = this.ctx;
    const g = this.game;
    const s = g.state;
    const b = g.balance;
    const p = FORGE_PANEL;
    x.fillStyle = 'rgba(14,11,20,0.94)'; x.fillRect(p.x, p.y, p.w, p.h);
    x.strokeStyle = C.g!; x.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);
    this.label('DEMİRCİ', p.x + 6, p.y + 12, C.G!, 10);
    this.label(`Çarkta ${poolSize(s.pool)} sembol · çıkar ${g.removeCost()} · varak ${g.gildCost()} altın`, p.x + 62, p.y + 10, C.w!, 7);
    this.label('Varaklı sembol 2 sayılır', p.x + 62, p.y + 18, C.S!, 6);

    g.reg.content.symbols.forEach((sym, i) => {
      if (i >= FORGE_POOL_CELLS) return;
      const r = forgePoolRects(i);
      const count = s.pool[sym.id] ?? 0;
      const gilded = s.gilded[sym.id] ?? 0;
      x.fillStyle = C.d!; x.fillRect(r.cell.x, r.cell.y, r.cell.w, r.cell.h);
      if (gilded) { x.strokeStyle = C.g!; x.strokeRect(r.cell.x + 0.5, r.cell.y + 0.5, r.cell.w - 1, r.cell.h - 1); }
      x.globalAlpha = count ? 1 : 0.35;
      drawSprite(x, sym.sprite, r.cell.x + 3, r.cell.y + 4, 16, 16);
      x.globalAlpha = 1;
      this.label(`×${count}`, r.cell.x + 21, r.cell.y + 14, count ? C.w! : C.s!, 8);
      if (gilded) this.label(`★${gilded}`, r.cell.x + 21, r.cell.y + 24, C.G!, 7);
      this.label(sym.name, r.cell.x + 3, r.cell.y + 33, C.S!, 6);
      this.button(r.remove, 'ÇIKAR', !removeBlocker(s, b, sym.id), ui, C.r!, 6);
      if (sym.gildable) this.button(r.gild, 'VARAK', count > 0 && !gildBlocker(s, b, g.reg, sym.id), ui, C.n!, 6);
    });

    this.label('BUGÜNÜN TEKLİFLERİ', 318, 34, C.S!, 7);
    if (!s.offers.length) this.label('Bugünlük her şey satıldı.', 318, 52, C.S!, 7);
    s.offers.forEach((o, j) => {
      const r = forgeOfferRects(j);
      const sym = g.reg.symbol(o.symbol);
      x.fillStyle = C.d!; x.fillRect(r.card.x, r.card.y, r.card.w, r.card.h);
      drawSprite(x, sym.sprite, r.card.x + 4, r.card.y + 5, 16, 16);
      this.label(sym.name, r.card.x + 24, r.card.y + 14, C.w!, 8);
      const unit = sym.unit ? g.reg.unit(sym.unit).name : sym.kind === 'gold' ? 'altın getirir' : '';
      this.label(unit, r.card.x + 24, r.card.y + 26, C.S!, 6);
      this.button(r.buy, `AL ${o.price}`, s.gold >= o.price, ui, C.m!, 7);
    });
  }

  // ---------- HUD + overlays ----------

  private hud() {
    const x = this.ctx;
    const s = this.game.state;
    x.fillStyle = 'rgba(14,11,20,0.75)'; x.fillRect(0, 0, 240, 16);
    const night = this.game.nightDef() ?? this.game.reg.content.nights[this.game.totalNights() - 1];
    const act = s.endless ? '∞' : ['I', 'II', 'III', 'IV'][(night?.act ?? 1) - 1] ?? '';
    const title = `${s.phase === 'night' ? '☾' : '☀'} ${act} · ${night?.name ?? ''}`;
    x.font = font(8);
    this.label(title, 4, 11, s.endless ? C.G! : C.w!, x.measureText(title).width > 108 ? 6 : 8);
    drawSprite(x, 'ui.heart', 117, 3, 9, 9);
    this.label(`${s.kingHp}/${this.game.kingMax()}`, 128, 11, C.R!, 8);
    this.label('KAPI', 160, 11, C.S!, 7);
    const gmax = this.game.gateMax();
    this.bar(184, 6, 50, s.gateHp / gmax, s.gateHp > gmax * 0.3 ? C.N! : C.R!, 4);
    s.relics.forEach((id, i) => {
      const r = relicIconRect(i);
      x.fillStyle = C.k!; x.fillRect(r.x, r.y, r.w, r.h);
      drawSprite(x, this.game.reg.relic(id).sprite, r.x + 1, r.y + 1, 8, 8);
    });
    const ed = this.game.reg.edict(s.edict);
    x.fillStyle = 'rgba(14,11,20,0.75)'; x.fillRect(W - 110, 0, 110, 16);
    drawSprite(x, ed.sprite, W - 107, 3, 10, 10);
    this.label(`Ferman: ${ed.name}`, W - 95, 11, s.edictUsed ? C.s! : C.G!, 7);
    // pause button (phones have no Esc key)
    const pb = BTN_PAUSE;
    x.fillStyle = 'rgba(14,11,20,0.75)'; x.fillRect(pb.x - 2, 0, pb.w + 4, 16);
    x.fillStyle = C.S!; x.fillRect(pb.x + 3, pb.y + 2, 2, 8); x.fillRect(pb.x + 8, pb.y + 2, 2, 8);
    // who comes tonight (day) / how many are left (night)
    const rows = this.preview();
    if (rows.length && (s.phase === 'day' || s.phase === 'night')) {
      const last = previewRect(rows.length - 1, rows.length);
      x.fillStyle = 'rgba(14,11,20,0.75)'; x.fillRect(0, 17, last.x + last.w + 4, 18);
      this.label(s.phase === 'day' ? 'BU GECE' : 'KALAN', 4, 28, C.S!, 6);
      rows.forEach((r, i) => {
        const rect = previewRect(i, rows.length);
        const def = this.game.reg.enemy(r.enemy);
        const spr = spriteCanvas(def.sprite);
        const k = Math.min(1, 12 / spr.height);
        if (icon(def.sprite)) {
          x.save(); x.imageSmoothingEnabled = true;
          x.drawImage(portrait(def.sprite), rect.x - 3, rect.y - 2, 14, 16);
          x.restore();
        } else x.drawImage(spr, rect.x, rect.y + 13 - spr.height * k, spr.width * k, spr.height * k);
        this.label(`×${r.count}`, rect.x + spr.width * k + 2, rect.y + 11, def.boss ? C.R! : C.w!, 7);
      });
    }
  }

  /** Enemy groups shown in the HUD: tonight's waves by day, the ones still coming or alive by night. */
  preview() {
    const s = this.game.state;
    if (s.phase === 'night') {
      const m = new Map<string, number>();
      for (const e of s.enemies) m.set(e.def, (m.get(e.def) ?? 0) + 1);
      for (const p of s.pending) m.set(p.enemy, (m.get(p.enemy) ?? 0) + 1);
      return sortPreview(this.game, [...m.entries()].map(([enemy, count]) => ({ enemy, count }))).slice(0, 6);
    }
    return sortPreview(this.game, nightPreview(this.game.nightDef())).slice(0, 6);
  }

  /** Screen box of an enemy as drawn (shared by drawing and hover). */
  enemyRect(e: { def: string; x: number }): Rect {
    const def = this.game.reg.enemy(e.def);
    const spr = spriteCanvas(def.sprite);
    const sc = def.boss ? 2 : 1;
    if (this.world3d) {
      const tall = Math.round(27 * (def.boss ? 1.75 : e.def === 'brute' ? 1.3 : e.def === 'ram' ? 0.75 : 1));
      const wide = Math.max(spr.width * sc, def.boss ? 22 : 12);
      const cx = toScreenX(e.x) - (spr.width * sc) / 2;
      return { x: Math.round(cx - wide / 2), y: GROUND_Y - tall, w: wide, h: tall };
    }
    return { x: toScreenX(e.x) - spr.width * sc, y: GROUND_Y - spr.height * sc, w: spr.width * sc, h: spr.height * sc };
  }

  // ---------- tooltips ----------

  private hoverInfo(ui: UiState): Info | null {
    const g = this.game;
    const s = g.state;
    const hx = ui.hoverX, hy = ui.hoverY;
    const rows = this.preview();
    const pi = rows.findIndex((_, i) => inRect(previewRect(i, rows.length), hx, hy));
    if (pi >= 0) return enemyInfo(g, rows[pi]!.enemy);
    for (const e of [...s.enemies].reverse()) {
      if (inRect(this.enemyRect(e), hx, hy)) return enemyInfo(g, e.def, e.hp, e.maxHp);
    }
    for (const slot of [...ZONES, 'bench'] as const) {
      const rects = slotRects(slot, g.balance, g.slotCapacity(slot));
      const units = s.units.filter((u) => u.slot === slot).sort((a, b) => a.uid - b.uid);
      const i = rects.findIndex((r) => inRect(r, hx, hy));
      if (i >= 0 && units[i]) return unitInfo(g, units[i]!);
    }
    for (let i = 0; i < 9; i++) {
      if (inRect(reelCellRect(i), hx, hy) && s.grid[i]) return symbolInfo(g, s.grid[i]!);
    }
    return null;
  }

  private tooltip(ui: UiState) {
    const s = this.game.state;
    if (ui.forgeOpen || s.relicChoices.length || (s.phase !== 'day' && s.phase !== 'night')) return;
    if (this.fx.spinAnim < 0.45 && ui.hoverY > SCENE_H && ui.hoverX < 104) return;
    const info = this.hoverInfo(ui);
    if (!info) return;
    const x = this.ctx;
    x.font = font(7);
    const w = Math.min(230, Math.max(90, ...info.lines.map((l) => Math.ceil(x.measureText(l).width) + 10), info.title.length * 6 + 10));
    const h = 14 + info.lines.length * 9;
    let tx = ui.hoverX + 10, ty = ui.hoverY + 10;
    if (tx + w > W - 2) tx = ui.hoverX - w - 6;
    if (ty + h > H - 2) ty = ui.hoverY - h - 6;
    tx = Math.max(2, Math.round(tx)); ty = Math.max(2, Math.round(ty));
    x.fillStyle = 'rgba(14,11,20,0.96)'; x.fillRect(tx, ty, w, h);
    const edge = info.color === 'red' ? C.R! : info.color === 'green' ? C.M! : C.g!;
    x.strokeStyle = edge; x.strokeRect(tx + 0.5, ty + 0.5, w - 1, h - 1);
    this.label(info.title, tx + 5, ty + 10, info.color === 'red' ? C.R! : C.G!, 8);
    info.lines.forEach((l, i) => this.label(l, tx + 5, ty + 20 + i * 9, C.w!, 7));
  }

  private overlays(ui: UiState) {
    const x = this.ctx;
    const s = this.game.state;
    const f = this.fx.flash;
    if (f.age < f.life) {
      x.globalAlpha = 0.35 * (1 - f.age / f.life);
      x.fillStyle = f.color; x.fillRect(0, 0, W, H);
      x.globalAlpha = 1;
    }
    // selected unit card
    if (ui.selected !== null && s.phase === 'day') {
      const u = this.game.unit(ui.selected);
      if (u) {
        const def = this.game.reg.unit(u.def);
        const st = this.game.unitStats(u);
        const zones = Object.keys(def.zoneBonus).map((z) => ZONE_ANCHORS[z as ZoneId].label.toLowerCase()).join(', ');
        x.fillStyle = 'rgba(14,11,20,0.85)'; x.fillRect(4, 20, 170, 40);
        this.label(`${def.name} ${'★'.repeat(u.tier)}`, 8, 31, C.G!, 9);
        this.label(`Can ${st.maxHp} · ${def.role === 'healer' ? 'İyileştirme' : 'Saldırı'} ${st.atk} · Menzil ${st.range}`, 8, 43, C.w!, 7);
        this.label(zones ? `Güçlü olduğu yer: ${zones}` : 'Lanetli: her gece krala 1 hasar', 8, 54, def.upkeepKingDamage ? C.R! : C.S!, 7);
      }
    }
    // first-run hint
    if (ui.hint && !ui.forgeOpen && !s.relicChoices.length && (s.phase === 'day' || s.phase === 'night')) {
      x.font = font(7);
      const w = Math.ceil(x.measureText(ui.hint).width) + 20;
      const hx = Math.round(W / 2 - w / 2);
      const pulse = 0.75 + 0.25 * Math.sin(ui.time * 4);
      x.fillStyle = 'rgba(14,11,20,0.9)'; x.fillRect(hx, 145, w, 13);
      x.strokeStyle = C.g!; x.globalAlpha = pulse; x.strokeRect(hx + 0.5, 145.5, w - 1, 12); x.globalAlpha = 1;
      this.label('?', hx + 6, 154, C.G!, 8, 'center');
      this.label(ui.hint, hx + 13, 154, C.w!, 7);
    }
    // toast
    if (this.fx.toast.age < 2.5 && this.fx.toast.text) {
      x.globalAlpha = Math.min(1, 2.5 - this.fx.toast.age);
      const ty = s.phase !== 'day' ? 64 : ui.forgeOpen ? 140 - 122 : s.relicChoices.length ? 142 : 64;
      x.fillStyle = 'rgba(14,11,20,0.95)'; x.fillRect(W / 2 - 110, ty, 220, 16);
      this.label(this.fx.toast.text, W / 2, ty + 11, C.w!, 8, 'center');
      x.globalAlpha = 1;
    }
    this.tooltip(ui);
    if (ui.paused) {
      x.fillStyle = 'rgba(14,11,20,0.85)'; x.fillRect(0, 0, W, H);
      this.label('DURAKLATILDI', W / 2, 60, C.G!, 16, 'center');
      const labels: Record<(typeof PAUSE_ITEMS)[number], string> = {
        resume: 'DEVAM (Esc)',
        volume: ui.volume === 0 ? 'SES: KAPALI' : `SES: %${ui.volume * 100}`,
        speed: `GECE HIZI: ×${ui.speed}`,
        title: 'KAYDET VE ANA MENÜ',
        abandon: ui.confirmAbandon ? 'EMİN MİSİN? TEKRAR TIKLA' : 'TAHTI TERK ET',
      };
      PAUSE_ITEMS.forEach((it, i) => this.button(pauseRect(i), labels[it], true, ui, it === 'abandon' ? C.r! : it === 'resume' ? C.b! : C.p!));
      this.label(`Seed ${s.seed} · F9: bug kaydı`, W / 2, H - 10, C.s!, 6, 'center');
    }
    if (s.phase === 'victory' || s.phase === 'defeat') {
      x.fillStyle = 'rgba(14,11,20,0.85)'; x.fillRect(0, 0, W, H);
      const win = s.phase === 'victory';
      this.label(win ? 'KALE AYAKTA!' : 'KRAL DÜŞTÜ', W / 2, 110, win ? C.G! : C.R!, 24, 'center');
      const reached = s.endless ? s.night : Math.min(s.night, this.game.totalNights());
      this.label(`Gece ${reached} · ${s.stats.kills} düşman · ${s.stats.spins} çevirme · ${s.stats.merges} birleşme`, W / 2, 134, C.w!, 8, 'center');
      if (ui.endNote) this.label(ui.endNote, W / 2, 148, C.G!, 8, 'center');
      if (win) {
        this.button(BTN_ENDLESS, 'SONSUZ MODA DEVAM', true, ui, C.g!);
        this.label('ya da hanedana dönmek için başka yere tıkla', W / 2, 196, C.S!, 7, 'center');
      } else this.label('Hanedana dönmek için tıkla: varisin tahta çıksın', W / 2, 172, C.S!, 8, 'center');
    }
  }

  private bar(px: number, py: number, w: number, ratio: number, color: string, h = 2) {
    const x = this.ctx;
    x.fillStyle = C.k!; x.fillRect(px, py, w, h);
    x.fillStyle = color; x.fillRect(px, py, Math.max(0, Math.round(w * Math.min(1, ratio))), h);
  }

  label(text: string, px: number, py: number, color: string, size = 8, align: CanvasTextAlign = 'left') {
    drawLabel(this.ctx, text, px, py, color, size, align);
  }
}

