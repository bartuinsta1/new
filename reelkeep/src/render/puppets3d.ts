// Characters modelled and rendered in Blender, cut into the same paper-puppet
// parts art.ts draws (head, body, weapon, ...). Loaded once before the game
// starts; rigFor() then hands these out instead of the drawn ones, so every
// animation in puppet.ts keeps working. `?kagit` in the URL shows the old art.

import { PUPPETS, type PartTex, type Rig } from './art';
import a0 from '../assets/puppets/puppets_0.webp?inline';
import a1 from '../assets/puppets/puppets_1.webp?inline';
import a2 from '../assets/puppets/puppets_2.webp?inline';
import a3 from '../assets/puppets/puppets_3.webp?inline';
import a4 from '../assets/puppets/puppets_4.webp?inline';
import a5 from '../assets/puppets/puppets_5.webp?inline';
import m0 from '../assets/puppets/puppets_0.json';
import m1 from '../assets/puppets/puppets_1.json';
import m2 from '../assets/puppets/puppets_2.json';
import m3 from '../assets/puppets/puppets_3.json';
import m4 from '../assets/puppets/puppets_4.json';
import m5 from '../assets/puppets/puppets_5.json';

/** Atlas rectangle (x, y, w, h in pixels), then size in world units and the pivot. */
type PartRec = [number, number, number, number, number, number, number, number];
/** Atlas rectangle, then where it goes on the head picture (pixels from the top left). */
type FaceRec = [number, number, number, number, number, number];
interface PuppetRec {
  head?: PartRec; body: PartRec; weapon?: PartRec; off?: PartRec; back?: PartRec; foot?: PartRec;
  blink?: FaceRec; joy?: FaceRec; fear?: FaceRec; love?: FaceRec;
  eyes?: [number, number][]; hand?: [number, number];
}

function blank(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}

function cut(img: CanvasImageSource, r: PartRec | undefined): PartTex | undefined {
  if (!r) return undefined;
  const [c, x] = blank(r[2], r[3]);
  x.drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
  return { canvas: c, w: r[4], h: r[5], px: r[6], py: r[7] };
}

/** The head again, with the eye area swapped for another expression. */
function withFace(img: CanvasImageSource, head: PartTex | undefined, f: FaceRec | undefined): PartTex | undefined {
  if (!head || !f) return undefined;
  const [c, x] = blank(head.canvas.width, head.canvas.height);
  x.drawImage(head.canvas, 0, 0);
  x.clearRect(f[4], f[5], f[2], f[3]);
  x.drawImage(img, f[0], f[1], f[2], f[3], f[4], f[5], f[2], f[3]);
  return { ...head, canvas: c };
}

function toParts(img: CanvasImageSource, r: PuppetRec): Partial<Rig> {
  const head = cut(img, r.head);
  const joy = withFace(img, head, r.joy), fear = withFace(img, head, r.fear), love = withFace(img, head, r.love);
  return {
    head, body: cut(img, r.body)!, weapon: cut(img, r.weapon), off: cut(img, r.off), back: cut(img, r.back),
    foot: cut(img, r.foot) ?? { canvas: blank(1, 1)[0], w: 0.01, h: 0.01, px: 0.5, py: 0 },
    blink: withFace(img, head, r.blink) ?? head,
    moods: joy && fear && love ? { joy, fear, love } : undefined,
    eyes: r.eyes,
    ...(r.hand ? { hand: r.hand } : {}),
  };
}

export async function loadPuppets(): Promise<void> {
  if (new URLSearchParams(location.search).has('kagit')) return;
  const sheets: [string, unknown][] = [[a0, m0], [a1, m1], [a2, m2], [a3, m3], [a4, m4], [a5, m5]];
  await Promise.all(sheets.map(async ([src, meta]) => {
    const img = new Image();
    img.src = src;
    try { await img.decode(); } catch { return; } // a sheet that fails to load leaves the drawn art in place
    for (const [key, rec] of Object.entries(meta as Record<string, PuppetRec>)) PUPPETS.set(key, toParts(img, rec));
  }));
}
