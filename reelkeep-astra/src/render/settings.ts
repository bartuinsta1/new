// Settings page: master / music / effects volume, screen shake and flash
// strength, fullscreen, and keyboard rebinding. Changes apply at once; main.ts
// saves them through `onChange`.

import { DEFAULT_KEYS, type Settings } from '../app/storage';
import { T } from '../i18n/index';
import { inRect, type Rect } from './layout';
import { CLOSE, PAGE, pageFrame, type Overlay } from './overlay';
import { brush, divider, hoverAmt, menuItem, shadowText, slider, U, uiFont } from './ui';

type SliderKey = 'volume' | 'music' | 'sfx' | 'shake' | 'flash';
const SLIDERS: SliderKey[] = ['volume', 'music', 'sfx', 'shake', 'flash'];
const ACTIONS = Object.keys(DEFAULT_KEYS);

const L = PAGE.x + 14;
const sliderRow = (i: number): Rect => ({ x: L, y: PAGE.y + 26 + i * 22, w: 190, h: 18 });
const SL_X = L + 86, SL_W = 82;
const FULLSCREEN: Rect = { x: L, y: PAGE.y + 26 + 5 * 22 + 4, w: 190, h: 18 };
const QUALITY: Rect = { x: L, y: FULLSCREEN.y + 22, w: 190, h: 18 };
const SPEED: Rect = { x: L, y: QUALITY.y + 22, w: 190, h: 18 };
const KX = PAGE.x + 228;
const keyRow = (i: number): Rect => ({ x: KX, y: PAGE.y + 30 + i * 15, w: 186, h: 13 });
const RESET_KEYS: Rect = { x: KX, y: PAGE.y + 30 + ACTIONS.length * 15 + 4, w: 120, h: 14 };

export function keyName(k: string): string {
  if (k === ' ') return T('Boşluk');
  if (k === 'Enter') return 'Enter';
  if (k === 'Escape') return 'Esc';
  if (k.startsWith('Arrow')) return k.replace('Arrow', '');
  return k.length === 1 ? k.toUpperCase() : k;
}

export function actionName(a: string): string {
  const names: Record<string, string> = {
    spin: T('Çevir'), night: T('Geceyi Başlat'), edict: T('Ferman'), die: T('Zar At'), gamble: T('Kumar'), absorb: T('Emdir'),
    sell: T('Sat'), forge: T('Pazar'), pause: T('Duraklat'), howto: T('Nasıl Oynanır'), mute: T('Sesi Aç/Kapat'),
  };
  return names[a] ?? a;
}

export class SettingsPage implements Overlay {
  readonly id = 'settings';
  private drag: SliderKey | null = null;
  private waiting: string | null = null;
  close = () => {};
  constructor(private s: Settings, private onChange: () => void) {}

  private label(k: SliderKey): string {
    return { volume: T('Ana Ses'), music: T('Müzik'), sfx: T('Efektler'), shake: T('Ekran Sarsıntısı'), flash: T('Parlamalar') }[k];
  }

  draw(x: CanvasRenderingContext2D, hx: number, hy: number) {
    pageFrame(x, this.id, T('AYARLAR'), hx, hy);
    shadowText(x, T('Ses ve Görüntü'), L + 4, PAGE.y + 20, U.gold, uiFont(8));
    SLIDERS.forEach((k, i) => {
      const r = sliderRow(i);
      const hov = inRect(r, hx, hy) || this.drag === k;
      brush(x, r, hoverAmt(`set:${k}`, hov) * 0.6, U.redDark);
      shadowText(x, this.label(k), r.x + 6, r.y + 12, hov ? U.cream : U.creamDim, uiFont(8));
      slider(x, SL_X, r.y + 9, SL_W, this.s[k]);
      shadowText(x, `${Math.round(this.s[k] * 100)}%`, SL_X + SL_W + 8, r.y + 12, U.mute, uiFont(6));
    });
    const fs = typeof document !== 'undefined' && !!document.fullscreenElement;
    menuItem(x, FULLSCREEN, T('Tam Ekran: {0}', fs ? T('Açık') : T('Kapalı')), { hovered: inRect(FULLSCREEN, hx, hy), key: 'set:fs', size: 8 });
    menuItem(x, QUALITY, T('Grafik: {0}', this.s.quality === 'low' ? T('Düşük') : T('Yüksek')), { hovered: inRect(QUALITY, hx, hy), key: 'set:q', size: 8 });
    menuItem(x, SPEED, T('Gece Hızı ×{0}', this.s.speed), { hovered: inRect(SPEED, hx, hy), key: 'set:sp', size: 8 });

    divider(x, KX - 8, KX - 8, PAGE.y + 22);
    x.save(); x.fillStyle = U.lineDim; x.fillRect(KX - 10, PAGE.y + 18, 1, PAGE.h - 50); x.restore();
    shadowText(x, T('Tuşlar (değiştirmek için tıkla)'), KX + 4, PAGE.y + 20, U.gold, uiFont(8));
    ACTIONS.forEach((a, i) => {
      const r = keyRow(i);
      const hov = inRect(r, hx, hy);
      const wait = this.waiting === a;
      brush(x, r, wait ? 1 : hoverAmt(`key:${a}`, hov) * 0.7, wait ? U.red : U.redDark);
      shadowText(x, actionName(a), r.x + 6, r.y + 9.5, hov || wait ? U.cream : U.creamDim, uiFont(7));
      const k = wait ? T('bir tuşa bas…') : keyName(this.s.keys[a] ?? DEFAULT_KEYS[a]!);
      const clash = !wait && ACTIONS.some((b) => b !== a && this.s.keys[b] === this.s.keys[a]);
      shadowText(x, k, r.x + r.w - 6, r.y + 9.5, wait ? U.cream : clash ? U.redHi : U.gold, uiFont(7), 'right');
    });
    menuItem(x, RESET_KEYS, T('Varsayılan tuşlar'), { hovered: inRect(RESET_KEYS, hx, hy), key: 'set:rk', size: 7 });
    shadowText(x, T('Esc: kapat · F11: tam ekran'), PAGE.x + 14, CLOSE.y + 11, U.mute, uiFont(6));
  }

  private setSlider(k: SliderKey, px: number) {
    const v = Math.round(Math.min(1, Math.max(0, (px - SL_X) / SL_W)) * 20) / 20;
    this.s[k] = v;
    this.onChange();
  }

  click(px: number, py: number) {
    if (this.waiting) { this.waiting = null; return; }
    if (inRect(CLOSE, px, py)) return this.close();
    const si = SLIDERS.findIndex((_, i) => inRect(sliderRow(i), px, py));
    if (si >= 0) return this.setSlider(SLIDERS[si]!, px);
    if (inRect(FULLSCREEN, px, py)) return void toggleFullscreen();
    if (inRect(QUALITY, px, py)) { this.s.quality = this.s.quality === 'low' ? 'high' : 'low'; return this.onChange(); }
    if (inRect(SPEED, px, py)) { this.s.speed = this.s.speed === 1 ? 2 : this.s.speed === 2 ? 4 : 1; return this.onChange(); }
    const ki = ACTIONS.findIndex((_, i) => inRect(keyRow(i), px, py));
    if (ki >= 0) return void (this.waiting = ACTIONS[ki]!);
    if (inRect(RESET_KEYS, px, py)) { this.s.keys = { ...DEFAULT_KEYS }; return this.onChange(); }
  }

  /** Pointer held down on a slider: drag it. */
  pointer(px: number, py: number, down: boolean) {
    if (!down) return void (this.drag = null);
    if (this.drag) return this.setSlider(this.drag, px);
    const si = SLIDERS.findIndex((_, i) => inRect(sliderRow(i), px, py));
    if (si >= 0 && px >= SL_X - 6) this.drag = SLIDERS[si]!;
  }

  key(e: KeyboardEvent): boolean {
    if (this.waiting) {
      e.preventDefault();
      if (e.key !== 'Escape' && e.key !== 'F9' && e.key !== 'F11') {
        this.s.keys[this.waiting] = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        this.onChange();
      }
      this.waiting = null;
      return true;
    }
    if (e.key === 'Escape') { this.close(); return true; }
    return false;
  }
}

export function toggleFullscreen() {
  try {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  } catch { /* not allowed here */ }
}
