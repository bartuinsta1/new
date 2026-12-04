// Draws the current RunState. Reads state + layout + sprite manifest; never
// changes game state. Swap art by editing sprites.ts; swap layout in layout.ts.

import type { Game } from '../core/game';
import type { UnitInstance, ZoneId } from '../core/types';
import { ZONES } from '../core/types';
import type { Fx } from './fx';
import {
  BTN_NIGHT, BTN_SELL, BTN_SPEED, BTN_SPIN, GROUND_Y, H, INFO, inRect, reelCellRect, SCENE_H,
  slotRects, toScreenX, W, ZONE_ANCHORS, type Rect,
} from './layout';
import { PALETTE as C, spriteCanvas } from './sprites';

export const FONT = '"Pixelify Sans", ui-monospace, monospace';

export interface UiState {
  selected: number | null;
  hoverX: number;
  hoverY: number;
  speed: 1 | 2 | 4;
  time: number;
}

export class Renderer {
  constructor(private ctx: CanvasRenderingContext2D, private game: Game, private fx: Fx) {}

  /** Screen position of a unit (top-left of its slot), or null if not drawn. */
  unitPos(uid: number): { x: number; y: number } | null {
    const u = this.game.unit(uid);
    if (!u) return null;
    const peers = this.game.state.units.filter((x) => x.slot === u.slot).sort((a, b) => a.uid - b.uid);
    const r = slotRects(u.slot, this.game.balance)[peers.indexOf(u)];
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
    this.overlays(ui);
  }

  // ---------- scene ----------

  private scene(ui: UiState) {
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
    x.fillStyle = C.m!; for (let i = 0; i < W; i += 4) x.fillRect(i, GROUND_Y, 2, 1);
    // moat
    x.fillStyle = C.b!; x.fillRect(toScreenX(176), GROUND_Y, 26, 5);

    // curtain wall + battlements (archer platform)
    const wallL = 246, wallR = 336;
    this.stone(wallL, 68, wallR - wallL, GROUND_Y - 68);
    for (let i = wallL; i < wallR; i += 8) this.stone(i, 62, 5, 6);
    // gate
    const gx = toScreenX(this.game.balance.zoneX.gate) - 6;
    const gateRatio = this.game.state.gateHp / this.game.balance.gateHp;
    x.fillStyle = C.k!; x.fillRect(gx - 1, 104, 16, GROUND_Y - 104);
    if (gateRatio > 0) {
      x.fillStyle = gateRatio > 0.5 ? C.n! : '#4a3020';
      x.fillRect(gx, 105 + Math.round((1 - gateRatio) * 20), 14, GROUND_Y - 105 - Math.round((1 - gateRatio) * 20));
      x.fillStyle = C.N!; for (let i = gx + 1; i < gx + 14; i += 4) x.fillRect(i, 106 + Math.round((1 - gateRatio) * 20), 1, 30);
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
    // zone slots (outlined only in the day, when placing matters)
    if (this.game.state.phase === 'day') {
      for (const z of ZONES) {
        const rects = slotRects(z, this.game.balance);
        const sel = ui.selected !== null ? this.game.unit(ui.selected) : undefined;
        const good = sel ? this.game.reg.unit(sel.def).zoneBonus[z] !== undefined : false;
        rects.forEach((r) => {
          x.strokeStyle = good ? C.G! : 'rgba(232,220,192,0.35)';
          x.setLineDash([2, 2]);
          x.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
          x.setLineDash([]);
        });
        const a = ZONE_ANCHORS[z];
        this.label(a.label, a.x, a.y - 6, good ? C.G! : C.S!, 7);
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
      const sy = GROUND_Y - spr.height * scale + bob;
      x.drawImage(spr, sx, sy, spr.width * scale, spr.height * scale);
      this.bar(sx, sy - 3, spr.width * scale, e.hp / e.maxHp, C.R!);
    }
  }

  private zoneUnits(ui: UiState) {
    for (const z of ZONES) this.drawUnitsIn(z, ui);
  }

  private drawUnitsIn(z: ZoneId, ui: UiState) {
    const units = this.game.state.units.filter((u) => u.slot === z).sort((a, b) => a.uid - b.uid);
    const rects = slotRects(z, this.game.balance);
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
    x.drawImage(spriteCanvas(def.sprite), px, py);
    x.globalAlpha = 1;
    for (let t = 0; t < u.tier; t++) { x.fillStyle = C.G!; x.fillRect(px + t * 3, py - 2, 2, 2); }
    if (this.game.state.phase === 'night' && u.slot !== 'bench') this.bar(px, py + 16, 12, u.hp / st.maxHp, C.M!);
    if (ui.selected === u.uid) {
      x.strokeStyle = C.G!;
      x.strokeRect(px - 1.5, py - 3.5, 15, 21);
    }
  }

  private effects() {
    const x = this.ctx;
    for (const b of this.fx.bolts) {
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
    x.fillStyle = C.d!; x.fillRect(0, SCENE_H, W, H - SCENE_H);
    x.fillStyle = C.p!; x.fillRect(0, SCENE_H, W, 2);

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
      x.drawImage(spriteCanvas(this.game.reg.symbol(sym).sprite), r.x + 3, r.y + 3, 24, 24);
    }

    // info column
    const ix = INFO.x;
    this.label('ALTIN', ix, 172, C.S!, 7);
    this.label(String(s.gold), ix, 184, C.G!, 12);
    this.label('MÜHÜR', ix, 200, C.S!, 7);
    for (let i = 0; i < this.game.balance.sealMax; i++) {
      x.fillStyle = i < s.seal ? C.G! : C.k!;
      x.fillRect(ix + i * 10, 204, 8, 6);
      x.strokeStyle = C.g!; x.strokeRect(ix + i * 10 + 0.5, 204.5, 7, 5);
    }
    this.label('LANET', ix, 222, C.S!, 7);
    this.label(s.curse ? `${s.curse} (+${Math.round(s.curse * this.game.balance.curseHpPerStack * 100)}% can)` : '0', ix, 234, s.curse ? C.R! : C.w!, 8);
    this.label('YEDEK', ix, 252, C.S!, 7);

    // bench
    const bench = slotRects('bench', this.game.balance);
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
    this.button(BTN_NIGHT, day ? `GECEYİ BAŞLAT` : `GECE ${s.night}…`, day, ui, C.b!);
    this.button(BTN_SPEED, `HIZ ×${ui.speed}`, true, ui, C.p!);
    this.button(BTN_SELL, 'SAT', day && ui.selected !== null, ui, C.n!);
  }

  private button(r: Rect, text: string, enabled: boolean, ui: UiState, color: string) {
    const x = this.ctx;
    const hover = enabled && inRect(r, ui.hoverX, ui.hoverY);
    x.fillStyle = C.k!; x.fillRect(r.x, r.y + 2, r.w, r.h);
    x.fillStyle = enabled ? (hover ? C.R! : color) : '#2a2535';
    x.fillRect(r.x, r.y, r.w, r.h - 1);
    x.strokeStyle = C.k!; x.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 2);
    this.label(text, r.x + r.w / 2, r.y + r.h / 2 + 3, enabled ? C.w! : C.s!, 8, 'center');
  }

  // ---------- HUD + overlays ----------

  private hud() {
    const x = this.ctx;
    const s = this.game.state;
    const b = this.game.balance;
    x.fillStyle = 'rgba(14,11,20,0.75)'; x.fillRect(0, 0, 240, 16);
    const night = this.game.reg.content.nights[Math.min(s.night, this.game.reg.content.nights.length) - 1];
    this.label(`${s.phase === 'night' ? '☾' : '☀'} ${night?.name ?? ''}`, 4, 11, C.w!, 8);
    x.drawImage(spriteCanvas('ui.heart'), 118, 4);
    this.label(`${s.kingHp}/${b.kingHp}`, 128, 11, C.R!, 8);
    this.label('KAPI', 160, 11, C.S!, 7);
    this.bar(184, 6, 50, s.gateHp / b.gateHp, s.gateHp > b.gateHp * 0.3 ? C.N! : C.R!, 4);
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
    // toast
    if (this.fx.toast.age < 2.5 && this.fx.toast.text) {
      x.globalAlpha = Math.min(1, 2.5 - this.fx.toast.age);
      x.fillStyle = 'rgba(14,11,20,0.85)'; x.fillRect(W / 2 - 110, 64, 220, 16);
      this.label(this.fx.toast.text, W / 2, 75, C.w!, 8, 'center');
      x.globalAlpha = 1;
    }
    if (s.phase === 'victory' || s.phase === 'defeat') {
      x.fillStyle = 'rgba(14,11,20,0.85)'; x.fillRect(0, 0, W, H);
      const win = s.phase === 'victory';
      this.label(win ? 'KALE AYAKTA!' : 'KRAL DÜŞTÜ', W / 2, 110, win ? C.G! : C.R!, 24, 'center');
      this.label(`Gece ${Math.min(s.night, this.game.reg.content.nights.length)} · ${s.stats.kills} düşman · ${s.stats.spins} çevirme · ${s.stats.merges} birleşme`, W / 2, 134, C.w!, 8, 'center');
      this.label('Yeni bir hükümdarla başlamak için tıkla', W / 2, 156, C.S!, 8, 'center');
    }
  }

  private bar(px: number, py: number, w: number, ratio: number, color: string, h = 2) {
    const x = this.ctx;
    x.fillStyle = C.k!; x.fillRect(px, py, w, h);
    x.fillStyle = color; x.fillRect(px, py, Math.max(0, Math.round(w * Math.min(1, ratio))), h);
  }

  label(text: string, px: number, py: number, color: string, size = 8, align: CanvasTextAlign = 'left') {
    const x = this.ctx;
    x.font = `${size}px ${FONT}`;
    x.textAlign = align;
    x.fillStyle = color;
    x.fillText(text, Math.round(px), Math.round(py));
  }
}

