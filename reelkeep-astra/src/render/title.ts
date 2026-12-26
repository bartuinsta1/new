// Title screen: the dynasty (Hanedan) between runs. Read-only view of the
// Dynasty object; main.ts turns clicks into dynasty updates.
//
// Layout follows the occult-storybook menu language: a torn parchment strip
// on the left with the logo and a vertical menu (focused entry sits on an
// ink ribbon), a crowd of silhouettes at its foot, and a dark dynasty panel
// on the right with the relic vault. The live castle shows through above.

import { DIFFICULTIES, DYNASTY_RULES, PACT_CHAINS, lockedRelics, rulerName, rulerOpen, treasuryCost, vaultCost, vaultRelics, type Dynasty } from '../core/dynasty';
import type { Content, RelicId } from '../core/types';
import { portrait } from './art';
import { sprite, type Pointer } from './draw';
import { H, inRect, PACT_ROW, rulerRect, TITLE_PANEL, TITLE_LANG, TITLE_EXTRAS, titleExtraRect, type TitleExtra, titleMenu, VAULT_COLS, VAULT_SLOT, vaultRect, W, type Rect } from './layout';
import { diamond, divider, dots, hoverAmt, logo, panel, ribbon, shadowText, slot, U, uiFont } from './ui';
import { legacyLine } from './succession';
import { DEMO } from '../app/demo';
import { T, breakLines, LANGS, lang } from '../i18n/index';

export interface TitleView {
  dynasty: Dynasty;
  heirloom?: RelicId;
  message: string;
  time: number;
  canResume: boolean;
  confirmNew?: boolean;
  /** today's seeded run has not been played yet */
  dailyNew?: boolean;
}

export function extraLabel(id: TitleExtra): string {
  return { settings: T('Ayarlar'), credits: T('Jenerik'), chronicle: T('Kronik'), history: T('Geçmiş'), achievements: T('Başarımlar'), daily: T('Günün Seferi'), custom: T('Özel Sefer') }[id];
}

const STRIP_W = 212;
const ROMAN_STEP = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const INK_TEXT = '#2a1d1f';

let crowdCache: HTMLCanvasElement | null = null;
/** Dark-green silhouettes of the cast standing at the foot of the parchment. */
function crowd(): HTMLCanvasElement {
  if (crowdCache) return crowdCache;
  const c = document.createElement('canvas');
  const k = 4;
  c.width = STRIP_W * k; c.height = 46 * k;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = true;
  const cast = ['unit.knight', 'unit.priest', 'unit.archer', 'unit.paladin', 'unit.bannerman', 'unit.spearman', 'unit.alchemist', 'unit.shieldbearer', 'unit.revenant'];
  // back row smaller and lighter, front row bigger and darker
  const rows: { y: number; s: number; col: string; off: number }[] = [
    { y: 4, s: 0.8, col: '#4f6b4a', off: 12 },
    { y: 12, s: 1, col: '#2c4330', off: 0 },
  ];
  for (const row of rows) {
    for (let i = 0; i < cast.length; i++) {
      const p = portrait(cast[(i * 4 + row.off) % cast.length]!);
      const h = 36 * row.s, w = (p.width / p.height) * h;
      const px = (row.off + i * 23 + ((i * 7) % 5)) * k, py = (row.y + (i % 2) * 2) * k;
      x.save();
      if (i % 2) { x.translate(px + w * k, py); x.scale(-1, 1); } else x.translate(px, py);
      x.drawImage(p, 0, 0, w * k, h * k);
      x.restore();
    }
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = row.col;
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-over';
  }
  x.globalCompositeOperation = 'source-over';
  crowdCache = c;
  return c;
}

function parchment(x: CanvasRenderingContext2D, t: number) {
  x.save();
  // torn right edge
  x.beginPath();
  x.moveTo(0, 0);
  for (let y = 0; y <= H; y += 6) {
    const j = Math.sin(y * 0.37) * 2 + Math.sin(y * 1.3 + 1) * 1.5;
    x.lineTo(STRIP_W + j, y);
  }
  x.lineTo(0, H);
  x.closePath();
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = 10; x.shadowOffsetX = 3;
  const g = x.createLinearGradient(0, 0, STRIP_W, H);
  g.addColorStop(0, '#f4e8cd'); g.addColorStop(1, '#e2d1ab');
  x.fillStyle = g; x.fill();
  x.restore();
  x.clip();
  // paper fibre speckle
  x.fillStyle = 'rgba(120,90,60,0.08)';
  for (let i = 0; i < 140; i++) x.fillRect((i * 73) % STRIP_W, (i * 151) % H, 1 + (i % 3), 1);
  // faint red sigil rays behind the logo (the logo draws its own spinning rays too)
  x.globalAlpha = 0.5;
  x.strokeStyle = 'rgba(196,38,56,0.25)';
  x.beginPath(); x.arc(STRIP_W / 2, 40, 34 + Math.sin(t) * 0.6, 0, 7); x.stroke();
  x.globalAlpha = 1;
  x.globalAlpha = 0.35;
  x.drawImage(crowd(), 0, H - 46, STRIP_W, 46);
  x.globalAlpha = 1;
  x.restore();
  // ink edge
  x.save();
  x.strokeStyle = 'rgba(42,29,31,0.6)'; x.lineWidth = 1;
  x.beginPath();
  for (let y = 0; y <= H; y += 6) {
    const j = Math.sin(y * 0.37) * 2 + Math.sin(y * 1.3 + 1) * 1.5;
    y ? x.lineTo(STRIP_W + j, y) : x.moveTo(STRIP_W + j, y);
  }
  x.stroke();
  x.restore();
}

/** Menu entry on parchment: ink text, or cream text on an ink ribbon when focused. */
function entry(x: CanvasRenderingContext2D, r: Rect, text: string, p: Pointer, enabled: boolean, key: string, primary = false) {
  const hovered = enabled && inRect(r, p.hoverX, p.hoverY);
  const a = hoverAmt(`title:${key}`, hovered);
  if (a > 0.02) {
    x.save();
    x.globalAlpha = a;
    ribbon(x, { x: r.x - 6 + (1 - a) * 10, y: r.y, w: r.w + 6 - (1 - a) * 10, h: r.h }, U.ink, 'rgba(243,233,210,0.35)');
    x.restore();
  }
  const tx = r.x + 12;
  if (primary || a > 0.5) {
    diamond(x, r.x + 3, r.y + r.h / 2, 2.6, U.red, a > 0.5 ? U.cream : U.ink, 0.8);
  }
  x.font = uiFont(9);
  x.textAlign = 'left';
  x.fillStyle = !enabled ? '#a7977a' : a > 0.5 ? U.cream : INK_TEXT;
  x.fillText(text, tx + a * 3, r.y + r.h / 2 + 4);
}

export function drawTitle(x: CanvasRenderingContext2D, content: Content, v: TitleView, p: Pointer, backdrop = false) {
  const d = v.dynasty;
  x.save();
  // ---- backdrop: live diorama above, night below
  if (backdrop) {
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(11,8,12,0.05)'); g.addColorStop(0.5, 'rgba(11,8,12,0.35)'); g.addColorStop(0.6, 'rgba(11,8,12,0.95)'); g.addColorStop(1, U.ink);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  } else {
    x.fillStyle = '#120d14'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 50; i++) {
      x.fillStyle = (i + Math.floor(v.time * 2)) % 7 === 0 ? U.cream : U.mute;
      x.fillRect((i * 97) % W, (i * 53) % 150, 1, 1);
    }
  }

  // ---- left parchment: logo + menu
  parchment(x, v.time);
  logo(x, 'REELKEEP', STRIP_W / 2, 58, 30, v.time);
  sprite(x, 'sym.crown', STRIP_W / 2 - 11, 8, 22, 22);
  x.font = uiFont(9); x.textAlign = 'center'; x.fillStyle = INK_TEXT;
  x.fillText(T('Kader Kalesi'), STRIP_W / 2, 76);
  if (DEMO) {
    // a red wax-seal tag on the logo's corner
    x.save(); x.translate(STRIP_W / 2 + 52, 36); x.rotate(-0.18 + Math.sin(v.time * 2) * 0.03);
    x.fillStyle = U.red; x.strokeStyle = U.ink; x.lineWidth = 1;
    x.beginPath(); x.roundRect(-17, -7, 34, 13, 2); x.fill(); x.stroke();
    shadowText(x, 'DEMO', 0, 3, U.cream, uiFont(8, 800), 'center');
    x.restore();
  }
  dots(x, STRIP_W / 2 - 40, STRIP_W / 2 + 40, 82);
  x.font = uiFont(7); x.fillStyle = '#6a5547';
  const pick = content.rulers?.find((r) => r.id === d.pick);
  x.fillText(d.final && d.chains >= PACT_CHAINS ? T('{0} Çarkın Efendisine yürüyor', rulerName(d, content)) : T('{0}{1} tahta çıkıyor', rulerName(d, content), pick ? `, ${pick.title}` : ''), STRIP_W / 2, d.legacy && !DEMO ? 93 : 96);
  if (d.legacy && !DEMO) { x.fillStyle = '#8e2b2b'; x.font = uiFont(7, 800); x.fillText(legacyLine(d.legacy, content), STRIP_W / 2, 102, STRIP_W - 30); }

  const tm = titleMenu(v.canResume);
  const locked = lockedRelics(d, content).length;
  const vc = vaultCost(d), tc = treasuryCost(d);
  const tmax = d.treasury >= DYNASTY_RULES.treasuryMax;
  if (tm.resume) entry(x, tm.resume, T('Devam Et'), p, true, 'resume', true);
  entry(x, tm.start, v.canResume ? (v.confirmNew ? T('Yeni Hükümdar · emin misin?') : T('Yeni Hükümdar')) : T('Hükümdarlığa Başla'), p, true, 'start', !v.canResume);
  entry(x, tm.difficulty, T('Zorluk: {0}{1}', DIFFICULTIES[d.difficulty].name + (d.difficulty === 'nightmare' && d.ladderPick ? ` ${ROMAN_STEP[d.ladderPick - 1]}` : ''), d.cycle ? T(' · {0}. devir', d.cycle + 1) : ''), p, true, 'difficulty');
  entry(x, tm.unlock, locked ? T('Rölik Aç · {0} şan', vc) : T('Hazine dolu'), p, !!locked && d.glory >= vc, 'unlock');
  entry(x, tm.howto, T('Nasıl Oynanır · H'), p, true, 'howto');
  entry(x, tm.treasury, tmax ? T('Hazine {0}/{1}', d.treasury, DYNASTY_RULES.treasuryMax) : T('Hazine +{0} altın · {1} şan', DYNASTY_RULES.treasuryGold, tc), p, !tmax && d.glory >= tc, 'treasury');

  // ---- language chip (top right): click or L opens the language menu
  {
    const r = TITLE_LANG, hov = inRect(r, p.hoverX, p.hoverY);
    x.save();
    x.fillStyle = hov ? 'rgba(60,30,30,0.85)' : 'rgba(14,10,16,0.7)';
    x.strokeStyle = hov ? U.gold : 'rgba(233,215,180,0.35)'; x.lineWidth = 1;
    x.beginPath(); x.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 3); x.fill(); x.stroke();
    x.restore();
    shadowText(x, `◐ ${LANGS.find((l) => l.id === lang)!.name} ▾`, r.x + r.w / 2, r.y + 10, hov ? U.gold : U.cream, uiFont(7), 'center');
  }

  // ---- page chips: settings, credits, chronicle, history, achievements, daily run
  TITLE_EXTRAS.forEach((id, i) => {
    if (DEMO && (id === 'daily' || id === 'custom')) return;
    const r = titleExtraRect(i), hov = inRect(r, p.hoverX, p.hoverY);
    x.save();
    x.fillStyle = hov ? 'rgba(60,30,30,0.85)' : 'rgba(14,10,16,0.7)';
    x.strokeStyle = hov ? U.gold : id === 'daily' && v.dailyNew ? U.red : 'rgba(233,215,180,0.35)'; x.lineWidth = 1;
    x.beginPath(); x.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 3); x.fill(); x.stroke();
    x.restore();
    shadowText(x, extraLabel(id), r.x + r.w / 2, r.y + 10, hov ? U.gold : U.cream, uiFont(7), 'center', r.w - 6);
  });

  // ---- right: dynasty panel + vault
  const P = TITLE_PANEL;
  panel(x, P, { title: T('HANEDAN'), font: uiFont });
  shadowText(x, rulerName(d, content), P.x + P.w / 2, P.y + 22, U.cream, uiFont(11, 800), 'center');
  const best = d.bestNight ? T(' · en iyi {0}. gece', d.bestNight) : '';
  const gold = d.treasury ? T(' · altın +{0}', d.treasury * DYNASTY_RULES.treasuryGold) : '';
  shadowText(x, T('Şan {0} · {1} hükümdar · {2} zafer{3}{4}', d.glory, d.runs, d.wins, best, gold), P.x + P.w / 2, P.y + 33, U.creamDim, uiFont(7), 'center');
  pactRow(x, d, p, v.time);
  divider(x, P.x + 16, P.x + P.w - 16, P.y + 50);
  shadowText(x, T('Aile Hazinesi · miras bir rölik seç'), P.x + P.w / 2, P.y + 63, U.creamDim, uiFont(7), 'center');

  const all = vaultRelics(content);
  let hovered: RelicId | undefined;
  all.forEach((r, i) => {
    const rect = vaultRect(i, all.length);
    const owned = d.vault.includes(r.id);
    const sel = v.heirloom === r.id;
    const hov = inRect(rect, p.hoverX, p.hoverY);
    if (hov && owned) hovered = r.id;
    slot(x, rect, sel ? 1 : hoverAmt(`vault:${i}`, hov && owned) * 0.8);
    if (owned) sprite(x, r.sprite, rect.x + 1, rect.y + 1, 10, 10);
    else shadowText(x, '?', rect.x + rect.w / 2, rect.y + 9, '#3a3348', uiFont(7), 'center');
  });
  const show = hovered ?? v.heirloom;
  const rows = Math.ceil(all.length / VAULT_COLS);
  const ty = vaultRect(0, all.length).y + rows * VAULT_SLOT + 8;
  // the rulers at the foot of the parchment; hovering one explains it here
  const hr = drawRulers(x, content, d, p, v.time);
  if (hr) {
    const open = rulerOpen(d, hr);
    shadowText(x, `${hr.name}, ${hr.title}${open ? '' : T(' · kilitli')}`, P.x + P.w / 2, ty, open ? U.gold : U.creamDim, uiFont(8), 'center');
    const core = hr.core ? content.relics.find((q) => q.id === hr.core)?.name : undefined;
    const body = open ? `${hr.passive}${core ? T(' Başlangıç: {0}.', core) : ''}` : (hr.unlockText ?? '');
    wrapShadow(x, body, P.x + P.w / 2, ty + 11, P.w - 30, 9, open ? U.cream : U.creamDim, 7);
  } else if (show) {
    const r = content.relics.find((q) => q.id === show)!;
    shadowText(x, `${r.name}${show === v.heirloom ? T(' · miras') : ''}`, P.x + P.w / 2, ty, U.gold, uiFont(8), 'center');
    wrapShadow(x, r.desc, P.x + P.w / 2, ty + 11, P.w - 30, 9, U.cream, 7);
  } else {
    shadowText(x, d.vault.length ? T('Bir rölike tıkla: yeni hükümdar onunla başlar.') : T('Hazine boş. Gecelerden şan kazan, rölik aç.'), P.x + P.w / 2, ty + 4, U.creamDim, uiFont(7), 'center', P.w - 16);
  }
  // Kader Zarı: the die this ruler inherits
  const dy = P.y + P.h - 16;
  shadowText(x, T('KADER ZARI'), P.x + 14, dy + 8, U.creamDim, uiFont(6), 'left', 48);
  d.die.forEach((f, i) => {
    const fx = P.x + 64 + i * 15;
    x.fillStyle = U.cream; x.beginPath(); x.roundRect(fx, dy, 13, 13, 2.5); x.fill();
    x.strokeStyle = U.ink; x.lineWidth = 1; x.stroke();
    const sym = content.symbols.find((q) => q.id === f);
    if (sym) sprite(x, sym.sprite, fx + 1.5, dy + 1.5, 10, 10);
  });
  shadowText(x, (pick?.dieThrows ?? 1) > 1 ? T('günde {0} atış', pick!.dieThrows) : T('günde bir atış'), P.x + 64 + 6 * 15 + 4, dy + 8, U.mute, uiFont(6));
  if (v.message) {
    x.font = uiFont(7);
    const mw = Math.min(P.w - 12, x.measureText(v.message).width + 24);
    ribbon(x, { x: P.x + P.w / 2 - mw / 2, y: P.y - 24, w: mw, h: 14 }, U.redDark);
    shadowText(x, v.message, P.x + P.w / 2, P.y - 14, U.cream, uiFont(7), 'center');
  }
  shadowText(x, v.canResume ? T('Enter: devam · M: ses · Hanedan bu tarayıcıda saklanır') : T('Enter / Boşluk: başla · M: ses · Hanedan bu tarayıcıda saklanır'), P.x + P.w / 2, H - 6, U.mute, uiFont(6), 'center');
  x.restore();
}

/** The pact's five chains: broken links gape, five broken open the final run. */
function pactRow(x: CanvasRenderingContext2D, d: Dynasty, p: Pointer, t: number) {
  const r = PACT_ROW;
  const ready = d.chains >= PACT_CHAINS;
  const hov = inRect(r, p.hoverX, p.hoverY);
  if (ready && (d.final || hov)) {
    x.fillStyle = d.final ? 'rgba(122,40,150,0.55)' : 'rgba(122,40,150,0.25)';
    x.beginPath(); x.roundRect(r.x, r.y, r.w, r.h, 3); x.fill();
  }
  const cy = r.y + r.h / 2;
  for (let i = 0; i < PACT_CHAINS; i++) {
    const cx = r.x + 10 + i * 11;
    const broken = i < d.chains;
    x.strokeStyle = broken ? U.gold : '#6f6474'; x.lineWidth = 1.6;
    x.save();
    x.translate(cx, cy);
    if (broken) {
      for (const side of [-1, 1]) { x.beginPath(); x.ellipse(side * 1.6, 0, 2.6, 4, side * 0.4, side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, side < 0 ? Math.PI * 1.5 : Math.PI * 0.5); x.stroke(); }
    } else {
      x.rotate(i % 2 ? 0 : Math.PI / 2);
      x.beginPath(); x.ellipse(0, 0, 4.4, 2.6, 0, 0, 7); x.stroke();
    }
    x.restore();
  }
  const label = DEMO ? T('Final seferi · tam sürümde') : ready ? (d.final ? T('FİNAL SEFERİ · AÇIK') : T('Final seferi · tıkla')) : T('Sözleşme {0}/{1}', d.chains, PACT_CHAINS);
  const glow = ready && d.final ? 0.7 + Math.sin(t * 4) * 0.3 : 1;
  x.save(); x.globalAlpha = glow;
  shadowText(x, label, r.x + 10 + PACT_CHAINS * 11 + 2, cy + 2.5, ready ? '#d9b8ff' : U.creamDim, uiFont(6), 'left');
  x.restore();
}

function drawRulers(x: CanvasRenderingContext2D, content: Content, d: Dynasty, p: Pointer, t: number) {
  let hovered: (NonNullable<Content['rulers']>)[number] | undefined;
  (content.rulers ?? []).forEach((r, i) => {
    const rect = rulerRect(i);
    const open = rulerOpen(d, r);
    const sel = d.pick === r.id;
    const hov = inRect(rect, p.hoverX, p.hoverY);
    if (hov) hovered = r;
    const lift = sel ? Math.sin(t * 3) * 0.8 - 1 : hoverAmt(`ruler:${i}`, hov && open) * -2;
    const img = portrait(r.look);
    const h = 36, w = (img.width / img.height) * h;
    const px = rect.x + rect.w / 2 - w / 2, py = rect.y + lift;
    if (sel) {
      x.fillStyle = 'rgba(242,200,75,0.25)';
      x.beginPath(); x.ellipse(rect.x + rect.w / 2, rect.y + 36, 13, 3.5, 0, 0, 7); x.fill();
    }
    if (open) {
      x.globalAlpha = sel || hov ? 1 : 0.72;
      x.drawImage(img, px, py, w, h);
      x.globalAlpha = 1;
    } else {
      // locked: an ink silhouette with a question mark
      x.save();
      x.filter = 'brightness(0)';
      x.globalAlpha = 0.45;
      x.drawImage(img, px, py, w, h);
      x.restore();
      shadowText(x, '?', rect.x + rect.w / 2, rect.y + 22, U.cream, uiFont(10, 800), 'center');
    }
    x.font = uiFont(6); x.textAlign = 'center';
    x.fillStyle = sel ? '#8e2b2b' : open ? INK_TEXT : 'rgba(42,29,31,0.45)';
    x.fillText(open ? r.name : '???', rect.x + rect.w / 2, rect.y + 42);
    if (sel) diamond(x, rect.x + rect.w / 2, rect.y - 3, 2.5, '#c42638');
  });
  return hovered;
}

function wrapShadow(x: CanvasRenderingContext2D, text: string, cx: number, y: number, maxW: number, lineH: number, color: string, size: number) {
  x.font = uiFont(size);
  const lines = breakLines(text, maxW, (s) => x.measureText(s).width);
  lines.forEach((l, i) => shadowText(x, l, cx, y + i * lineH, color, uiFont(size), 'center'));
}
