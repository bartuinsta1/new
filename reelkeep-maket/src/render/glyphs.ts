// Button glyphs: small ink-and-cream vector icons drawn straight onto the 2D
// canvas, so every action reads at a glance (reel, moon, scroll, die...).

export type Glyph = 'reel' | 'moon' | 'scroll' | 'speed' | 'sell' | 'anvil' | 'close' | 'die' | 'pause' | 'play';

/** Draw glyph `g` centred on (cx, cy), `s` px tall, in `col`. */
export function glyph(x: CanvasRenderingContext2D, g: Glyph, cx: number, cy: number, s: number, col: string, dark = '#120a10') {
  x.save();
  x.translate(cx, cy);
  x.scale(s / 16, s / 16);
  x.lineJoin = 'round';
  x.lineCap = 'round';
  x.fillStyle = col;
  x.strokeStyle = col;
  x.lineWidth = 2;
  const rr = (px: number, py: number, w: number, h: number, r: number) => { x.beginPath(); x.roundRect(px, py, w, h, r); };
  switch (g) {
    case 'reel': // three reel windows with a lever
      for (let i = 0; i < 3; i++) { rr(-8 + i * 5, -6, 4, 12, 1); x.fill(); }
      x.fillStyle = dark;
      for (let i = 0; i < 3; i++) x.fillRect(-7 + i * 5, -1, 2, 2);
      x.beginPath(); x.moveTo(8, 3); x.lineTo(8, -5); x.stroke();
      x.fillStyle = col; x.beginPath(); x.arc(8, -6, 2, 0, 7); x.fill();
      break;
    case 'moon':
      x.beginPath(); x.arc(0, 0, 7, 0, Math.PI * 2); x.fill();
      x.globalCompositeOperation = 'destination-out';
      x.beginPath(); x.arc(4, -3, 6, 0, Math.PI * 2); x.fill();
      x.globalCompositeOperation = 'source-over';
      x.beginPath(); x.arc(5, 5, 1, 0, 7); x.arc(7, -7, 0.8, 0, 7); x.fill();
      break;
    case 'scroll':
      rr(-6, -6, 12, 12, 1); x.fill();
      x.beginPath(); x.arc(-6, -4, 2.4, 0, 7); x.arc(6, 4, 2.4, 0, 7); x.fill();
      x.strokeStyle = dark; x.lineWidth = 1.3;
      for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-3, -2 + i * 3); x.lineTo(4, -2 + i * 3); x.stroke(); }
      break;
    case 'speed':
      for (const o of [-5, 2]) { x.beginPath(); x.moveTo(o - 2, -6); x.lineTo(o + 4, 0); x.lineTo(o - 2, 6); x.closePath(); x.fill(); }
      break;
    case 'sell': // coin with a down arrow (gold back)
      x.beginPath(); x.arc(-2, 1, 6, 0, 7); x.fill();
      x.fillStyle = dark; x.font = 'bold 9px serif'; x.textAlign = 'center'; x.fillText('$', -2, 4.5);
      x.fillStyle = col; x.beginPath(); x.moveTo(5, -8); x.lineTo(9, -3); x.lineTo(7, -3); x.lineTo(7, 1); x.lineTo(3, 1); x.lineTo(3, -3); x.lineTo(1, -3); x.closePath(); x.fill();
      break;
    case 'anvil':
      x.beginPath(); x.moveTo(-8, -4); x.lineTo(6, -4); x.quadraticCurveTo(9, -4, 9, -1); x.lineTo(3, -1); x.lineTo(2, 3); x.lineTo(5, 6); x.lineTo(-5, 6); x.lineTo(-2, 3); x.lineTo(-3, -1); x.quadraticCurveTo(-8, -1, -8, -4); x.fill();
      x.lineWidth = 2.2; x.beginPath(); x.moveTo(-6, -11); x.lineTo(0, -6); x.stroke();
      rr(-9, -13, 5, 4, 1); x.fill();
      break;
    case 'close':
      x.lineWidth = 2.6; x.beginPath(); x.moveTo(-5, -5); x.lineTo(5, 5); x.moveTo(5, -5); x.lineTo(-5, 5); x.stroke();
      break;
    case 'die': {
      rr(-7, -7, 14, 14, 3); x.fill();
      x.fillStyle = dark;
      for (const [px, py] of [[-3.5, -3.5], [3.5, 3.5], [0, 0], [3.5, -3.5], [-3.5, 3.5]]) { x.beginPath(); x.arc(px!, py!, 1.4, 0, 7); x.fill(); }
      break;
    }
    case 'pause':
      x.fillRect(-5, -6, 3.5, 12); x.fillRect(1.5, -6, 3.5, 12);
      break;
    case 'play':
      x.beginPath(); x.moveTo(-4, -6); x.lineTo(6, 0); x.lineTo(-4, 6); x.closePath(); x.fill();
      break;
  }
  x.restore();
}
