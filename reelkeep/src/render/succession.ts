// "Taç El Değiştiriyor": the screen between two kings. The fallen (or crowned) king seals one of
// three testaments, carves a face of the die for the heir, and sees what the dynasty is close to.
// Read-only view; main.ts turns the hits of `successionAt` into dynasty updates.

import type { Content } from '../core/types';
import { nextGoals, rulerName, unlockRelic, vaultCost, weakestFace, type Dynasty, type Goal, type Legacy, type Testament } from '../core/dynasty';
import { T, breakLines } from '../i18n/index';
import { portrait, rulerLook } from './art';
import { sprite } from './draw';
import { H, inRect, inheritRect, W, type Rect } from './layout';
import { easeOut, shownFor, slideIn } from './motion';
import { diamond, divider, dots, flourishTitle, hoverAmt, menuItem, meter, panel, prompt, ribbon, shadowText, slot, U, uiFont } from './ui';

export interface HeirView {
  open: boolean;
  offers: Testament[];
  pick: number;
  revenge?: number;
  /** the dynasty as it stands now (glory, die, vault) */
  dynasty: Dynasty;
  /** relic opened from this screen, to show what came out */
  opened?: string;
}
export interface InheritView { offers: string[]; done: string | null; die: string[] }

export const testamentRect = (i: number): Rect => ({ x: 34 + i * 140, y: 50, w: 132, h: 84 });
export const BTN_HEIR_GO: Rect = { x: W / 2 - 92, y: 228, w: 184, h: 20 };
export const BTN_HEIR_HOME: Rect = { x: W - 118, y: 231, w: 104, h: 14 };
export const BTN_HEIR_RELIC: Rect = { x: W / 2 + 116, y: 194, w: 90, h: 16 };

export type HeirHit = { kind: 'testament' | 'face'; i: number } | { kind: 'relic' | 'go' | 'home' };
export function successionAt(inh: InheritView | undefined, heir: HeirView, px: number, py: number): HeirHit | null {
  const i = heir.offers.findIndex((_, k) => inRect(testamentRect(k), px, py));
  if (i >= 0) return { kind: 'testament', i };
  const j = inh && !inh.done ? inh.offers.findIndex((_, k) => inRect(inheritRect(k), px, py)) : -1;
  if (j >= 0) return { kind: 'face', i: j };
  if (inRect(BTN_HEIR_RELIC, px, py)) return { kind: 'relic' };
  if (inRect(BTN_HEIR_GO, px, py)) return { kind: 'go' };
  if (inRect(BTN_HEIR_HOME, px, py)) return { kind: 'home' };
  return null;
}

/** Name, what it does, and the picture of a testament. */
export function testamentText(t: Testament, c: Content): { kind: string; name: string; desc: string; sprite: string } {
  if (t.kind === 'veteran') {
    const u = c.units.find((q) => q.id === t.unit.def)!;
    const tr = t.unit.trait ? c.traits?.find((q) => q.id === t.unit.trait!.id) : undefined;
    const kings = t.unit.vet + 1;
    const learned = tr ? T(' İzi: {0}{1}.', tr.name, t.unit.trait!.lv > 1 ? T(' II') : '') : '';
    return { kind: T('EMEKTAR'), name: u.name, sprite: u.sprite, desc: T('En çok savaşan askerin varisin yanında başlar: Sv.{0}.{1} Bu onun {2}. kralı.', t.unit.lvl, learned, kings) };
  }
  if (t.kind === 'relic') {
    const r = c.relics.find((q) => q.id === t.relic)!;
    return { kind: T('YADİGÂR'), name: r.name, sprite: r.sprite, desc: r.desc };
  }
  if (t.kind === 'gold') return { kind: T('KESE'), name: T('+{0} altın', t.gold), sprite: 'sym.coin', desc: T('Varis ilk gününe dolu bir keseyle başlar.') };
  return { kind: T('KOR'), name: T('+{0} Kor', t.kor), sprite: 'relic.ember_lantern', desc: T('Varis ordu teçhizatına erkenden başlar.') };
}

function goalText(g: Goal, c: Content): string {
  if (g.kind === 'relic') return T('Sıradaki rölik');
  if (g.kind === 'chain') return T('Sözleşme zinciri');
  const r = c.rulers?.find((q) => q.id === g.id);
  return T('Yeni hükümdar: {0}', r?.name ?? '');
}

const selections = new WeakMap<HeirView, { pick: number; since: number }>();

export function drawSuccession(x: CanvasRenderingContext2D, c: Content, heir: HeirView, inh: InheritView | undefined, hx: number, hy: number, time: number) {
  const t = shownFor('heir', true);
  const d = heir.dynasty;
  x.save();
  x.globalAlpha = easeOut(t / 0.3);
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(16,10,18,0.97)'); g.addColorStop(1, 'rgba(34,12,20,0.97)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // light falling from the crown onto the three testaments
  x.save(); x.translate(W / 2, 8);
  for (let i = -4; i <= 4; i++) {
    x.fillStyle = `rgba(233,185,73,${0.035 + 0.015 * Math.sin(time * 1.3 + i)})`;
    x.beginPath(); x.moveTo(0, 0); x.lineTo(i * 62 - 22, 210); x.lineTo(i * 62 + 22, 210); x.closePath(); x.fill();
  }
  x.restore();
  x.restore();

  x.save(); slideIn(x, t - 0.05, 'top', 40, 0.4);
  flourishTitle(x, T('Taç El Değiştiriyor'), W / 2, 25, 16, U.gold);
  shadowText(x, T('Vasiyetini seç: {0} onunla tahta çıkar', rulerName(d, c)), W / 2, 40, U.creamDim, uiFont(7), 'center');
  x.restore();

  // A pair of illuminated portraits flanks the title.
  const pass = easeOut(Math.min(1, t / 1.15));
  x.save();
  x.globalAlpha = easeOut(t / .45);
  for (const side of [-1, 1]) {
    const cx = W / 2 + side * 165;
    const light = x.createRadialGradient(cx, 25, 1, cx, 25, 48);
    light.addColorStop(0, side > 0 ? '#ffd580aa' : '#bc636044');
    light.addColorStop(1, '#ffb23300');
    x.fillStyle = light; x.fillRect(cx - 48, 0, 96, 50);
    const p = portrait(side > 0 ? rulerLook(d.ruler) : c.rulers?.find(q => q.id === d.pick)?.look ?? rulerLook(d.ruler - 1));
    const w = 32 * p.width / p.height;
    x.save(); x.globalAlpha *= side > 0 ? .55 + .45 * pass : 1 - .55 * pass;
    x.drawImage(p, cx - w / 2, 12, w, 32); x.restore();
    for (let i = 0; i < 3; i++) {
      const px = cx + side * (26 + i * 7), y = 33 - (i % 2) * 7;
      x.fillStyle = '#d49d69'; x.fillRect(px, y, 4, 44 - y);
      x.fillStyle = '#fff1ac'; x.shadowColor = '#ff922e'; x.shadowBlur = 7;
      x.beginPath(); x.ellipse(px + 2, y - 4, 1.6, 3, .18 * Math.sin(time * 3 + i), 0, 7); x.fill();
      x.shadowBlur = 0;
    }
  }
  sprite(x, 'sym.crown', 67 + 330 * pass, 2 - 4 * Math.sin(pass * Math.PI), 16, 14);
  x.fillStyle = '#ffe5a477';
  for (let i = 0; i < 42; i++) x.fillRect((i * 137) % W + Math.sin(time + i) * 3, 148 - (i * 59 + time * 8) % 148, 1, 1);
  x.restore();

  let selection = selections.get(heir);
  if (!selection || selection.pick !== heir.pick || selection.since > t) {
    selection = { pick: heir.pick, since: t };
    selections.set(heir, selection);
  }
  const seal = Math.min(1, (t - selection.since) / .38);
  // ---- three testaments
  heir.offers.forEach((o, i) => {
    const base = testamentRect(i);
    const age = (t - 0.2 - i * 0.12) / 0.35;
    if (age <= 0) return;
    const sel = heir.pick === i, hov = inRect(base, hx, hy);
    const k = hoverAmt(`will:${i}`, hov || sel);
    const r = { ...base, y: base.y - k * 2 + (1 - easeOut(Math.min(1, age))) * 40 };
    x.save(); x.globalAlpha = easeOut(Math.min(1, age));
    if (sel) { x.shadowColor = '#e9b949'; x.shadowBlur = 8 + Math.sin(time * 3) * 3; x.fillStyle = U.ink; x.fillRect(r.x, r.y, r.w, r.h); x.shadowBlur = 0; }
    panel(x, r, { fill: sel ? 'rgba(58,18,26,0.98)' : 'rgba(24,16,26,0.96)' });
    if (sel || hov) { x.strokeStyle = sel ? U.gold : U.line; x.lineWidth = sel ? 1.5 : 1; x.strokeRect(r.x + 2.5, r.y + 2.5, r.w - 5, r.h - 5); }
    const v = testamentText(o, c);
    if (o.kind === 'veteran') {
      const p = portrait(v.sprite);
      x.drawImage(p, r.x + 8, r.y + 12, 36 * (p.width / p.height), 36);
    } else { x.fillStyle = 'rgba(233,185,73,0.12)'; x.beginPath(); x.arc(r.x + 24, r.y + 30, 17, 0, 7); x.fill(); sprite(x, v.sprite, r.x + 10, r.y + 16, 28, 28); }
    shadowText(x, v.kind, r.x + 46, r.y + 20, U.gold, uiFont(6));
    x.font = uiFont(9);
    breakLines(v.name, r.w - 52, (s) => x.measureText(s).width).slice(0, 2).forEach((l, n) => shadowText(x, l, r.x + 46, r.y + 32 + n * 10, U.cream, uiFont(9)));
    x.font = uiFont(6.5);
    let lines = breakLines(v.desc, r.w - 16, (s) => x.measureText(s).width), size = 6.5;
    if (lines.length > 3) { size = 5.8; x.font = uiFont(size); lines = breakLines(v.desc, r.w - 16, (s) => x.measureText(s).width); }
    lines.slice(0, 4).forEach((l, n) => shadowText(x, l, r.x + 8, r.y + (size < 6 ? 53 : 56) + n * (size < 6 ? 7 : 8), U.creamDim, uiFont(size)));
    if (sel) {
      const bounce = Math.sin(Math.PI * seal);
      x.translate(r.x + r.w / 2, r.y);
      x.scale(1 + .14 * bounce, 1 + .24 * bounce);
      x.translate(-r.x - r.w / 2, -r.y);
      ribbon(x, { x: r.x + r.w / 2 - 26, y: r.y - 6, w: 52, h: 11 }, U.red);
      shadowText(x, T('MİRAS'), r.x + r.w / 2, r.y + 2.5, U.cream, uiFont(6), 'center');
    }
    x.restore();
  });
  if (t < 0.6) return;

  // ---- the die
  if (inh) dieRow(x, c, inh, hx, hy, time);
  divider(x, 34, W - 34, 173);

  // ---- revenge, then what is close
  if (heir.revenge) {
    const pulse = 0.75 + 0.25 * Math.sin(time * 3);
    x.save(); x.globalAlpha = pulse; diamond(x, 40, 183, 3, U.redHi, U.ink, 0.6); x.restore();
    shadowText(x, T('ÖÇ GECESİ: varisin {0}. geceye +%25 saldırıyla girer. Kazanırsa nadir rölik ve +5 şan.', heir.revenge), 48, 185.5, '#ff9a8a', uiFont(7), 'left', W - 90);
  } else shadowText(x, T('Hanedanın yaklaştıkları'), 40, 185.5, U.creamDim, uiFont(7));
  const goals = nextGoals(d, c).slice(0, 2);
  goals.forEach((q, i) => {
    const gx = 40 + i * 160;
    shadowText(x, goalText(q, c), gx, 199, U.cream, uiFont(6.5), 'left', 112);
    shadowText(x, `${q.have}/${q.need}`, gx + 144, 199, q.have >= q.need ? U.gold : U.creamDim, uiFont(6.5), 'right');
    meter(x, { x: gx, y: 203, w: 144, h: 4 }, q.have / q.need * easeOut((t - 0.6) / 0.8), q.have >= q.need ? U.gold : U.red);
  });
  const opened = heir.opened ? c.relics.find((q) => q.id === heir.opened) : undefined;
  if (opened) {
    sprite(x, opened.sprite, BTN_HEIR_RELIC.x, BTN_HEIR_RELIC.y - 3, 18, 18);
    shadowText(x, T('{0} hazinede', opened.name), BTN_HEIR_RELIC.x + 21, BTN_HEIR_RELIC.y + 9, U.gold, uiFont(6.5), 'left', 90);
  } else if (typeof unlockRelic(d, c) !== 'string') menuItem(x, BTN_HEIR_RELIC, T('Rölik aç · {0} şan', vaultCost(d)), { hovered: inRect(BTN_HEIR_RELIC, hx, hy), key: 'heir:relic', size: 7, align: 'center', accent: true });

  prompt(x, BTN_HEIR_GO, T('Varisle Devam ▶'), inRect(BTN_HEIR_GO, hx, hy), 'heir-go');
  menuItem(x, BTN_HEIR_HOME, T('Hanedana Dön'), { hovered: inRect(BTN_HEIR_HOME, hx, hy), key: 'heir:home', size: 7, align: 'center' });
  dots(x, W / 2 - 60, W / 2 + 60, 256);
  shadowText(x, T('Enter: devam · Esc: hanedan'), W / 2, 265, U.mute, uiFont(6), 'center');
}

/** The ruler's die, the face the heir will replace, and what can be carved there. */
function dieRow(x: CanvasRenderingContext2D, c: Content, inh: InheritView, hx: number, hy: number, time: number) {
  const sym = (id: string) => c.symbols.find((q) => q.id === id)!;
  const weakest = weakestFace(inh.die, c);
  const lx = W / 2 - 152;
  const hov = inh.done ? -1 : inh.offers.findIndex((_, j) => inRect(inheritRect(j), hx, hy));
  shadowText(x, inh.done ? T('VARİSİN ZARI') : T('ZAR MİRASI · bir yüz kazı'), lx, 144, U.creamDim, uiFont(6));
  inh.die.forEach((f, i) => {
    const r = { x: lx + i * 20, y: 148, w: 18, h: 18 };
    const target = !inh.done && i === weakest;
    x.fillStyle = U.cream; x.beginPath(); x.roundRect(r.x, r.y, r.w, r.h, 3); x.fill();
    x.strokeStyle = target ? U.redHi : U.ink; x.lineWidth = target ? 1.5 : 1; x.stroke();
    x.save();
    if (target && hov < 0) x.globalAlpha = 0.55 + 0.25 * Math.sin(time * 5);
    sprite(x, sym(target && hov >= 0 ? inh.offers[hov]! : f).sprite, r.x + 2, r.y + 2, 14, 14);
    x.restore();
  });
  if (inh.done) return void shadowText(x, T('{0} kazındı · varis bu zarla başlar', sym(inh.done).name), W / 2 + 34, 161, U.gold, uiFont(7), 'left');
  shadowText(x, '←', W / 2 + 22, 161, U.creamDim, uiFont(9), 'center');
  inh.offers.forEach((id, j) => {
    const r = inheritRect(j);
    const h = hoverAmt(`inh:${j}`, j === hov);
    slot(x, r, h);
    sprite(x, sym(id).sprite, r.x + 4, r.y + 3 - h * 2, 18, 18);
  });
  if (hov >= 0) shadowText(x, T('{0} → {1} yüzünün yerine', sym(inh.offers[hov]!).name, sym(inh.die[weakest]!).name), W / 2 + 34, 144, U.gold, uiFont(6), 'left');
}


/** What the heir begins with, in one line (title screen and the first moment of the run). */
export function legacyLine(l: Legacy, c: Content): string {
  const v = l.unit ? T('{0} yanında', c.units.find((u) => u.id === l.unit!.def)?.name ?? '')
    : l.relic ? c.relics.find((q) => q.id === l.relic)?.name ?? ''
    : l.gold ? T('+{0} altın', l.gold) : l.kor ? T('+{0} Kor', l.kor) : '';
  return T('Miras: {0}{1}', v, l.revenge ? T(' · öç gecesi: {0}', l.revenge) : '');
}
