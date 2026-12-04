// Wires the network together: Game (rules) ← input commands, Game → events → Fx,
// Renderer reads state every frame. Debug hooks: window.__game, F9 bug report,
// ?seed=123 in the URL, ?replay=<base64 bug report> to reproduce a bug.

import { TICKS_PER_SECOND } from './core/combat';
import { Game, type BugReport } from './core/game';
import type { Slot } from './core/types';
import { ZONES } from './core/types';
import { Fx } from './render/fx';
import {
  relicCardRect, BTN_ENDLESS, BTN_FORGE, BTN_NIGHT, BTN_SELL, BTN_SPEED, BTN_SPIN, FORGE_PANEL, forgeOfferRects, forgePoolRects, H, inRect, SCENE_H, slotRects, W,
} from './render/layout';
import { Renderer, type UiState } from './render/renderer';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const params = new URLSearchParams(location.search);

let game: Game;
let fx: Fx;
let renderer: Renderer;
const ui: UiState = { selected: null, hoverX: -1, hoverY: -1, speed: 1, time: 0, forgeOpen: false };

function newGame(seed: number, replay?: BugReport) {
  game = replay ? Game.replay(replay) : new Game(seed);
  fx = new Fx(game, (uid) => renderer.unitPos(uid));
  renderer = new Renderer(ctx, game, fx);
  ui.selected = null;
  ui.forgeOpen = false;
  (window as unknown as { __game: Game }).__game = game;
  fx.say(replay ? 'Bug kaydı yeniden oynatıldı.' : 'Çarkı çevir, birimleri kaleye yerleştir.');
}

const replayParam = params.get('replay');
newGame(Number(params.get('seed')) || Math.floor(Math.random() * 1e9), replayParam ? JSON.parse(atob(replayParam)) : undefined);

// ---------- scaling: integer scale for crisp pixels ----------
let scale = 1;
function resize() {
  scale = Math.max(1, Math.floor(Math.min(innerWidth / W, innerHeight / H)));
  const dpr = devicePixelRatio || 1;
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
  canvas.width = W * scale * dpr;
  canvas.height = H * scale * dpr;
}
addEventListener('resize', resize);
resize();

// ---------- input → commands ----------
function toLogical(e: MouseEvent) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}

function slotAt(px: number, py: number): { slot: Slot; index: number } | null {
  for (const slot of [...ZONES, 'bench'] as Slot[]) {
    const i = slotRects(slot, game.balance).findIndex((r) => inRect(r, px, py));
    if (i >= 0) return { slot, index: i };
  }
  return null;
}

function unitIn(slot: Slot, index: number) {
  return game.state.units.filter((u) => u.slot === slot).sort((a, b) => a.uid - b.uid)[index];
}

function sellSelected() {
  if (ui.selected === null) return;
  if (game.dispatch({ type: 'sell', uid: ui.selected }).ok) ui.selected = null;
}

canvas.addEventListener('mousemove', (e) => {
  const p = toLogical(e);
  ui.hoverX = p.x;
  ui.hoverY = p.y;
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const p = toLogical(e);
  const hit = slotAt(p.x, p.y);
  const u = hit && unitIn(hit.slot, hit.index);
  if (u) {
    ui.selected = u.uid;
    sellSelected();
  }
});

canvas.addEventListener('click', (e) => {
  const p = toLogical(e);
  const s = game.state;
  if (s.phase === 'victory' && inRect(BTN_ENDLESS, p.x, p.y)) return void game.dispatch({ type: 'continueEndless' });
  if (s.phase === 'victory' || s.phase === 'defeat') return newGame(Math.floor(Math.random() * 1e9));
  if (s.phase === 'day' && s.relicChoices.length && p.y < SCENE_H) {
    const j = s.relicChoices.findIndex((_, k) => inRect(relicCardRect(k), p.x, p.y));
    if (j >= 0) game.dispatch({ type: 'chooseRelic', index: j });
    return;
  }
  if (inRect(BTN_SPIN, p.x, p.y)) return void game.dispatch({ type: 'spin' });
  if (inRect(BTN_FORGE, p.x, p.y)) {
    ui.selected = null;
    return void (ui.forgeOpen = s.phase === 'day' && !ui.forgeOpen);
  }
  if (ui.forgeOpen && p.y < SCENE_H) return forgeClick(p.x, p.y);
  if (inRect(BTN_NIGHT, p.x, p.y) && s.phase === 'night') return void game.dispatch({ type: 'edict' });
  if (inRect(BTN_NIGHT, p.x, p.y)) {
    ui.selected = null;
    ui.forgeOpen = false;
    return void game.dispatch({ type: 'startNight' });
  }
  if (inRect(BTN_SPEED, p.x, p.y)) return void (ui.speed = ui.speed === 1 ? 2 : ui.speed === 2 ? 4 : 1);
  if (inRect(BTN_SELL, p.x, p.y)) return sellSelected();

  const hit = slotAt(p.x, p.y);
  if (!hit) return void (ui.selected = null);
  const target = unitIn(hit.slot, hit.index);
  if (ui.selected === null) {
    if (target) ui.selected = target.uid;
    return;
  }
  if (target?.uid === ui.selected) return void (ui.selected = null);
  if (target) return void (ui.selected = target.uid);
  if (game.dispatch({ type: 'place', uid: ui.selected, slot: hit.slot }).ok) ui.selected = null;
});

function forgeClick(px: number, py: number) {
  if (!inRect(FORGE_PANEL, px, py)) return void (ui.forgeOpen = false);
  const symbols = game.reg.content.symbols;
  for (let i = 0; i < Math.min(9, symbols.length); i++) {
    const r = forgePoolRects(i);
    const id = symbols[i]!.id;
    if (inRect(r.remove, px, py)) return void game.dispatch({ type: 'forgeRemove', symbol: id });
    if (inRect(r.gild, px, py) && symbols[i]!.gildable) return void game.dispatch({ type: 'forgeGild', symbol: id });
  }
  for (let j = 0; j < game.state.offers.length; j++) {
    if (inRect(forgeOfferRects(j).buy, px, py)) return void game.dispatch({ type: 'forgeBuy', index: j });
  }
}

addEventListener('keydown', (e) => {
  if (e.key === ' ') { e.preventDefault(); game.dispatch({ type: 'spin' }); }
  else if (e.key === 'Enter') game.dispatch({ type: 'startNight' });
  else if (e.key === 'f' || e.key === 'F') game.dispatch({ type: 'edict' });
  else if (['1', '2', '3'].includes(e.key) && game.state.relicChoices.length) game.dispatch({ type: 'chooseRelic', index: Number(e.key) - 1 });
  else if (e.key === 'Delete' || e.key === 's' || e.key === 'S') sellSelected();
  else if (e.key === 'Escape') { ui.selected = null; ui.forgeOpen = false; }
  else if (e.key === 'd' || e.key === 'D') ui.forgeOpen = game.state.phase === 'day' && !ui.forgeOpen;
  else if (e.key === 'F9') { e.preventDefault(); exportBugReport(); }
});

function exportBugReport() {
  const json = JSON.stringify(game.bugReport());
  const link = `${location.origin}${location.pathname}?replay=${btoa(json)}`;
  navigator.clipboard?.writeText(json).then(
    () => fx.say('Bug kaydı panoya kopyalandı (F9).'),
    () => fx.say('Bug kaydı konsola yazıldı.'),
  );
  console.log('REELKEEP BUG REPORT\n', json, '\nReplay link:\n', link);
}

// ---------- loop: fixed-step simulation, free-running render ----------
let last = performance.now();
let acc = 0;
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  ui.time += dt;
  if (game.state.phase === 'night') {
    acc += dt * ui.speed * TICKS_PER_SECOND;
    const ticks = Math.floor(acc);
    if (ticks > 0) {
      acc -= ticks;
      game.dispatch({ type: 'advance', ticks });
    }
  } else acc = 0;
  fx.update(dt);
  const k = canvas.width / W;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  renderer.draw(ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
