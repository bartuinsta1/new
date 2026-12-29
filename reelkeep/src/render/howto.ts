// Nasıl Oynanır: an illustrated book of illustrated pages for a first-time player (and the demo).
// Shown once before the first run, and any time from the title menu or with H.
// Every picture is drawn from the game's own sprites and portraits.

import { portrait } from './art';
import { font, sprite } from './draw';
import { H, inRect, W, type Rect } from './layout';
import { diamond, flourishTitle, panel, prompt, shadowText, slot, U } from './ui';
import { T, breakLines } from '../i18n/index';

type Ctx = CanvasRenderingContext2D;

interface Page {
  title: string;
  lines: string[];
  art: (x: Ctx, r: Rect, t: number) => void;
}

const BOOK: Rect = { x: 20, y: 14, w: W - 40, h: H - 28 };
const ART: Rect = { x: BOOK.x + 14, y: BOOK.y + 30, w: BOOK.w - 28, h: 120 };
export const HOWTO_PREV: Rect = { x: BOOK.x + 14, y: BOOK.y + BOOK.h - 24, w: 70, h: 16 };
export const HOWTO_NEXT: Rect = { x: BOOK.x + BOOK.w - 84, y: BOOK.y + BOOK.h - 24, w: 70, h: 16 };
export const HOWTO_CLOSE: Rect = { x: BOOK.x + BOOK.w - 18, y: BOOK.y + 4, w: 14, h: 14 };

const face = (x: Ctx, key: string, cx: number, cy: number, s: number, label?: string, color: string = U.cream) => {
  slot(x, { x: cx - s / 2 - 2, y: cy - s / 2 - 2, w: s + 4, h: s + 4 }, 0);
  x.save(); x.imageSmoothingEnabled = true;
  x.beginPath(); x.rect(cx - s / 2, cy - s / 2, s, s); x.clip();
  x.drawImage(portrait(key), cx - s * 0.85, cy - s * 0.78, s * 1.7, s * 1.95);
  x.restore();
  if (label) shadowText(x, label, cx, cy + s / 2 + 10, color, font(6.5), 'center');
};
const sym = (x: Ctx, key: string, cx: number, cy: number, s: number) => sprite(x, key, Math.round(cx - s / 2), Math.round(cy - s / 2), s, s);
const arrow = (x: Ctx, x1: number, y: number, x2: number, t: number) => {
  const k = (Math.sin(t * 4) + 1) * 1.5;
  x.strokeStyle = U.gold; x.fillStyle = U.gold; x.lineWidth = 2;
  x.beginPath(); x.moveTo(x1, y); x.lineTo(x2 - 4 + k, y); x.stroke();
  x.beginPath(); x.moveTo(x2 + k, y); x.lineTo(x2 - 6 + k, y - 4); x.lineTo(x2 - 6 + k, y + 4); x.closePath(); x.fill();
};
const label = (x: Ctx, text: string, cx: number, y: number, color: string = U.gold, size = 7.5) => shadowText(x, text, cx, y, color, font(size), 'center');
const keycap = (x: Ctx, k: string, cx: number, cy: number) => {
  x.font = font(7);
  const w = Math.max(14, x.measureText(k).width + 8);
  x.fillStyle = '#e8dcc0'; x.fillRect(cx - w / 2, cy - 7, w, 13);
  x.fillStyle = '#8a7a62'; x.fillRect(cx - w / 2, cy + 4, w, 2);
  x.fillStyle = '#2a1d1f'; x.textAlign = 'center'; x.fillText(k, cx, cy + 2.5); x.textAlign = 'left';
};

/** A small 6×5 reel with the chosen cells lit. */
function miniReel(x: Ctx, ox: number, oy: number, cell: number, lit: (i: number) => boolean, fill: (i: number) => string, t: number) {
  for (let i = 0; i < 30; i++) {
    const c = i % 6, r = Math.floor(i / 6);
    const px = ox + c * cell, py = oy + r * cell;
    const on = lit(i);
    slot(x, { x: px, y: py, w: cell - 2, h: cell - 2 }, on ? 0.6 + 0.4 * Math.sin(t * 5 + i) : 0, on ? U.gold : U.lineDim);
    x.save(); if (!on) x.globalAlpha = 0.55;
    sym(x, fill(i), px + (cell - 2) / 2, py + (cell - 2) / 2, cell - 6);
    x.restore();
  }
}

const FILL = ['sym.coin', 'sym.bow', 'sym.spear', 'sym.cross', 'sym.potion', 'sym.sword', 'sym.skull'];
const SHIELDS = new Set([1, 4, 8, 11, 15, 19, 22, 26, 28]);

const PAGES: Page[] = [
  {
    title: T('Kaleni Koru'),
    lines: [
      T('Gündüz çarkı çevirip asker toplarsın, onları kalenin bölgelerine dizersin.'),
      T('Gece düşmanlar soldaki yoldan gelir. Askerlerin kendi başına savaşır, sen fermanı okursun.'),
      T('Kapı düşerse düşman krala yürür. Kral düşerse sefer biter, zar varise geçer.'),
    ],
    art: (x, r, t) => {
      const cy = r.y + r.h / 2 - 6;
      const cols = [r.x + r.w * 0.17, r.x + r.w * 0.5, r.x + r.w * 0.83];
      label(x, T('☀ GÜNDÜZ'), cols[0]!, r.y + 12);
      miniReel(x, cols[0]! - 39, cy - 30, 13, (i) => SHIELDS.has(i), (i) => (SHIELDS.has(i) ? 'sym.shield' : FILL[i % FILL.length]!), t);
      arrow(x, cols[0]! + 46, cy, cols[1]! - 52, t);
      label(x, T('☾ GECE'), cols[1]!, r.y + 12);
      face(x, 'unit.shieldbearer', cols[1]! - 22, cy, 26);
      face(x, 'enemy.raider', cols[1]! + 22, cy, 26);
      label(x, 'vs', cols[1]!, cy + 3, U.redHi, 8);
      arrow(x, cols[1]! + 44, cy, cols[2]! - 30, t);
      label(x, T('♛ ŞAFAK'), cols[2]!, r.y + 12);
      sym(x, 'sym.coin', cols[2]! - 14, cy, 22);
      sym(x, 'sym.crown', cols[2]! + 14, cy, 22);
      label(x, T('altın, ödül, yeni gün'), cols[2]!, cy + 26, U.creamDim, 6.5);
    },
  },
  {
    title: T('Çark'),
    lines: [
      T('ÇEVİR (Boşluk) altın ister. Çarkta aynı asker sembolünden 8 veya daha fazla varsa o asker gelir.'),
      T('Ne kadar çok sembol, o kadar güçlü asker. Altın sembolleri para, kafatası lanet getirir.'),
      T('Kazanan semboller patlar, yerlerine yenileri düşer: tek çevirme zincirleme kazandırabilir.'),
    ],
    art: (x, r, t) => {
      const ox = r.x + r.w / 2 - 150, oy = r.y + 14;
      miniReel(x, ox, oy, 17, (i) => SHIELDS.has(i), (i) => (SHIELDS.has(i) ? 'sym.shield' : FILL[(i * 5) % FILL.length]!), t);
      label(x, T('9 kalkan!'), ox + 51, oy + 98);
      arrow(x, ox + 112, oy + 42, ox + 168, t);
      face(x, 'unit.shieldbearer', ox + 200, oy + 42, 40, T('Kalkanlı katıldı'), U.gold);
      sym(x, 'sym.coin', ox + 262, oy + 20, 18); label(x, T('para'), ox + 286, oy + 24, U.creamDim, 6.5);
      sym(x, 'sym.skull', ox + 262, oy + 48, 18); label(x, T('lanet'), ox + 288, oy + 52, U.redHi, 6.5);
      sym(x, 'sym.crown', ox + 262, oy + 76, 18); label(x, T('hazine'), ox + 290, oy + 80, U.gold, 6.5);
    },
  },
  {
    title: T('Bölgeler'),
    lines: [
      T('Bir askere tıkla, sonra bölgeye tıkla. Her asker kendi yerinde güçlüdür.'),
      T('KAPI yakın dövüşçüler içindir, SUR ve KULE okçular ve mancınıklar, AVLU şifacılar ve sancaklar.'),
      T('Yedekteki askerler savaşmaz. Seçili asker bilgisini sol altta görürsün.'),
    ],
    art: (x, r) => {
      const zones: [string, string, string][] = [[T('KAPI'), 'unit.shieldbearer', 'unit.knight'], [T('SUR'), 'unit.archer', 'unit.arbalest'], [T('KULE'), 'unit.catapult', 'unit.alchemist'], [T('AVLU'), 'unit.priest', 'unit.bannerman']];
      zones.forEach(([name, a, b], i) => {
        const cx = r.x + (r.w / 4) * (i + 0.5);
        panel(x, { x: cx - 52, y: r.y + 8, w: 104, h: r.h - 16 });
        label(x, name, cx, r.y + 26, U.gold, 8.5);
        face(x, a, cx - 22, r.y + 62, 32);
        face(x, b, cx + 22, r.y + 62, 32);
      });
    },
  },
  {
    title: T('Güçlen: Birleşme, Emdirme, Kaynaşma'),
    lines: [
      T('Aynı askerden üç tane: kendiliğinden birleşir, tek bir yıldızlı asker olur.'),
      T('EMDİR (E): bir askeri seç, E\'ye bas, sonra gücünü vereceği askere tıkla. İzini ya da seviyesini alırsın.'),
      T('KAYNAŞ: farklı türde iki asker yeni bir sınıf doğurur. Mızrakçı + Okçu = Kargıcı. Beşinci seviyede sınıf seçersin.'),
    ],
    art: (x, r, t) => {
      const y = r.y + 46;
      const a = r.x + 30;
      for (let i = 0; i < 3; i++) face(x, 'unit.archer', a + i * 30, y, 22);
      arrow(x, a + 80, y, a + 104, t);
      face(x, 'unit.archer', a + 128, y, 30, '★2', U.gold);
      const b = r.x + r.w / 2 + 10;
      face(x, 'unit.spearman', b, y, 28, T('Mızrakçı'));
      label(x, '+', b + 28, y + 4, U.gold, 10);
      face(x, 'unit.archer', b + 56, y, 28, T('Okçu'));
      arrow(x, b + 80, y, b + 108, t);
      face(x, 'unit.archer', b + 134, y, 34, T('✦ Kargıcı'), U.gold);
      keycap(x, 'E', b + 28, y + 52);
      label(x, T('Emdir'), b + 56, y + 55, U.creamDim, 6.5);
    },
  },
  {
    title: T('Gece'),
    lines: [
      T('Düşman sayısı ve türleri sol üstte yazar. Kapının canı ve kralın kalpleri en üstte.'),
      T('FERMAN (F) gecede bir kez okunur: herkesi iyileştirir, kızgın yağ döker ya da başka bir mucize. Gündüz F ile fermanı değiştirebilirsin.'),
      T('HIZ ile geceyi hızlandır. Bir düşmanın üstüne gel: neler yaptığını yazar.'),
    ],
    art: (x, r, t) => {
      const cy = r.y + 52;
      ['enemy.raider', 'enemy.wolf', 'enemy.shaman', 'enemy.brute'].forEach((k, i) => face(x, k, r.x + 34 + i * 34, cy, 26));
      arrow(x, r.x + 160, cy, r.x + 200, t);
      for (let i = 0; i < 5; i++) {
        x.fillStyle = i < 4 ? U.red : '#3a2a2a';
        x.beginPath(); x.arc(r.x + 222 + i * 12, cy - 12, 4.5, 0, 7); x.fill();
      }
      label(x, T('kralın kalpleri'), r.x + 246, cy + 6, U.creamDim, 6.5);
      sym(x, 'relic.book', r.x + r.w - 110, cy, 30);
      keycap(x, 'F', r.x + r.w - 110, cy + 28);
      label(x, T('Ferman'), r.x + r.w - 60, cy + 4, U.gold, 8);
    },
  },
  {
    title: T('Şans: Zar, Kumar, Dürtme'),
    lines: [
      T('KADER ZARI (Z): günde bir atış. Gelen yüz, bir sonraki çevirmede çarkın ortasına oturur.'),
      T('KUMAR (K): bir çevirmeden kazandığın altını katla ya da hepsini kaybet. Yazı tura, korkma.'),
      T('DÜRTME: bir sütun sana göz kırparsa ona tıkla, bir kez daha döner.'),
    ],
    art: (x, r, t) => {
      const cy = r.y + 52;
      sym(x, 'relic.die', r.x + 70, cy, 40); keycap(x, 'Z', r.x + 70, cy + 34);
      sym(x, 'sym.coin', r.x + r.w / 2 - 14, cy - 6, 26); sym(x, 'sym.coin', r.x + r.w / 2 + 14, cy + 4, 26);
      label(x, '×2 ?', r.x + r.w / 2, cy - 22, U.gold, 9);
      keycap(x, 'K', r.x + r.w / 2, cy + 34);
      for (let i = 0; i < 3; i++) slot(x, { x: r.x + r.w - 110 + i * 22, y: cy - 30, w: 20, h: 60 }, i === 1 ? 0.6 + 0.4 * Math.sin(t * 6) : 0, i === 1 ? U.gold : U.lineDim);
      label(x, T('tıkla'), r.x + r.w - 77, cy + 42, U.creamDim, 6.5);
    },
  },
  {
    title: T('Pazar, Kor ve Köy'),
    lines: [
      T('PAZAR: askerlerine eşya tak, çarka yeni sembol al, kötü sembolü sil, iyisini yaldızla.'),
      T('KOR: kıl payı kaçırınca ve kale düşürünce kazanırsın. Kor tezgâhında tüm orduya kalıcı güç alırsın.'),
      T('Köy büyüdükçe bina seçersin: DEMİRCİ tüm orduya güç verir, kilise iyileştirir. Evler vergi öder; yanarsa onar.'),
    ],
    art: (x, r) => {
      const cy = r.y + 50;
      ['item.whetstone', 'item.mail', 'item.boots'].forEach((k, i) => sym(x, k, r.x + 40 + i * 32, cy, 26));
      label(x, T('eşya'), r.x + 72, cy + 26, U.creamDim, 6.5);
      ['sym.sword', 'sym.cross', 'sym.horseshoe'].forEach((k, i) => sym(x, k, r.x + r.w / 2 - 32 + i * 32, cy, 26));
      label(x, T('binalar'), r.x + r.w / 2, cy + 26, U.creamDim, 6.5);
      sym(x, 'sym.fire', r.x + r.w - 72, cy, 30);
      label(x, T('Kor'), r.x + r.w - 72, cy + 26, U.gold, 7.5);
    },
  },
  {
    title: T('Sefer ve Çarkın Efendisi'),
    lines: [
      T('Bir sefer üç perdedir. Her perdede bir HÜCUM (sen düşman kalesine saldırırsın) ve bir KUŞATMA (perde başkanı) var.'),
      T('Kazandığın her sefer sözleşmenin bir zincirini kırar. Beş zincir kırılınca Çarkın Efendisine yürürsün.'),
      T('Efendi düşerse hikâye biter ve KÂBUS başlar. Kaybetsen bile şan kazanırsın: hazinede rölik ve altın açarsın.'),
    ],
    art: (x, r, t) => {
      const cy = r.y + 50;
      for (let i = 0; i < 5; i++) {
        const cx = r.x + 40 + i * 30;
        diamond(x, cx, cy, 9, i < 2 ? U.gold : U.slot, U.line, 1);
        sym(x, 'sym.chain', cx, cy, 12);
      }
      label(x, T('zincirler'), r.x + 100, cy + 26, U.creamDim, 6.5);
      arrow(x, r.x + 200, cy, r.x + 250, t);
      face(x, 'enemy.reel_lord', r.x + 290, cy, 44, T('Çarkın Efendisi'), U.redHi);
      arrow(x, r.x + 330, cy, r.x + 370, t);
      label(x, T('SON'), r.x + 398, cy - 4, U.gold, 10);
      label(x, T('sonra Kâbus'), r.x + 398, cy + 10, U.redHi, 6.5);
    },
  },
  {
    title: T('Taç El Değiştirir'),
    lines: [
      T('Kral ilk kez düşerken SON DİRENİŞ başlar: 8 saniye boyunca ordu öfkelenir. Seferde bir kez olur, Kâbusta olmaz.'),
      T('Kral gerçekten düşerse VASİYET bırakırsın: en iyi askerin, bir röliğin ya da dolu bir kese varise geçer.'),
      T('Varis, atasının düştüğü geceye ÖÇ GECESİ olarak girer: ordu +%25 saldırı, kazanırsan nadir rölik ve +5 şan.'),
    ],
    art: (x, r, t) => {
      const cy = r.y + 46;
      for (const [offset, color] of [[54, '#dc445766'], [198, '#b276313d'], [340, '#f7bf5366']] as const) {
        const cx = r.x + offset;
        const halo = x.createRadialGradient(cx, cy, 6, cx, cy, 40);
        halo.addColorStop(0, color); halo.addColorStop(1, '#ee943300');
        x.fillStyle = halo; x.fillRect(cx - 40, cy - 40, 80, 80);
      }
      const travel = (1 - Math.cos(t * 1.4)) / 2;
      sym(x, 'sym.crown', r.x + 84 + 226 * travel, cy - 26 - 6 * Math.sin(travel * Math.PI), 16);
      face(x, 'unit.king_berengar', r.x + 54, cy, 44, T('Son Direniş'), U.redHi);
      arrow(x, r.x + 92, cy, r.x + 130, t);
      face(x, 'unit.spearman', r.x + 160, cy, 26);
      sym(x, 'relic.phoenix_feather', r.x + 200, cy, 26);
      sym(x, 'sym.coin', r.x + 236, cy, 24);
      label(x, T('vasiyet'), r.x + 198, cy + 32, U.gold, 7.5);
      arrow(x, r.x + 262, cy, r.x + 300, t);
      face(x, 'unit.king_isolde', r.x + 340, cy, 44, T('varis'), U.gold);
      sym(x, 'relic.blood_vow', r.x + 392, cy, 26);
      label(x, T('öç'), r.x + 392, cy + 32, U.redHi, 7.5);
    },
  },
];

export class HowTo {
  open = false;
  page = 0;
  private t = 0;
  onClose: () => void = () => {};

  show(page = 0) { this.open = true; this.page = page; this.t = 0; }
  close() { if (!this.open) return; this.open = false; this.onClose(); }

  key(k: string): boolean {
    if (!this.open) return false;
    if (k === 'ArrowRight' || k === 'Enter' || k === ' ' || k === 'd' || k === 'D') this.next();
    else if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.page = Math.max(0, this.page - 1);
    else if (k === 'Escape' || k === 'h' || k === 'H') this.close();
    return true;
  }

  click(px: number, py: number): boolean {
    if (!this.open) return false;
    if (inRect(HOWTO_CLOSE, px, py)) this.close();
    else if (inRect(HOWTO_PREV, px, py)) this.page = Math.max(0, this.page - 1);
    else if (inRect(HOWTO_NEXT, px, py)) this.next();
    return true;
  }

  private next() {
    if (this.page >= PAGES.length - 1) this.close();
    else this.page++;
  }

  draw(x: Ctx, dt: number, hover: { x: number; y: number }) {
    if (!this.open) return;
    this.t += dt;
    x.save();
    x.fillStyle = 'rgba(8,5,10,0.78)';
    x.fillRect(0, 0, W, H);
    panel(x, BOOK);
    const p = PAGES[this.page]!;
    flourishTitle(x, p.title, W / 2, BOOK.y + 18, 11);
    shadowText(x, `${this.page + 1} / ${PAGES.length}`, BOOK.x + 14, BOOK.y + 16, U.mute, font(6.5));
    // close ×
    x.strokeStyle = inRect(HOWTO_CLOSE, hover.x, hover.y) ? U.gold : U.creamDim; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(HOWTO_CLOSE.x + 3, HOWTO_CLOSE.y + 3); x.lineTo(HOWTO_CLOSE.x + 11, HOWTO_CLOSE.y + 11);
    x.moveTo(HOWTO_CLOSE.x + 11, HOWTO_CLOSE.y + 3); x.lineTo(HOWTO_CLOSE.x + 3, HOWTO_CLOSE.y + 11); x.stroke();
    p.art(x, ART, this.t);
    // text: wrapped lines under the picture
    x.font = font(7);
    let y = ART.y + ART.h + 10;
    for (const line of p.lines) {
      diamond(x, BOOK.x + 22, y - 2.5, 2.2, U.red);
      for (const row of wrap(x, line, BOOK.w - 46)) {
        shadowText(x, row, BOOK.x + 30, y, U.cream, font(7));
        y += 9.5;
      }
      y += 2;
    }
    // page dots
    for (let i = 0; i < PAGES.length; i++) diamond(x, W / 2 - (PAGES.length - 1) * 5 + i * 10, BOOK.y + BOOK.h - 16, i === this.page ? 3 : 2, i === this.page ? U.gold : U.lineDim);
    if (this.page > 0) prompt(x, HOWTO_PREV, T('◀ Geri'), inRect(HOWTO_PREV, hover.x, hover.y), 'howto-prev');
    prompt(x, HOWTO_NEXT, this.page === PAGES.length - 1 ? T('Başla ▶') : T('İleri ▶'), inRect(HOWTO_NEXT, hover.x, hover.y), 'howto-next');
    x.restore();
  }
}

function wrap(x: Ctx, text: string, w: number): string[] {
  return breakLines(text, w, (s) => x.measureText(s).width);
}
