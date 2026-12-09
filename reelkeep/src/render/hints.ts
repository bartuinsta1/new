// First-run hints. Pure: reads RunState, never changes it. A hint shows while
// its condition holds; once it has been shown and the condition turns false
// (the player did the thing), it is marked seen and never shown again.

import type { RunState } from '../core/types';
import { T } from '../i18n/index';

export interface Hint {
  id: string;
  text: string;
  when: (s: RunState) => boolean;
}

const placed = (s: RunState) => s.units.some((u) => u.alive && u.slot !== 'bench');
const benched = (s: RunState) => s.units.some((u) => u.slot === 'bench');
const pairOnBench = (s: RunState) => {
  const seen = new Set<string>();
  for (const u of s.units) {
    const k = `${u.def}:${u.tier}`;
    if (seen.has(k)) return true;
    seen.add(k);
  }
  return false;
};

export const HINTS: Hint[] = [
  { id: 'relic', text: T('Bir rölik seç: bu koşu boyunca kalıcı bir güç verir.'), when: (s) => s.phase === 'day' && s.relicChoices.length > 0 },
  { id: 'spin', text: T('ÇEVİR (Boşluk): her yerde 8 aynı asker sembolü, o askeri çağırır.'), when: (s) => s.phase === 'day' && s.stats.spins === 0 },
  { id: 'rune', text: T('Kırmızı rün, üstündeki alametin kazancını katlar. Büyük rün boşa giderse lanet büyür.'), when: (s) => s.phase === 'day' && s.runes.length > 0 },
  { id: 'storm', text: T('LANET FIRTINASI: bedava çevirmeler, rün çarpanları birikir. Bitmeden gece başlamaz.'), when: (s) => s.phase === 'day' && !!s.storm },
  { id: 'place', text: T('Yedekteki birime tıkla, sonra kaledeki parlayan bir yuvaya.'), when: (s) => s.phase === 'day' && benched(s) && !placed(s) },
  { id: 'merge', text: T('Aynı birimden 3 tane olunca birleşip bir kademe yükselir.'), when: (s) => s.phase === 'day' && s.stats.merges === 0 && pairOnBench(s) },
  { id: 'curse', text: T('Kafatası patlamaz; 5+ kafatası lanet getirir: bu gece düşmanlar daha güçlü.'), when: (s) => s.phase === 'day' && s.curse > 0 },
  { id: 'night', text: T('Hazırsan GECEYİ BAŞLAT (Enter). Gece birimler kendi savaşır.'), when: (s) => s.phase === 'day' && s.night === 1 && placed(s) && s.stats.spins >= 3 },
  { id: 'edict', text: T('Zor anda FERMAN (F): her gece bir kez okunur.'), when: (s) => s.phase === 'night' && !s.edictUsed && s.enemies.length >= 4 },
  { id: 'interest', text: T('Faiz: şafakta her 10 altın için +1 altın (en çok +4). Biriktirmek de bir seçenek.'), when: (s) => s.phase === 'day' && s.night >= 2 && s.gold >= 10 && !s.relicChoices.length },
  { id: 'synergy', text: T('Sol üstteki etiketler: aynı etiketten 2, 4 ya da 6 FARKLI birim kalede durursa bonus açılır.'), when: (s) => s.phase === 'day' && s.units.filter((u) => u.slot !== 'bench').length >= 3 },
  { id: 'forge', text: T('PAZAR (D): askerlerine eşya al, çarka sembol ekle ya da sök.'), when: (s) => s.phase === 'day' && s.night >= 2 && !s.relicChoices.length },
];

export class HintTracker {
  private shown = new Set<string>();
  constructor(public seen: Set<string>) {}

  /** The hint to show now, updating which hints are done. Returns true in `changed` when `seen` grew. */
  update(s: RunState): { hint: Hint | null; changed: boolean } {
    let changed = false;
    for (const id of this.shown) {
      const h = HINTS.find((x) => x.id === id)!;
      if (!h.when(s)) {
        this.shown.delete(id);
        this.seen.add(id);
        changed = true;
      }
    }
    const hint = HINTS.find((h) => !this.seen.has(h.id) && h.when(s)) ?? null;
    if (hint) this.shown.add(hint.id);
    return { hint, changed };
  }
}
