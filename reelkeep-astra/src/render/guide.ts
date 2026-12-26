// Guide cards: the first time a mechanic shows up in play, a card stops the
// game and explains it in two or three lines (the demo's "new mechanic" beats).
// Seen once per profile. Reads state, never changes it.

import type { Game } from '../core/game';
import type { RunState } from '../core/types';
import { sprite } from './draw';
import { H, inRect, W, type Rect } from './layout';
import { diamond, dots, flourishTitle, panel, prompt, shadowText, U, uiFont } from './ui';
import { T, breakLines } from '../i18n/index';

export interface GuideCard {
  id: string;
  title: string;
  lines: string[];
  sprite: string;
  when: (s: RunState, g: Game) => boolean;
}

const day = (s: RunState) => s.phase === 'day';
const night = (s: RunState) => s.phase === 'night';
/** A day with no choice waiting to be made. */
const calm = (s: RunState) => day(s) && !s.relicChoices.length && !s.treasure && !s.scenarioChoices.length && !s.buildingChoices.length && !s.promotion;

export const GUIDE: GuideCard[] = [
  {
    id: 'scenario', title: T('Kuşatma Kuralı'), sprite: 'sym.sword',
    lines: [T('Her perde bir kuşatma kuralıyla başlar. Birini seç.'), T('Her kuralın bir zorluğu ve bir ödülü var: kendi oyununa uyanı al.')],
    when: (s) => day(s) && s.scenarioChoices.length > 0 && !s.treasure,
  },
  {
    id: 'treasure', title: T('Hazine Sandığı'), sprite: 'sym.crown',
    lines: [T('Kazanılan her gecenin sabahı bir sandık gelir; üç makaralı küçük bir çark döner.'), T('Ödüllerden birini al. Aynı ödül ne kadar çok çıktıysa o kadar iyi öder.'), T('TAÇ en büyük ödüldür. Başkan ve hücum gecelerinde sandık altın olur.')],
    when: (s) => day(s) && !!s.treasure,
  },
  {
    id: 'relic', title: T('Rölikler'), sprite: 'relic.book',
    lines: [T('Bir rölik seç: bu koşu boyunca kalıcı bir güç verir.'), T('Hanedan şan kazandıkça Aile Hazinesinde yeni rölikler açılır.')],
    when: (s) => day(s) && s.relicChoices.length > 0 && !s.treasure,
  },
  {
    id: 'curse', title: T('Lanet'), sprite: 'sym.skull',
    lines: [T('Kafatası patlamaz; 5+ kafatası lanet getirir: bu gece düşmanlar daha güçlü.'), T('Lanet sol alttaki LANET satırında birikir; gece bitince sıfırlanır.')],
    when: (s) => day(s) && s.curse > 0,
  },
  {
    id: 'rune', title: T('Rünler'), sprite: 'sym.fire',
    lines: [T('Kırmızı rün, üstündeki alametin kazancını katlar. Büyük rün boşa giderse lanet büyür.')],
    when: (s) => day(s) && s.runes.length > 0,
  },
  {
    id: 'storm', title: T('Lanet Fırtınası'), sprite: 'sym.crown',
    lines: [T('LANET FIRTINASI: bedava çevirmeler, rün çarpanları birikir. Bitmeden gece başlamaz.'), T('Fırtınada taç düşerse fırtına uzar.')],
    when: (s) => day(s) && !!s.storm,
  },
  {
    id: 'village', title: T('Köy Büyüyor'), sprite: 'relic.hinge',
    lines: [T('Köy büyüdükçe bina seçersin: DEMİRCİ tüm orduya güç verir, kilise iyileştirir. Evler vergi öder; yanarsa onar.')],
    when: (s) => day(s) && s.buildingChoices.length > 0 && !s.treasure,
  },
  {
    id: 'promotion', title: T('Sınıf Seçimi'), sprite: 'sym.banner',
    lines: [T('Bir asker beşinci seviyeye ulaştı: ona bir sınıf seç.'), T('Her sınıf aynı rolü başka bir yoldan güçlendirir.')],
    when: (s) => !!s.promotion,
  },
  {
    id: 'synergy', title: T('Takım Bonusları'), sprite: 'sym.shield',
    lines: [T('Her askerin iki etiketi var (Demir, Avcı, Halk…). Sol üstteki "Demir 1/2", kalede 1 Demir asker olduğunu, 2 olunca bonus açılacağını söyler.'), T('Yalnız farklı askerler sayılır ve yedektekiler sayılmaz. Bonusu görmek için etiketin üstüne gel.')],
    when: (s) => calm(s) && s.units.some((u) => u.slot !== 'bench'),
  },
  {
    id: 'economy', title: T('Köy Ekonomisi'), sprite: 'sym.coin',
    lines: [T('Kazanılan her gece köye bir ev eklenir. Ayaktaki her 3 ev şafakta 1 altın vergi verir ("vergi +1").'), T('Gece bitince elindeki her 10 altın 1 altın faiz getirir (en çok 4). Yanan evi ONAR ile düzelt.')],
    when: (s) => calm(s) && s.night >= 2,
  },
  {
    id: 'forge', title: T('Pazar ve Kor'), sprite: 'relic.scales',
    lines: [T('PAZAR: askerlerine eşya tak, çarka yeni sembol al, kötü sembolü sil, iyisini yaldızla.'), T('KOR: kıl payı kaçırınca ve kale düşürünce kazanırsın. Kor tezgâhında tüm orduya kalıcı güç alırsın.')],
    when: (s) => day(s) && s.night >= 2 && !s.relicChoices.length && !s.treasure && !s.scenarioChoices.length && !s.buildingChoices.length && !s.promotion,
  },
  {
    id: 'assault', title: T('Hücum Gecesi'), sprite: 'sym.sword',
    lines: [T('Bu gece sen saldırıyorsun: askerlerin düşman kalesine yürür.'), T('Süre bitmeden kalenin canını tüket. Düşen kale Kor ve altın sandık bırakır.'), T('Kale ayakta kaldıkça dalga dalga takviye yollar; kapı çatladıkça dalgalar zayıflar.')],
    when: (s) => night(s) && !!s.assault,
  },
  {
    id: 'boss', title: T('Perde Başkanı'), sprite: 'ui.skull',
    lines: [T('Perdenin sonunda bir başkan gelir: çok canlıdır, yardımcı çağırabilir.'), T('Fermanını bu ana sakla. Başkan düşerse perde biter.')],
    when: (s, g) => night(s) && s.enemies.some((e) => !!g.reg.enemy(e.def).boss),
  },
];

export const GUIDE_OK: Rect = { x: W / 2 - 50, y: 0, w: 100, h: 18 };

export class Guide {
  card: GuideCard | null = null;
  private t = 0;
  constructor(public seen: Set<string>, private onSeen: (seen: string[]) => void) {}

  /** The open card freezes the night and eats input. */
  get modal() { return !!this.card; }

  /** `blocked`: the tutorial, a reel show, the pause menu or the how-to is up. */
  update(dt: number, g: Game, blocked: boolean) {
    this.t += dt;
    if (this.card || blocked) return;
    const s = g.state;
    if (s.phase !== 'day' && s.phase !== 'night') return;
    const c = GUIDE.find((x) => !this.seen.has(x.id) && x.when(s, g));
    if (c) { this.card = c; this.t = 0; }
  }

  close() {
    if (!this.card) return;
    this.seen.add(this.card.id);
    this.card = null;
    this.onSeen([...this.seen]);
  }

  /** Any click closes the card once it has settled (a stray double click does not). */
  click(): boolean {
    if (!this.card) return false;
    if (this.t > 0.35) this.close();
    return true;
  }

  key(k: string): boolean {
    if (!this.card) return false;
    if ((k === 'Enter' || k === ' ' || k === 'Escape') && this.t > 0.35) this.close();
    return true;
  }

  draw(x: CanvasRenderingContext2D, hoverX: number, hoverY: number, time: number) {
    const c = this.card;
    if (!c) return;
    const a = Math.min(1, this.t / 0.25);
    const ease = 1 - (1 - a) * (1 - a);
    x.save();
    x.globalAlpha = a;
    x.fillStyle = 'rgba(8,5,9,0.62)';
    x.fillRect(0, 0, W, H);
    // lay out the body first to size the card
    const pw = 260;
    x.font = uiFont(7.5);
    const lines = c.lines.flatMap((l, i) => [...breakLines(l, pw - 40, (q) => x.measureText(q).width), ...(i < c.lines.length - 1 ? [''] : [])]);
    const ph = 104 + lines.length * 10;
    const P: Rect = { x: W / 2 - pw / 2, y: Math.round(H / 2 - ph / 2 + (1 - ease) * 16), w: pw, h: ph };
    panel(x, P, { title: T('YENİ'), font: uiFont, titleColor: U.gold });
    // the mechanic's emblem in a turning diamond
    const cy = P.y + 26;
    x.save(); x.translate(W / 2, cy); x.rotate(Math.sin(time * 1.5) * 0.05);
    diamond(x, 0, 0, 15, U.slot, U.gold, 1.2);
    x.restore();
    sprite(x, c.sprite, W / 2 - 9, cy - 9, 18, 18);
    flourishTitle(x, c.title, W / 2, P.y + 56, 13, U.gold);
    dots(x, W / 2 - 50, W / 2 + 50, P.y + 62);
    lines.forEach((l, i) => shadowText(x, l, W / 2, P.y + 76 + i * 10, U.cream, uiFont(7.5), 'center'));
    const ok = { ...GUIDE_OK, y: P.y + P.h - 25 };
    prompt(x, ok, T('Anladım'), inRect(ok, hoverX, hoverY), 'guide-ok');
    x.restore();
  }
}
