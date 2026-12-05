// Title screen: the dynasty (Hanedan) between runs. Read-only view of the
// Dynasty object; main.ts turns clicks into dynasty updates.

import { DIFFICULTIES, DYNASTY_RULES, lockedRelics, rulerName, treasuryCost, vaultCost, type Dynasty } from '../core/dynasty';
import type { Content, RelicId } from '../core/types';
import { button, label, sprite, wrap, type Pointer } from './draw';
import { BTN_DIFFICULTY, BTN_RESUME, BTN_START, BTN_TREASURY, BTN_UNLOCK, H, inRect, vaultRect, W } from './layout';
import { PALETTE as C } from './sprites';

export interface TitleView {
  dynasty: Dynasty;
  heirloom?: RelicId;
  message: string;
  time: number;
  canResume: boolean;
  confirmNew?: boolean;
}

export function drawTitle(x: CanvasRenderingContext2D, content: Content, v: TitleView, p: Pointer, backdrop = false) {
  const d = v.dynasty;
  x.save();
  x.imageSmoothingEnabled = false;
  if (backdrop) {
    // the live castle diorama shows through
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(14,11,20,0.35)'); g.addColorStop(0.55, 'rgba(14,11,20,0.7)'); g.addColorStop(1, 'rgba(14,11,20,0.96)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  } else x.fillStyle = '#0e0b14', x.fillRect(0, 0, W, H);
  // starry sky + keep silhouette
  if (!backdrop) for (let i = 0; i < 40; i++) {
    const sx = (i * 97) % W, sy = (i * 53) % 110;
    x.fillStyle = (i + Math.floor(v.time * 2)) % 7 === 0 ? C.w! : C.s!;
    x.fillRect(sx, sy, 1, 1);
  }
  if (!backdrop) {
    x.fillStyle = '#1b1626';
    x.fillRect(0, 220, W, 50);
    for (let i = 0; i < 6; i++) x.fillRect(150 + i * 30, 206, 18, 14);
    x.fillRect(150, 214, 180, 8);
    x.fillRect(222, 186, 36, 36);
  }
  sprite(x, 'sym.crown', W / 2 - 16, 12, 32, 32);

  label(x, 'REELKEEP', W / 2, 62, C.G!, 24, 'center');
  label(x, 'Kader Kalesi', W / 2, 76, C.S!, 8, 'center');
  label(x, `${rulerName(d)} tahta çıkıyor`, W / 2, 96, C.w!, 10, 'center');
  const best = d.bestNight ? ` · en iyi: ${d.bestNight}. gece` : '';
  label(x, `Şan ${d.glory} · ${d.runs} hükümdar · ${d.wins} zafer${best}`, W / 2, 108, C.S!, 7, 'center');

  // vault
  label(x, 'AİLE HAZİNESİ · miras olarak bir rölik seç', W / 2, 121, C.G!, 7, 'center');
  const all = content.relics;
  let hovered: RelicId | undefined;
  all.forEach((r, i) => {
    const rect = vaultRect(i, all.length);
    const owned = d.vault.includes(r.id);
    const sel = v.heirloom === r.id;
    const hov = inRect(rect, p.hoverX, p.hoverY);
    if (hov && owned) hovered = r.id;
    x.fillStyle = owned ? (hov ? C.p! : C.d!) : '#16121e';
    x.fillRect(rect.x, rect.y, rect.w, rect.h);
    x.strokeStyle = sel ? C.G! : owned ? C.g! : '#2a2535';
    x.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);
    if (owned) sprite(x, r.sprite, rect.x + 2, rect.y + 2, 16, 16);
    else label(x, '?', rect.x + rect.w / 2, rect.y + 14, '#3a3348', 9, 'center');
  });
  const show = hovered ?? v.heirloom;
  if (show) {
    const r = content.relics.find((q) => q.id === show)!;
    label(x, `${r.name}${show === v.heirloom ? ' (miras)' : ''}`, W / 2, 160, C.G!, 8, 'center');
    wrap(x, r.desc, W / 2, 171, 300, 9, C.w!, 7);
  } else if (d.vault.length) {
    label(x, 'Bir rölike tıkla: yeni hükümdar onunla başlar.', W / 2, 164, C.S!, 7, 'center');
  } else {
    label(x, 'Hazine boş. Gecelerden şan kazan, rölik aç.', W / 2, 164, C.S!, 7, 'center');
  }

  // buttons
  const locked = lockedRelics(d, content).length;
  const vc = vaultCost(d), tc = treasuryCost(d);
  button(x, BTN_UNLOCK, locked ? `RÖLİK AÇ · ${vc} şan` : 'HAZİNE DOLU', !!locked && d.glory >= vc, p, C.m!, 7);
  const tmax = d.treasury >= DYNASTY_RULES.treasuryMax;
  button(x, BTN_TREASURY, tmax ? `HAZİNE ${d.treasury}/${DYNASTY_RULES.treasuryMax}` : `HAZİNE +${DYNASTY_RULES.treasuryGold} altın · ${tc} şan`, !tmax && d.glory >= tc, p, C.n!, 7);
  button(x, BTN_START, v.canResume ? 'YENİ HÜKÜMDAR' : 'HÜKÜMDARLIĞA BAŞLA', true, p, v.canResume ? C.p! : C.r!, 7);
  const df = d.difficulty;
  button(x, BTN_DIFFICULTY, `ZORLUK: ${DIFFICULTIES[df].name.toLocaleUpperCase('tr')}`, true, p, df === 'hard' ? C.r! : df === 'easy' ? C.m! : C.p!, 7);
  if (v.canResume) button(x, BTN_RESUME, 'KALDIĞIN YERDEN DEVAM', true, p, C.r!, 7);
  if (d.treasury) label(x, `Başlangıç altını +${d.treasury * DYNASTY_RULES.treasuryGold}`, BTN_TREASURY.x + BTN_TREASURY.w / 2, 214, C.S!, 6, 'center');
  if (v.message) label(x, v.message, W / 2, 232, C.G!, 8, 'center');
  label(x, v.canResume ? 'Enter: devam et · M: ses · Hanedan bu tarayıcıda saklanır' : 'Enter / Boşluk: başla · M: ses · Hanedan bu tarayıcıda saklanır', W / 2, H - 8, C.s!, 6, 'center');
  x.restore();
}
