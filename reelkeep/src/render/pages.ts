import { ART } from './achievementArt';
// The title screen's extra pages: run history, seeded runs, credits, the
// chronicle (codex) and achievements. Each is an Overlay (see overlay.ts).

import type { Content } from '../core/types';
import type { Game } from '../core/game';
import { CUSTOM_DEFAULT, CUSTOM_LIMITS, DIFFICULTIES, dayKey, weekKey, type CustomRules } from '../core/dynasty';
import { enemyInfo } from '../core/describe';
import { shareText, type Codex, type RunRecord, type SeededBest } from '../app/meta';
import { ACHIEVEMENTS, type Achievements } from '../app/achievements';
import { T, lang } from '../i18n/index';
import { sprite } from './draw';
import { inRect, type Rect } from './layout';
import { CLOSE, PAGE, pageFrame, scrolledText, wrapLines, type Overlay } from './overlay';
import { brush, diamond, divider, hoverAmt, menuItem, panel, shadowText, slider, slot, U, uiFont } from './ui';

const INNER: Rect = { x: PAGE.x + 12, y: PAGE.y + 14, w: PAGE.w - 24, h: PAGE.h - 40 };

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  try { return d.toLocaleDateString(lang === 'tr' ? 'tr-TR' : lang, { day: 'numeric', month: 'short' }); } catch { return iso.slice(5, 10); }
}

abstract class Base implements Overlay {
  abstract readonly id: string;
  close = () => {};
  protected off = 0;
  protected maxOff = 0;
  abstract draw(x: CanvasRenderingContext2D, hx: number, hy: number, t: number): void;
  click(px: number, py: number) { if (inRect(CLOSE, px, py)) this.close(); }
  key(e: KeyboardEvent): boolean {
    if (e.key === 'Escape') { this.close(); return true; }
    if (e.key === 'ArrowDown') { this.scroll(2); return true; }
    if (e.key === 'ArrowUp') { this.scroll(-2); return true; }
    return false;
  }
  scroll(dy: number) { this.off = Math.max(0, Math.min(this.maxOff, this.off + dy * 10)); }
}

// ---------- run history ----------

export class HistoryPage extends Base {
  readonly id = 'history';
  private pick = 0;
  constructor(private runs: RunRecord[], private content: Content) { super(); }

  private rowRect(i: number): Rect { return { x: INNER.x, y: INNER.y + 8 + i * 15 - this.off, w: 196, h: 14 }; }

  draw(x: CanvasRenderingContext2D, hx: number, hy: number) {
    pageFrame(x, this.id, T('SEFER GEÇMİŞİ'), hx, hy);
    const c = this.content;
    if (!this.runs.length) {
      shadowText(x, T('Henüz biten bir sefer yok.'), PAGE.x + PAGE.w / 2, PAGE.y + PAGE.h / 2, U.creamDim, uiFont(9), 'center');
      return;
    }
    // left: the list
    this.maxOff = Math.max(0, this.runs.length * 15 - (INNER.h - 10));
    x.save(); x.beginPath(); x.rect(INNER.x - 4, INNER.y + 2, 206, INNER.h); x.clip();
    this.runs.forEach((r, i) => {
      const rr = this.rowRect(i);
      if (rr.y < INNER.y - 14 || rr.y > INNER.y + INNER.h) return;
      const hov = inRect(rr, hx, hy) && hy > INNER.y && hy < INNER.y + INNER.h;
      brush(x, rr, i === this.pick ? 1 : hoverAmt(`hist:${i}`, hov) * 0.7, i === this.pick ? U.red : U.redDark);
      const ruler = c.rulers?.find((q) => q.id === r.ruler)?.name ?? r.ruler;
      shadowText(x, fmtDate(r.at), rr.x + 6, rr.y + 10, U.mute, uiFont(6));
      shadowText(x, ruler, rr.x + 38, rr.y + 10, i === this.pick || hov ? U.cream : U.creamDim, uiFont(7), 'left', 70);
      const res = r.lordSlain ? T('Efendi düştü') : r.won ? T('Zafer') : T('{0}. gece', r.night);
      shadowText(x, res, rr.x + rr.w - 6, rr.y + 10, r.won ? U.gold : U.creamDim, uiFont(7), 'right');
      if (r.seeded) diamond(x, rr.x + 112, rr.y + 7, 2, U.teal);
    });
    x.restore();
    // right: the selected run
    const r = this.runs[this.pick];
    if (r) runCard(x, c, r, { x: INNER.x + 214, y: INNER.y + 2, w: INNER.w - 214, h: INNER.h });
  }

  click(px: number, py: number) {
    if (inRect(CLOSE, px, py)) return this.close();
    if (py < INNER.y || py > INNER.y + INNER.h) return;
    const i = this.runs.findIndex((_, k) => inRect(this.rowRect(k), px, py));
    if (i >= 0) this.pick = i;
  }

  key(e: KeyboardEvent): boolean {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      this.pick = Math.max(0, Math.min(this.runs.length - 1, this.pick + (e.key === 'ArrowDown' ? 1 : -1)));
      const y = this.pick * 15;
      if (y - this.off > INNER.h - 24) this.off = y - INNER.h + 24;
      if (y < this.off) this.off = y;
      return true;
    }
    return super.key(e);
  }
}

/** One run's summary card (history page and the end screen use the same facts). */
export function runCard(x: CanvasRenderingContext2D, c: Content, r: RunRecord, R: Rect) {
  panel(x, R);
  const ruler = c.rulers?.find((q) => q.id === r.ruler);
  const cx = R.x + R.w / 2;
  shadowText(x, ruler ? `${ruler.name}, ${ruler.title}` : r.ruler, cx, R.y + 18, U.cream, uiFont(9, 800), 'center', R.w - 16);
  const diff = DIFFICULTIES[r.difficulty as keyof typeof DIFFICULTIES]?.name ?? r.difficulty;
  const tags = [diff + (r.ladder ? T(' · {0}. basamak', r.ladder) : ''), r.custom ? T('Özel Sefer') : r.seeded ? (r.seeded.startsWith('d:') ? T('Günün Seferi') : T('Haftanın Seferi')) : '', fmtDate(r.at)].filter(Boolean).join(' · ');
  shadowText(x, tags, cx, R.y + 29, U.mute, uiFont(6), 'center', R.w - 16);
  const result = r.lordSlain ? T('Çarkın Efendisi düştü!') : r.won ? (r.endless ? T('Zafer · sonsuz modda {0} gece', r.endless) : T('Zafer')) : T('{0}. gecede düştü (/{1})', r.night, r.total);
  shadowText(x, result, cx, R.y + 42, r.won ? U.gold : U.redHi, uiFont(9), 'center', R.w - 16);
  shadowText(x, T('{0} düşman · {1} çevirme · {2} birleşme', r.kills, r.spins, r.merges), cx, R.y + 53, U.creamDim, uiFont(7), 'center', R.w - 16);
  divider(x, R.x + 12, R.x + R.w - 12, R.y + 59);
  let y = R.y + 70;
  if (r.top) {
    const u = c.units.find((q) => q.id === r.top!.def);
    shadowText(x, T('En çok hasar'), R.x + 12, y, U.gold, uiFont(7));
    if (u) sprite(x, u.sprite, R.x + 12, y + 3, 16, 16);
    shadowText(x, T('{0} · {1} hasar', u?.name ?? r.top.def, r.top.dmg), R.x + 32, y + 14, U.cream, uiFont(7), 'left', R.w - 44);
    y += 26;
  }
  shadowText(x, T('Son ordu'), R.x + 12, y, U.gold, uiFont(7));
  r.army.forEach((a, i) => {
    const u = c.units.find((q) => q.id === a.def);
    const px = R.x + 12 + i * 22;
    if (px + 20 > R.x + R.w) return;
    slot(x, { x: px, y: y + 3, w: 20, h: 20 }, 0);
    if (u) sprite(x, u.sprite, px + 2, y + 5, 16, 16);
    shadowText(x, '★'.repeat(Math.min(3, a.tier)), px + 10, y + 30, U.gold, uiFont(5), 'center');
  });
  if (!r.army.length) shadowText(x, '—', R.x + 60, y, U.mute, uiFont(7));
  y += 38;
  shadowText(x, T('Röliker ({0})', r.relics.length), R.x + 12, y, U.gold, uiFont(7));
  r.relics.forEach((id, i) => {
    const d = c.relics.find((q) => q.id === id);
    const col = i % 12, row = Math.floor(i / 12);
    if (d) sprite(x, d.sprite, R.x + 12 + col * 15, y + 3 + row * 15, 13, 13);
  });
  if (r.score !== undefined) shadowText(x, T('SKOR {0}', r.score.toLocaleString(lang)), R.x + 10, R.y + R.h - 8, U.gold, uiFont(7));
  shadowText(x, T('Seed {0}', r.seed), R.x + R.w - 10, R.y + R.h - 8, U.mute, uiFont(5), 'right');
}

// ---------- shared seeded runs ----------

export class SeededPage extends Base {
  readonly id = 'seeded';
  constructor(private best: Record<string, SeededBest>, private content: Content, private now: Date, private rulerOf: (kind: 'daily' | 'weekly') => string, private start: (kind: 'daily' | 'weekly') => void) { super(); }

  private copied = '';
  private card(i: number): Rect { return { x: PAGE.x + 22 + i * ((PAGE.w - 54) / 2 + 10), y: PAGE.y + 34, w: (PAGE.w - 54) / 2, h: 184 }; }
  private btn(i: number): Rect { const r = this.card(i); return { x: r.x + 20, y: r.y + r.h - 25, w: r.w - 40, h: 17 }; }
  private share(i: number): Rect { const r = this.card(i); return { x: r.x + r.w - 66, y: r.y + 60, w: 56, h: 11 }; }
  private key_(i: number) { return i === 0 ? `d:${dayKey(this.now)}` : `w:${weekKey(this.now)}`; }

  draw(x: CanvasRenderingContext2D, hx: number, hy: number) {
    pageFrame(x, this.id, T('SEFERLER'), hx, hy);
    shadowText(x, T('Herkes aynı çarkla, aynı gecelerle oynar. Hanedan güçlendirmeleri sayılmaz.'), PAGE.x + PAGE.w / 2, PAGE.y + 24, U.creamDim, uiFont(7), 'center', PAGE.w - 30);
    (['daily', 'weekly'] as const).forEach((kind, i) => {
      const r = this.card(i);
      const key = this.key_(i);
      const b = this.best[key];
      const cx = r.x + r.w / 2;
      panel(x, r, {
        fill: i ? '#201a36' : '#301d20', titleColor: i ? '#c9beff' : U.gold,
        title: kind === 'daily' ? T('GÜNÜN SEFERİ') : T('HAFTANIN SEFERİ'), font: (s) => uiFont(s) });
      // A solar disk and a crescent in the margins of the two almanacs.
      x.save();
      x.translate(r.x + 16, r.y + 34);
      x.fillStyle = i ? '#d8cfff' : U.gold;
      x.beginPath(); x.arc(0, 0, 6, 0, 7); x.fill();
      if (i) {
        x.fillStyle = '#201a36';
        x.beginPath(); x.arc(3, -2, 5, 0, 7); x.fill();
      } else {
        for (let j = 0; j < 8; j++) { x.rotate(Math.PI / 4); x.fillRect(-.7, 7, 1.4, 3); }
      }
      x.restore();
      const left = kind === 'daily' ? hoursLeftDay(this.now) : hoursLeftWeek(this.now);
      shadowText(x, `${key.slice(2)} · ${T('Yenilenmesine {0} saat', left)}`, cx, r.y + 19, U.mute, uiFont(6), 'center');
      const ruler = this.content.rulers?.find((q) => q.id === this.rulerOf(kind));
      shadowText(x, T('Hükümdar: {0}', ruler?.name ?? '—'), cx, r.y + 34, U.cream, uiFont(8), 'center', r.w - 56);
      shadowText(x, kind === 'daily' ? T('Zorluk: Normal') : T('Zorluk: Zor'), cx, r.y + 45, U.creamDim, uiFont(7), 'center');
      divider(x, r.x + 14, r.x + r.w - 14, r.y + 53);
      const table = b?.scores ?? [];
      if (b) {
        shadowText(x, `${b.won ? T('En iyi: Zafer!') : T('En iyi: {0}. gece', b.night)} · ${T('{0} deneme', b.plays)}`, r.x + 12, r.y + 69, b.won ? U.gold : U.cream, uiFont(7), 'left', r.w - 84);
        if (table.length) menuItem(x, this.share(i), this.copied === key ? T('Kopyalandı') : T('Paylaş'), { hovered: inRect(this.share(i), hx, hy), key: `share:${kind}`, size: 6.5, align: 'center' });
      }
      // the table: five best tries, empty places waiting
      for (let k = 0; k < 5; k++) {
        const y = r.y + 85 + k * 13, e = table[k];
        x.fillStyle = k % 2 ? 'rgba(255,240,210,0.02)' : 'rgba(255,240,210,0.05)'; x.fillRect(r.x + 10, y - 9, r.w - 20, 13);
        shadowText(x, `${k + 1}`, r.x + 16, y, k === 0 && e ? U.gold : U.mute, uiFont(7));
        if (!e) { shadowText(x, '—', r.x + 34, y, U.mute, uiFont(7)); continue; }
        shadowText(x, e.score.toLocaleString(lang), r.x + 34, y, k === 0 ? U.gold : U.cream, uiFont(8));
        shadowText(x, e.won ? T('Zafer') : T('{0}. gece', e.night), r.x + 96, y, e.won ? U.gold : U.creamDim, uiFont(7));
        shadowText(x, fmtDate(e.at), r.x + r.w - 14, y, U.mute, uiFont(6), 'right');
      }
      menuItem(x, this.btn(i), b ? T('Yeniden Dene') : T('Başla'), { hovered: inRect(this.btn(i), hx, hy), key: `seed:${kind}`, size: 9, align: 'center', accent: !b });
    });
  }

  click(px: number, py: number) {
    if (inRect(CLOSE, px, py)) return this.close();
    if (inRect(this.btn(0), px, py)) { this.close(); return this.start('daily'); }
    if (inRect(this.btn(1), px, py)) { this.close(); return this.start('weekly'); }
    for (const i of [0, 1]) {
      const key = this.key_(i), top = this.best[key]?.scores?.[0];
      if (top && inRect(this.share(i), px, py)) { copyText(shareText(key, top, this.content.nights.length)); this.copied = key; }
    }
  }
}

/** Put text on the clipboard; quietly does nothing where that is not allowed. */
export function copyText(text: string) {
  try { navigator.clipboard?.writeText(text).catch(() => {}); } catch { /* no clipboard here */ }
}

// ---------- Özel Sefer: the player's own rules ----------

const CUSTOM_KEYS = Object.keys(CUSTOM_LIMITS) as (keyof CustomRules)[];
const CS_X = PAGE.x + 190, CS_W = 130;

export class CustomPage extends Base {
  readonly id = 'custom';
  constructor(private rules: CustomRules, private onChange: (r: CustomRules) => void, private start: (r: CustomRules) => void) { super(); }
  private row(i: number): Rect { return { x: PAGE.x + 30, y: PAGE.y + 58 + i * 25, w: PAGE.w - 60, h: 20 }; }
  private go: Rect = { x: PAGE.x + PAGE.w / 2 - 80, y: PAGE.y + PAGE.h - 48, w: 160, h: 18 };
  private reset: Rect = { x: PAGE.x + 12, y: CLOSE.y, w: 84, h: 15 };

  private label(k: keyof CustomRules): string {
    return { enemyHp: T('Düşman canı'), enemyAtk: T('Düşman saldırısı'), gold: T('Başlangıç altını'), king: T('Kralın canı'), relics: T('Başlangıç rölikleri') }[k];
  }
  private value(k: keyof CustomRules): string {
    const v = this.rules[k];
    if (k === 'enemyHp' || k === 'enemyAtk') return `×${v}`;
    return k === 'relics' ? `${v}` : v > 0 ? `+${v}` : `${v}`;
  }
  draw(x: CanvasRenderingContext2D, hx: number, hy: number) {
    pageFrame(x, this.id, T('ÖZEL SEFER'), hx, hy);
    const cx = PAGE.x + PAGE.w / 2;
    shadowText(x, T('Kendi kurallarınla oyna: istersen kolay bir gezinti, istersen imkânsız bir kuşatma.'), cx, PAGE.y + 28, U.cream, uiFont(8), 'center', PAGE.w - 30);
    shadowText(x, T('Özel seferde şan, başarım ve vasiyet kazanılmaz.'), cx, PAGE.y + 41, U.creamDim, uiFont(7), 'center');
    CUSTOM_KEYS.forEach((k, i) => {
      const r = this.row(i), hov = inRect(r, hx, hy), l = CUSTOM_LIMITS[k];
      const changed = this.rules[k] !== CUSTOM_DEFAULT[k];
      x.fillStyle = changed ? '#e9b9491c' : '#ffffff09';
      x.fillRect(r.x, r.y, r.w, r.h);
      x.fillStyle = changed ? U.gold : U.line;
      x.fillRect(r.x, r.y + 2, 2, r.h - 4);
      const baseline = CS_X + CS_W * (CUSTOM_DEFAULT[k] - l.min) / (l.max - l.min);
      x.fillRect(baseline, r.y + 2, 1, 4);
      brush(x, r, hoverAmt(`cus:${k}`, hov) * 0.6, U.redDark);
      shadowText(x, this.label(k), r.x + 10, r.y + 13, hov ? U.cream : U.creamDim, uiFont(9));
      slider(x, CS_X, r.y + 10, CS_W, (this.rules[k] - l.min) / (l.max - l.min));
      shadowText(x, this.value(k), CS_X + CS_W + 16, r.y + 13, this.rules[k] === CUSTOM_DEFAULT[k] ? U.mute : U.gold, uiFont(9));
    });
    menuItem(x, this.go, T('Sefere Çık'), { hovered: inRect(this.go, hx, hy), key: 'cus:go', size: 10, align: 'center', accent: true });
    menuItem(x, this.reset, T('Sıfırla'), { hovered: inRect(this.reset, hx, hy), key: 'cus:reset', size: 7, align: 'center' });
  }
  click(px: number, py: number) {
    if (inRect(CLOSE, px, py)) return this.close();
    if (inRect(this.go, px, py)) { this.close(); return this.start(this.rules); }
    if (inRect(this.reset, px, py)) { this.rules = { ...CUSTOM_DEFAULT }; return this.onChange(this.rules); }
    const i = CUSTOM_KEYS.findIndex((_, k) => inRect(this.row(k), px, py));
    if (i < 0) return;
    const k = CUSTOM_KEYS[i]!, l = CUSTOM_LIMITS[k];
    // on the bar: jump there; on the label: one step up, wrapping round (works with a gamepad)
    const v = px >= CS_X - 6 && px <= CS_X + CS_W + 6
      ? l.min + Math.round(((Math.max(0, Math.min(1, (px - CS_X) / CS_W))) * (l.max - l.min)) / l.step) * l.step
      : this.rules[k] + l.step > l.max ? l.min : this.rules[k] + l.step;
    this.rules = { ...this.rules, [k]: v };
    this.onChange(this.rules);
  }
}

function hoursLeftDay(now: Date): number {
  return Math.max(1, Math.ceil((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime()) / 36e5));
}
function hoursLeftWeek(now: Date): number {
  const day = now.getUTCDay() || 7;
  return Math.max(1, Math.ceil((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 8 - day) - now.getTime()) / 36e5));
}

// ---------- credits ----------

export function creditLines(): { text: string; color?: string; size?: number; center?: boolean }[] {
  const H1 = (t: string) => ({ text: t, color: U.gold, size: 9, center: true });
  const P = (t: string) => ({ text: t, center: true });
  const S = { text: '', center: true };
  return [
    { text: 'REELKEEP', color: U.cream, size: 12, center: true },
    P(T('Kader Kalesi')),
    S,
    H1(T('Oyun, tasarım ve yapım')),
    P(T('Reelkeep ekibi')),
    S,
    H1(T('Yapay zekâ ile üretilen içerik')),
    P(T('Bu oyunun kodu, metinleri ve bazı görselleri yapay zekâ araçlarının yardımıyla')),
    P(T('yazıldı ve üretildi; hepsi insan tarafından yönlendirildi, seçildi ve düzenlendi.')),
    P(T('Fragmandaki anlatıcı sesi ElevenLabs ile üretilmiştir.')),
    P(T('Oyun sırasında yapay zekâ ile canlı içerik üretilmez.')),
    S,
    H1(T('Yazı tipi')),
    P(T('Grenze: Omnibus-Type, SIL Open Font License 1.1')),
    P(T('@fontsource/grenze paketiyle (MIT)')),
    P('Vollkorn (Русский): Friedrich Althausen, SIL Open Font License 1.1'),
    S,
    H1(T('Açık kaynak kütüphaneler')),
    P('three.js: MIT License, © 2010–2026 three.js authors'),
    P('postprocessing: Zlib License, © 2015 Raoul van Rüschen'),
    P('Rapier (@dimforge/rapier3d-compat): Apache License 2.0, © Dimforge'),
    P('Vite, Vitest, TypeScript: MIT / Apache 2.0'),
    P(T('Masaüstü sürüm: Electron (MIT), steamworks.js (MIT)')),
    S,
    H1(T('Ses')),
    P(T('Sentez ses efektleri ve ambiyans: oyunun içinde WebAudio ile üretilir.')),
    P(T('Kayıtlı efektler ve müzik: Reelkeep için hazırlandı.')),
    S,
    H1(T('Teşekkürler')),
    P(T('Oynayan, hata bildiren ve çarkı bir kez daha çeviren herkese.')),
    S,
    P(T('Tam lisans metinleri oyun klasöründeki LICENSES.txt dosyasındadır.')),
  ];
}

export class CreditsPage extends Base {
  readonly id = 'credits';
  private auto = 0;
  draw(x: CanvasRenderingContext2D, hx: number, hy: number, t: number) {
    pageFrame(x, this.id, T('JENERİK'), hx, hy);
    if (!this.auto) this.auto = t;
    const lines = creditLines();
    const r = { x: INNER.x, y: INNER.y + 4, w: INNER.w, h: INNER.h - 4 };
    const total = scrolledText(x, lines, r, this.off, 11);
    this.maxOff = Math.max(0, total - r.h + 10);
    // slow roll once it has been open a moment, until the reader scrolls
    if (t - this.auto > 2 && this.off < this.maxOff && this.auto > 0) this.off = Math.min(this.maxOff, (t - this.auto - 2) * 9);
  }
  scroll(dy: number) { this.auto = -1; super.scroll(dy); }
  key(e: KeyboardEvent) { if (e.key.startsWith('Arrow')) this.auto = -1; return super.key(e); }
}

// ---------- chronicle (codex) ----------

type Tab = 'units' | 'enemies' | 'relics' | 'classes';
const TABS: Tab[] = ['units', 'enemies', 'relics', 'classes'];

export class ChroniclePage extends Base {
  readonly id = 'chronicle';
  private tab: Tab = 'units';
  private hover = -1;
  private pinned = -1;
  constructor(private codex: Codex, private content: Content, private game: () => Game) { super(); }

  private tabRect(i: number): Rect { return { x: INNER.x + i * 84, y: INNER.y + 2, w: 80, h: 14 }; }
  private cell(i: number): Rect { return { x: INNER.x + 2 + (i % 10) * 22, y: INNER.y + 24 + Math.floor(i / 10) * 22, w: 20, h: 20 }; }

  private items(): { id: string; name: string; sprite?: string; seen: boolean; lines: () => string[] }[] {
    const c = this.content, k = this.codex;
    if (this.tab === 'units') return c.units.map((u) => ({ id: u.id, name: u.name, sprite: u.sprite, seen: k.units.includes(u.id), lines: () => unitLines(c, u.id) }));
    if (this.tab === 'enemies') return c.enemies.map((e) => ({ id: e.id, name: e.name, sprite: e.sprite, seen: k.enemies.includes(e.id), lines: () => { try { return enemyInfo(this.game(), e.id).lines; } catch { return []; } } }));
    if (this.tab === 'relics') return c.relics.map((r) => ({ id: r.id, name: r.name, sprite: r.sprite, seen: k.relics.includes(r.id), lines: () => [r.desc] }));
    const cls = [...(c.classes ?? []).map((q) => ({ ...q, kind: T('Sınıf') })), ...(c.combos ?? []).map((q) => ({ ...q, kind: T('Kombinasyon') }))];
    return cls.map((q) => ({ id: q.id, name: q.name, seen: k.classes.includes(q.id), lines: () => [`${q.kind} · ${q.tag}`, q.desc] }));
  }

  draw(x: CanvasRenderingContext2D, hx: number, hy: number) {
    pageFrame(x, this.id, T('KRONİK'), hx, hy);
    const names: Record<Tab, string> = { units: T('Birimler'), enemies: T('Düşmanlar'), relics: T('Röliker'), classes: T('Sınıflar') };
    const all = this.items();
    TABS.forEach((t, i) => {
      const r = this.tabRect(i);
      const list = t === this.tab ? all : this.itemsFor(t);
      const seen = list.filter((q) => q.seen).length;
      menuItem(x, r, `${names[t]} ${seen}/${list.length}`, { hovered: inRect(r, hx, hy), key: `chr:${t}`, size: 7, align: 'center', accent: t === this.tab });
    });
    this.hover = all.findIndex((_, i) => inRect(this.cell(i), hx, hy));
    all.forEach((q, i) => {
      const r = this.cell(i);
      slot(x, r, i === this.pinned ? 1 : i === this.hover ? 0.6 : 0);
      if (!q.seen) { shadowText(x, '?', r.x + r.w / 2, r.y + 14, '#3a3348', uiFont(9), 'center'); return; }
      if (q.sprite) sprite(x, q.sprite, r.x + 2, r.y + 2, 16, 16);
      else shadowText(x, q.name.slice(0, 2), r.x + r.w / 2, r.y + 13, U.gold, uiFont(7), 'center');
    });
    // the detail panel on the right
    const pick = this.hover >= 0 ? this.hover : this.pinned;
    const P: Rect = { x: INNER.x + 228, y: INNER.y + 22, w: INNER.w - 228, h: INNER.h - 24 };
    panel(x, P);
    const q = all[pick];
    if (!q) {
      shadowText(x, T('Bir kareye gel ya da tıkla.'), P.x + P.w / 2, P.y + P.h / 2, U.mute, uiFont(7), 'center', P.w - 12);
      return;
    }
    if (!q.seen) {
      shadowText(x, '???', P.x + P.w / 2, P.y + 22, U.creamDim, uiFont(10, 800), 'center');
      shadowText(x, T('Henüz karşılaşılmadı.'), P.x + P.w / 2, P.y + 38, U.mute, uiFont(7), 'center');
      return;
    }
    if (q.sprite) sprite(x, q.sprite, P.x + P.w / 2 - 16, P.y + 10, 32, 32);
    shadowText(x, q.name, P.x + P.w / 2, P.y + (q.sprite ? 56 : 22), U.gold, uiFont(9, 800), 'center', P.w - 12);
    x.font = uiFont(7);
    let y = P.y + (q.sprite ? 70 : 36);
    for (const l of q.lines()) for (const w of wrapLines(x, l, P.w - 20)) { if (y < P.y + P.h - 6) shadowText(x, w, P.x + 10, y, U.cream, uiFont(7)); y += 10; }
  }

  private itemsFor(t: Tab) { const old = this.tab; this.tab = t; const r = this.items(); this.tab = old; return r; }

  click(px: number, py: number) {
    if (inRect(CLOSE, px, py)) return this.close();
    const ti = TABS.findIndex((_, i) => inRect(this.tabRect(i), px, py));
    if (ti >= 0) { this.tab = TABS[ti]!; this.pinned = -1; return; }
    const i = this.items().findIndex((_, k) => inRect(this.cell(k), px, py));
    if (i >= 0) this.pinned = i;
  }

  key(e: KeyboardEvent): boolean {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const i = TABS.indexOf(this.tab);
      this.tab = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]!;
      this.pinned = -1;
      return true;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const n = this.items().length;
      this.pinned = Math.max(0, Math.min(n - 1, this.pinned + (e.key === 'ArrowDown' ? 10 : -10)));
      return true;
    }
    return super.key(e);
  }
}

function unitLines(c: Content, id: string): string[] {
  const u = c.units.find((q) => q.id === id);
  if (!u) return [];
  const roles: Record<string, string> = { melee: T('Yakın dövüş'), ranged: T('Menzilli'), healer: T('Şifacı'), splash: T('Alan hasarı'), support: T('Destek') };
  const out = [`${roles[u.role] ?? u.role}${u.hero ? T(' · kahraman') : ''}`, T('Can {0} · saldırı {1}', u.hp, u.atk)];
  if (u.quirk) out.push(u.quirk);
  return out;
}

// ---------- achievements ----------

export class AchievementsPage extends Base {
  readonly id = 'achievements';
  constructor(private ach: Achievements) { super(); }
  private cell(i: number): Rect { return { x: INNER.x + (i % 2) * (INNER.w / 2 + 2), y: INNER.y + 16 + Math.floor(i / 2) * 22 - this.off, w: INNER.w / 2 - 4, h: 20 }; }
  draw(x: CanvasRenderingContext2D, hx: number, hy: number) {
    pageFrame(x, this.id, T('BAŞARIMLAR'), hx, hy);
    const got = this.ach.store.got;
    shadowText(x, T('{0}/{1} açıldı · toplam {2} düşman', got.length, ACHIEVEMENTS.length, this.ach.store.kills), PAGE.x + PAGE.w / 2, INNER.y + 8, U.creamDim, uiFont(7), 'center');
    this.maxOff = Math.max(0, Math.ceil(ACHIEVEMENTS.length / 2) * 22 - (INNER.h - 22));
    x.save(); x.beginPath(); x.rect(INNER.x - 2, INNER.y + 12, INNER.w + 4, INNER.h - 10); x.clip();
    ACHIEVEMENTS.forEach((a, i) => {
      const r = this.cell(i);
      const on = got.includes(a.id);
      x.fillStyle = on ? 'rgba(110,16,32,0.55)' : 'rgba(15,11,17,0.7)';
      x.fillRect(r.x, r.y, r.w, r.h);
      x.strokeStyle = on ? U.gold : U.lineDim; x.lineWidth = 1; x.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      const secret = a.hidden && !on;
      const art = ART[a.id];
      if (!art || secret) diamond(x, r.x + 9, r.y + 10, 4, '#3a3348', U.ink, 1);
      else if (r.y + r.h >= INNER.y && r.y <= INNER.y + INNER.h) {
        x.save();
        if (!on) x.globalAlpha *= .52;
        sprite(x, art[0], r.x + 1, r.y + 2, 16, 16);
        x.restore();
      }
      shadowText(x, secret ? T('Gizli başarım') : a.name, r.x + 18, r.y + 8.5, on ? U.cream : U.creamDim, uiFont(7), 'left', r.w - 22);
      shadowText(x, secret ? '???' : a.desc, r.x + 18, r.y + 17, on ? U.creamDim : U.mute, uiFont(6), 'left', r.w - 22);
    });
    x.restore();
  }
}

/** Small top-centre banner for a fresh unlock (fades after 4 s). */
export function drawAchievementToast(x: CanvasRenderingContext2D, ach: Achievements, now: number) {
  const t = ach.toast;
  if (!t) return;
  const age = now - t.at;
  if (age > 4.2) { ach.toast = null; return; }
  const a = Math.min(1, age / 0.25, (4.2 - age) / 0.4);
  const w = 190, r = { x: 480 / 2 - w / 2, y: 4 - (1 - a) * 20, w, h: 24 };
  x.save(); x.globalAlpha = a;
  panel(x, r, { fill: 'rgba(30,14,20,0.96)' });
  sprite(x, ART[t.def.id]?.[0] ?? 'sym.crown', r.x + 4, r.y + 2, 20, 20);
  shadowText(x, T('Başarım: {0}', t.def.name), r.x + 26, r.y + 11, U.gold, uiFont(7), 'left', w - 32);
  shadowText(x, t.def.desc, r.x + 26, r.y + 19.5, U.creamDim, uiFont(6), 'left', w - 32);
  x.restore();
}
