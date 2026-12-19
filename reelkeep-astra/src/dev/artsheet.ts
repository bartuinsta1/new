// Dev page (npm run dev → /artsheet.html): every puppet part, portrait and icon on one sheet.
import { icon, portrait, RIG_KEYS, rigFor } from '../render/art';

const c = document.getElementById('sheet') as HTMLCanvasElement;
c.width = 1400; c.height = 1100;
const x = c.getContext('2d')!;
x.fillStyle = '#3b3152'; x.fillRect(0, 0, c.width, c.height);
x.fillStyle = '#fff'; x.font = '11px sans-serif';
RIG_KEYS.forEach((k, i) => {
  const px = (i % 10) * 138 + 6, py = Math.floor(i / 10) * 330 + 6;
  x.drawImage(portrait(k), px, py, 130, 150);
  x.fillText(k, px, py + 162);
  const r = rigFor(k);
  let ox = px, oy = py + 170;
  for (const p of [r.head, r.blink, r.body, r.weapon, r.off, r.back, r.foot]) {
    if (!p) continue;
    const s = 4;
    if (ox + p.w * s > px + 134) { ox = px; oy += 80; }
    x.strokeStyle = '#ffffff33'; x.strokeRect(ox, oy, p.w * s, p.h * s);
    x.drawImage(p.canvas, ox, oy, p.w * s, p.h * s);
    x.fillStyle = '#f00'; x.fillRect(ox + p.px * p.w * s - 1, oy + (1 - p.py) * p.h * s - 1, 3, 3);
    ox += p.w * s + 4;
  }
});
['sym.shield', 'sym.spear', 'sym.bow', 'sym.sword', 'sym.cross', 'sym.potion', 'sym.crown', 'sym.skull', 'sym.coin', 'sym.boulder', 'sym.banner', 'ui.heart'].forEach((k, i) => {
  x.drawImage(icon(k)!, 6 + i * 70, 1020, 64, 64);
});
