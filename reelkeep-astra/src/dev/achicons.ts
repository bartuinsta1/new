// Dev page helper for scripts/trailer/achievement-icons.cjs: draws one Steam
// achievement icon (256×256), unlocked in colour or locked in grey.
import { icon } from '../render/art';
import '@fontsource/grenze/latin-800.css';
import { ACHIEVEMENTS } from '../app/achievements';

type Tone = 'red' | 'gold' | 'night' | 'green' | 'violet' | 'steel';
const TONE: Record<Tone, [string, string]> = {
  red: ['#b3323c', '#4a121c'], gold: ['#d9a13a', '#6a3d12'], night: ['#46508c', '#171a38'],
  green: ['#5c8a4a', '#1e3520'], violet: ['#8256a8', '#2c1840'], steel: ['#7c8798', '#2a303c'],
};
/** id → [main icon, tone, corner mark (short text or a second icon key)] */
const ART: Record<string, [string, Tone, string?]> = {
  first_night: ['relic.morning_star', 'night'], act_one: ['sym.shield', 'green', 'I'], act_two: ['sym.shield', 'red', 'II'], victory: ['sym.crown', 'gold'],
  lord_slain: ['enemy.reel_lord', 'violet'], nightmare: ['sym.skull', 'violet'], ladder_5: ['sym.skull', 'night', '5'], ladder_10: ['sym.skull', 'red', '10'],
  all_rulers: ['sym.crown', 'violet', '6'], tier3: ['unit.knight', 'gold', '3'], level5: ['sym.sword', 'gold', '5'], promote: ['unit.paladin', 'green'],
  combo: ['combo.templar', 'violet'], storm: ['relic.bottled_storm', 'night'], gamble: ['sym.coin', 'red'], relics_6: ['relic.chest', 'green', '6'],
  fort: ['relic.flag', 'red'], all_houses: ['relic.village_bell', 'green'], endless_5: ['relic.hourglass', 'night', '5'], kills_1000: ['enemy.raider', 'red', '1K'],
  bosses: ['enemy.baron', 'red'], chronicle: ['relic.book', 'gold'], vault: ['relic.cellar_key', 'violet'], daily: ['relic.die', 'green'], weekly_win: ['relic.die', 'gold', 'sym.crown'],
  heir: ['unit.king_isolde', 'red', 'sym.crown'], last_stand: ['ui.heart', 'gold'], avenged: ['relic.blood_vow', 'red'], veteran: ['unit.spearman', 'gold', '3'],
  relics_12: ['relic.chest', 'violet', '12'], legendary: ['relic.midas_hand', 'gold'], gamble_5: ['relic.coward_coin', 'violet', '5'], gold_100: ['relic.golden_fang', 'gold', '100'],
  items_6: ['item.mail', 'steel', '6'], merge_50: ['item.whetstone', 'red', '50'], untouched: ['sym.crown', 'steel', 'ui.heart'], hard: ['item.greatsword', 'red'],
  score_10k: ['relic.star_map', 'green', '10K'], score_20k: ['relic.star_map', 'gold', '20K'], endless_10: ['relic.hourglass', 'red', '10'], kills_10000: ['enemy.black_knight', 'night', '10K'],
  runs_10: ['unit.king_berengar', 'green', '10'], runs_50: ['unit.king_anselm', 'gold', '50'], all_items: ['relic.merchant_ring', 'green'], lord_all: ['enemy.reel_lord', 'gold', '6'],
};

/** The painted part of an icon: portraits keep wide clear margins for their weapons. */
function trim(c: HTMLCanvasElement): [number, number, number, number] {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

function draw(id: string, locked: boolean): string {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d')!;
  const [key, tone, mark] = ART[id]!;
  const [hi, lo] = TONE[tone];
  const g = x.createRadialGradient(S / 2, S * 0.42, 10, S / 2, S / 2, S * 0.75); g.addColorStop(0, hi); g.addColorStop(1, lo);
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  // sun rays behind the subject
  x.save(); x.translate(S / 2, S * 0.5); x.fillStyle = 'rgba(255,240,200,0.10)';
  for (let i = 0; i < 12; i++) { x.rotate(Math.PI / 6); x.beginPath(); x.moveTo(0, 0); x.lineTo(-22, -260); x.lineTo(22, -260); x.fill(); }
  x.restore();
  const art = icon(key);
  if (!art) throw new Error(`no art: ${key}`);
  const [sx, sy, sw, sh] = trim(art);
  const max = /^(unit|enemy|combo)/.test(key) ? 206 : 172, k = Math.min(max / sw, max / sh), w = sw * k, h = sh * k;
  x.imageSmoothingQuality = 'high';
  x.shadowColor = 'rgba(0,0,0,0.55)'; x.shadowBlur = 14; x.shadowOffsetY = 8;
  x.drawImage(art, sx, sy, sw, sh, (S - w) / 2, (S - h) / 2, w, h);
  x.shadowColor = 'transparent';
  // ink frame with a gold line
  x.strokeStyle = '#120c12'; x.lineWidth = 20; x.strokeRect(0, 0, S, S);
  x.strokeStyle = '#e8c67a'; x.lineWidth = 4; x.strokeRect(14, 14, S - 28, S - 28);
  if (mark) {
    const m = icon(mark);
    if (m) x.drawImage(m, S - 98, S - 98, 78, 78);
    else {
      x.font = '800 66px "Grenze", Georgia, serif'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
      x.lineWidth = 16; x.strokeStyle = '#120c12'; x.strokeText(mark, S - 26, S - 30);
      x.fillStyle = '#fbeecb'; x.fillText(mark, S - 26, S - 30);
    }
  }
  if (locked) {
    const d = x.getImageData(0, 0, S, S);
    for (let i = 0; i < d.data.length; i += 4) { const v = (d.data[i]! * 0.3 + d.data[i + 1]! * 0.59 + d.data[i + 2]! * 0.11) * 0.62; d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = v * 1.08; }
    x.putImageData(d, 0, 0);
  }
  return c.toDataURL('image/png');
}
const missing = ACHIEVEMENTS.filter((a) => !ART[a.id]).map((a) => a.id);
if (missing.length) throw new Error(`achievements without art: ${missing.join(', ')}`);
void document.fonts.load('800 46px "Grenze"').then(() => {
  Object.assign(window, { __ach: { list: ACHIEVEMENTS.map(({ id, name, desc, hidden }) => ({ id, name, desc, hidden: !!hidden })), draw } });
});
