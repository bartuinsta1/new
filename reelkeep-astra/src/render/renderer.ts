// Draws the current RunState. Reads state + layout + sprite manifest; never
// changes game state. Swap art by editing sprites.ts; swap layout in layout.ts.

import { comfort } from '../app/prefs';
import { FINAL_CHAINS, FORMATIONS, type Game } from '../core/game';
import { FORMATION_DEFS } from '../core/assault';
import type { AbsorbMode, UnitInstance, ZoneId } from '../core/types';
import { ZONES } from '../core/types';
import type { ScorePart } from '../core/score';
import { drawSuccession, type HeirView, type InheritView } from './succession';
import { TAGS, TAG_ORDER, TAG_STEPS, levelOf, tagCounts } from '../core/synergy';
import { enemyInfo, nightPreview, newcomers, sortPreview, symbolInfo, unitInfo, type Info } from '../core/describe';
import { gildBlocker, poolSize, removeBlocker } from '../core/forge';
import { button as drawButton, label as drawLabel, sprite as drawSprite, wrap as drawWrap, type ButtonOpts } from './draw';
import { glyph } from './glyphs';
import { icon, portrait, unitLook } from './art';
import type { FloatText, Fx } from './fx';
import {
  pauseRect, PAUSE_ITEMS, BTN_PAUSE, previewRect, relicCardRect, scenarioCardRect, SCENARIO_CHIP, villageRect, repairRect, treasureCardRect, BTN_TREASURE_REROLL, relicIconRect, oddCardRect, BTN_ENDLESS, BTN_END, BTN_END_RIGHT, BTN_SHARE, BTN_FORGE, BTN_NIGHT, BTN_SELL, BTN_SPEED, BTN_SPIN, REEL, BTN_DIE, BTN_GAMBLE, sceneZoom, toSceneSpace, fromSceneSpace, ZOOM_C, FORGE_PANEL, synergyRect, SHOP_TABS, itemCardRect, BTN_REROLL, forgeOfferRects, forgePoolRects, FORGE_POOL_CELLS, GROUND_Y, H, INFO, inRect, reelCellRect, SCENE_H, ABSORB_PANEL, absorbBtnRect, BTN_ABSORB, EDICT_RIBBON, gearCardRect, BTN_KOR_REROLL, formationRect,
  slotRects, toScreenX, W, ZONE_ANCHORS, type Rect, nudgeColAt } from './layout';
import { flashCanvas, PALETTE as C, spriteCanvas } from './sprites';
import { blotches, hpBar, uiClock, diamond, divider, dots, flourishTitle, heart, hoverAmt, menuItem, meter, panel, prompt, ribbon, shadowText, slot, socket, U } from './ui';

import { FONT, font } from './draw';
import { dealCard, easeBack, easeOut, shownFor, slideIn } from './motion';
import { copies, gem, rerollPrice, TREASURE, TREASURE_ORDER, treasureText } from '../core/treasure';
import { RANKS, rankFrame, rankOf } from './rank';
import { T, breakLines, charWidth, upper, lower, LANGS, lang } from '../i18n/index';

/** A tiny house: roof and walls, for the village chip. */
function houseGlyph(x: CanvasRenderingContext2D, cx: number, by: number, color: string) {
  x.save();
  x.fillStyle = U.ink;
  x.beginPath(); x.moveTo(cx - 5, by - 4); x.lineTo(cx, by - 9); x.lineTo(cx + 5, by - 4); x.closePath(); x.fill();
  x.fillRect(cx - 4, by - 5, 8, 6);
  x.fillStyle = color;
  x.beginPath(); x.moveTo(cx - 4, by - 4.5); x.lineTo(cx, by - 8); x.lineTo(cx + 4, by - 4.5); x.closePath(); x.fill();
  x.fillRect(cx - 3, by - 4, 6, 4);
  x.restore();
}

const RARITY_COLOR = { common: '#b9b3c9', rare: '#b07cf0', legendary: '#f2c84b' } as const;
const RARITY_NAME = { common: T('SIRADAN'), rare: T('NADİR'), legendary: T('EFSANE') } as const;
export { FONT };

export interface UiState {
  /** demo build: the closing "full game" card after the demo's victory screen */
  demoEnd?: boolean;
  selected: number | null;
  hoverX: number;
  hoverY: number;
  speed: 1 | 2 | 4;
  time: number;
  forgeOpen: boolean;
  /** which Pazar tab is up */
  shopTab?: 'items' | 'reel' | 'kor';
  /** an item bought, waiting for the unit to wear it (stall index) */
  equip?: number | null;
  /** glory earned, shown on the end screen */
  endNote: string;
  /** first-run hint text, empty when none */
  hint: string;
  paused: boolean;
  confirmAbandon: boolean;
  volume: number;
  /** End screen: Kader Zarı inheritance (offers, and the symbol carved once chosen) */
  inherit?: InheritView;
  /** The succession screen: set when the run leaves a testament */
  heir?: HeirView;
  /** The run's score on the end screen */
  score?: { total: number; parts: ScorePart[]; mult: number; record: boolean };
  /** the seeded result was copied */
  shared?: boolean;
  /** Emdirme prompt: give `from` up into `into` */
  absorb?: { from: number; into: number } | null;
  /** Emdir pressed: the next unit clicked is given up into the selected one */
  absorbPick?: boolean;
  /** language drop-down open (title chip or pause menu) */
  langMenu?: 'title' | 'pause' | null;
  /** the finished run's record (end screen summary) */
  summary?: import('../app/meta').RunRecord;
  quality?: 'high' | 'low';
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
    // spin impact: the whole screen jolts for a beat after the lever is pulled
    const sa = this.fx.spinAnim;
    const jolt = sa < 0.35 ? (1 - sa / 0.35) ** 2 : 0;
    x.save();
    if (jolt > 0) x.translate(Math.round((Math.random() - 0.5) * 7 * jolt), Math.round((Math.random() - 0.5) * 5 * jolt));
    x.save();
    x.imageSmoothingEnabled = false;
    if (this.fx.shake > 0 && comfort.shake > 0.3) x.translate(Math.round(Math.sin(ui.time * 90) * 2), 0);
    const zs = sceneZoom.s;
    if (zs !== 1) { x.translate(ZOOM_C.x, ZOOM_C.y); x.scale(zs, zs); x.translate(-ZOOM_C.x, -ZOOM_C.y); }
    this.scene(ui);
    this.enemies(ui);
    this.zoneUnits(ui);
    this.effects();
    x.restore();
    this.panel(ui);
    this.spinImpact(ui);
    this.fx.reel.drawFlyers(x, ui.time);
    x.restore();
    this.hud(ui);
    const forgeOn = ui.forgeOpen && this.game.state.phase === 'day';
    const relicOn = this.game.state.relicChoices.length > 0 && this.game.state.phase === 'day';
    if (forgeOn) this.forge(ui); else shownFor('forge', false);
    if (relicOn) this.relicChoice(ui); else shownFor('relics', false);
    const chestOn = !!this.game.state.treasure && this.game.state.phase === 'day' && !relicOn;
    if (chestOn) this.treasure(ui); else shownFor('chest', false);
    const bldOn = this.game.state.buildingChoices.length > 0 && this.game.state.phase === 'day' && !relicOn && !chestOn;
    if (bldOn) this.relicChoice(ui, this.game.state.buildingChoices, T('Köy Büyüdü · Bir Bina Seç'), 'buildings'); else shownFor('buildings', false);
    const scenOn = this.game.state.scenarioChoices.length > 0 && this.game.state.phase === 'day' && !relicOn && !chestOn && !bldOn;
    if (scenOn) this.scenarioChoice(ui); else shownFor('scenario', false);
    const oddOn = !!this.game.state.oddChoice && this.game.state.phase === 'day' && !relicOn && !chestOn && !bldOn && !scenOn && !this.fx.reel.busy();
    if (oddOn) this.oddChoice(ui); else shownFor('odd', false);
    const promoOn = !!this.game.state.promotion && this.game.state.phase === 'day' && !relicOn && !chestOn && !bldOn && !scenOn && !oddOn;
    if (promoOn) this.promotionChoice(ui); else shownFor('promo', false);
    const absorbOn = !!ui.absorb && this.game.state.phase === 'day' && !promoOn;
    if (absorbOn) this.absorbPrompt(ui); else shownFor('absorb', false);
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
          x.strokeStyle = good ? U.gold : 'rgba(243,233,210,0.35)';
          x.setLineDash([2, 2]);
          x.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
          x.setLineDash([]);
        });
        const a = ZONE_ANCHORS[z];
        // the tower's slots sit right under the HUD bar, so its label goes beside them
        if (z === 'tower') shadowText(x, a.label, a.x + 16, a.y + 28, good ? U.gold : U.creamDim, font(7), 'center'); // under the slots: the HUD sits above
        else if (a.y < 30) shadowText(x, a.label, a.x - 4, a.y + 12, good ? U.gold : U.creamDim, font(7), 'right');
        else shadowText(x, a.label, a.x, a.y - 6, good ? U.gold : U.creamDim, font(7));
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
        if (e.hp < e.maxHp || def.boss) this.hp(`e${e.eid}`, r.x, r.y - 4, r.w, e.hp, e.maxHp, def.boss ? C.G! : C.R!, def.boss ? 3 : 2);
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
      x.drawImage(portrait(unitLook(def.sprite, u.combo)), px + 6 - bw / 2, py + 33 - bh + bob, bw, bh);
      x.restore();
    } else if (!this.world3d || u.slot === 'bench') {
      const w = Math.round(spr.width * k), h = Math.round(spr.height * k);
      const dxk = px + dx - Math.round((w - spr.width) / 2), dyk = py - (h - spr.height);
      x.drawImage(spr, dxk, dyk, w, h);
      const hit = this.fx.hitUnit.get(u.uid);
      if (hit !== undefined && hit < 0.1) x.drawImage(flashCanvas(def.sprite), dxk, dyk, w, h);
    }
    x.globalAlpha = 1;
    if (!this.world3d || u.slot === 'bench') for (let t = 0; t < u.tier; t++) diamond(x, px + 1 + t * 5, py - 2, 2, U.gold, U.ink, 0.5);
    if (u.item) { const ib = u.slot === 'bench' ? [px + 14, py + 18] : [px + 8, py - 9]; x.fillStyle = 'rgba(16,12,18,0.7)'; x.beginPath(); x.arc(ib[0]! + 4, ib[1]! + 4, 5, 0, 7); x.fill(); drawSprite(x, this.game.reg.item(u.item).sprite, ib[0]!, ib[1]!, 8, 8); }
    if (u.vet && u.slot === 'bench') { x.strokeStyle = U.gold; x.lineWidth = 1.3; for (let v = 0; v < Math.min(3, u.vet); v++) { x.beginPath(); x.moveTo(px + 17, py + 6 + v * 3); x.lineTo(px + 20, py + 4 + v * 3); x.lineTo(px + 23, py + 6 + v * 3); x.stroke(); } }
    if (u.combo && !(this.game.state.assault && u.x !== undefined)) {
      // fused class: a small gold star over the soldier
      const sx = px - 2, sy = py - 8, pulse = 2.6 + Math.sin(ui.time * 3 + u.uid) * 0.4;
      x.fillStyle = 'rgba(16,12,18,0.7)'; x.beginPath(); x.arc(sx, sy, 4.2, 0, 7); x.fill();
      x.fillStyle = U.gold; x.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? pulse * 0.4 : pulse; x.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
      x.closePath(); x.fill();
    }
    if (this.game.state.assault && u.x !== undefined) {
      // marching: the bar follows the soldier down the road
      if (u.alive && u.hp < st.maxHp) this.hp(`u${u.uid}`, toScreenX(u.x) - 7, GROUND_Y - 30, 14, u.hp, st.maxHp, C.M!);
    } else if (this.game.state.phase === 'night' && u.slot !== 'bench' && u.alive && (!this.world3d || u.hp < st.maxHp)) this.hp(`u${u.uid}`, px - 1, py + 18, 14, u.hp, st.maxHp, C.M!);
    if (ui.selected === u.uid && !this.world3d && u.slot !== 'bench') {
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
      if (t.age < 0) continue;
      if (t.kind === 'pop') { popNumber(x, t); continue; }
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
    pg.addColorStop(0, '#1a1419'); pg.addColorStop(1, '#0c090d');
    x.fillStyle = pg; x.fillRect(0, SCENE_H, W, H - SCENE_H);
    // top border: ink rule, cream hairline, diamond studs
    x.fillStyle = U.ink; x.fillRect(0, SCENE_H, W, 2);
    x.fillStyle = U.lineDim; x.fillRect(0, SCENE_H + 3, W, 1);
    for (let i = 0; i < 9; i++) diamond(x, 24 + i * 54, SCENE_H + 1.5, i === 4 ? 3 : 2, i === 4 ? U.red : U.cream, U.ink, 0.8);

    // reel (the reel show reveals the spin column by column)
    this.fx.reel.drawCabinet(x, { x: 4, y: 163, w: 100, h: 102 }, ui.time);
    {
      // the reel punches toward the player as it starts to roll
      const sa = this.fx.spinAnim, k = sa < 0.25 ? 1 + 0.06 * Math.sin((sa / 0.25) * Math.PI) : 1;
      const cx = REEL.x + 48, cy = REEL.y + 42;
      x.save(); x.translate(cx, cy); x.scale(k, k); x.translate(-cx, -cy);
      this.fx.reel.drawReel(x, ui.time, nudgeColAt(ui.hoverX, ui.hoverY));
      x.restore();
    }

    // info column
    const ix = INFO.x;
    this.caps(T('ALTIN'), ix, 172);
    if ((s.kor ?? 0) > 0 || this.game.state.night > 1) shadowText(x, T('KOR {0}', s.kor ?? 0), ix + 64, 172, '#c89cf0', font(6), 'right');
    drawSprite(x, 'ui.coin', ix, 176, 10, 10);
    shadowText(x, String(this.fx.reel.gold(s.gold)), ix + 13, 186, U.gold, font(12));
    const intr = this.game.interest();
    if (s.phase === 'day' || s.phase === 'night') shadowText(x, intr ? T('faiz +{0}', intr) : T('faiz: {0}\'da 1', this.game.balance.interestPer), ix + 13, 195, intr ? U.green : U.mute, font(6));
    this.caps(T('MÜHÜR'), ix, 207);
    const piggy = this.game.mods().piggy;
    if (piggy) shadowText(x, T('KUMBARA {0}/{1}', s.piggy ?? 0, piggy.at), ix + 64, 207, U.gold, font(5), 'right');
    for (let i = 0; i < this.game.sealMax(); i++) diamond(x, ix + 4 + i * 10, 214, 3.6, i < s.seal ? U.gold : U.slot, i < s.seal ? U.ink : U.line, 0.8);
    this.caps(T('LANET'), ix, 229);
    if (s.lordChains !== undefined) shadowText(x, T('ZİNCİR {0}/{1}', s.lordChains, FINAL_CHAINS), ix + 64, 229, '#b98cff', font(5), 'right');
    shadowText(x, s.curse ? T('{0} · +%{1} can', s.curse, Math.round(s.curse * this.game.balance.curseHpPerStack * 100)) : T('yok'), ix, 239, s.curse ? U.redHi : U.creamDim, font(8));
    this.caps(T('YEDEK'), ix, 256);
    dots(x, ix + 26, ix + 62, 253, U.lineDim);

    // bench
    const bench = slotRects('bench', this.game.balance, this.game.slotCapacity('bench'));
    const benchUnits = s.units.filter((u) => u.slot === 'bench').sort((a, b) => a.uid - b.uid);
    bench.forEach((r, i) => {
      const u = benchUnits[i];
      const sel = !!u && ui.selected === u.uid;
      slot(x, r, hoverAmt(`bench:${i}`, !!u && inRect(r, ui.hoverX, ui.hoverY)) * 0.8 + (sel ? 1 : 0));
      if (sel) selectGlow(x, r, ui.time);
      if (u && !this.fx.reel.hidden(u.uid)) this.unit(u, r.x + 11, r.y + 8, ui);
      if (u) rankFrame(x, r.x + 1, r.y + 1, r.w - 2, r.h - 2, rankOf(u), ui.time);
      if (u && !sel && ui.absorbPick && ui.selected !== null && s.phase === 'day') pickFrame(x, r, ui.time);
      if (sel) selectMarker(x, r, ui.time);
    });

    // buttons
    const day = s.phase === 'day';
    const cost = this.game.spinCost();
    if (s.storm) this.spinButton(T('FIRTINA'), T('{0} bedava · Boşluk', s.storm.left), day, true, ui);
    else this.spinButton(T('ÇEVİR'), T('{0} altın · Boşluk', cost), day && s.gold >= cost && !s.oddChoice && !s.relicChoices.length && !s.treasure && !s.buildingChoices.length, false, ui);
    this.dieButton(ui);
    this.gambleButton(ui);
    if (day && this.game.nightDef()?.assault) this.button(BTN_NIGHT, T('HÜCUMA ÇIK'), !s.relicChoices.length && !s.storm && !s.oddChoice && !s.treasure, ui, C.r!, 9, { icon: 'moon', sub: T('{0} · Enter', FORMATION_DEFS[s.formation ?? 'wall'].name) });
    else if (day) this.button(BTN_NIGHT, T('GECEYİ BAŞLAT'), !s.relicChoices.length && !s.storm && !s.oddChoice && !s.treasure, ui, C.p!, 9, { icon: 'moon', sub: T('savaşa hazırsan · Enter') });
    else {
      const edict = this.game.edictDef();
      this.button(BTN_NIGHT, s.edictUsed ? T('FERMAN OKUNDU') : T('FERMAN: {0}', edict.name), s.phase === 'night' && !s.edictUsed, ui, C.g!, 8, { icon: 'scroll', sub: s.edictUsed ? T('yarın gece yine') : T('gecede bir kez · F') });
    }
    this.button(BTN_SPEED, T('HIZ ×{0}', ui.speed), true, ui, C.p!, 8, { icon: 'speed' });
    this.button(BTN_SELL, T('SAT'), day && ui.selected !== null, ui, C.n!, 8, { icon: 'sell' });
    this.button(BTN_FORGE, ui.forgeOpen && day ? T('KAPAT') : T('PAZAR'), day, ui, C.m!, 8, { icon: ui.forgeOpen && day ? 'close' : 'anvil' });
  }

  /** Double-or-nothing: pops up over the reel once a paying spin has been revealed; a coin spins while it flips. */
  private gambleButton(ui: UiState) {
    const x = this.ctx;
    const s = this.game.state;
    const g = this.fx.gamble;
    const flipping = g.age < 0.9;
    const open = s.phase === 'day' && s.wager > 0 && !this.fx.reel.busy() && !ui.forgeOpen && !s.relicChoices.length;
    const t = shownFor('gamble', open || flipping);
    if (!open && !flipping) return;
    const r = BTN_GAMBLE;
    const k = easeBack(t / 0.25, 2);
    x.save();
    x.translate(r.x + r.w / 2, r.y + r.h);
    x.scale(k, k);
    x.translate(-(r.x + r.w / 2), -(r.y + r.h));
    if (open && !flipping) {
      const n = s.gambles;
      this.button(r, T('KATLA +{0}', s.wager), s.gold >= s.wager, ui, C.g!, 7, { icon: 'die' });
      // pips: how many times this pot has already doubled (max 3)
      for (let i = 0; i < 3; i++) diamond(x, r.x + r.w - 10 - i * 6, r.y - 3, 2, i < n ? U.gold : U.slot, U.ink, 0.6);
    } else {
      // the flip: a coin spinning edge-on, then its face
      ribbon(x, r);
      const spin = g.age < 0.6;
      const sx = spin ? Math.cos(g.age * 34) : 1;
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2 - (spin ? Math.sin(Math.min(1, g.age / 0.6) * Math.PI) * 10 : 0);
      x.save(); x.translate(cx, cy); x.scale(Math.max(0.08, Math.abs(sx)), 1);
      x.fillStyle = U.ink; x.beginPath(); x.arc(0, 0, 8, 0, 7); x.fill();
      x.fillStyle = spin ? (sx > 0 ? U.gold : '#b98a2a') : g.won ? U.gold : '#8a8090';
      x.beginPath(); x.arc(0, 0, 6.8, 0, 7); x.fill();
      x.restore();
      if (!spin) shadowText(x, g.won ? T('TURA · katlandı') : T('YAZI · gitti'), cx + 12, r.y + r.h / 2 + 3, g.won ? U.gold : U.redHi, font(7), 'left');
    }
    x.restore();
  }

  /** Kader Zarı button: a die that shows the face it landed on until the next spin. */
  private dieButton(ui: UiState) {
    const x = this.ctx;
    const s = this.game.state;
    const r = BTN_DIE;
    const ready = s.phase === 'day' && !s.dieThrown && !s.fate;
    this.button(r, '', ready, ui, C.g!, 8);
    const t = ui.time;
    if (s.fate) {
      // the face waits: its symbol sits in a gold-rimmed die
      const bob = Math.sin(t * 4) * 1;
      x.fillStyle = U.cream; x.beginPath(); x.roundRect(r.x + 6, r.y + 4 + bob, 22, 22, 4); x.fill();
      x.strokeStyle = U.gold; x.lineWidth = 1.5; x.stroke();
      drawSprite(x, this.game.reg.symbol(s.fate).sprite, r.x + 8, r.y + 6 + bob, 18, 18);
    } else {
      const wob = ready ? Math.sin(t * 5) * 0.12 : 0;
      x.save(); x.translate(r.x + r.w / 2, r.y + r.h / 2 - 3); x.rotate(wob);
      glyph(x, 'die', 0, 0, 14, ready ? U.gold : U.mute);
      x.restore();
      shadowText(x, ready ? T('ZAR') : s.phase === 'day' ? T('atıldı') : T('gündüz'), r.x + r.w / 2, r.y + r.h - 4, ready ? U.gold : U.mute, font(6), 'center');
    }
  }

  /** Small-caps section label in the bottom panel. */
  private caps(text: string, px: number, py: number) {
    shadowText(this.ctx, text, px, py, U.creamDim, font(6));
  }

  private button(r: Rect, text: string, enabled: boolean, ui: UiState, color: string, size = 8, opts?: ButtonOpts) {
    drawButton(this.ctx, r, text, enabled, ui, color, size, opts);
  }

  // ---------- Kuşatma senaryosu ----------

  /** Start of an act: two scenarios, each a goal, a rule and a reward. */
  private scenarioChoice(ui: UiState) {
    const x = this.ctx;
    const g = this.game;
    const s = g.state;
    const t = shownFor('scenario', true);
    x.save(); x.globalAlpha = easeOut(t / 0.25); this.veil(); x.restore();
    x.save(); slideIn(x, t, 'top', 30);
    const act = ['I', T('II'), T('III'), T('IV')][(s.scenarioAct ?? 1) - 1] ?? '';
    flourishTitle(x, T('{0}. Perde · Kuşatmayı Seç', act), W / 2, 26, 11);
    x.restore();
    s.scenarioChoices.forEach((id, j) => {
      const def = g.reg.content.scenarios!.find((d) => d.id === id)!;
      const base = scenarioCardRect(j);
      x.save();
      if (!dealCard(x, t, 0.12 + j * 0.12, base.x + base.w / 2, base.y + base.h / 2)) return void x.restore();
      const hov = inRect(base, ui.hoverX, ui.hoverY);
      const k = hoverAmt(`scen:${j}`, hov);
      const r = { ...base, y: base.y - Math.round(k * 3) };
      x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(r.x + 3, r.y + 4, r.w, r.h);
      x.fillStyle = U.ink; x.fillRect(r.x, r.y, r.w, r.h);
      x.fillStyle = U.night; x.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      x.strokeStyle = k > 0.05 ? U.red : U.line; x.lineWidth = 1 + k * 2;
      x.strokeRect(r.x + 3.5, r.y + 3.5, r.w - 7, r.h - 7);
      x.lineWidth = 1;
      socket(x, r.x + 18, r.y + 17, 9, k);
      drawSprite(x, def.sprite, r.x + 11, r.y + 10, 14, 14);
      shadowText(x, def.name, r.x + 32, r.y + 20, U.cream, font(9));
      let y = r.y + 34;
      const line = (label: string, text: string, color: string) => {
        shadowText(x, label, r.x + 9, y, color, font(6));
        y += 8;
        y = this.wrapLeft(text, r.x + 9, y, r.w - 18, 7.5, U.creamDim, 6.5) + 3;
      };
      line(T('HEDEF'), def.goal, U.gold);
      line(T('KURAL'), def.rule, '#e8a08a');
      line(T('ÖDÜL'), def.reward, '#9fd88a');
      prompt(x, { x: r.x + 38, y: r.y + r.h - 15, w: r.w - 76, h: 11 }, T('Seç · {0}', j + 1), hov, `scen${j}`);
      x.restore();
    });
  }

  // ---------- Emdirme and Sınıf ----------

  /** Unit → unit: give the first one up. İz (+1 level) or power (+2 levels), or just select. */
  private absorbPrompt(ui: UiState) {
    const x = this.ctx;
    const g = this.game;
    const a = ui.absorb!;
    const from = g.unit(a.from), into = g.unit(a.into);
    if (!from || !into) return;
    const t = shownFor('absorb', true);
    x.save(); x.globalAlpha = easeOut(t / 0.2) * 0.6; this.veil(); x.restore();
    x.save(); slideIn(x, t, 'top', 16);
    const r = ABSORB_PANEL;
    panel(x, r);
    const fn = g.reg.unit(from.def).name, inn = g.reg.unit(into.def).name;
    flourishTitle(x, T('Emdir'), W / 2, r.y + 14, 10);
    x.textAlign = 'center';
    shadowText(x, T('{0} gider, {1} güçlenir (Sv.{2}).', fn, inn, into.lvl ?? 1), W / 2, r.y + 30, U.cream, font(7));
    const fz = g.absorbPlan(a.from, a.into, 'fuse');
    const cd = 'combo' in fz && fz.combo ? g.reg.content.combos?.find((c) => c.id === fz.combo) : undefined;
    const tr = [...(from.traits ?? [])].sort((p, q) => q.lv - p.lv)[0];
    const td = tr ? g.reg.content.traits?.find((d) => d.id === tr.id) : undefined;
    shadowText(x, td ? T('Kurbanın izi: {0}{1} · {2}', td.name, tr!.lv > 1 ? T(' II') : '', td.desc) : T('Kurbanın izi yok.'), W / 2, r.y + 42, U.creamDim, font(6.5));
    shadowText(x, cd ? T('Kaynaşırsa: {0} · {1}', cd.name, cd.desc) : T('Kaynaşma: farklı türde iki birim yeni bir sınıf doğurur.'), W / 2, r.y + 53, cd ? U.gold : U.mute, font(6.5));
    const opts: { label: string; sub: string; mode?: AbsorbMode }[] = [
      { label: T('İZİNİ AL'), sub: '', mode: 'trait' },
      { label: T('GÜCÜNÜ AL'), sub: '', mode: 'level' },
      { label: T('KAYNAŞ'), sub: '', mode: 'fuse' },
      { label: T('VAZGEÇ'), sub: T('Esc') },
    ];
    opts.forEach((o, k) => {
      const b = absorbBtnRect(k);
      let ok = true;
      if (o.mode) {
        const p = g.absorbPlan(a.from, a.into, o.mode);
        if ('error' in p) { ok = false; o.sub = p.error; }
        else if (p.combo) o.sub = `→ ${g.reg.content.combos?.find((d) => d.id === p.combo)?.name ?? ''}`;
        else o.sub = T('Sv.{0} → Sv.{1}{2}', into.lvl ?? 1, p.lvl, p.trait ? ` · ${g.reg.content.traits?.find((d) => d.id === p.trait!.id)?.name ?? ''}${p.trait.lv > 1 ? T(' II') : ''}` : '');
      }
      this.button(b, o.label, ok, ui, o.mode === 'trait' ? C.p! : o.mode === 'fuse' ? C.g! : o.mode ? C.r! : C.n!, 7);
      shadowText(x, o.sub, b.x + b.w / 2, b.y - 3, ok ? U.creamDim : U.redHi, font(5.5));
    });
    x.textAlign = 'left';
    x.restore();
  }

  /** Level 5: two class cards for the unit's role. */
  private promotionChoice(ui: UiState) {
    const x = this.ctx;
    const g = this.game;
    const p = g.state.promotion!;
    const u = g.unit(p.uid);
    if (!u) return;
    const t = shownFor('promo', true);
    x.save(); x.globalAlpha = easeOut(t / 0.25); this.veil(); x.restore();
    x.save(); slideIn(x, t, 'top', 30);
    flourishTitle(x, T('{0} Sv.5 · Sınıfını Seç', g.reg.unit(u.def).name), W / 2, 26, 11);
    x.restore();
    const before = g.unitStats(u);
    p.options.forEach((id, j) => {
      const c = g.reg.content.classes!.find((d) => d.id === id)!;
      const base = scenarioCardRect(j);
      x.save();
      if (!dealCard(x, t, 0.12 + j * 0.12, base.x + base.w / 2, base.y + base.h / 2)) return void x.restore();
      const hov = inRect(base, ui.hoverX, ui.hoverY);
      const k = hoverAmt(`promo:${j}`, hov);
      const r = { ...base, y: base.y - Math.round(k * 3) };
      x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(r.x + 3, r.y + 4, r.w, r.h);
      x.fillStyle = U.ink; x.fillRect(r.x, r.y, r.w, r.h);
      x.fillStyle = U.night; x.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      x.strokeStyle = k > 0.05 ? U.gold : U.line; x.lineWidth = 1 + k * 2;
      x.strokeRect(r.x + 3.5, r.y + 3.5, r.w - 7, r.h - 7);
      x.lineWidth = 1;
      this.unit(u, r.x + 10, r.y + 8, ui);
      shadowText(x, c.name, r.x + 34, r.y + 18, U.cream, font(10));
      shadowText(x, upper(c.tag), r.x + 34, r.y + 28, U.gold, font(6));
      let y = this.wrapLeft(c.desc, r.x + 9, r.y + 44, r.w - 18, 8, U.creamDim, 6.5) + 4;
      // stat arrows: what changes against today
      const after = g.unitStats({ ...u, cls: id });
      const row = (label: string, a: number, b: number) => {
        const d = b - a;
        shadowText(x, `${label} ${b}`, r.x + 9, y, U.cream, font(7));
        if (d) shadowText(x, d > 0 ? `▲ +${d}` : `▼ ${d}`, r.x + 70, y, d > 0 ? U.green : U.redHi, font(7));
        y += 9;
      };
      row(T('Can'), before.maxHp, after.maxHp);
      row(T('Saldırı'), before.atk, after.atk);
      row(T('Menzil'), before.range, after.range);
      prompt(x, { x: r.x + 38, y: r.y + r.h - 15, w: r.w - 76, h: 11 }, T('Seç · {0}', j + 1), hov, `promo${j}`);
      x.restore();
    });
  }

  /** Left-aligned wrapped text; returns the y below the last line. */
  private wrapLeft(text: string, x0: number, y: number, maxW: number, lineH: number, color: string, size: number): number {
    const x = this.ctx;
    x.font = font(size);
    for (const line of breakLines(text, maxW, (s) => x.measureText(s).width)) { shadowText(x, line, x0, y, color, font(size)); y += lineH; }
    return y;
  }

  // ---------- Village ----------

  /** Top right, under the relics: houses standing, the dawn tax, and a mend button by day. */
  private villageChip(ui: UiState) {
    const x = this.ctx;
    const s = this.game.state;
    const b = this.game.balance;
    const r = villageRect(s.relics.length);
    const up = s.houses.filter((hp) => hp > 0).length;
    const hurt = s.houses.some((hp) => hp < 2);
    x.save();
    x.fillStyle = 'rgba(11,8,12,0.55)';
    x.beginPath(); x.roundRect(r.x, r.y, r.w, r.h, 3); x.fill();
    x.restore();
    houseGlyph(x, r.x + 7, r.y + 9, up < s.houses.length ? U.red : U.cream);
    shadowText(x, T('KÖY {0}/{1}', up, s.houses.length), r.x + 14, r.y + 9, up < s.houses.length ? '#e8a08a' : U.cream, font(6.5));
    shadowText(x, T('vergi +{0}', Math.floor(up / b.taxHouses)), r.x + r.w - 4, r.y + 9, U.gold, font(6), 'right');
    s.buildings.forEach((id, i) => drawSprite(x, this.game.reg.relic(id).sprite, r.x + 2 + i * 11, r.y + r.h + 1, 9, 9));
    if (s.phase === 'day' && hurt) {
      const rr = repairRect(s.relics.length, s.buildings.length);
      this.button(rr, T('ONAR · {0} altın', b.houseRepair), s.gold >= b.houseRepair && !s.treasure && !s.buildingChoices.length, ui, C.p!, 6, { sub: '' });
    }
  }

  // ---------- Relics ----------

  private relicChoice(ui: UiState, ids = this.game.state.relicChoices, title = T('Sandıktan Rölik · Birini Seç'), key = 'relics') {
    const x = this.ctx;
    const t = shownFor(key, true);
    x.save(); x.globalAlpha = easeOut(t / 0.25); this.veil(); x.restore();
    x.save(); slideIn(x, t, 'top', 30);
    flourishTitle(x, title, W / 2, 32, 11);
    x.restore();
    if (key === 'relics' && this.game.state.relicChoices.length) this.button(BTN_KOR_REROLL, T('YENİDEN ÇEK · 1 KOR ({0})', this.game.state.kor ?? 0), (this.game.state.kor ?? 0) >= 1, ui, C.n!, 5);
    ids.forEach((id, j) => {
      const def = this.game.reg.relic(id);
      const base = relicCardRect(j);
      x.save();
      if (!dealCard(x, t, 0.12 + j * 0.1, base.x + base.w / 2, base.y + base.h / 2)) return void x.restore();
      const hov = inRect(base, ui.hoverX, ui.hoverY);
      const a = hoverAmt(`relic:${j}`, hov);
      const r = { ...base, y: base.y - Math.round(a * 3) };
      // tarot card: ink, dark body, thick red frame when focused
      x.save();
      x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(r.x + 3, r.y + 4, r.w, r.h);
      x.fillStyle = U.ink; x.fillRect(r.x, r.y, r.w, r.h);
      x.fillStyle = U.night; x.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      x.strokeStyle = a > 0.05 ? U.red : U.line; x.lineWidth = 1 + a * 2;
      x.strokeRect(r.x + 3.5, r.y + 3.5, r.w - 7, r.h - 7);
      x.lineWidth = 1; x.strokeStyle = U.lineDim; x.strokeRect(r.x + 7.5, r.y + 7.5, r.w - 15, r.h - 15);
      x.restore();
      socket(x, r.x + r.w / 2, r.y + 26, 15, a);
      drawSprite(x, def.sprite, r.x + r.w / 2 - 10, r.y + 16, 20, 20);
      shadowText(x, def.name, r.x + r.w / 2, r.y + 57, def.rarity ? RARITY_COLOR[def.rarity] : U.cream, font(9), 'center');
      if (def.rarity && def.rarity !== 'common') shadowText(x, RARITY_NAME[def.rarity], r.x + r.w / 2, r.y + 46, RARITY_COLOR[def.rarity], font(6), 'center');
      if (def.building) shadowText(x, T('KÖY BİNASI'), r.x + r.w / 2, r.y + 46, U.gold, font(6), 'center');
      dots(x, r.x + 30, r.x + r.w - 30, r.y + 62);
      // long descriptions get a smaller, tighter setting so they stay clear of the button
      x.font = font(7);
      const long = breakLines(def.desc, r.w - 22, (q) => x.measureText(q).width).length > 2;
      this.wrap(def.desc, r.x + r.w / 2, r.y + (long ? 71 : 74), r.w - (long ? 18 : 22), long ? 7.5 : 9, U.creamDim, long ? 6 : 7);
      prompt(x, { x: r.x + 34, y: r.y + r.h - 19, w: r.w - 68, h: 13 }, T('Seç'), hov, `relic${j}`);
      x.restore();
    });
  }

  /** Tuhaf Birleşim: the Lord of the Reel offers two odd rewards; pick one. */
  private oddChoice(ui: UiState) {
    const x = this.ctx;
    const g = this.game;
    const pair = g.reg.content.oddPairs.find((p) => p.id === g.state.oddChoice);
    if (!pair) return;
    const t = shownFor('odd', true);
    x.save(); x.globalAlpha = easeOut(t / 0.25); this.veil(); x.restore();
    x.save(); slideIn(x, t, 'top', 30);
    flourishTitle(x, T('Tuhaf Birleşim · Birini Seç'), W / 2, 24, 11);
    const [a, b] = pair.symbols;
    drawSprite(x, g.reg.symbol(a).sprite, W / 2 - 23, 31, 10, 10);
    shadowText(x, '+', W / 2, 40, U.gold, font(9), 'center');
    drawSprite(x, g.reg.symbol(b).sprite, W / 2 + 13, 31, 10, 10);
    this.wrap(T('Efendi: {0}', pair.line), W / 2, 49, 400, 8, '#c89cf0', 7);
    x.restore();
    pair.options.forEach((opt, j) => {
      const base = { ...oddCardRect(j), y: oddCardRect(j).y + 6 };
      x.save();
      if (!dealCard(x, t, 0.15 + j * 0.12, base.x + base.w / 2, base.y + base.h / 2)) return void x.restore();
      const hov = inRect(oddCardRect(j), ui.hoverX, ui.hoverY);
      const k = hoverAmt(`odd:${j}`, hov);
      const r = { ...base, y: base.y - Math.round(k * 3) };
      x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(r.x + 3, r.y + 4, r.w, r.h);
      x.fillStyle = U.ink; x.fillRect(r.x, r.y, r.w, r.h);
      x.fillStyle = '#1a1022'; x.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      x.strokeStyle = k > 0.05 ? '#c89cf0' : U.line; x.lineWidth = 1 + k * 2;
      x.strokeRect(r.x + 3.5, r.y + 3.5, r.w - 7, r.h - 7);
      x.lineWidth = 1;
      let name: string, text: string;
      if ('unit' in opt) {
        const def = g.reg.unit(opt.unit);
        name = def.name; text = def.quirk ?? '';
        x.imageSmoothingEnabled = true;
        x.drawImage(portrait(def.sprite), r.x + 8, r.y + 8, 30, 34);
      } else {
        const def = g.reg.relic(opt.relic);
        name = def.name; text = def.desc;
        socket(x, r.x + 23, r.y + 24, 13, k);
        drawSprite(x, def.sprite, r.x + 14, r.y + 15, 18, 18);
      }
      shadowText(x, name, r.x + 42, r.y + 22, U.cream, font(name.length > 18 ? 7 : 8));
      shadowText(x, 'unit' in opt ? T('★1 birim · yedeğe gelir') : T('kalıcı lütuf'), r.x + 42, r.y + 32, U.creamDim, font(6));
      dots(x, r.x + 14, r.x + r.w - 14, r.y + 46);
      this.wrap(text, r.x + r.w / 2, r.y + 57, r.w - 18, 8, U.creamDim, 6.5);
      prompt(x, { x: r.x + 38, y: r.y + r.h - 17, w: r.w - 76, h: 12 }, T('Seç'), hov, `odd${j}`);
      x.restore();
    });
  }

  /** Hazine Sandığı: the chest (3D) sits above three spinning reward cards; take one. */
  private treasure(ui: UiState) {
    const x = this.ctx;
    const s = this.game.state;
    const t = s.treasure!;
    const tt = shownFor('chest', true);
    const spin = shownFor(`chestSpin:${t.rerolls}`, true);
    if (t.rerolls > 0) shownFor(`chestSpin:${t.rerolls - 1}`, false);
    x.save(); x.globalAlpha = easeOut(tt / 0.3) * 0.45; this.veil(); x.restore();
    const rar = gem(t);
    const rarColor = RARITY_COLOR[rar];
    x.save(); slideIn(x, tt, 'top', 30);
    flourishTitle(x, t.golden ? T('Altın Sandık · Bir Ödül Al') : T('Hazine Sandığı · Bir Ödül Al'), W / 2, 26, 11);
    shadowText(x, s.treasureBoost ? T('Lanet işledi: her ödül bir kopya fazla sayılır') : T('Aynısından 2 ya da 3 gelirse ödül büyür'), W / 2, 37, s.treasureBoost ? '#c89cf0' : U.creamDim, font(6.5), 'center');
    x.restore();
    const settled = spin > 0.5 + 2 * 0.3;
    // the gem: rarity of the best reward on the reels
    if (settled) {
      const pulse = 0.5 + 0.5 * Math.sin(ui.time * 5);
      diamond(x, W / 2 - 104, 74, 6 + pulse, U.ink);
      diamond(x, W / 2 - 104, 74, 4.5 + pulse * 0.6, rarColor);
      shadowText(x, RARITY_NAME[rar], W / 2 - 94, 77, rarColor, font(7), 'left');
    }
    const price = rerollPrice(t);
    const canReroll = settled && s.gold >= price;
    this.button(BTN_TREASURE_REROLL, price ? T('YENİDEN ÇEVİR · {0} altın', price) : T('YENİDEN ÇEVİR · bedava'), canReroll, ui, C.p!, 7, { sub: '' });
    t.reels.forEach((sym, j) => {
      const base = treasureCardRect(j);
      x.save();
      if (!dealCard(x, tt, 0.1 + j * 0.08, base.x + base.w / 2, base.y + base.h / 2)) return void x.restore();
      const stop = 0.5 + j * 0.3;
      const rolling = spin < stop;
      const n = Math.min(3, copies(t, j) + (s.treasureBoost ? 1 : 0));
      const hov = !rolling && settled && inRect(base, ui.hoverX, ui.hoverY);
      const k = hoverAmt(`chest:${j}`, hov);
      const r = { ...base, y: base.y - Math.round(k * 3) };
      const frame = rolling ? U.line : sym === 'crown' || n >= 3 ? RARITY_COLOR.legendary : n === 2 ? RARITY_COLOR.rare : U.line;
      x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(r.x + 3, r.y + 4, r.w, r.h);
      x.fillStyle = U.ink; x.fillRect(r.x, r.y, r.w, r.h);
      x.fillStyle = t.golden ? '#22180c' : U.night; x.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      x.strokeStyle = k > 0.05 ? U.red : frame; x.lineWidth = 1 + k * 2 + (frame !== U.line ? 1 : 0);
      x.strokeRect(r.x + 3.5, r.y + 3.5, r.w - 7, r.h - 7);
      x.lineWidth = 1;
      if (rolling) {
        // the reel strip blurs past: three symbols sliding down
        const off = (spin * 26) % 1;
        x.save(); x.beginPath(); x.rect(r.x + 4, r.y + 4, r.w - 8, r.h - 8); x.clip();
        for (let q = -1; q <= 1; q++) {
          const id = TREASURE_ORDER[(Math.floor(spin * 26) + q + j * 3 + 70) % TREASURE_ORDER.length]!;
          x.globalAlpha = 0.65;
          drawSprite(x, TREASURE[id].sprite, r.x + r.w / 2 - 9, r.y + 20 + (q + off) * 24, 18, 18);
        }
        x.restore();
      } else {
        const land = Math.min(1, (spin - stop) / 0.18);
        const bump = Math.round((1 - easeBack(land, 2)) * -6);
        socket(x, r.x + r.w / 2, r.y + 17 + bump, 10, k);
        drawSprite(x, TREASURE[sym].sprite, r.x + r.w / 2 - 7, r.y + 10 + bump, 14, 14);
        if (n > 1) shadowText(x, `×${n}`, r.x + r.w - 9, r.y + 14, frame, font(8), 'right');
        shadowText(x, TREASURE[sym].name, r.x + r.w / 2, r.y + 36, U.cream, font(8), 'center');
        this.wrap(treasureText(sym, n), r.x + r.w / 2, r.y + 45, r.w - 14, 7, U.creamDim, 6.5);
        if (settled && hov) prompt(x, { x: r.x + 30, y: r.y + r.h - 9, w: r.w - 60, h: 10 }, T('Al · {0}', j + 1), hov, `chest${j}`);
      }
      x.restore();
    });
  }

  /** Darken the scene under a modal (the 3D world also greys out, see World3D.moodTarget). */
  private veil() {
    const x = this.ctx;
    const g = x.createLinearGradient(0, 0, 0, SCENE_H);
    g.addColorStop(0, 'rgba(11,8,12,0.75)'); g.addColorStop(1, 'rgba(11,8,12,0.45)');
    x.fillStyle = g; x.fillRect(0, 0, W, SCENE_H);
  }

  private relicTooltip(ui: UiState) {
    const s = this.game.state;
    const sc = this.game.scenario();
    if (sc && inRect(SCENARIO_CHIP, ui.hoverX, ui.hoverY)) {
      this.plate({ title: sc.name, lines: [T('Hedef: {0}', sc.goal), T('Kural: {0}', sc.rule), T('Ödül: {0}', sc.reward)], color: 'gold' }, ui.hoverX, ui.hoverY);
      return;
    }
    const vr = villageRect(s.relics.length);
    if (inRect({ ...vr, h: vr.h + (s.buildings.length ? 12 : 0) }, ui.hoverX, ui.hoverY)) {
      const b = this.game.balance;
      const burnt = s.houses.filter((hp) => hp === 0).length, dmg = s.houses.filter((hp) => hp === 1).length;
      const lines = [
        T('Her kazanılan gece köye bir ev eklenir; her {0} ayakta ev şafakta 1 altın vergi verir.', b.taxHouses),
        T('Kapıdan sızan düşman önce bir evi yakar, sonra krala vurur.'),
        T('Her {0} evde bir köy binası seçilir.', b.buildingEvery),
      ];
      if (dmg || burnt) lines.push(T('Hasarlı {0}, yanık {1}: ONAR ile {2} altına bir kademe onarılır.', dmg, burnt, b.houseRepair));
      for (const id of s.buildings) { const d = this.game.reg.relic(id); lines.push(`${d.name}: ${d.desc}`); }
      this.plate({ title: T('Köy'), lines, color: 'gold' }, ui.hoverX, ui.hoverY);
      return;
    }
    const i = s.relics.findIndex((_, k) => inRect(relicIconRect(k), ui.hoverX, ui.hoverY));
    if (i < 0) return;
    const def = this.game.reg.relic(s.relics[i]!);
    this.plate({ title: def.name, lines: [def.desc], color: 'gold' }, ui.hoverX, ui.hoverY);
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
    const t = shownFor('forge', true);
    x.save(); x.globalAlpha = easeOut(t / 0.2); this.veil(); x.restore();
    x.save(); slideIn(x, t, 'top', 70);
    panel(x, p, { title: T('PAZAR'), font, fill: 'rgba(16,18,16,0.96)' });
    const tab = ui.shopTab ?? 'items';
    this.button(SHOP_TABS.items, T('EŞYA'), true, ui, tab === 'items' ? C.g! : C.n!, 6);
    this.button(SHOP_TABS.reel, T('SEMBOL'), true, ui, tab === 'reel' ? C.g! : C.n!, 6);
    this.button(SHOP_TABS.kor, T('KOR {0}', s.kor ?? 0), true, ui, tab === 'kor' ? C.g! : C.n!, 6);
    if (tab === 'items') { this.stall(ui); x.restore(); return; }
    if (tab === 'kor') { this.korStall(ui); x.restore(); return; }
    shadowText(x, T('Çarkta {0} sembol · sök {1} · varak {2} altın (2 sayılır)', poolSize(s.pool), g.removeCost(), g.gildCost()), 12, p.y + 15, U.creamDim, font(6));

    g.reg.content.symbols.forEach((sym, i) => {
      if (i >= FORGE_POOL_CELLS || sym.kind === 'lock') return;
      const r = forgePoolRects(i);
      const count = s.pool[sym.id] ?? 0;
      const gilded = s.gilded[sym.id] ?? 0;
      slot(x, r.cell, 0, gilded ? U.gold : U.lineDim);
      x.globalAlpha = count ? 1 : 0.35;
      drawSprite(x, sym.sprite, r.cell.x + 3, r.cell.y + 3, 16, 16);
      x.globalAlpha = 1;
      shadowText(x, `×${count}`, r.cell.x + 21, r.cell.y + 12, count ? U.cream : U.mute, font(7));
      if (gilded) shadowText(x, `★${gilded}`, r.cell.x + 35, r.cell.y + 12, U.gold, font(6));
      shadowText(x, sym.name, r.cell.x + 21, r.cell.y + 19, U.creamDim, font(5));
      this.button(r.remove, T('SÖK'), !removeBlocker(s, b, sym.id), ui, C.n!, 5);
      if (sym.gildable) this.button(r.gild, T('VARAK'), count > 0 && !gildBlocker(s, b, g.reg, sym.id), ui, C.g!, 5);
    });

    x.fillStyle = U.lineDim; x.fillRect(312, p.y + 18, 1, p.h - 26);
    if (!s.offers.length) shadowText(x, T('Bugünlük her şey satıldı.'), 393, 56, U.mute, font(7), 'center');
    s.offers.forEach((o, j) => {
      const r = forgeOfferRects(j);
      const sym = g.reg.symbol(o.symbol);
      slot(x, r.card, hoverAmt(`offer:${j}`, inRect(r.card, ui.hoverX, ui.hoverY)) * 0.7);
      drawSprite(x, sym.sprite, r.card.x + 5, r.card.y + 6, 20, 20);
      shadowText(x, sym.name, r.card.x + 29, r.card.y + 15, U.cream, font(8));
      const unit = sym.unit ? g.reg.unit(sym.unit).name : sym.kind === 'gold' ? T('altın getirir') : '';
      shadowText(x, unit, r.card.x + 29, r.card.y + 26, U.creamDim, font(6));
      this.button(r.buy, T('AL {0}', o.price), s.gold >= o.price, ui, C.g!, 7);
    });
    x.restore();
  }

  /** Kor tezgâhı: army-wide gear, bought with Kor, levelled up to III; selling gives half back. */
  private korStall(ui: UiState) {
    const x = this.ctx;
    const g = this.game;
    const s = g.state;
    const p = FORGE_PANEL;
    shadowText(x, T('Ordu eşyası: tüm orduya işler, III\'e kadar yükselir.'), 12, p.y + 15, U.creamDim, font(6));
    shadowText(x, T('Kor nereden gelir: kıl payı +1 · Hücum zaferi +{0} · perde sonu +{1} · satınca yarısı geri', g.balance.korAssault, g.balance.korBoss), W / 2, p.y + p.h - 6, '#c89cf0', font(6), 'center');
    (g.reg.content.armyGear ?? []).forEach((def, j) => {
      const r = gearCardRect(j);
      const lvl = s.armyGear?.[def.id] ?? 0;
      const price = g.gearPrice(def.id);
      slot(x, r.card, hoverAmt(`gear:${j}`, inRect(r.card, ui.hoverX, ui.hoverY)) * 0.7, lvl ? '#9a5cd0' : undefined);
      drawSprite(x, def.sprite, r.card.x + r.card.w / 2 - 12, r.card.y + 4, 24, 24);
      shadowText(x, def.name, r.card.x + r.card.w / 2, r.card.y + 38, U.cream, font(7), 'center');
      // level pips
      for (let k = 0; k < def.costs.length; k++) diamond(x, r.card.x + r.card.w / 2 - 10 + k * 10, r.card.y + 45, 3, k < lvl ? '#c89cf0' : U.slot, U.ink, 0.8);
      wrap(def.desc, 22).slice(0, 3).forEach((line, k) => shadowText(x, line, r.card.x + r.card.w / 2, r.card.y + 57 + k * 7, U.creamDim, font(5), 'center'));
      this.button(r.buy, price === undefined ? T('EN ÜST') : `${lvl ? T('YÜKSELT') : T('AL')} ${price}`, price !== undefined && (s.kor ?? 0) >= price, ui, C.g!, 6);
      if (lvl) this.button(r.sell, `+${g.gearRefund(def.id)}`, true, ui, C.n!, 6);
    });
  }

  /** The Pazar's gear stall: four items, each worn by one unit. */
  private stall(ui: UiState) {
    const x = this.ctx;
    const g = this.game;
    const s = g.state;
    const p = FORGE_PANEL;
    const sel = ui.selected !== null ? g.unit(ui.selected) : undefined;
    shadowText(x, sel ? T('Seçili: {0} — aldığın eşya ona takılır.', g.reg.unit(sel.def).name) : T('Al, sonra kime takılacağını seç. Birleşen asker eşyasını korur.'), 12, p.y + 15, U.creamDim, font(6));
    if (!s.itemOffers.length) shadowText(x, T('Tezgâh boşaldı. Yarın yine gel ya da yenile.'), W / 2, 90, U.mute, font(7), 'center');
    s.itemOffers.forEach((id, j) => {
      const it = g.reg.item(id);
      const r = itemCardRect(j);
      const price = g.itemPrice(id);
      const fits = !sel || !it.roles || it.roles.includes(g.reg.unit(sel.def).role);
      slot(x, r.card, hoverAmt(`item:${j}`, inRect(r.card, ui.hoverX, ui.hoverY)) * 0.7, ui.equip === j ? U.gold : undefined);
      x.globalAlpha = fits ? 1 : 0.4;
      drawSprite(x, it.sprite, r.card.x + 41, r.card.y + 4, 28, 28);
      shadowText(x, it.name, r.card.x + 55, r.card.y + 42, U.cream, font(7), 'center');
      wrap(it.desc, 26).slice(0, 3).forEach((line, k) => shadowText(x, line, r.card.x + 55, r.card.y + 51 + k * 7, U.creamDim, font(5), 'center'));
      x.globalAlpha = 1;
      if (it.roles) shadowText(x, T('{0} için', it.roles.map((ro) => ROLE_TR[ro]).join(' · ')), r.card.x + 55, r.card.y + 72, U.mute, font(5), 'center');
      this.button(r.buy, T('AL {0}', price), s.gold >= price && fits && s.units.length > 0, ui, C.g!, 7);
    });
    this.button(BTN_REROLL, T('TEZGÂHI YENİLE {0}', g.rerollCost()), s.gold >= g.rerollCost(), ui, C.n!, 6);
  }

  // ---------- HUD + overlays ----------

  private hud(ui: UiState) {
    const x = this.ctx;
    const s = this.game.state;
    const g = this.game;
    // hearts: one heart = 2 king HP, beating when low
    const max = g.kingMax();
    const n = Math.ceil(max / 2);
    const low = s.kingHp <= 4 && s.kingHp > 0;
    const beat = low ? 1 + 0.12 * Math.max(0, Math.sin(uiClock() * 9)) : 1;
    x.save();
    x.fillStyle = 'rgba(11,8,12,0.55)';
    x.beginPath(); x.roundRect(2, 2, n * 11 + 6, 26, 4); x.fill();
    x.restore();
    for (let i = 0; i < n; i++) {
      const fill = Math.max(0, Math.min(2, s.kingHp - i * 2)) / 2;
      heart(x, 9 + i * 11, 10, 9 * (i === Math.ceil(s.kingHp / 2) - 1 ? beat : 1), fill);
    }
    // gate
    const gmax = g.gateMax();
    shadowText(x, T('KAPI'), 5, 25, U.creamDim, font(6));
    const gx = Math.max(24, 8 + x.measureText(T('KAPI')).width); // long words push the bar right
    meter(x, { x: gx, y: 20, w: Math.min(80, n * 11 - 16) - (gx - 24), h: 3 }, s.gateHp / gmax, s.gateHp > gmax * 0.3 ? U.parchmentDim : U.red);

    // night title ribbon (top centre)
    const night = g.nightDef() ?? g.reg.content.nights[g.totalNights() - 1];
    const act = s.endless ? '∞' : ['I', T('II'), T('III'), T('IV')][(night?.act ?? 1) - 1] ?? '';
    const sc = g.scenario();
    const total = g.totalNights();
    const count = s.endless ? '' : ` · ${Math.min(s.night, total)}/${total}`;
    const title = `${s.phase === 'night' ? '☾' : '☀'} ${act}${count} · ${night?.name ?? ''}${sc ? `  ⚔ ${sc.name}` : ''}`;
    x.font = font(8);
    const tw = Math.max(110, x.measureText(title).width + 30);
    ribbon(x, { x: W / 2 - tw / 2, y: 1, w: tw, h: 16 });
    shadowText(x, title, W / 2, 12, s.endless ? U.gold : U.cream, font(8), 'center');

    // the night an ancestor fell: the heir is told before and during it
    if (g.revengeTonight() && (s.phase === 'night' || (s.phase === 'day' && !s.scenarioChoices.length && !s.relicChoices.length && !s.treasure))) {
      const pulse = 0.5 + 0.5 * Math.sin(ui.time * 3);
      const label = T('ÖÇ GECESİ · ordu +%25 saldırı'), ly = s.assault || g.nightDef()?.assault ? 60 : 25;
      // a dark plate keeps the line readable over rank crests and the red sky
      x.font = font(6.5);
      const lw = x.measureText(label).width + 12;
      x.fillStyle = 'rgba(24,8,16,0.86)'; x.fillRect(W / 2 - lw / 2, ly - 7, lw, 10);
      x.save(); x.shadowColor = '#ff3a2a'; x.shadowBlur = 3 + pulse * 4;
      shadowText(x, label, W / 2, ly, '#ff9a8a', font(6.5), 'center');
      x.restore();
    }

    // edict ribbon + pause (top right), relics underneath
    const ed = g.edictDef();
    const er = EDICT_RIBBON;
    const dayEd = s.phase === 'day';
    ribbon(x, er);
    if (dayEd && inRect(er, ui.hoverX, ui.hoverY)) { x.fillStyle = 'rgba(255,230,160,0.12)'; x.fillRect(er.x + 3, er.y + 2, er.w - 6, er.h - 4); }
    drawSprite(x, ed.sprite, W - 132, 4, 10, 10);
    shadowText(x, T('Ferman: {0}', ed.name), W - 119, 12, s.edictUsed ? U.mute : U.gold, font(7), 'left', er.x + er.w - 6 - (W - 119));
    if (dayEd) shadowText(x, T('↻ değiştir {0}a · F', g.edictChangePrice()), er.x + er.w - 4, er.y + er.h + 7, g.state.gold >= g.edictChangePrice() ? U.creamDim : U.mute, font(5.5), 'right');
    const pb = BTN_PAUSE;
    slot(x, pb, 0);
    x.fillStyle = U.cream; x.fillRect(pb.x + 4, pb.y + 4, 2, 6); x.fillRect(pb.x + 8, pb.y + 4, 2, 6);
    s.relics.forEach((id, i) => {
      const r = relicIconRect(i);
      slot(x, r, 0);
      drawSprite(x, g.reg.relic(id).sprite, r.x + 1, r.y + 1, 10, 10);
    });

    this.villageChip(ui);
    this.formationRow(ui);

    // objectives: who comes tonight (day) / how many are left (night)
    const rows = this.preview();
    const fresh = this.fresh();
    if (rows.length && (s.phase === 'day' || s.phase === 'night')) {
      diamond(x, 8, 37, 2.2, U.red, U.ink, 0.6);
      const raid = !!g.nightDef()?.assault;
      shadowText(x, s.phase === 'day' ? (raid ? T('HÜCUM: KARAKOLDA') : T('BU GECE')) : raid ? T('SAVUNANLAR') : T('KALAN'), 13, 40, raid ? U.gold : U.creamDim, font(6));
      rows.forEach((r, i) => {
        const rect = previewRect(i, rows.length);
        const def = g.reg.enemy(r.enemy);
        const spr = spriteCanvas(def.sprite);
        const k = Math.min(1, 12 / spr.height);
        if (icon(def.sprite)) {
          x.save(); x.imageSmoothingEnabled = true;
          x.drawImage(portrait(def.sprite), rect.x - 2, rect.y - 1, 14, 16);
          x.restore();
        } else x.drawImage(spr, rect.x, rect.y + 13 - spr.height * k, spr.width * k, spr.height * k);
        shadowText(x, `×${r.count}`, rect.x + 13, rect.y + 12, def.boss ? U.redHi : U.cream, font(7));
        if (fresh.has(r.enemy) && Math.floor(performance.now() / 500) % 4 !== 3) {
          x.fillStyle = U.red; x.fillRect(rect.x - 1, rect.y + 15, 18, 6);
          shadowText(x, T('YENİ'), rect.x, rect.y + 20, U.cream, font(5));
        }
      });
    }

    // synergies standing in the castle (by day, when the army is being built)
    if (s.phase === 'day') {
      this.synergyRows().forEach((row, i) => {
        const r = synergyRect(i);
        const tag = TAGS[row.tag];
        const on = row.lv > 0;
        x.fillStyle = on ? 'rgba(16,12,18,0.78)' : 'rgba(16,12,18,0.45)';
        x.beginPath(); x.roundRect(r.x, r.y, r.w, r.h, 2); x.fill();
        diamond(x, r.x + 5, r.y + 4.5, 3, on ? tag.color : U.mute, U.ink, 0.5);
        shadowText(x, tag.name, r.x + 11, r.y + 7, on ? U.cream : U.mute, font(5));
        const next = TAG_STEPS.find((n) => n > row.count) ?? 6;
        shadowText(x, `${row.count}/${row.lv >= 3 ? 6 : next}`, r.x + r.w - 2, r.y + 7, on ? tag.color : U.mute, font(5), 'right');
      });
    }

    // Hücum: the fort's gate
    if (s.assault) {
      const night = g.nightDef();
      const name = (night?.name ?? T('Kale')).replace(/^Hücum: /, '');
      flourishTitle(x, T('{0} kapısı', name), W / 2, 40, 7, U.cream);
      meter(x, { x: W / 2 - 80, y: 44, w: 160, h: 4 }, s.assault.fortHp / s.assault.fortMax, U.gold);
      const secs = Math.ceil(s.assault.ticksLeft / 10);
      shadowText(x, T('{0} sn', secs), W / 2 + 86, 48, secs <= 15 ? U.redHi : U.creamDim, font(6));
      const a = s.assault;
      if (a.waves) {
        const next = a.nextWaveTick !== undefined && a.fortHp > 0 ? Math.max(0, Math.ceil((a.nextWaveTick - s.tick) / 10)) : null;
        const label = next !== null ? T('Dalga {0}/{1} · sonraki {2} sn', a.wave ?? 0, a.waves, next) : T('Dalga {0}/{1}', a.wave ?? 0, a.waves);
        shadowText(x, label, W / 2, 56, next !== null && next <= 3 ? U.redHi : U.creamDim, font(6), 'center');
      }
    }

    // boss bar (bottom centre of the scene)
    const boss = s.phase === 'night' ? s.enemies.find((e) => g.reg.enemy(e.def).boss) : undefined;
    if (boss) {
      const def = g.reg.enemy(boss.def);
      flourishTitle(x, def.name, W / 2, 143, 8, U.cream);
      meter(x, { x: W / 2 - 90, y: 148, w: 180, h: 5 }, boss.hp / boss.maxHp, boss.frenzy ? U.redHi : U.red);
    }
  }

  /** Enemy groups shown in the HUD: tonight's waves by day, the ones still coming or alive by night. */
  preview() {
    const s = this.game.state;
    if (s.phase === 'night') {
      const m = new Map<string, number>();
      for (const e of s.enemies) m.set(e.def, (m.get(e.def) ?? 0) + 1);
      for (const p of s.pending) m.set(p.enemy, (m.get(p.enemy) ?? 0) + 1);
      return sortPreview(this.game, [...m.entries()].map(([enemy, count]) => ({ enemy, count })), this.fresh()).slice(0, 6);
    }
    return sortPreview(this.game, nightPreview(this.game.nightDef()), this.fresh()).slice(0, 6);
  }

  /** Tags with at least one unit in the castle, active ones first. */
  synergyRows() {
    const c = tagCounts(this.game.state.units, this.game.reg);
    return TAG_ORDER.filter((t) => c[t] > 0).map((tag) => ({ tag, count: c[tag], lv: levelOf(c[tag]) }))
      .sort((a, b) => b.lv - a.lv || b.count - a.count).slice(0, 7);
  }

  /** Raiders who first come tonight (marked YENİ in the HUD). */
  fresh() {
    return newcomers(this.game, this.game.state.night - 1);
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

  /** Hücum day: pick how the army marches (Kalkan Duvarı / Yıldırım / Kuşatma). */
  private formationRow(ui: UiState) {
    const g = this.game, s = g.state, x = this.ctx;
    if (s.phase !== 'day' || !g.nightDef()?.assault || s.scenarioChoices.length || s.relicChoices.length || s.treasure) return;
    const cur = s.formation ?? 'wall';
    FORMATIONS.forEach((id, i) => {
      const r = formationRect(i);
      const on = id === cur;
      const hov = inRect(r, ui.hoverX, ui.hoverY);
      x.fillStyle = on ? 'rgba(60,42,12,0.9)' : hov ? 'rgba(30,22,26,0.88)' : 'rgba(16,12,18,0.72)';
      x.beginPath(); x.roundRect(r.x, r.y, r.w, r.h, 2); x.fill();
      x.strokeStyle = on ? U.gold : hov ? U.creamDim : 'rgba(120,100,90,0.5)'; x.lineWidth = 1;
      x.beginPath(); x.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 2); x.stroke();
      diamond(x, r.x + 6, r.y + r.h / 2, 2.4, on ? U.gold : U.mute, U.ink, 0.5);
      shadowText(x, FORMATION_DEFS[id].name, r.x + r.w / 2 + 3, r.y + 8.5, on ? U.cream : U.creamDim, font(6), 'center');
    });
  }

  // ---------- tooltips ----------

  private hoverInfo(ui: UiState): Info | null {
    const g = this.game;
    const s = g.state;
    let hx = ui.hoverX, hy = ui.hoverY;
    const rows = this.preview();
    const pi = rows.findIndex((_, i) => inRect(previewRect(i, rows.length), hx, hy));
    if (pi >= 0) return enemyInfo(g, rows[pi]!.enemy);
    const fi = FORMATIONS.findIndex((_, i) => inRect(formationRect(i), hx, hy));
    if (fi >= 0 && s.phase === 'day' && g.nightDef()?.assault) {
      const d = FORMATION_DEFS[FORMATIONS[fi]!];
      return { title: d.name, lines: [d.text, (s.formation ?? 'wall') === FORMATIONS[fi] ? T('Ordu bu düzende yürüyecek.') : T('Tıkla: ordu bu düzende yürüsün.')], color: 'gold' };
    }
    const syn = this.synergyRows();
    const si = syn.findIndex((_, i) => inRect(synergyRect(i), hx, hy));
    if (si >= 0) {
      const row = syn[si]!, tag = TAGS[row.tag];
      return { title: `${tag.name} (${row.count})`, lines: tag.steps.map((t, k) => `${row.lv > k ? '●' : '○'} ${TAG_STEPS[k]}: ${t}`), color: row.lv ? 'gold' : undefined };
    }
    // scene objects are hit-tested in layout space (the scene layer may be zoomed out)
    ({ x: hx, y: hy } = toSceneSpace(hx, hy));
    for (const e of [...s.enemies].reverse()) {
      if (inRect(this.enemyRect(e), hx, hy)) return enemyInfo(g, e.def, e.hp, e.maxHp);
    }
    for (const slot of [...ZONES, 'bench'] as const) {
      const rects = slotRects(slot, g.balance, g.slotCapacity(slot));
      const units = s.units.filter((u) => u.slot === slot).sort((a, b) => a.uid - b.uid);
      const i = rects.findIndex((r) => inRect(r, hx, hy));
      if (i >= 0 && units[i]) return unitInfo(g, units[i]!);
    }
    // while a Dürtme is open the reel is a choice of columns, not a list of symbols
    if (this.fx.reel.peekShown() && nudgeColAt(hx, hy) >= 0) return { title: T('Dürtme'), lines: [T('Sütunu bir adım aşağı it: alttaki düşer,'), T('üstte bekleyen sembol girer. Kalan hak: {0}.', s.nudges ?? 0)] };
    for (let i = 0; i < s.grid.length; i++) {
      if (inRect(reelCellRect(i), hx, hy) && s.grid[i]) return symbolInfo(g, s.grid[i]!);
    }
    return this.buttonInfo(ui.hoverX, ui.hoverY);
  }

  /** What each button does, in plain words (shown on hover). */
  private buttonInfo(hx: number, hy: number): Info | null {
    const g = this.game;
    const s = g.state;
    const day = s.phase === 'day';
    const faces = s.die.map((f) => g.reg.symbol(f).name).join(', ');
    const tips: [Rect, Info['title'], string[], Info['color']?][] = [
      [BTN_SPIN, T('Çevir (Boşluk)'), [T('{0} altın öde, semboller düşsün.', g.spinCost()), T('Her yerde {0}+ aynı asker (nadirlerde 7) asker çağırır;', g.balance.winCount), T('kazananlar patlar, yenileri düşer. Rün alametini katlar.'), T('{0}+ taç: Lanet Fırtınası, bedava çevirmeler.', g.balance.stormCrowns)]],
      [BTN_DIE, T('Kader Zarı (Z)'), [T('Hükümdarın zarı: günde bir kez, bedava.'), T('Çıkan sembol sonraki çevirmede ızgaraya 4 kez'), T('mühürlenir; kazanmaya çok yaklaştırır.'), T('Yüzler: {0}.', faces), T('Zar varisten varise geçer: ölürken bir yüzünü kazırsın.')], 'gold'],
      [BTN_NIGHT, day ? T('Geceyi Başlat (Enter)') : T('Ferman (F)'), day ? [T('Düşmanlar yoldan gelir; birimlerin kendi savaşır.'), T('Hazır değilsen önce çevir ve yerleştir.')] : [g.edictDef().desc, T('Her gece yalnız bir kez okunur.')], day ? 'red' : 'gold'],
      [BTN_SPEED, T('Savaş Hızı'), [T('Gecenin akış hızı: ×1 → ×2 → ×4.')]],
      [BTN_SELL, T('Sat (S)'), [T('Seçili birimi altına çevirir.'), T('Önce bir birime tıkla. Sağ tık da satar.')]],
      [BTN_FORGE, T('Pazar (D)'), [T('Askerlerine eşya al: zırh, bileği taşı, muska…'), T('Çark sekmesi: sembol al, sök, varakla.'), T('Bir askeri seçip açarsan eşya ona takılır.')]],
    ];
    if (s.wager > 0) tips.unshift([BTN_GAMBLE, T('Ya Hep Ya Hiç (K)'), [T('Son çevirmenin kazancını ({0} altın) yazı-turaya koy.', s.wager), T('Tura: ikiye katlanır, istersen yine katlarsın (en çok 3 kez).'), T('Yazı: o kazanç gider. Başka bir şey yaparsan kazanç cebine girer.')], 'gold']);
    for (const [r, title, lines, color] of tips) if (inRect(r, hx, hy)) return { title, lines, color: color ?? 'gold' } as Info;
    return null;
  }

  private tooltip(ui: UiState) {
    const s = this.game.state;
    if (ui.paused || ui.forgeOpen || s.relicChoices.length || ui.absorb || s.promotion || (s.phase !== 'day' && s.phase !== 'night')) return;
    if (this.fx.reel.busy() && ui.hoverY > SCENE_H && ui.hoverX < 104) return;
    const info = this.hoverInfo(ui);
    if (info) this.plate(info, ui.hoverX, ui.hoverY);
  }

  /** Item-info plate: dark panel, gold title on a red dotted rule, cream lines. */
  private plate(info: Pick<Info, 'title' | 'lines' | 'color'>, hx: number, hy: number) {
    const x = this.ctx;
    x.font = font(7);
    const lw = Math.max(...info.lines.map((l) => Math.ceil(x.measureText(l).width)));
    x.font = font(9);
    const w = Math.min(240, Math.max(96, lw + 18, Math.ceil(x.measureText(info.title).width) + 26));
    const h = 25 + info.lines.length * 9;
    let tx = hx + 10, ty = hy + 10;
    if (tx + w > W - 2) tx = hx - w - 6;
    if (ty + h > H - 2) ty = hy - h - 6;
    tx = Math.max(2, Math.round(tx)); ty = Math.max(2, Math.round(ty));
    panel(x, { x: tx, y: ty, w, h });
    const tc = info.color === 'red' ? U.redHi : info.color === 'green' ? U.green : U.gold;
    diamond(x, tx + 10, ty + 10, 2.4, tc, U.ink, 0.6);
    shadowText(x, info.title, tx + 16, ty + 13, tc, font(9));
    dots(x, tx + 8, tx + w - 10, ty + 17);
    info.lines.forEach((l, i) => shadowText(x, l, tx + 9, ty + 28 + i * 9, U.cream, font(7)));
  }

  private overlays(ui: UiState) {
    const x = this.ctx;
    const s = this.game.state;
    const f = this.fx.flash;
    if (f.age < f.life) {
      x.globalAlpha = 0.35 * comfort.flash * (1 - f.age / f.life);
      x.fillStyle = f.color; x.fillRect(0, 0, W, H);
      x.globalAlpha = 1;
    }
    // selected unit: item-info plate, bottom left of the scene
    if (ui.selected !== null && s.phase === 'day' && !ui.forgeOpen && !s.relicChoices.length && !ui.absorb && !s.promotion) {
      const g0 = this.game;
      const u = this.game.unit(ui.selected);
      if (u) {
        const def = this.game.reg.unit(u.def);
        const st = this.game.unitStats(u);
        const zones = Object.keys(def.zoneBonus).map((z) => lower(ZONE_ANCHORS[z as ZoneId].label)).join(', ');
        const r = { x: 4, y: 108, w: 196, h: 48 };
        panel(x, r);
        socket(x, r.x + 22, r.y + 24, 14, 1);
        x.save(); x.imageSmoothingEnabled = true;
        x.drawImage(portrait(unitLook(def.sprite, u.combo)), r.x + 10, r.y + 8, 24, 28);
        x.restore();
        const rk = rankOf(u);
        rankFrame(x, r.x + 9, r.y + 8, 26, 30, rk, ui.time);
        if (rk) shadowText(x, RANKS[rk]!.name, r.x + 22, r.y + r.h - 3, RANKS[rk]!.light, font(5.5), 'center', 34);
        shadowText(x, def.name, r.x + 44, r.y + 15, U.cream, font(9));
        x.font = font(9);
        const nw = x.measureText(def.name).width;
        for (let t = 0; t < u.tier; t++) diamond(x, r.x + 50 + nw + t * 7, r.y + 11, 2.6, U.gold, U.ink, 0.6);
        dots(x, r.x + 44, r.x + r.w - 10, r.y + 19);
        shadowText(x, T('Can {0} · {1} {2} · Menzil {3}', st.maxHp, def.role === 'healer' ? T('İyileştirme') : T('Saldırı'), st.atk, st.range), r.x + 44, r.y + 30, U.cream, font(7));
        shadowText(x, zones ? T('Güçlü olduğu yer: {0}', zones) : T('Lanetli: her gece krala 1 hasar'), r.x + 44, r.y + 40, def.upkeepKingDamage ? U.redHi : U.creamDim, font(7));
        const cb = u.combo ? g0.reg.content.combos?.find((c) => c.id === u.combo) : undefined;
        const cl = u.cls ? g0.reg.content.classes?.find((c) => c.id === u.cls) : undefined;
        const tag = [cl ? `♛ ${cl.name}` : '', cb ? `✦ ${cb.name}` : ''].filter(Boolean).join(' ');
        if (tag) shadowText(x, tag, r.x + r.w - 6, r.y + 15, U.gold, font(7), 'right');
        this.button(BTN_ABSORB, ui.absorbPick ? T('KİMİ?') : T('EMDİR · E'), true, ui, ui.absorbPick ? C.g! : C.p!, 6.5);
      }
    }
    if (ui.absorbPick && ui.selected !== null && s.phase === 'day') {
      const text = T('Emdir: gücü alınacak birime tıkla (o gider) · Esc iptal');
      x.font = font(7);
      const w = Math.ceil(x.measureText(text).width) + 24;
      ribbon(x, { x: Math.round(W / 2 - w / 2), y: 20, w, h: 13 }, U.gold, 'rgba(42,29,31,0.35)');
      x.textAlign = 'center'; x.fillStyle = '#2a1d1f'; x.fillText(text, W / 2, 29.5); x.textAlign = 'left';
    }
    // equipping: the bought item waits for its wearer
    const g = this.game;
    const equipId = ui.equip !== null && ui.equip !== undefined ? s.itemOffers[ui.equip] : undefined;
    if (equipId && s.phase === 'day' && !ui.forgeOpen) {
      const it = g.reg.item(equipId);
      const text = T('{0} ({1} altın): kime takılsın? Bir askere tıkla · Esc iptal', it.name, g.itemPrice(equipId));
      x.font = font(7);
      const w = Math.ceil(x.measureText(text).width) + 40;
      const hx = Math.round(W / 2 - w / 2);
      ribbon(x, { x: hx, y: 20, w, h: 13 }, U.gold, 'rgba(42,29,31,0.35)');
      drawSprite(x, it.sprite, hx + 8, 21, 11, 11);
      x.textAlign = 'left'; x.fillStyle = '#2a1d1f'; x.fillText(text, hx + 24, 29.5);
      for (const u of s.units) {
        const ok = !it.roles || it.roles.includes(g.reg.unit(u.def).role);
        if (!ok) continue;
        const rects = slotRects(u.slot, g.balance, g.slotCapacity(u.slot));
        const mates = s.units.filter((o) => o.slot === u.slot).sort((p1, p2) => p1.uid - p2.uid);
        const r0 = rects[mates.indexOf(u)];
        if (!r0) continue;
        const a = r0.y < SCENE_H ? fromSceneSpace(r0.x, r0.y) : r0, z = r0.y < SCENE_H ? sceneZoom.s : 1;
        const r = { x: a.x, y: a.y, w: r0.w * z, h: r0.h * z };
        x.strokeStyle = U.gold; x.globalAlpha = 0.5 + 0.4 * Math.sin(ui.time * 8); x.lineWidth = 1;
        x.strokeRect(r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1); x.globalAlpha = 1;
      }
    }
    // first-run hint: parchment prompt ribbon under the night title
    if (ui.hint && !equipId && !ui.forgeOpen && !s.relicChoices.length && !s.oddChoice && !s.treasure && !s.buildingChoices.length && !s.scenarioChoices.length && (s.phase === 'day' || s.phase === 'night')) {
      x.font = font(7);
      const w = Math.ceil(x.measureText(ui.hint).width) + 30;
      const hx = Math.round(W / 2 - w / 2);
      const bob = Math.sin(ui.time * 3) * 0.8;
      ribbon(x, { x: hx, y: 20 + bob, w, h: 13 }, U.parchment, 'rgba(42,29,31,0.35)');
      diamond(x, hx + 12, 26.5 + bob, 4, U.red, U.ink, 0.8);
      x.font = font(6); x.textAlign = 'center'; x.fillStyle = U.cream; x.fillText('?', hx + 12, 29 + bob);
      x.font = font(7); x.textAlign = 'left'; x.fillStyle = '#2a1d1f'; x.fillText(ui.hint, hx + 19, 29.5 + bob);
    }
    // toast: over the scene, or (while a chest, a shop or a choice fills the scene) in the deck's middle
    if (this.fx.toast.age < 2.5 && this.fx.toast.text) {
      const a = Math.min(1, 2.5 - this.fx.toast.age, this.fx.toast.age * 8);
      x.globalAlpha = a;
      const modal = s.phase === 'day' && (ui.forgeOpen || !!s.relicChoices.length || !!s.treasure || !!s.scenarioChoices.length
        || !!s.buildingChoices.length || !!s.oddChoice || !!s.promotion);
      if (modal) {
        const r = { x: 180, y: 192, w: 144, h: 44 };
        panel(x, r);
        diamond(x, r.x + r.w / 2, r.y + 1, 2.6, U.red, U.ink, 0.6);
        x.font = font(8);
        const lines = Math.min(3, Math.ceil(x.measureText(this.fx.toast.text).width / (r.w - 20)));
        drawWrap(x, this.fx.toast.text, r.x + r.w / 2, r.y + 25 - (lines - 1) * 5, r.w - 14, 10, U.cream, 8);
      } else {
        const ty = 62;
        x.font = font(8);
        const w = Math.max(140, x.measureText(this.fx.toast.text).width + 40);
        ribbon(x, { x: W / 2 - w / 2, y: ty, w, h: 17 });
        diamond(x, W / 2 - w / 2 + 12, ty + 8.5, 2.4, U.red);
        diamond(x, W / 2 + w / 2 - 12, ty + 8.5, 2.4, U.red);
        shadowText(x, this.fx.toast.text, W / 2, ty + 12, U.cream, font(8), 'center');
      }
      x.globalAlpha = 1;
    }
    this.tooltip(ui);
    if (ui.paused) this.pauseScreen(ui); else shownFor('pause', false);
    if (ui.demoEnd && s.phase === 'victory') this.demoEnd(ui);
    else if (s.phase === 'victory' || s.phase === 'defeat') this.endScreen(ui); else { shownFor('end', false); shownFor('demoEnd', false); }
  }

  private pauseScreen(ui: UiState) {
    const x = this.ctx;
    const s = this.game.state;
    const g = x.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(11,8,12,0.97)'); g.addColorStop(0.45, 'rgba(11,8,12,0.88)'); g.addColorStop(1, 'rgba(11,8,12,0.6)');
    const t = shownFor('pause', true);
    x.save(); x.globalAlpha = easeOut(t / 0.18); x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore();
    x.save(); x.translate(-90 * (1 - easeOut(t / 0.28)), 0);
    flourishTitle(x, T('Duraklatıldı'), 110, 56, 14);
    dots(x, 40, 180, 66);
    const labels: Record<(typeof PAUSE_ITEMS)[number], string> = {
      resume: T('Devam Et'),
      settings: T('Ayarlar'),
      speed: T('Gece Hızı ×{0}', ui.speed),
      quality: T('Grafik: {0}', ui.quality === 'low' ? T('Düşük') : T('Yüksek')),
      language: T('Dil: {0}', LANGS.find((l) => l.id === lang)!.name),
      title: T('Kaydet ve Ana Menü'),
      abandon: ui.confirmAbandon ? T('Emin misin? Tekrar tıkla') : T('Tahtı Terk Et'),
    };
    PAUSE_ITEMS.forEach((it, i) => {
      const r = pauseRect(i);
      menuItem(x, r, labels[it], { hovered: inRect(r, ui.hoverX, ui.hoverY), key: `pause:${it}`, size: 9, accent: it === 'abandon' && ui.confirmAbandon });
    });
    x.restore();
    x.save(); slideIn(x, t - 0.06, 'bottom', 50);
    // run summary
    const P = { x: 250, y: 56, w: 210, h: 74 + Math.ceil(Math.max(1, s.relics.length) / 9) * 20 };
    panel(x, P, { title: T('HÜKÜMDARLIK'), font });
    const night = this.game.nightDef() ?? this.game.reg.content.nights[this.game.totalNights() - 1];
    shadowText(x, T('{0}. gece · {1}', s.night, night?.name ?? ''), P.x + P.w / 2, P.y + 22, U.cream, font(9), 'center');
    shadowText(x, T('{0} düşman · {1} çevirme · {2} birleşme', s.stats.kills, s.stats.spins, s.stats.merges), P.x + P.w / 2, P.y + 34, U.creamDim, font(7), 'center');
    divider(x, P.x + 14, P.x + P.w - 14, P.y + 42);
    this.relicGrid(s.relics, P.x + P.w / 2, P.y + 52, 9);
    if (!s.relics.length) shadowText(x, T('Henüz rölik yok.'), P.x + P.w / 2, P.y + 62, U.mute, font(7), 'center');
    x.restore();
    shadowText(x, T('Seed {0} · F9: bug kaydı · Esc: devam', s.seed), W / 2, H - 8, U.mute, font(6), 'center');
  }

  /** Centred grid of relic icons (pause + end screens). */
  private relicGrid(ids: readonly string[], cx: number, y: number, cols: number, cell = 20) {
    const x = this.ctx;
    const n = Math.min(cols, ids.length);
    const pad = cell >= 16 ? 2 : 1;
    ids.forEach((id, i) => {
      const r = { x: Math.round(cx - (n * cell) / 2 + (i % cols) * cell), y: y + Math.floor(i / cols) * cell, w: cell - 2, h: cell - 2 };
      slot(x, r, 0);
      drawSprite(x, this.game.reg.relic(id).sprite, r.x + pad, r.y + pad, r.w - pad * 2, r.h - pad * 2);
    });
  }

  private endScreen(ui: UiState) {
    const x = this.ctx;
    if (ui.heir?.open) return drawSuccession(x, this.game.reg.content, ui.heir, ui.inherit, ui.hoverX, ui.hoverY, ui.time);
    shownFor('heir', false);
    const s = this.game.state;
    const win = s.phase === 'victory';
    const t = shownFor('end', true);
    x.save(); x.globalAlpha = easeOut(t / 0.4);
    x.fillStyle = 'rgba(11,8,12,0.94)'; x.fillRect(0, 0, W, H);
    if (!win) blotches(x, W, H, 11);
    else {
      // gold rays behind the title
      x.save(); x.translate(W / 2, 58); x.rotate(ui.time * 0.05);
      for (let i = 0; i < 18; i++) { x.rotate((Math.PI * 2) / 18); x.fillStyle = i % 2 ? 'rgba(233,185,73,0.10)' : 'rgba(233,185,73,0.04)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(320, -22); x.lineTo(320, 22); x.closePath(); x.fill(); }
      x.restore();
    }
    x.restore();
    x.save(); slideIn(x, t - 0.15, 'top', 50, 0.45);
    const halo = x.createRadialGradient(W / 2, 32, 5, W / 2, 32, 76);
    halo.addColorStop(0, win ? '#ffce6766' : '#cc364966');
    halo.addColorStop(1, '#b2543800');
    x.fillStyle = halo; x.fillRect(W / 2 - 76, 0, 152, 108);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        x.save(); x.translate(W / 2 + side * (21 + i * 5), 42 - i * i * .65);
        x.rotate(side * (.35 + i * .16));
        x.fillStyle = win ? U.gold : '#bc6872';
        x.beginPath(); x.ellipse(0, 0, 1.6, 5, 0, 0, 7); x.fill(); x.restore();
      }
    }
    drawSprite(x, win ? 'sym.crown' : 'ui.skull', W / 2 - 14, 18, 28, 28);
    flourishTitle(x, win ? T('Kale Ayakta!') : T('Kral Düştü'), W / 2, 74, 22, win ? U.gold : U.cream);
    x.restore();
    x.save(); x.globalAlpha = easeOut((t - 0.35) / 0.3); slideIn(x, t - 0.35, 'bottom', 40, 0.4);
    dots(x, W / 2 - 80, W / 2 + 80, 82);
    const reached = s.endless ? s.night : Math.min(s.night, this.game.totalNights());
    const stats: [string, string][] = [['☾', T('{0}. gece', reached)], ['☠', T('{0} düşman', s.stats.kills)], ['⟳', T('{0} çevirme', s.stats.spins)], ['✦', T('{0} birleşme', s.stats.merges)]];
    const sum = ui.summary;
    const P = { x: W / 2 - 150, y: 88, w: 300, h: sum ? 86 : 74 };
    panel(x, P);
    stats.forEach(([g, t], i) => {
      const cx = P.x + 38 + i * 75;
      if (i) { x.fillStyle = U.line; x.fillRect(cx - 38, P.y + 10, .6, 26); }
      diamond(x, cx, P.y + 16, 7, U.slot, U.line, 1);
      shadowText(x, g, cx, P.y + 20, U.cream, font(8), 'center');
      shadowText(x, t, cx, P.y + 36, U.cream, font(7), 'center', 70);
    });
    if (sum) {
      // the run's hero and the army that finished it
      const c = this.game.reg.content;
      if (sum.top) {
        const u = c.units.find((q) => q.id === sum.top!.def);
        if (u) drawSprite(x, u.sprite, P.x + 14, P.y + 42, 14, 14);
        shadowText(x, T('En çok hasar: {0} · {1}', u?.name ?? '', sum.top.dmg), P.x + 31, P.y + 52, U.gold, font(7), 'left', 120);
      }
      shadowText(x, T('Ordu'), P.x + 160, P.y + 52, U.creamDim, font(7), 'left', 20);
      sum.army.slice(0, 8).forEach((a, i) => {
        const u = c.units.find((q) => q.id === a.def);
        if (u) drawSprite(x, u.sprite, P.x + 182 + i * 14, P.y + 42, 13, 13);
      });
      // one row of 14 fits under the stats; a bigger hoard packs into two smaller rows inside the panel
      const many = s.relics.length > 14;
      const cols = many ? Math.ceil(s.relics.length / 2) : 14;
      this.relicGrid(s.relics, W / 2, P.y + 60, cols, many ? Math.min(13, Math.floor((P.w - 16) / cols)) : 20);
    } else this.relicGrid(s.relics, W / 2, P.y + 46, 12);
    x.restore();
    if (t < 0.55) return;
    if (ui.endNote) shadowText(x, ui.endNote, W / 2, 183, U.gold, font(8), 'center', W - 40);
    if (ui.score) this.scoreLine(ui, t);
    const over = (r: Rect) => inRect(r, ui.hoverX, ui.hoverY);
    if (win && this.game.options.demo) {
      prompt(x, BTN_END, T('Devam ▶'), over(BTN_END), 'demo-next');
      shadowText(x, T('ilk perde bitti · demo burada sona eriyor'), W / 2, 250, U.gold, font(7), 'center');
      return;
    }
    const on = ui.heir ? (win ? T('Tacı Varise Devret ▶') : T('Vasiyetini Bırak ▶')) : T('Hanedana Dön');
    if (win) {
      prompt(x, BTN_ENDLESS, T('Sonsuz Moda Devam'), over(BTN_ENDLESS), 'endless');
      prompt(x, BTN_END_RIGHT, on, over(BTN_END_RIGHT), 'end-on');
      shadowText(x, s.lordSlain ? T('hikâyenin sonu varisin tacında · Kâbus seni bekliyor') : T('sonsuz modda geceler bitmez, skor büyür'), W / 2, 250, s.lordSlain ? U.gold : U.creamDim, font(7), 'center');
    } else {
      prompt(x, BTN_END, on, over(BTN_END), 'end-on');
      shadowText(x, ui.heir ? T('bu ordu boşuna savaşmadı: varise ne kalsın?') : T('Enter: devam'), W / 2, 250, U.creamDim, font(7), 'center');
    }
  }

  /** The run's score, counting up, with its parts and the record it beat. */
  private scoreLine(ui: UiState, t: number) {
    const x = this.ctx, sc = ui.score!;
    const shown = Math.round(sc.total * easeOut(Math.min(1, (t - 0.55) / 0.9)));
    shadowText(x, T('SKOR {0}', shown.toLocaleString(lang)), W / 2, 199, U.cream, font(12), 'center');
    if (sc.record && t > 1.4) shadowText(x, T('YENİ REKOR!'), W / 2 - 62, 198, U.redHi, font(7), 'right');
    const names: Record<ScorePart['id'], string> = { nights: T('gece'), kills: T('düşman'), merges: T('birleşme'), king: T('kralın canı'), village: T('köy'), gold: T('kese'), crown: T('zafer'), lord: T('Efendi'), revenge: T('öç') };
    shadowText(x, sc.parts.map((q) => `${names[q.id]} ${q.points}`).join(' · ') + (sc.mult !== 1 ? `  ×${sc.mult}` : ''), W / 2, 210, U.mute, font(6), 'center', W - 60);
    if (this.game.options.seeded) menuItem(x, BTN_SHARE, ui.shared ? T('Kopyalandı') : T('Paylaş'), { hovered: inRect(BTN_SHARE, ui.hoverX, ui.hoverY), key: 'share', size: 7, align: 'center', accent: true });
  }

  /** The lever: a crimson-and-gold plate that breathes when a spin is ready and slams down when pulled. */
  private spinButton(text: string, sub: string, enabled: boolean, storm: boolean, ui: UiState) {
    const x = this.ctx, r = BTN_SPIN, t = ui.time;
    const hov = enabled && inRect(r, ui.hoverX, ui.hoverY);
    const a = hoverAmt('spin', hov);
    const sa = this.fx.spinAnim;
    const press = sa < 0.12 ? Math.sin((sa / 0.12) * Math.PI) : 0; // slams down, springs back
    const breathe = enabled ? 0.5 + 0.5 * Math.sin(t * 3.2) : 0;
    const main = storm ? '#7a3cc0' : '#a8182c', dark = storm ? '#2c1244' : '#3e0a14', hi = storm ? '#d0a0ff' : '#ff6a5a';
    x.save();
    x.translate(0, press * 2.5 - a * 1);
    // outer glow when ready
    if (enabled) { x.shadowColor = storm ? '#b070ff' : '#ff9a40'; x.shadowBlur = 6 + breathe * 6 + a * 6 + press * 12; }
    x.fillStyle = U.ink; x.beginPath(); x.roundRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2, 4); x.fill();
    x.shadowBlur = 0;
    // body: deep gradient
    const g = x.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, enabled ? hi : '#3a3040'); g.addColorStop(0.45, enabled ? main : '#241c28'); g.addColorStop(1, enabled ? dark : '#17121a');
    x.fillStyle = g; x.beginPath(); x.roundRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 3); x.fill();
    // gold trim
    x.strokeStyle = enabled ? U.gold : U.lineDim; x.lineWidth = 1.4;
    x.beginPath(); x.roundRect(r.x + 2.5, r.y + 2.5, r.w - 5, r.h - 5, 2.5); x.stroke();
    if (enabled) {
      // a sheen sweeps across every couple of seconds
      x.save(); x.beginPath(); x.roundRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 3); x.clip();
      const sw = ((t * 0.55) % 1.6) * (r.w + 60) - 30;
      const sg = x.createLinearGradient(r.x + sw - 18, 0, r.x + sw + 18, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, `rgba(255,240,200,${0.35 + a * 0.2})`); sg.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = sg; x.globalCompositeOperation = 'lighter';
      x.beginPath(); x.moveTo(r.x + sw - 10, r.y); x.lineTo(r.x + sw + 18, r.y); x.lineTo(r.x + sw + 6, r.y + r.h); x.lineTo(r.x + sw - 22, r.y + r.h); x.closePath(); x.fill();
      x.restore();
      // gem studs
      for (const cx of [r.x + 4, r.x + r.w - 4]) diamond(x, cx, r.y + r.h / 2, 2.6, U.gold, U.ink, 0.6);
    }
    // the lever on the right: knob drops when pulled
    const lx = r.x + r.w - 15, top = r.y + 6, knobY = top + press * 12 + (enabled ? 0 : 10);
    x.strokeStyle = enabled ? '#e8dcc0' : U.mute; x.lineWidth = 1.6;
    x.beginPath(); x.moveTo(lx, r.y + r.h - 6); x.lineTo(lx, knobY); x.stroke();
    x.fillStyle = enabled ? (storm ? '#d0a0ff' : '#ff4a4a') : '#4a3e50'; x.strokeStyle = U.ink; x.lineWidth = 1;
    x.beginPath(); x.arc(lx, knobY, 3.6, 0, Math.PI * 2); x.fill(); x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.7)'; x.beginPath(); x.arc(lx - 1, knobY - 1.2, 1.1, 0, Math.PI * 2); x.fill();
    // text
    const tc = enabled ? U.cream : U.mute;
    shadowText(x, text, r.x + (r.w - 18) / 2 + 2, r.y + 14, tc, font(11), 'center', r.w - 30);
    shadowText(x, sub, r.x + (r.w - 18) / 2 + 2, r.y + 24, enabled ? U.gold : U.mute, font(6), 'center', r.w - 30);
    x.restore();
    // embers rising off a ready lever
    if (enabled) {
      x.save(); x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const ph = (t * 0.6 + i / 6) % 1;
        const ex = r.x + 8 + ((i * 37) % (r.w - 16)) + Math.sin(t * 2 + i) * 2, ey = r.y + 2 - ph * 14;
        x.globalAlpha = (1 - ph) * 0.7;
        x.fillStyle = storm ? '#c890ff' : '#ffb050';
        x.fillRect(Math.round(ex), Math.round(ey), 1, 1);
      }
      x.restore();
    }
  }

  /** Spin impact: speed lines burst out of the reel and a quick flash, as if it all comes at you. */
  private spinImpact(ui: UiState) {
    const sa = this.fx.spinAnim;
    if (sa > 0.45) return;
    const x = this.ctx;
    const k = 1 - sa / 0.45;
    const cx = REEL.x + 48, cy = REEL.y + 42;
    x.save();
    x.globalCompositeOperation = 'lighter';
    // flash
    if (sa < 0.08) { x.fillStyle = `rgba(255,230,180,${0.22 * (1 - sa / 0.08)})`; x.fillRect(0, 0, W, H); }
    // speed lines radiating out from the reel
    const n = 28;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + (i % 3) * 0.07;
      const r0 = 50 + sa * 420 + (i % 4) * 14, r1 = r0 + 30 + (i % 5) * 12;
      x.strokeStyle = i % 2 ? `rgba(255,214,130,${0.75 * k})` : `rgba(255,120,90,${0.55 * k})`;
      x.lineWidth = 1.5 + (i % 3);
      x.beginPath();
      x.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
      x.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      x.stroke();
    }
    // a shock ring
    x.strokeStyle = `rgba(255,220,150,${0.6 * k})`; x.lineWidth = 2.5 * k + 0.5;
    x.beginPath(); x.ellipse(cx, cy, 40 + sa * 300, 34 + sa * 250, 0, 0, Math.PI * 2); x.stroke();
    x.restore();
    // a dark vignette pulse frames the hit
    x.save();
    const vg = x.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(20,0,8,${0.45 * k})`);
    x.fillStyle = vg; x.fillRect(0, 0, W, H);
    x.restore();
    void ui;
  }

  /** Demo build: what the full game holds, after the demo's victory. */
  private demoEnd(ui: UiState) {
    const x = this.ctx;
    const s = this.game.state;
    const c = this.game.reg.content;
    const t = shownFor('demoEnd', true);
    x.save();
    x.fillStyle = 'rgba(11,8,12,0.97)'; x.fillRect(0, 0, W, H);
    x.save(); x.translate(W / 2, 40); x.rotate(ui.time * 0.04);
    for (let i = 0; i < 20; i++) { x.rotate((Math.PI * 2) / 20); x.fillStyle = i % 2 ? 'rgba(233,185,73,0.08)' : 'rgba(150,20,36,0.06)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(340, -24); x.lineTo(340, 24); x.closePath(); x.fill(); }
    x.restore();
    x.globalAlpha = easeOut(t / 0.4);
    slideIn(x, t, 'top', 30, 0.45);
    drawSprite(x, 'sym.crown', W / 2 - 11, 8, 22, 22);
    flourishTitle(x, T('Demoyu Bitirdin!'), W / 2, 46, 18, U.gold);
    shadowText(x, T('Yağmacı Baron düştü. Ama çark daha yeni dönmeye başladı...'), W / 2, 60, U.cream, font(7.5), 'center', W - 40);
    x.restore();
    x.save();
    x.globalAlpha = easeOut((t - 0.3) / 0.35);
    slideIn(x, t - 0.3, 'bottom', 30, 0.45);
    const P = { x: W / 2 - 200, y: 74, w: 400, h: 118 };
    panel(x, P, { title: T('TAM OYUNDA'), font: (n: number) => font(n), titleColor: U.gold });
    const bosses = c.enemies.filter((e) => e.boss).length;
    const rows: [string, string][] = [
      ['sym.sword', T('{0} perde, {1} gece, {2} başkan', 4, c.nights.length + (c.finalNights?.length ?? 0), bosses)],
      ['enemy.reel_lord', T('Final: Çarkın Efendisi ve dördüncü perde')],
      ['sym.shield', T('{0} asker, {1} sınıf, kaynaşma kombinasyonları', c.units.length, c.classes?.length ?? 0)],
      ['ui.skull', T('{0} düşman türü, Hücum geceleri ve Kâbus modu', c.enemies.length)],
      ['relic.book', T('{0} rölik, {1} eşya, {2} kuşatma kuralı', c.relics.length, c.items?.length ?? 0, c.scenarios?.length ?? 0)],
      ['sym.crown', T('{0} hükümdar ve kalıcı hanedan ilerlemesi', c.rulers?.length ?? 0)],
    ];
    rows.forEach(([spr, text], i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const rx = P.x + 16 + col * 192, ry = P.y + 16 + row * 34;
      diamond(x, rx + 11, ry + 11, 12, U.slot, U.line, 1);
      drawSprite(x, spr, rx + 3, ry + 3, 16, 16);
      const lines = breakLines(text, 150, (q) => { x.font = font(7); return x.measureText(q).width; }).slice(0, 2);
      lines.forEach((l, k) => shadowText(x, l, rx + 28, ry + 10 + k * 9 - (lines.length - 1) * 4, U.cream, font(7)));
    });
    x.restore();
    if (t < 0.6) return;
    shadowText(x, T('Bu sefer: {0} düşman · {1} çevirme · {2} birleşme', s.stats.kills, s.stats.spins, s.stats.merges), W / 2, 212, U.creamDim, font(7), 'center');
    const r = { x: W / 2 - 70, y: 222, w: 140, h: 18 };
    prompt(x, r, T('Hanedana Dön'), inRect(r, ui.hoverX, ui.hoverY), 'demo-home');
    const pulse = 0.75 + 0.25 * Math.sin(ui.time * 3);
    x.save(); x.globalAlpha = pulse;
    shadowText(x, T('Beğendiysen istek listene ekle · oynadığın için teşekkürler!'), W / 2, 256, U.gold, font(7.5), 'center', W - 30);
    x.restore();
  }

  /** Displayed "chip" per bar key: drains toward the real value a beat after each hit. */
  private hpLag = new Map<string, { lag: number; prev: number; hitAt: number; last: number }>();
  private hpSweep = 0;

  /** Health bar with a draining chip and a notch every 10 hp. */
  private hp(key: string, px: number, py: number, w: number, hp: number, max: number, color: string, h = 2) {
    const v = Math.max(0, hp / max);
    const now = performance.now() / 1000;
    let l = this.hpLag.get(key);
    if (!l) this.hpLag.set(key, (l = { lag: v, prev: v, hitAt: -99, last: now }));
    if (v < l.prev - 1e-4) l.hitAt = now;
    if (v >= l.lag) l.lag = v;
    else if (now - l.hitAt > 0.35) l.lag = Math.max(v, l.lag - (now - l.last) * 0.9);
    l.prev = v; l.last = now;
    if (now - this.hpSweep > 5) { this.hpSweep = now; for (const [k, o] of this.hpLag) if (now - o.last > 10) this.hpLag.delete(k); }
    hpBar(this.ctx, { x: Math.round(px), y: Math.round(py), w, h }, v, l.lag, color, max >= 30 ? 10 / max : 0);
  }

  private bar(px: number, py: number, w: number, ratio: number, color: string, h = 2) {
    meter(this.ctx, { x: px, y: py, w, h }, ratio, color);
  }

  label(text: string, px: number, py: number, color: string, size = 8, align: CanvasTextAlign = 'left') {
    drawLabel(this.ctx, text, px, py, color, size, align);
  }
}

/** Chunky storybook damage number: thick ink outline, overshoots in, then fades. */
function popNumber(x: CanvasRenderingContext2D, t: FloatText) {
  const u = t.age / t.life;
  const k = t.age < 0.08 ? 0.6 + (t.age / 0.08) * 0.75 : t.age < 0.16 ? 1.35 - ((t.age - 0.08) / 0.08) * 0.35 : 1;
  const size = (t.size ?? 8) * k;
  x.save();
  x.globalAlpha = u < 0.65 ? 1 : Math.max(0, 1 - (u - 0.65) / 0.35);
  x.font = font(size);
  x.textAlign = 'center';
  x.lineJoin = 'round';
  x.lineWidth = Math.max(2, size * 0.32);
  x.strokeStyle = U.ink;
  const px = Math.round(t.x), py = Math.round(t.y);
  x.strokeText(t.text, px, py + 1);
  x.strokeText(t.text, px, py);
  x.fillStyle = t.color;
  x.fillText(t.text, px, py);
  x.restore();
}

const ROLE_TR: Record<string, string> = { melee: T('yakın'), ranged: T('okçu'), splash: T('alan'), healer: T('şifacı'), support: T('destek') };

/** Greedy word wrap by character count (the pixel font is near monospace). */
function wrap(text: string, n: number): string[] {
  return breakLines(text, n, charWidth);
}

/** The picked unit on the bench: a warm pulse behind it. */
function selectGlow(x: CanvasRenderingContext2D, r: Rect, t: number) {
  x.save();
  x.globalCompositeOperation = 'lighter';
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, rad = Math.max(r.w, r.h) * (0.75 + 0.08 * Math.sin(t * 7));
  const g = x.createRadialGradient(cx, cy, 2, cx, cy, rad);
  g.addColorStop(0, 'rgba(255,210,90,0.55)'); g.addColorStop(0.6, 'rgba(255,170,50,0.18)'); g.addColorStop(1, 'rgba(255,170,50,0)');
  x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  x.restore();
}

/** The picked unit: a thick pulsing gold frame and a bouncing arrow over it. */
function selectMarker(x: CanvasRenderingContext2D, r: Rect, t: number) {
  const p = 0.5 + 0.5 * Math.sin(t * 7);
  x.save();
  x.shadowColor = '#ffd45a'; x.shadowBlur = 6 + p * 5;
  x.strokeStyle = '#ffd45a'; x.lineWidth = 2;
  x.beginPath(); x.roundRect(r.x - 1.5, r.y - 1.5, r.w + 3, r.h + 3, 3); x.stroke();
  x.shadowBlur = 0;
  const ay = r.y - 6 - Math.abs(Math.sin(t * 5)) * 3, ax = r.x + r.w / 2;
  x.fillStyle = '#ffd45a'; x.strokeStyle = '#1a1018'; x.lineWidth = 1;
  x.beginPath(); x.moveTo(ax - 4.5, ay - 4); x.lineTo(ax + 4.5, ay - 4); x.lineTo(ax, ay + 1.5); x.closePath(); x.fill(); x.stroke();
  x.restore();
}

/** Emdirme: a unit that can take the picked one's power. */
function pickFrame(x: CanvasRenderingContext2D, r: Rect, t: number) {
  x.save();
  x.setLineDash([3, 2]); x.lineDashOffset = -t * 12;
  x.strokeStyle = '#c08cff'; x.lineWidth = 1.4; x.shadowColor = '#c08cff'; x.shadowBlur = 5;
  x.beginPath(); x.roundRect(r.x - 0.5, r.y - 0.5, r.w + 1, r.h + 1, 3); x.stroke();
  x.restore();
}
