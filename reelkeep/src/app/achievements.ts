// Achievements: defined here, unlocked from game events and run results, kept
// in localStorage and mirrored to Steam when the desktop wrapper exposes
// window.reelkeepSteam (desktop/preload.cjs). Steam API names are the ids in
// upper case (FIRST_NIGHT, ...), see desktop/steam/achievements.vdf.txt.

import type { Game } from '../core/game';
import { T } from '../i18n/index';
import { KEYS, load, save } from './storage';

export interface AchDef { id: string; name: string; desc: string; hidden?: boolean }

export const ACHIEVEMENTS: AchDef[] = [
  { id: 'first_night', name: T('İlk Şafak'), desc: T('İlk geceyi atlat.') },
  { id: 'act_one', name: T('Birinci Perde'), desc: T('Beşinci geceyi atlat.') },
  { id: 'act_two', name: T('İkinci Perde'), desc: T('Onuncu geceyi atlat.') },
  { id: 'victory', name: T('Taç Sende Kaldı'), desc: T('Bir seferi kazan.') },
  { id: 'lord_slain', name: T('Çark Durdu'), desc: T('Çarkın Efendisini yen.'), hidden: true },
  { id: 'nightmare', name: T('Kâbustan Uyanış'), desc: T('Kâbus zorluğunda kazan.') },
  { id: 'ladder_5', name: T('Beşinci Basamak'), desc: T('Kâbus merdiveninin 5. basamağını aç.') },
  { id: 'ladder_10', name: T('Merdivenin Sonu'), desc: T('Kâbus merdiveninin son basamağında kazan.') },
  { id: 'all_rulers', name: T('Altı Taç'), desc: T('Her hükümdarla en az bir kez kazan.') },
  { id: 'tier3', name: T('Üçün Gücü'), desc: T('Bir birimi 3. kademeye birleştir.') },
  { id: 'level5', name: T('Usta'), desc: T('Bir birimi 5. seviyeye çıkar.') },
  { id: 'promote', name: T('Sınıf Atlama'), desc: T('Bir birime sınıf seçtir.') },
  { id: 'combo', name: T('Kaynaşma'), desc: T('İki rolü emdirerek bir kombinasyon sınıfı yarat.') },
  { id: 'storm', name: T('Lanet Fırtınası'), desc: T('Bir lanet fırtınası başlat.') },
  { id: 'gamble', name: T('Yazı mı Tura mı'), desc: T('Bir kumarı kazan.') },
  { id: 'relics_6', name: T('Rölik Avcısı'), desc: T('Tek seferde 6 rölik topla.') },
  { id: 'fort', name: T('Karakol Düştü'), desc: T('Bir hücum gecesinde düşman karakolunu düşür.') },
  { id: 'all_houses', name: T('Köy Ayakta'), desc: T('Tek bir ev kaybetmeden bir seferi kazan.') },
  { id: 'endless_5', name: T('Bitmeyen Gece'), desc: T('Sonsuz modda 5 gece dayan.') },
  { id: 'kills_1000', name: T('Bin Düşman'), desc: T('Toplam 1000 düşman yen.') },
  { id: 'bosses', name: T('Efendiler Mezarlığı'), desc: T('Her bossu en az bir kez yen.') },
  { id: 'chronicle', name: T('Kronikçi'), desc: T('Kronikte tüm birimleri gör.') },
  { id: 'vault', name: T('Dolu Hazine'), desc: T('Aile hazinesindeki tüm rölikleri aç.') },
  { id: 'daily', name: T('Günün Hükümdarı'), desc: T('Bir Günün Seferi oyna.') },
  { id: 'weekly_win', name: T('Haftanın Galibi'), desc: T('Bir Haftanın Seferini kazan.') },
  { id: 'heir', name: T('Kral Öldü, Yaşasın Kral'), desc: T('Bir kralın vasiyetiyle tahta çık.') },
  { id: 'last_stand', name: T('Son Direniş'), desc: T('Son Direnişten sonra geceyi kazan.') },
  { id: 'avenged', name: T('Kan Yerde Kalmaz'), desc: T('Bir öç gecesini kazan.') },
  { id: 'veteran', name: T('Üç Kralın Askeri'), desc: T('Aynı asker üçüncü kralına hizmet etsin.') },
  { id: 'relics_12', name: T('Rölik Ambarı'), desc: T('Tek seferde 12 rölik topla.') },
  { id: 'legendary', name: T('Efsane Elinde'), desc: T('Efsanevi bir rölik kazan.') },
  { id: 'gamble_5', name: T('Bileği Bükülmez'), desc: T('Tek seferde 5 kumar kazan.') },
  { id: 'gold_100', name: T('Ejderha Yatağı'), desc: T('Kesende aynı anda 100 altın bulunsun.') },
  { id: 'items_6', name: T('Tepeden Tırnağa'), desc: T('Aynı anda 6 birim eşya taşısın.') },
  { id: 'merge_50', name: T('Demir Döver Gibi'), desc: T('Tek seferde 50 birleşme yap.') },
  { id: 'untouched', name: T('Çiziksiz Taç'), desc: T('Kralın canı tamken bir seferi kazan.') },
  { id: 'hard', name: T('Zor Yol'), desc: T('Zor zorlukta kazan.') },
  { id: 'score_10k', name: T('Beş Haneli'), desc: T('Bir seferde 10.000 skora ulaş.') },
  { id: 'score_20k', name: T('Destan'), desc: T('Bir seferde 20.000 skora ulaş.') },
  { id: 'endless_10', name: T('Şafak Unutuldu'), desc: T('Sonsuz modda 10 gece dayan.') },
  { id: 'kills_10000', name: T('On Bin Düşman'), desc: T('Toplam 10.000 düşman yen.') },
  { id: 'runs_10', name: T('Onuncu Taç'), desc: T('10 sefer bitir.') },
  { id: 'runs_50', name: T('Uzun Hanedan'), desc: T('50 sefer bitir.') },
  { id: 'all_items', name: T('Pazarın Dostu'), desc: T('Pazardaki her eşyayı en az bir kez al.') },
  { id: 'lord_all', name: T('Altı Kez Durdu Çark'), desc: T('Çarkın Efendisini altı hükümdarla da yen.'), hidden: true },
];

interface AchStore { got: string[]; kills: number; rulersWon: string[]; bossesKilled: string[]; itemsBought: string[]; lordBy: string[]; runs: number }

type Steam = { unlock?: (id: string) => void; setStat?: (id: string, v: number) => void };
const steam = (): Steam | undefined => (typeof window === 'undefined' ? undefined : (window as unknown as { reelkeepSteam?: Steam }).reelkeepSteam);

export class Achievements {
  store: AchStore;
  /** newest unlock, for the toast */
  toast: { def: AchDef; at: number } | null = null;
  onUnlock: (def: AchDef) => void = () => {};

  constructor() {
    const s = load<Partial<AchStore>>(KEYS.achievements, {});
    const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
    this.store = { got: arr(s.got), kills: typeof s.kills === 'number' ? s.kills : 0, rulersWon: arr(s.rulersWon), bossesKilled: arr(s.bossesKilled), itemsBought: arr(s.itemsBought), lordBy: arr(s.lordBy), runs: typeof s.runs === 'number' ? s.runs : 0 };
    // Steam may have been offline when these unlocked: tell it again (idempotent)
    for (const id of this.store.got) try { steam()?.unlock?.(id.toUpperCase()); } catch { /* no Steam */ }
  }

  has(id: string) { return this.store.got.includes(id); }

  unlock(id: string) {
    if (this.has(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    this.store.got.push(id);
    this.save();
    try { steam()?.unlock?.(id.toUpperCase()); } catch { /* no Steam */ }
    this.toast = { def, at: performance.now() / 1000 };
    this.onUnlock(def);
  }

  save() { save(KEYS.achievements, this.store); }

  /** Live unlocks from a game's events. Returns the unsubscribe. */
  watch(game: Game, allBosses: string[]): () => void {
    let killsDirty = 0, gambles = 0, stoodTonight = false;
    // the player's own rules earn nothing
    if (game.options.custom) return () => {};
    if (game.state.units.some((u) => (u.vet ?? 0) >= 2)) this.unlock('veteran');
    return game.bus.onAny((e) => {
      switch (e.type) {
        case 'phaseChanged':
          if (e.phase === 'day' && e.night > 1) {
            this.unlock('first_night');
            if (e.night > 5) this.unlock('act_one');
            if (e.night > 10) this.unlock('act_two');
            if (game.state.endless && e.night - game.totalNights() > 5) this.unlock('endless_5');
            if (game.state.endless && e.night - game.totalNights() > 10) this.unlock('endless_10');
          }
          if (killsDirty) { killsDirty = 0; this.save(); try { steam()?.setStat?.('KILLS', this.store.kills); } catch { /* */ } }
          break;
        case 'enemyDied': {
          this.store.kills++; killsDirty++;
          if (this.store.kills >= 1000) this.unlock('kills_1000');
          if (this.store.kills >= 10000) this.unlock('kills_10000');
          if (game.reg.enemy(e.def).boss && !this.store.bossesKilled.includes(e.def)) {
            this.store.bossesKilled.push(e.def);
            this.save();
            if (allBosses.every((b) => this.store.bossesKilled.includes(b))) this.unlock('bosses');
          }
          break;
        }
        case 'unitMerged': if (e.tier >= 3) this.unlock('tier3'); if (game.state.stats.merges >= 50) this.unlock('merge_50'); break;
        case 'unitAbsorbed': if (e.lvl >= 5) this.unlock('level5'); if (e.combo) this.unlock('combo'); break;
        case 'unitPromoted': this.unlock('promote'); break;
        case 'stormStarted': this.unlock('storm'); break;
        case 'gambled': if (e.won) { this.unlock('gamble'); if (++gambles >= 5) this.unlock('gamble_5'); } break;
        case 'relicGained':
          if (game.state.relics.length >= 6) this.unlock('relics_6');
          if (game.state.relics.length >= 12) this.unlock('relics_12');
          if (game.reg.relic(e.relic).rarity === 'legendary') this.unlock('legendary');
          break;
        case 'nightWon': if (game.state.lastStand && stoodTonight) this.unlock('last_stand'); stoodTonight = false; break;
        case 'lastStand': stoodTonight = true; break;
        case 'avenged': this.unlock('avenged'); break;
        case 'goldChanged': if (game.state.gold >= 100) this.unlock('gold_100'); break;
        case 'itemBought':
          if (!this.store.itemsBought.includes(e.item)) { this.store.itemsBought.push(e.item); this.save(); }
          if (game.reg.content.items.every((i) => this.store.itemsBought.includes(i.id))) this.unlock('all_items');
          if (game.state.units.filter((u) => u.item).length >= 6) this.unlock('items_6');
          break;
        case 'fortFallen': this.unlock('fort'); break;
        case 'lordSlain': this.unlock('lord_slain'); break;
      }
    });
  }

  /** A run just ended (victory or defeat). */
  runEnded(game: Game, rulerIds: string[], ladderOpen: number, score = 0, first = true) {
    const s = game.state, o = game.options;
    const won = s.phase === 'victory';
    if (first) { this.store.runs++; this.save(); }
    if (this.store.runs >= 10) this.unlock('runs_10');
    if (this.store.runs >= 50) this.unlock('runs_50');
    if (score >= 10000) this.unlock('score_10k');
    if (score >= 20000) this.unlock('score_20k');
    if (o.seeded?.startsWith('d:')) this.unlock('daily');
    if (ladderOpen >= 5) this.unlock('ladder_5');
    if (!won) return;
    this.unlock('victory');
    if (o.difficulty === 'nightmare') this.unlock('nightmare');
    if (o.difficulty === 'hard') this.unlock('hard');
    if (s.kingHp >= game.kingMax()) this.unlock('untouched');
    if ((o.ladder ?? 0) >= 10) this.unlock('ladder_10');
    if (o.seeded?.startsWith('w:')) this.unlock('weekly_win');
    if (s.houses.length > 0 && s.houses.every((h) => h > 0)) this.unlock('all_houses');
    const r = o.ruler ?? 'berengar';
    if (s.lordSlain && !this.store.lordBy.includes(r)) { this.store.lordBy.push(r); this.save(); }
    if (rulerIds.length && rulerIds.every((id) => this.store.lordBy.includes(id))) this.unlock('lord_all');
    if (!this.store.rulersWon.includes(r)) { this.store.rulersWon.push(r); this.save(); }
    if (rulerIds.length && rulerIds.every((id) => this.store.rulersWon.includes(id))) this.unlock('all_rulers');
  }
}
