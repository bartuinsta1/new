// Opening teaser: four ink-and-gold story cards while the world loads, then the
// title. Any click or key skips it.

import { sprite } from './draw';
import { glyph } from './glyphs';
import { H, W } from './layout';
import { blotches, dots, shadowText, U, uiFont } from './ui';
import { T } from '../i18n/index';

export interface Card { text: string[]; motif: 'die' | 'skull' | 'crown' | 'heir' | 'chain' | 'wheel' | 'house' }

const CARDS: Card[] = [
  { motif: 'house', text: [T('Kale yanarken kurucu kral'), T('çarkın önünde diz çöktü.')] },
  { motif: 'wheel', text: [T('Çarkın Efendisi bir pazarlık sundu:'), T('"Krallığın yaşasın. Taç bundan böyle zarla geçsin."')] },
  { motif: 'die', text: [T('Kral mühürledi. O günden beri Kader Kalesi\'nde taç'), T('kılıçla değil, zarla devredilir.')] },
  { motif: 'skull', text: [T('Ve borç her gece tahsil edilir:'), T('sınırın ötesinden yağmacılar gelir.')] },
  { motif: 'crown', text: [T('Kral zarını atar, kaderin çarkını çevirir'), T('ve bir gün mutlaka düşer.')] },
  { motif: 'heir', text: [T('Ama zar düşmez. Varisten varise geçer,'), T('ta ki biri pazarlığın beş zincirini kırana dek.')] },
];
const CARD = 3.2; // seconds per card
const FADE = 0.5;

/** The pact's story: one card for each chain a won run breaks (1..5). */
export const CHAIN_CARDS: Card[] = [
  { motif: 'chain', text: [T('Birinci zincir kırıldı.'), T('Çark bir an sustu, sonra yine döndü.')] },
  { motif: 'chain', text: [T('İkinci zincir.'), T('Kurucu kralın mührünün altında bir imza daha var.')] },
  { motif: 'chain', text: [T('Üçüncü zincir.'), T('Yağmacılar, veba, kara şövalye: hepsi aynı elin sınavı.')] },
  { motif: 'chain', text: [T('Dördüncü zincir.'), T('Çarkın içinden bir ses: "Borcunu ödemeye mi geliyorsun?"')] },
  { motif: 'wheel', text: [T('Beşinci zincir de kırıldı.'), T('Çarkın Efendisine giden yol açık.')] },
];

export class Intro {
  t = 0;
  done = false;
  private cards: Card[];
  /** story mode: a click turns the page instead of closing the book */
  private story: boolean;

  constructor(cards?: Card[]) {
    this.cards = cards ?? CARDS;
    this.story = !!cards;
  }

  get length() { return this.cards.length * CARD + 0.6; }

  update(dt: number) {
    this.t += dt;
    if (this.t >= this.length) this.done = true;
  }

  skip() {
    if (!this.story) return void (this.done = true);
    const i = Math.floor(this.t / CARD);
    if (i >= this.cards.length - 1) this.done = true;
    else this.t = (i + 1) * CARD;
  }

  draw(x: CanvasRenderingContext2D) {
    x.fillStyle = '#0b080c'; x.fillRect(0, 0, W, H);
    blotches(x, W, H, 5, 'rgba(120,16,30,0.18)');
    const CARDS = this.cards;
    const i = Math.min(CARDS.length - 1, Math.floor(this.t / CARD));
    const u = this.t - i * CARD;
    const a = Math.max(0, Math.min(1, u / FADE, (CARD - u) / FADE + (i === CARDS.length - 1 ? 1 : 0)));
    const end = Math.max(0, (this.t - CARDS.length * CARD) / 0.6);
    const c = CARDS[i]!;
    x.save();
    x.globalAlpha = a * (1 - end);
    const cy = 104 - (1 - a) * 6;
    // motif
    x.save();
    x.translate(W / 2, cy - 28);
    if (c.motif === 'die') { x.rotate(Math.sin(this.t * 2) * 0.25 + u * 0.6); glyph(x, 'die', 0, 0, 34, U.cream); }
    else if (c.motif === 'skull') { const k = 1 + Math.sin(u * 3) * 0.04; x.scale(k, k); sprite(x, 'sym.skull', -17, -17, 34, 34); }
    else if (c.motif === 'crown') { x.rotate(Math.min(1, u / 1.6) * 0.9); x.translate(0, Math.min(1, u / 1.6) ** 2 * 10); sprite(x, 'sym.crown', -17, -17, 34, 34); }
    else if (c.motif === 'chain' || c.motif === 'wheel') {
      // a chain link that cracks open (or, for the wheel, the reel glyph turning)
      if (c.motif === 'wheel') { x.rotate(u * 0.8); glyph(x, 'reel', 0, 0, 34, U.gold); }
      else {
        const p = Math.min(1, Math.max(0, (u - 0.6) / 0.8));
        x.strokeStyle = U.cream; x.lineWidth = 4;
        for (const side of [-1, 1]) {
          x.save();
          x.translate(side * (8 + p * 10), 0);
          x.rotate(side * p * 0.5);
          x.beginPath(); x.ellipse(0, 0, 9, 14, 0, side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, side < 0 ? Math.PI * 1.5 : Math.PI * 0.5); x.stroke();
          x.restore();
        }
        if (p > 0 && p < 1) { x.fillStyle = U.gold; for (let k = 0; k < 6; k++) x.fillRect(Math.cos(k) * p * 22, Math.sin(k * 2.1) * p * 16, 2, 2); }
      }
    }
    else if (c.motif === 'house') { const k = 1 + Math.sin(u * 2) * 0.03; x.scale(k, k); sprite(x, 'sym.banner', -17, -17, 34, 34); }
    else {
      // the die, now gold, passes from one hand-glow to the next
      const p = Math.min(1, u / 1.8);
      x.translate(-60 + p * 120, -Math.sin(p * Math.PI) * 18);
      x.rotate(p * Math.PI * 4);
      x.shadowColor = 'rgba(233,185,73,0.9)'; x.shadowBlur = 16;
      glyph(x, 'die', 0, 0, 30, U.gold);
    }
    x.restore();
    c.text.forEach((l, k) => shadowText(x, l, W / 2, cy + 22 + k * 17, k === c.text.length - 1 && c.motif === 'heir' ? U.gold : U.cream, uiFont(12, k === 0 ? 800 : 600), 'center'));
    dots(x, W / 2 - 60, W / 2 + 60, cy + 30 + c.text.length * 17);
    x.restore();
    // progress diamonds + skip hint
    x.save();
    x.globalAlpha = 1 - end;
    CARDS.forEach((_, k) => { x.fillStyle = k <= i ? U.red : U.slot; x.beginPath(); x.moveTo(W / 2 - 18 + k * 12, H - 26); x.lineTo(W / 2 - 15 + k * 12, H - 23); x.lineTo(W / 2 - 18 + k * 12, H - 20); x.lineTo(W / 2 - 21 + k * 12, H - 23); x.fill(); });
    shadowText(x, T('geçmek için tıkla'), W / 2, H - 8, U.mute, uiFont(7), 'center');
    x.restore();
  }
}
