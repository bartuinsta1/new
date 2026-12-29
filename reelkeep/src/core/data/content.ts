// All game content in one place. Change numbers here, not in logic.
// Every id reference (symbol → unit, night → enemy, def → sprite) is checked
// by `validateContent` and by tests/registry.test.ts.

import type { ArmyGearDef, Balance, ClassDef, ComboDef, Content, EdictDef, EnemyDef, ItemDef, NightDef, OddPairDef, RelicDef, RulerDef, ScenarioDef, SymbolDef, TraitDef, UnitDef } from '../types';
import { T } from '../../i18n/index';

export const SYMBOLS: SymbolDef[] = [
  { id: 'shield', name: T('Kalkan'), kind: 'unit', unit: 'shieldbearer', price: 3, gildable: true, sprite: 'sym.shield' },
  { id: 'spear', name: T('Mızrak'), kind: 'unit', unit: 'spearman', price: 3, gildable: true, sprite: 'sym.spear' },
  { id: 'bow', name: T('Yay'), kind: 'unit', unit: 'archer', price: 3, gildable: true, sprite: 'sym.bow' },
  { id: 'sword', need: 7, name: T('Kılıç'), kind: 'unit', unit: 'knight', price: 5, gildable: true, sprite: 'sym.sword' },
  { id: 'cross', need: 7, name: T('Haç'), kind: 'unit', unit: 'priest', price: 5, gildable: true, sprite: 'sym.cross' },
  { id: 'potion', need: 7, name: T('Şişe'), kind: 'unit', unit: 'alchemist', price: 5, gildable: true, sprite: 'sym.potion' },
  { id: 'crown', need: 5, name: T('Taç'), kind: 'unit', unit: 'paladin', price: 14, gildable: true, sprite: 'sym.crown' },
  { id: 'boulder', need: 7, name: T('Taş'), kind: 'unit', unit: 'catapult', price: 7, gildable: true, sprite: 'sym.boulder' },
  { id: 'banner', need: 7, name: T('Sancak'), kind: 'unit', unit: 'bannerman', price: 6, gildable: true, sprite: 'sym.banner' },
  { id: 'pitchfork', name: T('Dirgen'), kind: 'unit', unit: 'militia', price: 2, gildable: true, sprite: 'sym.pitchfork' },
  { id: 'bolt', need: 7, name: T('Cıvata'), kind: 'unit', unit: 'arbalest', price: 5, gildable: true, sprite: 'sym.bolt' },
  { id: 'stake', need: 7, name: T('Kazık'), kind: 'unit', unit: 'hunter', price: 5, gildable: true, sprite: 'sym.stake' },
  { id: 'horseshoe', need: 7, name: T('Nal'), kind: 'unit', unit: 'rider', price: 6, gildable: true, sprite: 'sym.horseshoe' },
  { id: 'shovel', need: 7, name: T('Kürek'), kind: 'unit', unit: 'digger', price: 4, gildable: true, sprite: 'sym.shovel' },
  { id: 'fire', need: 7, name: T('Ateş'), kind: 'unit', unit: 'pyro', price: 6, gildable: true, sprite: 'sym.fire' },
  { id: 'skull', name: T('Kafatası'), kind: 'curse', lineUnit: 'revenant', sprite: 'sym.skull' },
  { id: 'coin', name: T('Altın'), kind: 'gold', price: 4, gildable: true, sprite: 'sym.coin' },
  // the Lord of the Reel throws these into the reel in the final act: dead cells, never win
  { id: 'chain', name: T('Zincir'), kind: 'lock', sprite: 'sym.chain' },
];

export const UNITS: UnitDef[] = [
  {
    id: 'shieldbearer', name: T('Kalkanlı'), role: 'melee', tags: ['demir', 'halk'], knockback: 6,
    hp: 70, atk: 4, range: 0, cooldown: 10,
    zoneBonus: { gate: { hp: 0.5 } }, sprite: 'unit.shieldbearer',
  },
  {
    id: 'spearman', name: T('Mızrakçı'), role: 'melee', tags: ['demir', 'halk'],
    hp: 42, atk: 8, range: 0, cooldown: 8,
    zoneBonus: { gate: { atk: 0.3 } }, sprite: 'unit.spearman',
  },
  {
    id: 'archer', name: T('Okçu'), role: 'ranged', tags: ['avci', 'halk'],
    hp: 22, atk: 6, range: 80, cooldown: 9,
    zoneBonus: { wall: { atk: 0.3 }, tower: { range: 40 } }, sprite: 'unit.archer',
  },
  {
    id: 'knight', name: T('Şövalye'), role: 'melee', tags: ['demir', 'soylu'],
    hp: 80, atk: 11, range: 0, cooldown: 9,
    zoneBonus: { gate: { atk: 0.2 }, courtyard: { hp: 0.3 } }, sprite: 'unit.knight',
  },
  {
    id: 'priest', name: T('Rahip'), role: 'healer', tags: ['kutsal', 'halk'], holy: true,
    hp: 26, atk: 5, range: 999, cooldown: 14,
    zoneBonus: { courtyard: { atk: 0.5 } }, sprite: 'unit.priest',
  },
  {
    id: 'alchemist', name: T('Simyacı'), role: 'splash', tags: ['kusatma', 'lanetli'],
    hp: 22, atk: 6, range: 70, cooldown: 14, splash: 14,
    zoneBonus: { tower: { atk: 0.4 }, wall: { range: 10 } }, sprite: 'unit.alchemist',
  },
  {
    id: 'catapult', name: T('Mancınık'), role: 'splash', tags: ['kusatma', 'demir'], knockback: 5,
    hp: 30, atk: 20, range: 150, cooldown: 30, splash: 22,
    zoneBonus: { tower: { range: 30, atk: 0.25 } }, sprite: 'unit.catapult',
  },
  {
    id: 'bannerman', name: T('Sancaktar'), role: 'support', tags: ['soylu', 'kutsal'],
    hp: 50, atk: 0, range: 0, cooldown: 10, aura: 0.15,
    zoneBonus: { gate: { hp: 0.3 }, courtyard: { hp: 0.3 } }, sprite: 'unit.bannerman',
  },
  {
    id: 'paladin', name: T('Kahraman Paladin'), role: 'melee', tags: ['kutsal', 'soylu'], hero: true, knockback: 10, holy: true,
    hp: 160, atk: 18, range: 0, cooldown: 8,
    zoneBonus: { gate: { hp: 0.3 } }, sprite: 'unit.paladin',
  },
  {
    id: 'revenant', name: T('Lanetli Şövalye'), role: 'melee', tags: ['lanetli', 'demir'],
    hp: 110, atk: 16, range: 0, cooldown: 9, upkeepKingDamage: 1,
    zoneBonus: {}, sprite: 'unit.revenant',
  },
  // ---- second wave of the army (bought at the Pazar, never in the starting pool)
  {
    id: 'militia', name: T('Köylü Milis'), role: 'melee', tags: ['halk', 'halk'],
    hp: 40, atk: 5, range: 0, cooldown: 8,
    zoneBonus: { gate: { hp: 0.2 }, courtyard: { atk: 0.2 } }, sprite: 'unit.militia',
    quirk: T('Halk iki kez sayılır. Dirgeni kendi yaptı, gurur duyuyor.'),
  },
  {
    id: 'arbalest', name: T('Kale Arbaletçisi'), role: 'ranged', tags: ['avci', 'demir'],
    hp: 34, atk: 13, range: 95, cooldown: 17,
    zoneBonus: { tower: { atk: 0.3 }, wall: { range: 15 } }, sprite: 'unit.arbalest',
    quirk: T('Yavaş kurar, sert vurur. Kurarken ıslık çalar.'),
  },
  {
    id: 'hunter', name: T('Cadı Avcısı'), role: 'ranged', holy: true, tags: ['avci', 'kutsal'],
    hp: 28, atk: 7, range: 85, cooldown: 10,
    zoneBonus: { wall: { atk: 0.25 } }, sprite: 'unit.hunter',
    quirk: T('Kutsal oklar: hayaletleri vurur. Herkesten şüphelenir, en çok da senden.'),
  },
  {
    id: 'rider', name: T('Atlı Silahşor'), role: 'melee', knockback: 5, tags: ['soylu', 'avci'],
    hp: 90, atk: 10, range: 0, cooldown: 8,
    zoneBonus: { courtyard: { atk: 0.3 } }, sprite: 'unit.rider',
    quirk: T('Vuruşu geri iter. Atı da vuruyor, ayrıca ücret istemiyor.'),
  },
  {
    id: 'digger', name: T('Mezar Kazıcı'), role: 'melee', tags: ['lanetli', 'halk'], curseAtk: 0.06,
    hp: 60, atk: 7, range: 0, cooldown: 9,
    zoneBonus: { courtyard: { hp: 0.3 } }, sprite: 'unit.digger',
    quirk: T('Lanet başına +%6 saldırı. Ölçünü aldı bile.'),
  },
  {
    id: 'pyro', name: T('Ateş Ustası'), role: 'splash', tags: ['kusatma', 'lanetli'],
    hp: 26, atk: 9, range: 80, cooldown: 16, splash: 20,
    zoneBonus: { tower: { atk: 0.3 }, wall: { atk: 0.15 } }, sprite: 'unit.pyro',
    quirk: T('Geniş ateş topu. Kaşları ilk gün gitti.'),
  },
  // ---- odd units: only an odd pairing brings them (Tuhaf Birleşimler)
  {
    id: 'penitent', name: T('Pişman İskelet'), role: 'healer', tags: ['kutsal', 'lanetli'], odd: true,
    hp: 46, atk: 9, range: 70, cooldown: 14, zoneBonus: { courtyard: { atk: 0.3 } }, sprite: 'unit.penitent',
    quirk: T('İyileştirir. Her seferinde özür diler. Kimse ne için olduğunu bilmiyor.'),
  },
  {
    id: 'heretic', name: T('Aforoz Rahip'), role: 'ranged', tags: ['lanetli', 'avci'], odd: true,
    hp: 30, atk: 9, range: 90, cooldown: 12, curseAtk: 0.12, zoneBonus: { wall: { atk: 0.2 } }, sprite: 'unit.heretic',
    quirk: T('Lanet başına +%12 saldırı. Kiliseden atıldı, pek de umursamadı.'),
  },
  {
    id: 'leaky', name: T('Patlak Simyacı'), role: 'splash', tags: ['kusatma', 'halk'], odd: true,
    hp: 26, atk: 11, range: 75, cooldown: 15, splash: 26, zoneBonus: { tower: { atk: 0.3 } }, sprite: 'unit.leaky',
    quirk: T('Geniş patlama. Kaşları yok. Neden olduğunu sorma.'),
  },
  {
    id: 'flask_cat', name: T('Şişe Mancınığı'), role: 'healer', tags: ['kusatma', 'kutsal'], odd: true,
    hp: 40, atk: 14, range: 160, cooldown: 20, zoneBonus: { tower: { atk: 0.3 } }, sprite: 'unit.flask_cat',
    quirk: T('İksiri fırlatarak iyileştirir. Bazen isabet eder.'),
  },
  {
    id: 'usurer', name: T('Tefeci Muhafız'), role: 'melee', tags: ['demir', 'soylu'], odd: true,
    hp: 230, atk: 7, range: 0, cooldown: 10, upkeepGold: 2, zoneBonus: { gate: { hp: 0.3 } }, sprite: 'unit.usurer',
    quirk: T('Çok dayanıklı. Her şafak 2 altın faiz ister. Makbuz kesmez.'),
  },
  {
    id: 'vain_ghoul', name: T('Kendini Beğenmiş Hortlak'), role: 'melee', tags: ['lanetli', 'soylu'], odd: true,
    hp: 80, atk: 12, range: 0, cooldown: 9, killGrow: 0.1, zoneBonus: { courtyard: { atk: 0.2 } }, sprite: 'unit.vain_ghoul',
    quirk: T('Her öldürmede +%10 saldırı (en çok 10). Aynaya bakmaya doyamaz.'),
  },
  {
    id: 'weeping', name: T('Ağlayan Şövalye'), role: 'melee', tags: ['demir', 'lanetli'], odd: true,
    hp: 120, atk: 10, range: 0, cooldown: 10, slow: 0.45, zoneBonus: { gate: { hp: 0.2 } }, sprite: 'unit.weeping',
    quirk: T('Vurduğunu ağlatır: 3 saniye %45 yavaş. Kendisi de ağlıyor.'),
  },
  {
    id: 'poet', name: T('Saray Şairi'), role: 'support', tags: ['soylu', 'halk'], odd: true,
    hp: 40, atk: 0, range: 0, cooldown: 10, aura: 0.1, auraAll: true, zoneBonus: {}, sprite: 'unit.poet',
    quirk: T('Savaşmaz, şiir okur: her bölgedeki herkese +%10 saldırı. Kafiyeler berbat.'),
  },
  {
    id: 'princess', name: T('Prenses Okçu'), role: 'ranged', tags: ['soylu', 'avci'], odd: true,
    hp: 30, atk: 10, range: 110, cooldown: 11, pierce: 2, zoneBonus: { wall: { atk: 0.3 } }, sprite: 'unit.princess',
    quirk: T('Tek okla iki düşman. Bunu her akşam yemekte anlatır.'),
  },
];

export const ENEMIES: EnemyDef[] = [
  { id: 'raider', name: T('Yağmacı'), hp: 40, atk: 5, speed: 12, cooldown: 10, bounty: 1, kingDamage: 1, sprite: 'enemy.raider' },
  { id: 'runner', name: T('Akıncı'), hp: 24, atk: 3, speed: 22, cooldown: 8, bounty: 1, kingDamage: 1, sprite: 'enemy.runner' },
  { id: 'brute', name: T('Zırhlı Kaba'), hp: 140, atk: 9, speed: 7, cooldown: 14, bounty: 2, kingDamage: 2, sprite: 'enemy.brute' },
  { id: 'ram', name: T('Koçbaşı'), hp: 260, atk: 28, speed: 5, cooldown: 20, bounty: 4, kingDamage: 5, siege: true, sprite: 'enemy.ram' },
  { id: 'baron', name: T('Yağmacı Baron'), hp: 1800, atk: 26, speed: 6, cooldown: 12, bounty: 20, kingDamage: 10, boss: true, summon: { enemy: 'raider', every: 8 }, sprite: 'enemy.baron' },
  { id: 'crossbow', name: T('Arbaletçi'), hp: 34, atk: 6, speed: 11, cooldown: 14, bounty: 2, kingDamage: 1, ranged: 60, sprite: 'enemy.crossbow' },
  { id: 'shaman', name: T('Veba Rahibi'), hp: 50, atk: 3, speed: 9, cooldown: 16, bounty: 3, kingDamage: 1, heal: 8, sprite: 'enemy.shaman' },
  { id: 'man_at_arms', name: T('Zırhlı Asker'), hp: 70, atk: 7, speed: 9, cooldown: 12, bounty: 2, kingDamage: 2, armor: 4, sprite: 'enemy.man_at_arms' },
  { id: 'plague_mother', name: T('Veba Anası'), hp: 2600, atk: 22, speed: 5, cooldown: 12, bounty: 30, kingDamage: 10, heal: 25, aura: 4, boss: true, sprite: 'enemy.plague_mother' },
  { id: 'reel_lord', name: T('Çarkın Efendisi'), hp: 1500, atk: 40, speed: 4, cooldown: 12, bounty: 0, kingDamage: 20, armor: 6, frenzyBelow: 0.35, boss: true, chainWard: 0.12,
    summon: { enemy: 'ghost', every: 8, count: 2, reel: ['ghost', 'harpy', 'berserker', 'assassin', 'skeleton', 'wolf'] }, sprite: 'enemy.reel_lord',
    lore: T('Hanedanın kurucusuyla anlaşmayı yapan varlık. Kendi çarkını çevirir, çıkanı sahaya salar. Her kırılmamış zinciri onu korur.') },
  { id: 'black_knight', name: T('Kara Şövalye'), hp: 3800, atk: 34, speed: 6, cooldown: 10, bounty: 50, kingDamage: 15, armor: 10, frenzyBelow: 0.5, boss: true, sprite: 'enemy.black_knight' },
  // alternate act bosses: each act's siege night brings one of two (picked by the seed)
  { id: 'siege_master', name: T('Mancınık Beyi'), hp: 1650, atk: 22, speed: 6, cooldown: 14, bounty: 22, kingDamage: 10, boss: true, siege: true, bombard: { range: 70, splash: 20 }, drums: 0.15, summon: { enemy: 'raider', every: 9 }, sprite: 'enemy.siege_master', lore: T('Taş atar, davul çaldırır. Kapına uzaktan vurur, yakına gelmez.') },
  { id: 'rat_king', name: T('Fare Kral'), hp: 2500, atk: 20, speed: 6, cooldown: 11, bounty: 30, kingDamage: 10, boss: true, poison: 4, regen: 6, summon: { enemy: 'rat', every: 5 }, sprite: 'enemy.rat_king', lore: T('Tacı kemirilmiş. Her beş saniyede sürüsüne yeni fare katar.') },
  { id: 'raven_queen', name: T('Kuzgun Kraliçe'), hp: 3400, atk: 30, speed: 6, cooldown: 11, bounty: 50, kingDamage: 15, armor: 4, boss: true, hex: 8, blink: true, frenzyBelow: 0.4, summon: { enemy: 'harpy', every: 9 }, sprite: 'enemy.raven_queen', lore: T('Kapıda kaybolur, avluda belirir. Gökyüzünü harpilerle doldurur.') },
  // ---- Savaş 2.0: each one plays differently
  { id: 'wolf', name: T('Kurt Postlu'), hp: 30, atk: 4, speed: 26, cooldown: 7, bounty: 1, kingDamage: 1, flank: true, sprite: 'enemy.wolf', lore: T('Sürüyle gelir, en zayıf muhafızın şeridine kayar.') },
  { id: 'bomber', name: T('Barutçu'), hp: 36, atk: 0, speed: 14, cooldown: 10, bounty: 2, kingDamage: 3, explode: { damage: 60, radius: 26 }, sprite: 'enemy.bomber', lore: T('Kapıda patlar, yanındakileri de yakar. Fitili kısa, sabrı daha kısa.') },
  { id: 'thief', name: T('Kese Hırsızı'), hp: 28, atk: 0, speed: 16, cooldown: 6, bounty: 3, kingDamage: 0, steal: 6, sprite: 'enemy.thief', lore: T('Muhafızlara bakmaz, surdan tırmanır, kraldan 6 altın çalar.') },
  { id: 'shieldwall', name: T('Kalkan Duvarı'), hp: 120, atk: 6, speed: 7, cooldown: 14, bounty: 2, kingDamage: 2, armor: 2, shieldWall: 0.6, sprite: 'enemy.shieldwall', lore: T('Arkasındakileri oklardan korur (%60). Onlar ona abi der.') },
  { id: 'necro', name: T('Ölü Çağıran'), hp: 70, atk: 4, speed: 8, cooldown: 16, bounty: 4, kingDamage: 2, ranged: 80, raise: { enemy: 'skeleton', every: 6 }, sprite: 'enemy.necro', lore: T('Düşenleri iskelet olarak kaldırır. Önce onu vur.') },
  { id: 'skeleton', name: T('Kalkan İskelet'), hp: 22, atk: 4, speed: 11, cooldown: 10, bounty: 0, kingDamage: 1, sprite: 'enemy.skeleton', lore: T('Az önce ölmüştü. Kabul etmiyor.') },
  { id: 'standard', name: T('Sancaklı Yağmacı'), hp: 60, atk: 5, speed: 10, cooldown: 12, bounty: 2, kingDamage: 1, rally: { radius: 40, atk: 0.25, speed: 0.2 }, sprite: 'enemy.standard', lore: T('Yakınındaki düşmanlar +%25 saldırı, +%20 hız.') },
  { id: 'berserker', name: T('Öfkeli Barbar'), hp: 90, atk: 9, speed: 12, cooldown: 10, bounty: 2, kingDamage: 2, berserk: 1, sprite: 'enemy.berserker', lore: T('Yaralandıkça hızlanır ve sertleşir. Yarım bırakma.') },
  { id: 'ogre', name: T('Sopalı Dev'), hp: 380, atk: 22, speed: 6, cooldown: 22, bounty: 5, kingDamage: 4, stun: 2, sprite: 'enemy.ogre', lore: T('Vurduğunu 2 saniye sersemletir. Kendisi hep sersem.') },
  { id: 'witch', name: T('Bataklık Cadısı'), hp: 55, atk: 4, speed: 8, cooldown: 14, bounty: 4, kingDamage: 2, ranged: 70, hex: 6, sprite: 'enemy.witch', lore: T('Yaşadıkça her 6 saniyede lanet +1. Kazanı evde kaldı.') },
  { id: 'harpy', name: T('Harpi'), hp: 34, atk: 6, speed: 18, cooldown: 10, bounty: 2, kingDamage: 1, fly: true, sprite: 'enemy.harpy', lore: T('Kapının üstünden uçar, surdakileri didikler. Yakın dövüşçüler yetişemez.') },
  { id: 'sapper', name: T('Lağımcı'), hp: 60, atk: 7, speed: 9, cooldown: 12, bounty: 2, kingDamage: 2, burrow: true, sprite: 'enemy.sapper', lore: T('Toprağın altından gelir, avluda çıkar. Kapı onu ilgilendirmez.') },
  { id: 'mangonel', name: T('Düşman Mancınığı'), hp: 200, atk: 30, speed: 5, cooldown: 40, bounty: 5, kingDamage: 4, siege: true, bombard: { range: 90, splash: 20 }, sprite: 'enemy.mangonel', lore: T('Uzakta durur, kapıya taş yağdırır. Okçular ona ulaşır.') },
  { id: 'ghost', name: T('Hayalet'), hp: 45, atk: 6, speed: 10, cooldown: 12, bounty: 3, kingDamage: 2, phantom: true, sprite: 'enemy.ghost', lore: T('Oklar içinden geçer. Kılıç, patlama ve kutsal güç işler.') },
  { id: 'troll', name: T('Köprü Trolü'), hp: 260, atk: 14, speed: 6, cooldown: 16, bounty: 4, kingDamage: 3, regen: 6, sprite: 'enemy.troll', lore: T('Saniyede 6 can yeniler. Hızlı öldür ya da hiç başlama.') },
  { id: 'assassin', name: T('Gölge Hançer'), hp: 40, atk: 12, speed: 14, cooldown: 9, bounty: 3, kingDamage: 3, blink: true, sprite: 'enemy.assassin', lore: T('Kapıya varınca dumanla avluya geçer. Bir kez.') },
  { id: 'golem', name: T('Taş Golem'), hp: 300, atk: 16, speed: 5, cooldown: 18, bounty: 3, kingDamage: 3, armor: 6, split: { enemy: 'pebble', count: 3 }, sprite: 'enemy.golem', lore: T('Ölünce üç çakıla bölünür. Çakıllar da kızgın.') },
  { id: 'pebble', name: T('Çakıl'), hp: 40, atk: 5, speed: 10, cooldown: 10, bounty: 0, kingDamage: 1, armor: 2, sprite: 'enemy.pebble', lore: T('Küçük ama inatçı.') },
  { id: 'lancer', name: T('Mızraklı Atlı'), hp: 80, atk: 10, speed: 24, cooldown: 12, bounty: 2, kingDamage: 2, charge: 3, sprite: 'enemy.lancer', lore: T('İlk darbesi üç kat. Sonrası sıradan.') },
  { id: 'drummer', name: T('Davulcu'), hp: 60, atk: 2, speed: 9, cooldown: 14, bounty: 3, kingDamage: 1, drums: 0.25, sprite: 'enemy.drummer', lore: T('Yaşadıkça herkes %25 hızlı yürür. Ritim duygusu yok.') },
  { id: 'rat', name: T('Veba Faresi'), hp: 14, atk: 2, speed: 20, cooldown: 6, bounty: 0, kingDamage: 1, poison: 4, sprite: 'enemy.rat', lore: T('Isırığı zehirler: 4 saniye boyunca can kaybı. Rahip temizler.') },
];

export const NIGHTS: NightDef[] = [
  // Every night brings someone new: the first time a raider shows up, it is the
  // night's lesson; later nights mix the lessons together.
  // ---- Perde I · Yağmacılar
  { id: 'n1', name: T('Birinci Gece'), act: 1, hpMult: 1.8, groups: [
    { enemy: 'raider', count: 5, start: 1, every: 2.4 },
    { enemy: 'thief', count: 1, start: 12, every: 1 },
  ] },
  { id: 'n2', name: T('Kurt Postlular'), act: 1, hpMult: 2.28, groups: [
    { enemy: 'raider', count: 10, start: 1, every: 1.5 },
    { enemy: 'runner', count: 4, start: 5, every: 2 },
    { enemy: 'wolf', count: 6, start: 8, every: 1.2 },
  ] },
  { id: 'n3', name: T('Hücum: Yağmacı Ağılı'), act: 1, hpMult: 2.71, lore: T('Kral orduyla yola çıktı. Ölmeye gidiyor. Ölemeyecek.'), assault: {
    fortHp: 700, treasury: 18, posts: [
      { enemy: 'raider', count: 5, post: 'gate' }, { enemy: 'brute', count: 1, post: 'gate' },
      { enemy: 'bomber', count: 2, post: 'gate' }, { enemy: 'crossbow', count: 2, post: 'wall' },
    ] }, groups: [
    { enemy: 'raider', count: 4, start: 12, every: 7 },
    { enemy: 'thief', count: 1, start: 20, every: 1 },
  ] },
  { id: 'n4', name: T('Davul ve Sancak'), act: 1, hpMult: 3.16, groups: [
    { enemy: 'raider', count: 14, start: 1, every: 1.1 },
    { enemy: 'standard', count: 2, start: 4, every: 8 },
    { enemy: 'drummer', count: 1, start: 6, every: 1 },
    { enemy: 'berserker', count: 4, start: 8, every: 3 },
    { enemy: 'wolf', count: 6, start: 3, every: 1.5 },
    { enemy: 'ram', count: 2, start: 12, every: 8 },
  ] },
  { id: 'n5', name: T('Kuşatma: Yağmacı Baron'), alt: { boss: 'baron', with: 'siege_master', name: T('Kuşatma: Mancınık Beyi') }, act: 1, hpMult: 3.65, groups: [
    { enemy: 'raider', count: 16, start: 1, every: 1.1 },
    { enemy: 'brute', count: 4, start: 5, every: 3.5 },
    { enemy: 'berserker', count: 3, start: 7, every: 4 },
    { enemy: 'bomber', count: 2, start: 10, every: 6 },
    { enemy: 'standard', count: 1, start: 11, every: 1 },
    { enemy: 'ram', count: 1, start: 20, every: 1 },
    { enemy: 'baron', count: 1, start: 12, every: 1 },
  ] },
  // ---- Perde II · Veba
  { id: 'n6', name: T('Hastalıklı Sis'), act: 2, hpMult: 6.02, groups: [
    { enemy: 'raider', count: 12, start: 1, every: 1.1 },
    { enemy: 'rat', count: 12, start: 3, every: 0.7 },
    { enemy: 'crossbow', count: 4, start: 6, every: 3 },
    { enemy: 'harpy', count: 4, start: 9, every: 2.5 },
  ] },
  { id: 'n7', name: T('Çan Susmaz'), act: 2, hpMult: 6.89, groups: [
    { enemy: 'raider', count: 12, start: 1, every: 1.1 },
    { enemy: 'necro', count: 2, start: 6, every: 8 },
    { enemy: 'man_at_arms', count: 4, start: 5, every: 3 },
    { enemy: 'ghost', count: 4, start: 9, every: 3 },
    { enemy: 'shaman', count: 1, start: 10, every: 1 },
  ] },
  { id: 'n8', name: T('Hücum: Veba Manastırı'), act: 2, hpMult: 8.32, lore: T('Manastırın çanı lanet için çalıyor. Kral ipini çekmeye gidiyor.'), assault: {
    fortHp: 1600, treasury: 30, posts: [
      { enemy: 'man_at_arms', count: 6, post: 'gate' }, { enemy: 'ghost', count: 3, post: 'gate' }, { enemy: 'troll', count: 1, post: 'gate' }, { enemy: 'berserker', count: 3, post: 'gate' },
      { enemy: 'witch', count: 1, post: 'wall' }, { enemy: 'crossbow', count: 4, post: 'wall' }, { enemy: 'shaman', count: 2, post: 'wall' },
    ] }, groups: [
    { enemy: 'rat', count: 8, start: 8, every: 3 },
    { enemy: 'skeleton', count: 4, start: 15, every: 6 },
  ] },
  { id: 'n9', name: T('Köprü Altında'), act: 2, hpMult: 9.05, groups: [
    { enemy: 'raider', count: 14, start: 1, every: 0.9 },
    { enemy: 'troll', count: 2, start: 6, every: 9 },
    { enemy: 'man_at_arms', count: 6, start: 4, every: 2 },
    { enemy: 'harpy', count: 6, start: 8, every: 2 },
    { enemy: 'necro', count: 1, start: 10, every: 1 },
    { enemy: 'thief', count: 3, start: 12, every: 4 },
    { enemy: 'sapper', count: 3, start: 9, every: 4 },
  ] },
  { id: 'n10', name: T('Kuşatma: Veba Anası'), alt: { boss: 'plague_mother', with: 'rat_king', name: T('Kuşatma: Fare Kral') }, act: 2, hpMult: 11.45, groups: [
    { enemy: 'raider', count: 14, start: 1, every: 1 },
    { enemy: 'rat', count: 10, start: 3, every: 1 },
    { enemy: 'ghost', count: 3, start: 6, every: 4 },
    { enemy: 'witch', count: 1, start: 8, every: 1 },
    { enemy: 'shaman', count: 2, start: 5, every: 5 },
    { enemy: 'plague_mother', count: 1, start: 14, every: 1 },
  ] },
  // ---- Perde III · Kara Şövalye
  { id: 'n11', name: T('Sancaklar Kararıyor'), act: 3, hpMult: 9.33, groups: [
    { enemy: 'raider', count: 14, start: 1, every: 0.9 },
    { enemy: 'shieldwall', count: 4, start: 3, every: 4 },
    { enemy: 'crossbow', count: 8, start: 5, every: 1.8 },
    { enemy: 'lancer', count: 5, start: 8, every: 3 },
    { enemy: 'standard', count: 2, start: 6, every: 8 },
  ] },
  { id: 'n12', name: T('Gölgeler ve Devler'), act: 3, hpMult: 9.97, groups: [
    { enemy: 'man_at_arms', count: 8, start: 2, every: 2 },
    { enemy: 'assassin', count: 5, start: 6, every: 3 },
    { enemy: 'ogre', count: 2, start: 8, every: 10 },
    { enemy: 'drummer', count: 1, start: 5, every: 1 },
    { enemy: 'crossbow', count: 6, start: 6, every: 2 },
  ] },
  { id: 'n13', name: T('Hücum: Kara Karakol'), act: 3, hpMult: 9.71, lore: T('Kara Şövalyenin karakolu. Kral en öne geçti. Yine.'), assault: {
    fortHp: 1700, treasury: 45, posts: [
      { enemy: 'shieldwall', count: 2, post: 'gate' }, { enemy: 'golem', count: 1, post: 'gate' }, { enemy: 'ogre', count: 1, post: 'gate' },
      { enemy: 'crossbow', count: 5, post: 'wall' }, { enemy: 'mangonel', count: 1, post: 'wall' },
    ] }, groups: [
    { enemy: 'lancer', count: 3, start: 10, every: 8 },
    { enemy: 'berserker', count: 2, start: 18, every: 8 },
  ] },
  { id: 'n14', name: T('Son Nöbet'), act: 3, hpMult: 9.41, groups: [
    { enemy: 'shieldwall', count: 6, start: 2, every: 3 },
    { enemy: 'crossbow', count: 6, start: 5, every: 1.8 },
    { enemy: 'berserker', count: 4, start: 4, every: 2.5 },
    { enemy: 'necro', count: 2, start: 8, every: 8 },
    { enemy: 'troll', count: 1, start: 10, every: 8 },
    { enemy: 'assassin', count: 3, start: 12, every: 3 },
    { enemy: 'witch', count: 1, start: 14, every: 1 },
  ] },
  { id: 'n15', name: T('Kuşatma: Kara Şövalye'), alt: { boss: 'black_knight', with: 'raven_queen', name: T('Kuşatma: Kuzgun Kraliçe') }, act: 3, hpMult: 10.53, groups: [
    { enemy: 'man_at_arms', count: 8, start: 2, every: 2 },
    { enemy: 'shieldwall', count: 3, start: 3, every: 5 },
    { enemy: 'crossbow', count: 6, start: 5, every: 2 },
    { enemy: 'lancer', count: 4, start: 7, every: 4 },
    { enemy: 'ogre', count: 1, start: 10, every: 1 },
    { enemy: 'mangonel', count: 1, start: 9, every: 1 },
    { enemy: 'drummer', count: 1, start: 12, every: 1 },
    { enemy: 'black_knight', count: 1, start: 16, every: 1 },
  ] },
];

// ---- Final: the fourth act of the run that marches on the Lord of the Reel
export const FINAL_NIGHTS: NightDef[] = [
  { id: 'f1', name: T('Çatlayan Gök'), act: 4, hpMult: 11.2, lordLocks: 2, lore: T('Gök bir çark gibi döndü. Efendi uyandı ve çarkına zincir attı.'), groups: [
    { enemy: 'ghost', count: 6, start: 2, every: 2.5 },
    { enemy: 'harpy', count: 6, start: 4, every: 2 },
    { enemy: 'lancer', count: 4, start: 6, every: 3 },
    { enemy: 'golem', count: 2, start: 9, every: 6 },
    { enemy: 'assassin', count: 3, start: 12, every: 3 },
    { enemy: 'witch', count: 1, start: 14, every: 1 },
  ] },
  { id: 'f2', name: T('Zincir Muhafızları'), act: 4, hpMult: 11.8, lordLocks: 3, lordStealsDie: true, lore: T('Efendi zarı çaldı. "Benimdi zaten."'), groups: [
    { enemy: 'man_at_arms', count: 8, start: 2, every: 2 },
    { enemy: 'shieldwall', count: 4, start: 3, every: 4 },
    { enemy: 'crossbow', count: 6, start: 5, every: 2 },
    { enemy: 'necro', count: 2, start: 8, every: 6 },
    { enemy: 'ogre', count: 2, start: 10, every: 6 },
    { enemy: 'drummer', count: 1, start: 12, every: 1 },
  ] },
  { id: 'f3', name: T('Hücum: Zincir Kalesi'), act: 4, hpMult: 11.4, lordLocks: 3, lore: T('Zincirler bu kaleden dökülüyor. Kral ordusunu kapısına dikti.'), assault: {
    fortHp: 2100, treasury: 60, posts: [
      { enemy: 'shieldwall', count: 3, post: 'gate' }, { enemy: 'golem', count: 1, post: 'gate' }, { enemy: 'troll', count: 1, post: 'gate' },
      { enemy: 'crossbow', count: 5, post: 'wall' }, { enemy: 'witch', count: 1, post: 'wall' }, { enemy: 'mangonel', count: 1, post: 'wall' },
    ] }, groups: [
    { enemy: 'ghost', count: 4, start: 8, every: 6 },
    { enemy: 'berserker', count: 3, start: 16, every: 7 },
  ] },
  { id: 'f4', name: T('Son Kehanet'), act: 4, hpMult: 12.0, lordLocks: 4, lore: T('Her eski düşman bir kez daha geldi. Çark onları geri çevirdi.'), groups: [
    { enemy: 'raider', count: 8, start: 2, every: 1.4 },
    { enemy: 'lancer', count: 4, start: 5, every: 3 },
    { enemy: 'necro', count: 2, start: 7, every: 8 },
    { enemy: 'assassin', count: 4, start: 9, every: 2.5 },
    { enemy: 'ogre', count: 2, start: 11, every: 6 },
    { enemy: 'black_knight', count: 1, start: 15, every: 1 },
  ] },
  { id: 'f5', name: T('Çarkın Efendisi'), act: 4, hpMult: 12.4, lordLocks: 4, lore: T('Sözleşmenin sonu. Kral en öne geçti. Bu kez ölebilir.'), groups: [
    { enemy: 'raider', count: 8, start: 2, every: 1.5 },
    { enemy: 'berserker', count: 4, start: 5, every: 3 },
    { enemy: 'ghost', count: 4, start: 8, every: 3 },
    { enemy: 'troll', count: 1, start: 10, every: 1 },
    { enemy: 'reel_lord', count: 1, start: 14, every: 1 },
  ] },
];

// ---- Pazar: gear one unit wears. Bought for a chosen unit; a merge keeps it.
// İz: born with one, inherited through Emdirme; the same İz twice becomes II (values doubled)
export const TRAITS: TraitDef[] = [
  { id: 'keen', name: T('Keskin'), desc: T('+%15 saldırı.'), atk: 0.15 },
  { id: 'sturdy', name: T('Sağlam'), desc: T('+%25 can.'), hp: 0.25 },
  { id: 'nimble', name: T('Çevik'), desc: T('Saldırı arası %10 kısa.'), haste: 0.1 },
  { id: 'piercing', name: T('Delici'), desc: T('Atış 1 düşmana daha işler.'), pierce: 1, roles: ['ranged'] },
  { id: 'farsight', name: T('Uzak Görüş'), desc: T('+15 menzil.'), range: 15, roles: ['ranged', 'splash', 'healer'] },
  { id: 'frost', name: T('Ayaz'), desc: T('Vuruş %20 yavaşlatır.'), slow: 0.2, roles: ['ranged', 'splash'] },
  { id: 'shove', name: T('İtici'), desc: T('Vuruş 4 geri iter.'), knockback: 4, roles: ['melee', 'splash'] },
  { id: 'thirst', name: T('Kana Susamış'), desc: T('Hasarın %10\'u kadar iyileşir.'), lifesteal: 0.1, roles: ['melee', 'ranged'] },
  { id: 'spiked', name: T('Dikenli'), desc: T('Vurana %20 geri döner.'), thorns: 0.2, roles: ['melee'] },
  { id: 'warded', name: T('Nazarlı'), desc: T('Sersemlemez, zehirlenmez.'), ward: true },
  { id: 'looter', name: T('Ganimetçi'), desc: T('Bitirdiği düşman +1 altın.'), bounty: 1, roles: ['melee', 'ranged'] },
  { id: 'blessed', name: T('Kutsal'), desc: T('Hayaletlere de işler.'), holy: true },
];

// Sınıf: at level 5 a unit picks one of its role's two classes
export const CLASSES: ClassDef[] = [
  { id: 'warden', name: T('Muhafız'), tag: T('Duvar'), role: 'melee', desc: T('+%50 can, vurana %20 geri döner.'), hp: 0.5, thorns: 0.2 },
  { id: 'veteran', name: T('Gazi'), tag: T('Vurucu'), role: 'melee', desc: T('+%35 saldırı, öldürdükçe büyür.'), atk: 0.35, killGrow: 0.03 },
  { id: 'arbalest', name: T('Arbaletçi'), tag: T('Vurucu'), role: 'ranged', desc: T('+%35 saldırı, 1 düşman daha deler, %10 yavaş.'), atk: 0.35, pierce: 1, haste: -0.1 },
  { id: 'ranger', name: T('Avcı'), tag: T('Çevik'), role: 'ranged', desc: T('%20 hızlı, +20 menzil.'), haste: 0.2, range: 20 },
  { id: 'gunner', name: T('Topçu'), tag: T('Vurucu'), role: 'splash', desc: T('+%40 saldırı.'), atk: 0.4 },
  { id: 'firebrand', name: T('Ateşçi'), tag: T('Kontrol'), role: 'splash', desc: T('Vuruş %30 yavaşlatır, +%15 saldırı.'), slow: 0.3, atk: 0.15 },
  { id: 'saint', name: T('Aziz'), tag: T('Şifa'), role: 'healer', desc: T('+%40 iyileştirme.'), atk: 0.4 },
  { id: 'physician', name: T('Hekim'), tag: T('Dayanık'), role: 'healer', desc: T('+%25 can, kutsal.'), hp: 0.25, holy: true, atk: 0.15 },
  { id: 'bannerlord', name: T('Sancaktar'), tag: T('Aura'), role: 'support', desc: T('Aura %50 güçlü.'), auraMult: 1.5, hp: 0.2 },
  { id: 'herald', name: T('Borazan'), tag: T('Yaygın'), role: 'support', desc: T('Aura tüm bölgelere yayılır.'), auraAll: true },
];

/** Kaynaşma: Emdirme of a unit with another role fuses them into one of these (one per role pair). */
export const COMBOS: ComboDef[] = [
  { id: 'pikethrower', name: T('Kargıcı'), tag: T('Yakın+Uzak'), roles: ['melee', 'ranged'], desc: T('+%20 saldırı, vuruşu 1 düşman daha deler.'), atk: 0.2, pierce: 1 },
  { id: 'templar', name: T('Ak Şövalye'), tag: T('Yakın+Şifa'), roles: ['melee', 'healer'], desc: T('+%30 can, vurduğunun %25\'i kadar iyileşir, kutsal.'), hp: 0.3, lifesteal: 0.25, holy: true },
  { id: 'crusher', name: T('Balyozcu'), tag: T('Yakın+Alan'), roles: ['melee', 'splash'], desc: T('+%25 saldırı, düşmanı geri savurur.'), atk: 0.25, knockback: 10 },
  { id: 'standardbearer', name: T('Bayraklı Er'), tag: T('Yakın+Sancak'), roles: ['melee', 'support'], desc: T('+%40 can, vurana %15 geri döner, ilk darbeyi savar.'), hp: 0.4, thorns: 0.15, ward: true },
  { id: 'blessedbow', name: T('Kutlu Okçu'), tag: T('Uzak+Şifa'), roles: ['ranged', 'healer'], desc: T('+%15 saldırı, kutsal, vurduğunun %15\'i kadar iyileşir.'), atk: 0.15, holy: true, lifesteal: 0.15 },
  { id: 'firearcher', name: T('Kor Okçusu'), tag: T('Uzak+Alan'), roles: ['ranged', 'splash'], desc: T('+%15 saldırı, vuruş %25 yavaşlatır, 1 düşman daha deler.'), atk: 0.15, slow: 0.25, pierce: 1 },
  { id: 'scout', name: T('Gözcü'), tag: T('Uzak+Sancak'), roles: ['ranged', 'support'], desc: T('+30 menzil, %15 hızlı, öldürdüğünden +1 altın.'), range: 30, haste: 0.15, bounty: 1 },
  { id: 'alchemist', name: T('Simyacı'), tag: T('Alan+Şifa'), roles: ['splash', 'healer'], desc: T('Vuruş %30 yavaşlatır, vurduğunun %20\'si kadar iyileşir, +%20 can.'), slow: 0.3, lifesteal: 0.2, hp: 0.2 },
  { id: 'siegemaster', name: T('Kuşatma Ustası'), tag: T('Alan+Sancak'), roles: ['splash', 'support'], desc: T('+%30 saldırı, +15 menzil, geri savurur.'), atk: 0.3, range: 15, knockback: 6 },
  { id: 'abbot', name: T('Başrahip'), tag: T('Şifa+Sancak'), roles: ['healer', 'support'], desc: T('+%30 güç, +%25 can, ilk darbeyi savar.'), atk: 0.3, hp: 0.25, ward: true },
];

/** Kor tezgâhı: army gear. Each level adds its effects again. */
const ALL_ROLES = ['melee', 'ranged', 'splash', 'healer', 'support'] as const;
export const ARMY_GEAR: ArmyGearDef[] = [
  { id: 'iron_fist', name: T('Demir Yumruk'), desc: T('Tüm birimler +%6 saldırı (seviye başına).'), costs: [3, 5, 8], sprite: 'item.whetstone',
    effects: ALL_ROLES.map((role) => ({ type: 'roleStat' as const, role, stat: 'atk' as const, amount: 0.06 })) },
  { id: 'shield_oil', name: T('Kalkan Yağı'), desc: T('Yakın dövüşçüler +%12 can (seviye başına).'), costs: [2, 4, 6], sprite: 'item.mail',
    effects: [{ type: 'roleStat', role: 'melee', stat: 'hp', amount: 0.12 }] },
  { id: 'archer_guide', name: T('Okçu Kılavuzu'), desc: T('Okçular +8 menzil, +%5 saldırı (seviye başına).'), costs: [2, 4, 6], sprite: 'item.string',
    effects: [{ type: 'roleStat', role: 'ranged', stat: 'range', amount: 8 }, { type: 'roleStat', role: 'ranged', stat: 'atk', amount: 0.05 }] },
  { id: 'war_drum', name: T('Savaş Davulu'), desc: T('Sancak auraları %15 güçlü (seviye başına).'), costs: [3, 5, 8], sprite: 'relic.horn',
    effects: [{ type: 'auraBoost', amount: 0.15 }] },
  { id: 'fate_hand', name: T('Kader Eli'), desc: T('Günde +1 Dürtme hakkı (seviye başına).'), costs: [4, 7, 10], sprite: 'relic.die',
    effects: [{ type: 'nudges', amount: 1 }] },
];

export const ITEMS: ItemDef[] = [
  { id: 'whetstone', name: T('Bileği Taşı'), desc: T('+%20 saldırı.'), price: 9, atk: 0.2, sprite: 'item.whetstone' },
  { id: 'mail', name: T('Zincir Zırh'), desc: T('+%40 can.'), price: 8, hp: 0.4, sprite: 'item.mail' },
  { id: 'boots', name: T('Çevik Çizme'), desc: T('Saldırı arası %15 kısa.'), price: 11, haste: 0.15, sprite: 'item.boots' },
  { id: 'string', name: T('Uzun Kiriş'), desc: T('+25 menzil.'), price: 7, range: 25, roles: ['ranged', 'splash', 'healer'], sprite: 'item.string' },
  { id: 'frost', name: T('Buz Taşı'), desc: T('Vuruşu yavaşlatır (%30, 3 sn).'), price: 9, slow: 0.3, sprite: 'item.frost' },
  { id: 'holy_water', name: T('Kutsal Su'), desc: T('Kutsal vuruş: hayaletleri oklar bile deler.'), price: 6, holy: true, sprite: 'item.holy' },
  { id: 'boss', name: T('Kalkan Kabarası'), desc: T('Vuruşu düşmanı 6 geri iter.'), price: 9, knockback: 6, roles: ['melee', 'splash'], sprite: 'item.boss' },
  { id: 'chalice', name: T('Kan Kadehi'), desc: T('Verdiği hasarın %15\'i kadar iyileşir.'), price: 11, lifesteal: 0.15, roles: ['melee', 'ranged', 'splash'], sprite: 'item.chalice' },
  { id: 'thorns', name: T('Dikenli Yelek'), desc: T('Ona vuran, vurduğunun üçte birini yer.'), price: 9, thorns: 0.35, sprite: 'item.thorns' },
  { id: 'amulet', name: T('Nazar Muskası'), desc: T('Sersemlemez, zehirlenmez. Nazar da değmez.'), price: 7, ward: true, sprite: 'item.amulet' },
  { id: 'fork', name: T('Çatal Ok'), desc: T('Atış bir düşmana daha işler.'), price: 13, pierce: 1, roles: ['ranged'], sprite: 'item.fork' },
  { id: 'rabbit', name: T('Tavşan Ayağı'), desc: T('Bitirdiği her düşman +1 altın. Tavşan için kötü haber.'), price: 7, bounty: 1, roles: ['melee', 'ranged', 'splash'], sprite: 'item.rabbit' },
  { id: 'lantern', name: T('Nöbetçi Feneri'), desc: T('+15 menzil, +%10 saldırı.'), price: 10, range: 15, atk: 0.1, roles: ['ranged', 'splash', 'healer'], sprite: 'item.lantern' },
  { id: 'oak_heart', name: T('Meşe Yürek'), desc: T('Her saniye canının %2\'si kadar iyileşir.'), price: 9, regen: 0.02, sprite: 'item.oak_heart' },
  { id: 'headsman', name: T('Cellat Baltası'), desc: T('Canı %15\'in altındaki düşmanı bitirir (bosslar hariç).'), price: 12, execute: 0.15, roles: ['melee', 'ranged', 'splash'], sprite: 'item.headsman' },
  { id: 'bear_pelt', name: T('Ayı Postu'), desc: T('+%25 can, vurana %15 geri döner.'), price: 11, hp: 0.25, thorns: 0.15, sprite: 'item.bear_pelt' },
  { id: 'rage_charm', name: T('Öfke Tılsımı'), desc: T('Canı yarının altındayken +%50 saldırı.'), price: 9, fury: 0.5, roles: ['melee', 'ranged', 'splash'], sprite: 'item.rage_charm' },
  { id: 'greatsword', name: T('Ağır Kılıç'), desc: T('+%50 saldırı ama %15 yavaş vurur.'), price: 12, atk: 0.5, haste: -0.15, roles: ['melee'], sprite: 'item.greatsword' },
  { id: 'raven_feather', name: T('Karga Tüyü'), desc: T('%25 daha sık vurur ama %20 az canlı.'), price: 10, haste: 0.25, hp: -0.2, sprite: 'item.raven_feather' },
  { id: 'silver_beads', name: T('Gümüş Tespih'), desc: T('Şifası +%40.'), price: 9, atk: 0.4, roles: ['healer'], sprite: 'item.silver_beads' },
  { id: 'black_powder', name: T('Kara Barut'), desc: T('+%25 saldırı, düşmanı 4 geri iter.'), price: 13, atk: 0.25, knockback: 4, roles: ['splash'], sprite: 'item.black_powder' },
  { id: 'fishing_net', name: T('Balıkçı Ağı'), desc: T('Vuruşu %20 yavaşlatır, +%20 can.'), price: 10, slow: 0.2, hp: 0.2, sprite: 'item.fishing_net' },
  { id: 'royal_pin', name: T('Kraliyet İğnesi'), desc: T('Bitirdiği her düşman +2 altın.'), price: 13, bounty: 2, roles: ['melee', 'ranged', 'splash'], sprite: 'item.royal_pin' },
  { id: 'silver_tip', name: T('Gümüş Ok Ucu'), desc: T('+%15 saldırı, kutsal: hayaletlere işler.'), price: 11, atk: 0.15, holy: true, roles: ['ranged'], sprite: 'item.silver_tip' },
];

export const RELICS: RelicDef[] = [
  // reel cores: they change the reel's math, not the army
  { id: 'mirror_reel', name: T('Ayna Makara'), desc: T('Günün ilk boş çevirmesinde 6. sütun 1. sütunu yansıtır.'), effects: [{ type: 'mirrorReel' }], sprite: 'relic.scales', rarity: 'rare' },
  { id: 'piggy_bank', name: T('Kumbara'), desc: T('Her çevirme kumbaraya 1 altın atar. 20 olunca kırılır: 30 altın.'), effects: [{ type: 'piggyBank', per: 1, at: 20, pay: 30 }], sprite: 'relic.chest' },
  { id: 'echo_mirror', name: T('Yankı Aynası'), desc: T('Boş çevirmede 2 eksik sembol de +1 Kor verir.'), effects: [{ type: 'echoKor' }], sprite: 'relic.horn' },
  { id: 'fate_hand_relic', name: T('Kader Eli'), desc: T('Günde +1 Dürtme hakkı.'), effects: [{ type: 'nudges', amount: 1 }], sprite: 'relic.die', rarity: 'rare' },
  { id: 'sticky_column', name: T('Yapışkan Sütun'), desc: T('Dürttüğün sütun bir sonraki çevirmede yerinde kalır.'), effects: [{ type: 'stickyNudge' }], sprite: 'relic.hinge' },
  { id: 'golden_gate', name: T('Altın Kapı'), desc: T('Kapı altınla kaplandı: +%40 can. Yağmacılar önce kazımayı dener.'), effects: [{ type: 'gateHp', amount: 0.4 }], sprite: 'relic.hinge', odd: true },
  { id: 'saint_bone', name: T('Aziz\'in Kemiği'), desc: T('Haç sembolü 1,5 sayılır.'), effects: [{ type: 'symbolWeight', symbol: 'cross', weight: 1.5 }], sprite: 'relic.bone' },
  { id: 'horn', name: T('Bereket Boynuzu'), desc: T('Altın sembolü 1,5 sayılır.'), effects: [{ type: 'symbolWeight', symbol: 'coin', weight: 1.5 }], sprite: 'relic.horn' },
  { id: 'archer_seal', name: T('Okçu Loncası Mührü'), desc: T('Surdaki birimler +%30 saldırı.'), effects: [{ type: 'zoneStat', zone: 'wall', stat: 'atk', amount: 0.3 }], sprite: 'sym.bow' },
  { id: 'spear_wall', name: T('Mızrak Ormanı'), desc: T('Kapıdaki birimler +%40 can.'), effects: [{ type: 'zoneStat', zone: 'gate', stat: 'hp', amount: 0.4 }], sprite: 'sym.spear' },
  { id: 'watchtower', name: T('Gözcü Kulesi'), desc: T('Kuledeki birimler +30 menzil, +%20 saldırı.'), effects: [{ type: 'zoneStat', zone: 'tower', stat: 'range', amount: 30 }, { type: 'zoneStat', zone: 'tower', stat: 'atk', amount: 0.2 }], sprite: 'relic.flag', rarity: 'rare' },
  { id: 'alchemy_book', name: T('Simya Kitabı'), desc: T('Alan hasarı +%50.'), effects: [{ type: 'roleStat', role: 'splash', stat: 'atk', amount: 0.5 }], sprite: 'relic.book', rarity: 'rare' },
  { id: 'rosary', name: T('Şifacı Tespihi'), desc: T('İyileştirme +%60.'), effects: [{ type: 'roleStat', role: 'healer', stat: 'atk', amount: 0.6 }], sprite: 'relic.beads' },
  { id: 'treasury', name: T('Kraliyet Hazinesi'), desc: T('Her şafak +5 altın.'), effects: [{ type: 'dawnGold', amount: 5 }], sprite: 'relic.chest', rarity: 'rare' },
  { id: 'scales', name: T('Tüccar Terazisi'), desc: T('Çevirme 1 altın ucuz.'), effects: [{ type: 'spinDiscount', amount: 1 }], sprite: 'relic.scales' },
  { id: 'oracle_die', name: T('Kâhinin Zarı'), desc: T('Kader Mührü 1 çevirme erken dolar.'), effects: [{ type: 'sealMax', amount: -1 }], sprite: 'relic.die', rarity: 'rare' },
  { id: 'iron_hinge', name: T('Demir Menteşe'), desc: T('Kapı canı +%50.'), effects: [{ type: 'gateHp', amount: 0.5 }], sprite: 'relic.hinge' },
  { id: 'throne_shield', name: T('Taht Kalkanı'), desc: T('Kral +6 can.'), effects: [{ type: 'kingHp', amount: 6 }], sprite: 'sym.shield' },
  { id: 'holy_water', name: T('Kutsal Su'), desc: T('Lanetin düşmana etkisi yarıya iner.'), effects: [{ type: 'curseWard', amount: 0.5 }], sprite: 'sym.potion', rarity: 'rare' },
  { id: 'siege_master', name: T('Kuşatma Ustası'), desc: T('Alan hasarı verenler +40 menzil, +%25 saldırı.'), effects: [{ type: 'roleStat', role: 'splash', stat: 'range', amount: 40 }, { type: 'roleStat', role: 'splash', stat: 'atk', amount: 0.25 }], sprite: 'sym.boulder', rarity: 'rare' },
  { id: 'war_banner', name: T('Savaş Sancağı'), desc: T('Sancaktarların etkisi iki katına çıkar.'), effects: [{ type: 'auraBoost', amount: 1 }], sprite: 'sym.banner', rarity: 'legendary' },
  { id: 'stonemason', name: T('Taşçı Loncası'), desc: T('Taş ve Sancak sembolleri 1,5 sayılır.'), effects: [{ type: 'symbolWeight', symbol: 'boulder', weight: 1.5 }, { type: 'symbolWeight', symbol: 'banner', weight: 1.5 }], sprite: 'relic.hinge' },
  { id: 'hero_crest', name: T('Kahraman Arması'), desc: T('Taç sembolü 1,5 sayılır.'), effects: [{ type: 'symbolWeight', symbol: 'crown', weight: 1.5 }], sprite: 'sym.crown' },
  { id: 'tower_annex', name: T('Kule Eklentisi'), desc: T('Kulede +1 yuva.'), effects: [{ type: 'zoneCapacity', zone: 'tower', amount: 1 }], sprite: 'relic.flag', rarity: 'rare' },
  { id: 'wide_court', name: T('Geniş Avlu'), desc: T('Avluda +1 yuva, avludakiler +%15 can.'), effects: [{ type: 'zoneCapacity', zone: 'courtyard', amount: 1 }, { type: 'zoneStat', zone: 'courtyard', stat: 'hp', amount: 0.15 }], sprite: 'sym.shield', rarity: 'rare' },
  { id: 'reel_crown', name: T('Çarkın Tacı'), desc: T('Surda ve kapıda +1 yuva.'), effects: [{ type: 'zoneCapacity', zone: 'wall', amount: 1 }, { type: 'zoneCapacity', zone: 'gate', amount: 1 }], sprite: 'sym.crown', rarity: 'legendary' },
  { id: 'dragon_hoard', name: T('Ejder Hazinesi'), desc: T('Her şafak +8 altın, çevirme 1 altın ucuz.'), effects: [{ type: 'dawnGold', amount: 8 }, { type: 'spinDiscount', amount: 1 }], sprite: 'relic.chest', rarity: 'legendary' },
  { id: 'saints_choir', name: T('Azizler Korosu'), desc: T('İyileştirme +%100, kral +8 can.'), effects: [{ type: 'roleStat', role: 'healer', stat: 'atk', amount: 1 }, { type: 'kingHp', amount: 8 }], sprite: 'relic.beads', rarity: 'legendary' },
  { id: 'black_steel', name: T('Kara Çelik'), desc: T('Tüm yakın dövüşçüler +%40 saldırı, kapıdakiler +%40 can.'), effects: [{ type: 'roleStat', role: 'melee', stat: 'atk', amount: 0.4 }, { type: 'zoneStat', zone: 'gate', stat: 'hp', amount: 0.4 }], sprite: 'sym.sword', rarity: 'legendary' },
  { id: 'iron_discipline', name: T('Demir Disiplin'), desc: T('Yakın dövüşçüler +%25 saldırı ve can.'), effects: [{ type: 'roleStat', role: 'melee', stat: 'atk', amount: 0.25 }, { type: 'roleStat', role: 'melee', stat: 'hp', amount: 0.25 }], sprite: 'sym.sword', rarity: 'rare' },
  // rule-benders: each one changes how the player wants to play, not only a number
  { id: 'morning_star', name: T('Sabah Yıldızı'), desc: T('Günün ilk çevirmesi bedava.'), effects: [{ type: 'freeSpins', amount: 1 }], sprite: 'relic.morning_star' },
  { id: 'skull_purse', name: T('Kafatası Kesesi'), desc: T('Kafatasları lanet getirince kesesinden 4 altın düşer.'), effects: [{ type: 'skullGold', amount: 4 }], sprite: 'relic.skull_purse' },
  { id: 'wax_seal', name: T('Kral Mumu'), desc: T('Kader Mührü dolunca +3 altın ve +1 Kor.'), effects: [{ type: 'sealGift', gold: 3, kor: 1 }], sprite: 'relic.wax_seal' },
  { id: 'lucky_shoe', name: T('Uğurlu Nal'), desc: T('Üst üste kazanınca gelen ikramiye 2 altın daha büyüyebilir.'), effects: [{ type: 'streakCap', amount: 2 }], sprite: 'relic.lucky_shoe' },
  { id: 'union_ring', name: T('Birlik Yüzüğü'), desc: T('Her birleşme +2 altın. Düğün gibi, ama kârlı.'), effects: [{ type: 'mergeGold', amount: 2 }], sprite: 'relic.union_ring' },
  { id: 'coward_coin', name: T('Korkak Akçe'), desc: T('Kaybettiğin kumarın yarısı geri gelir.'), effects: [{ type: 'gambleSafe' }], sprite: 'relic.coward_coin' },
  { id: 'votive_candle', name: T('Adak Mumu'), desc: T('Sönen rünler artık lanet getirmez.'), effects: [{ type: 'calmRunes' }], sprite: 'relic.votive_candle' },
  { id: 'merchant_ring', name: T('Tüccar Yüzüğü'), desc: T('Pazar eşyaları %20 ucuz.'), effects: [{ type: 'itemDiscount', amount: 0.2 }], sprite: 'relic.merchant_ring' },
  { id: 'usurer_ledger', name: T('Faiz Defteri'), desc: T('Biriktirdiğin altının şafak faizi 3 altın daha artabilir.'), effects: [{ type: 'interestMax', amount: 3 }], sprite: 'relic.usurer_ledger' },
  { id: 'eye_coins', name: T('Göz Akçesi'), desc: T('Gece düşen her asker şafakta 2 altın bırakır.'), effects: [{ type: 'fallenGold', amount: 2 }], sprite: 'relic.eye_coins' },
  { id: 'spiked_gate', name: T('Dikenli Kapı'), desc: T('Kapıya vuran, vurduğunun iki katını yer.'), effects: [{ type: 'gateThorns', amount: 2 }], sprite: 'relic.spiked_gate' },
  { id: 'war_paint', name: T('Savaş Boyası'), desc: T('Gecenin ilk 12 saniyesinde herkes +%30 saldırı.'), effects: [{ type: 'duskAtk', amount: 0.3, seconds: 12 }], sprite: 'relic.war_paint' },
  { id: 'lone_sword', name: T('Yalnız Kılıç'), desc: T('Bölgesinde tek başına duran birim +%60 saldırı.'), effects: [{ type: 'loneWolf', amount: 0.6 }], sprite: 'relic.lone_sword' },
  { id: 'cellar_key', name: T('Mahzen Anahtarı'), desc: T('Yenilen her 5. düşman +1 altın.'), effects: [{ type: 'killGold', every: 5 }], sprite: 'relic.cellar_key' },
  { id: 'training_dummy', name: T('Talim Mankeni'), desc: T('Yedekteki birimler her şafak tecrübe kazanır.'), effects: [{ type: 'benchXp', amount: 1 }], sprite: 'relic.training_dummy' },
  { id: 'frost_quiver', name: T('Buzlu Sadak'), desc: T('Okçuların vuruşu 2 sn boyunca %20 yavaşlatır.'), effects: [{ type: 'chillShots', slow: 0.2 }], sprite: 'relic.frost_quiver' },
  { id: 'village_bell', name: T('Köy Çanı'), desc: T('Ayakta kalan her ev herkese +%1,5 saldırı verir.'), effects: [{ type: 'houseAtk', amount: 0.015 }], sprite: 'relic.village_bell' },
  { id: 'ancestor_skull', name: T('Ata Kafatası'), desc: T('Taşıdığın her rölik herkese +%2 saldırı verir.'), effects: [{ type: 'relicAtk', amount: 0.02 }], sprite: 'relic.ancestor_skull' },
  { id: 'hourglass', name: T('Kırık Kum Saati'), desc: T('Herkes %10 daha sık vurur.'), effects: [{ type: 'haste', amount: 0.1 }], sprite: 'relic.hourglass', rarity: 'rare' },
  { id: 'phoenix_feather', name: T('Anka Tüyü'), desc: T('Her gece ilk düşen asker yarı canla ayağa kalkar.'), effects: [{ type: 'phoenix', count: 1 }], sprite: 'relic.phoenix_feather', rarity: 'rare' },
  { id: 'butcher_hook', name: T('Kasap Kancası'), desc: T('Canı %12\'nin altına inen düşman o vuruşla ölür (bosslar hariç).'), effects: [{ type: 'execute', below: 0.12 }], sprite: 'relic.butcher_hook', rarity: 'rare' },
  { id: 'third_eye', name: T('Üçüncü Göz'), desc: T('Her birimin 4. vuruşu iki kat işler.'), effects: [{ type: 'nthHit', n: 4, mult: 2 }], sprite: 'relic.third_eye', rarity: 'rare' },
  { id: 'giant_tooth', name: T('Dev Dişi'), desc: T('Bosslara +%35 hasar.'), effects: [{ type: 'bossSlayer', amount: 0.35 }], sprite: 'relic.giant_tooth', rarity: 'rare' },
  { id: 'blood_vow', name: T('Kan Yemini'), desc: T('Yakın dövüşçüler verdikleri hasarın %10\'u kadar iyileşir.'), effects: [{ type: 'vamp', role: 'melee', amount: 0.1 }], sprite: 'relic.blood_vow', rarity: 'rare' },
  { id: 'golden_fang', name: T('Altın Diş'), desc: T('Kesendeki her 4 altın herkese +%1 saldırı verir (en çok +%25).'), effects: [{ type: 'goldAtk', per: 4, max: 0.25 }], sprite: 'relic.golden_fang', rarity: 'rare' },
  { id: 'second_die', name: T('İkiz Zar'), desc: T('Günde +1 zar atışı.'), effects: [{ type: 'dieThrows', amount: 1 }], sprite: 'relic.second_die', rarity: 'rare' },
  { id: 'star_map', name: T('Yıldız Haritası'), desc: T('Yıldızlı birimler, birinciden sonraki her yıldız için +%12 saldırı.'), effects: [{ type: 'starAtk', amount: 0.12 }], sprite: 'relic.star_map', rarity: 'rare' },
  { id: 'recruit_horn', name: T('Acemi Borusu'), desc: T('Çarktan gelen her 8. asker bir yıldız fazla gelir.'), effects: [{ type: 'nthStar', n: 8 }], sprite: 'relic.recruit_horn', rarity: 'rare' },
  { id: 'ember_lantern', name: T('Kor Feneri'), desc: T('Her şafak +1 Kor.'), effects: [{ type: 'dawnKor', amount: 1 }], sprite: 'relic.ember_lantern', rarity: 'rare' },
  { id: 'last_wall', name: T('Son Duvar'), desc: T('Kapı kırıkken herkes +%40 saldırı.'), effects: [{ type: 'gateBrokenAtk', amount: 0.4 }], sprite: 'relic.last_wall', rarity: 'rare' },
  { id: 'healing_spring', name: T('Şifalı Pınar'), desc: T('Kazanılan her gecenin sabahı kral 2 can iyileşir.'), effects: [{ type: 'dawnHeal', amount: 2 }], sprite: 'relic.healing_spring', rarity: 'rare' },
  { id: 'bottled_storm', name: T('Şişedeki Fırtına'), desc: T('Lanet Fırtınası 3 bedava çevirme daha uzun sürer.'), effects: [{ type: 'stormSpins', amount: 3 }], sprite: 'relic.bottled_storm', rarity: 'rare' },
  { id: 'devils_contract', name: T('Şeytan Sözleşmesi'), desc: T('Herkes +%45 saldırı. Bedeli: kral 5 can eksik.'), effects: [{ type: 'allStat', stat: 'atk', amount: 0.45 }, { type: 'kingHp', amount: -5 }], sprite: 'relic.devils_contract', rarity: 'legendary' },
  { id: 'undying_army', name: T('Sönmeyen Ordu'), desc: T('Her gece ilk 4 düşen asker yarı canla ayağa kalkar.'), effects: [{ type: 'phoenix', count: 4 }], sprite: 'relic.undying_army', rarity: 'legendary' },
  { id: 'midas_hand', name: T('Midas Eli'), desc: T('Altın sembolü 2 sayılır, kesendeki her 4 altın +%1 saldırı (en çok +%30).'), effects: [{ type: 'symbolWeight', symbol: 'coin', weight: 2 }, { type: 'goldAtk', per: 4, max: 0.3 }], sprite: 'relic.midas_hand', rarity: 'legendary' },
  { id: 'clockwork_heart', name: T('Çark Yürek'), desc: T('Herkes %18 daha sık vurur, günün ilk 2 çevirmesi bedava.'), effects: [{ type: 'haste', amount: 0.18 }, { type: 'freeSpins', amount: 2 }], sprite: 'relic.clockwork_heart', rarity: 'legendary' },
];

/** Village buildings: chosen when the village grows; folded into the modifiers like relics. */
export const BUILDINGS: RelicDef[] = [
  { id: 'bld_forge', name: T('Demirci'), desc: T('Tüm birimler +%12 saldırı, yakın dövüşçüler +%15 can.'), effects: [...ALL_ROLES.map((role) => ({ type: 'roleStat' as const, role, stat: 'atk' as const, amount: 0.12 })), { type: 'roleStat', role: 'melee', stat: 'hp', amount: 0.15 }], sprite: 'sym.sword', building: true },
  { id: 'bld_church', name: T('Kilise'), desc: T('İyileştirme +%40, kral +3 can.'), effects: [{ type: 'roleStat', role: 'healer', stat: 'atk', amount: 0.4 }, { type: 'kingHp', amount: 3 }], sprite: 'sym.cross', building: true },
  { id: 'bld_stable', name: T('Ahır'), desc: T('Kapıdakiler +%25 can.'), effects: [{ type: 'zoneStat', zone: 'gate', stat: 'hp', amount: 0.25 }], sprite: 'sym.shield', building: true },
  { id: 'bld_archery', name: T('Ok Atölyesi'), desc: T('Surdakiler +%20 saldırı, kuledekiler +15 menzil.'), effects: [{ type: 'zoneStat', zone: 'wall', stat: 'atk', amount: 0.2 }, { type: 'zoneStat', zone: 'tower', stat: 'range', amount: 15 }], sprite: 'sym.bow', building: true },
  { id: 'bld_tavern', name: T('Meyhane'), desc: T('Çevirme 1 altın ucuz.'), effects: [{ type: 'spinDiscount', amount: 1 }], sprite: 'relic.horn', building: true },
  { id: 'bld_market', name: T('Pazar Yeri'), desc: T('Her şafak +3 altın.'), effects: [{ type: 'dawnGold', amount: 3 }], sprite: 'sym.coin', building: true },
  { id: 'bld_graveyard', name: T('Mezarlık'), desc: T('Lanetin düşmana etkisi %30 azalır.'), effects: [{ type: 'curseWard', amount: 0.3 }], sprite: 'sym.skull', building: true },
  { id: 'bld_well', name: T('Kuyu'), desc: T('Kapı canı +%25.'), effects: [{ type: 'gateHp', amount: 0.25 }], sprite: 'relic.cauldron', building: true },
  { id: 'bld_watchtower', name: T('Gözcü Kulesi'), desc: T('Kulede +1 yuva.'), effects: [{ type: 'zoneCapacity', zone: 'tower', amount: 1 }], sprite: 'relic.flag', building: true },
];

/** Siege scenarios: two are offered at the start of each act (act I always offers the plain raid). */
export const SCENARIOS: ScenarioDef[] = [
  { id: 'raid', act: 1, name: T('Yağmacı Baskını'), goal: T('Perdeyi bitir, Yağmacı Baron’u devir.'), rule: T('Ek kural yok.'), reward: T('Perde sonunda +15 altın.'), sprite: 'sym.sword', actGold: 15 },
  { id: 'convoy', act: 1, name: T('Hasat Konvoyu'), goal: T('Savunma gecesini kapı yarı canın üstündeyken bitir: konvoy geçer.'), rule: T('Düşmanlar %10 hızlı.'), reward: T('Geçen her konvoy: +1 ev, +6 altın.'), sprite: 'sym.coin', enemySpeed: 0.1, convoy: 6 },
  { id: 'narrows', act: 1, name: T('Dar Geçit'), goal: T('Perdeyi bitir.'), rule: T('Düşmanlar tek sıra, aralıklı gelir ama %15 dayanıklı.'), reward: T('Perde sonunda nadir rölik seçimi.'), sprite: 'sym.spear', spread: 1.4, enemyHp: 1.15, actRelic: 1 },
  { id: 'fog', act: 2, name: T('Hastalıklı Sis'), goal: T('Veba Anası’nı devir.'), rule: T('Okçu ve mancınık menzili kısalır, şifacılar +%50.'), reward: T('Perde sonunda nadir rölik seçimi.'), sprite: 'sym.potion', effects: [{ type: 'roleStat', role: 'ranged', stat: 'range', amount: -25 }, { type: 'roleStat', role: 'splash', stat: 'range', amount: -25 }, { type: 'roleStat', role: 'healer', stat: 'atk', amount: 0.5 }], actRelic: 1 },
  { id: 'bell', act: 2, name: T('Çan Kulesi'), goal: T('Çan susmadan perdeyi bitir.'), rule: T('Çan çaldıkça düşmanlar hızlanır (gece boyunca %40’a kadar).'), reward: T('Sandığı yeniden çevirmek bedava; perde sonunda +20 altın.'), sprite: 'relic.flag', speedRamp: 0.006, speedRampMax: 0.4, freeReroll: true, actGold: 20 },
  { id: 'market', act: 2, name: T('Veba Pazarı'), goal: T('Perdeyi bitir.'), rule: T('Düşmanlar %10 dayanıklı.'), reward: T('Pazar eşyaları %40 ucuz.'), sprite: 'relic.scales', enemyHp: 1.1, itemPrice: 0.6 },
  { id: 'iron', act: 3, name: T('Demir Yürüyüş'), goal: T('Kara Şövalye’yi devir.'), rule: T('Düşmanlar zırhlı: her düşmana ilk darbe yarım işler.'), reward: T('Sandıktaki her ödül bir kopya fazla sayılır.'), sprite: 'sym.shield', armor: true, chestBoost: true },
  { id: 'fire', act: 3, name: T('Yanan Köprü'), goal: T('Köyü ayakta tut.'), rule: T('Her savunma gecesi bir ev alev alır.'), reward: T('Köy vergisi iki katı.'), sprite: 'relic.cauldron', burnHouse: true, taxMult: 2 },
  { id: 'vigil', act: 3, name: T('Son Nöbet'), goal: T('Kral hiç hasar almasın.'), rule: T('Kral hasar alırsa o sabah sandık gelmez.'), reward: T('Kral hasar almazsa sandık altın olur (taç garanti).'), sprite: 'sym.crown', vigil: true },
];

export const EDICTS: EdictDef[] = [
  { id: 'rally', name: T('Seferberlik'), desc: T('Tüm birimler tam iyileşir, 8 sn boyunca +%50 saldırı.'), effect: { type: 'rally', atk: 0.5, seconds: 8 }, sprite: 'relic.flag', assault: 'horn' },
  { id: 'oil', name: T('Kaynar Yağ'), desc: T('Kapının önündeki tüm düşmanlara 70 hasar.'), effect: { type: 'oil', damage: 70, reach: 45 }, sprite: 'relic.cauldron', assault: 'volley' },
  { id: 'repair', name: T('Marangozlar'), desc: T('Kapı canının %50’si onarılır (kırıksa yeniden kurulur).'), effect: { type: 'repair', fraction: 0.5 }, sprite: 'relic.hinge', assault: 'ram' },
  { id: 'frost', name: T('Buz Rüzgârı'), desc: T('Tüm düşmanlar 6 sn boyunca %50 yavaşlar.'), effect: { type: 'frost', slow: 0.5, seconds: 6 }, sprite: 'relic.beads', assault: 'volley' },
  { id: 'bells', name: T('Kilise Çanları'), desc: T('Tüm düşmanlar 2.5 sn sersemler (bosslar yarısı kadar).'), effect: { type: 'stun', seconds: 2.5 }, sprite: 'sym.cross', assault: 'horn' },
  { id: 'tithe', name: T('Zorla Vergi'), desc: T('Hemen 4 altın, her gece için +1 altın daha.'), effect: { type: 'gold', base: 4, perNight: 1 }, sprite: 'sym.coin', assault: 'warcry' },
];

/** On a Hücum night the day's edict is read as its marching counterpart. */
export const ASSAULT_EDICTS: EdictDef[] = [
  { id: 'horn', name: T('Hücum Borusu'), desc: T('Ordu tam iyileşir, 8 sn boyunca +%50 saldırı.'), effect: { type: 'rally', atk: 0.5, seconds: 8 }, sprite: 'relic.horn' },
  { id: 'volley', name: T('Ok Yağmuru'), desc: T('Kaledeki tüm savunuculara 60 hasar.'), effect: { type: 'volley', damage: 60 }, sprite: 'sym.bow' },
  { id: 'ram', name: T('Koçbaşı'), desc: T('Kale kapısı canının %20’sini kaybeder.'), effect: { type: 'ram', fraction: 0.2 }, sprite: 'relic.hinge' },
  { id: 'warcry', name: T('Savaş Davulları'), desc: T('12 sn boyunca ordu +%35 saldırı.'), effect: { type: 'warcry', atk: 0.35, seconds: 12 }, sprite: 'relic.horn' },
];

export const BALANCE: Balance = {
  approachX: 50,
  approachSprint: 3,
  startGold: 14,
  spinBaseCost: 2,
  spinCostPerNight: 0.5,
  spinCostStepEvery: 2,
  nudgesPerDay: 1,
  korAssault: 2,
  korBoss: 3,
  nightRewardBase: 8,
  nightRewardPerNight: 2,
  kingHp: 20,
  gateHp: 200,
  gateRepairPerDay: 0.5,
  gateBlock: 2,
  difficulty: 1.34,
  interestPer: 10,
  interestMax: 4,
  sealMax: 4,
  benchSize: 8,
  zoneCapacity: { wall: 5, gate: 3, courtyard: 3, tower: 2 },
  zoneX: { wall: 190, gate: 200, courtyard: 228, tower: 262 },
  kingX: 268,
  spawnX: 0,
  meleeReach: 10,
  tierMultiplier: 1.8,
  maxTier: 3,
  sellValue: [0, 1, 3, 9],
  winCount: 8,
  coinCount: 5,
  coinPay: [2, 4, 8],
  skullCount: 5,
  summonCap: 3,
  fateCells: 4,
  stormCrowns: 5,
  stormSpins: 5,
  stormRetrigger: 5,
  stormExtra: 3,
  curseHpPerStack: 0.05,
  startingPool: { shield: 4, spear: 4, bow: 4, sword: 2, cross: 2, potion: 2, crown: 1, skull: 2, coin: 3 },
  forgeOffers: 3,
  itemOffers: 4,
  itemPriceAct: 0.5,
  itemReroll: 2,
  atkPerHp: 0.3,
  assaultKingDamage: 4,
  forgeRemoveBase: 3,
  forgeRemoveStep: 1,
  forgeGildBase: 6,
  forgeGildStep: 2,
  gildWeight: 1.5,
  minPoolSize: 6,
  relicChoices: 3,
  houseStart: 3,
  houseMax: 14,
  houseRepair: 3,
  taxHouses: 3,
  buildingEvery: 4,
  endlessGrowth: 0.15,
  healRadius: 30,
  enrageAfter: 120,
  enragePerSecond: 0.05,
};

/** Odd pairings: two unrelated symbols winning in one spin offer a pick of two odd rewards. */
export const ODD_PAIRS: OddPairDef[] = [
  { id: 'skull_cross', symbols: ['skull', 'cross'], line: T('Kafatası ile haç aynı çevirmede? Bu bir işaret. Neyin işareti, bilmiyorum.'), options: [{ unit: 'penitent' }, { unit: 'heretic' }] },
  { id: 'potion_boulder', symbols: ['potion', 'boulder'], line: T('İksir ve taş. Birisi bunu kesin bir mancınığa koyacak.'), options: [{ unit: 'leaky' }, { unit: 'flask_cat' }] },
  { id: 'shield_coin', symbols: ['shield', 'coin'], line: T('Kalkan ve altın: güvenlik pahalıdır, hükümdarım.'), options: [{ unit: 'usurer' }, { relic: 'golden_gate' }] },
  { id: 'sword_skull', symbols: ['sword', 'skull'], line: T('Kılıç ve kafatası. Klasik. Ama bu sefer tuhaf olanından.'), options: [{ unit: 'vain_ghoul' }, { unit: 'weeping' }] },
  { id: 'bow_crown', symbols: ['bow', 'crown'], line: T('Yay ve taç! Saraydan biri savaşmak istiyor. Ya da şiir okumak.'), options: [{ unit: 'poet' }, { unit: 'princess' }] },
];

// Rulers: picked on the title screen. Each changes the starting reel, adds a
// passive and brings one starting relic (often a reel core).
export const RULERS: RulerDef[] = [
  {
    id: 'berengar', name: T('Berengar'), title: T('Kalkan Kral'), style: T('Dengeli: surları tutar, sabreder.'),
    passive: T('Kapı +%20 can, yakın dövüşçüler +%10 can.'),
    effects: [{ type: 'gateHp', amount: 0.2 }, { type: 'roleStat', role: 'melee', stat: 'hp', amount: 0.1 }],
    look: 'unit.king_berengar',
    epilogue: T('Berengar kalkanını kapıya astı. Kapı bir daha hiç kapanmadı.'),
  },
  {
    id: 'anselm', name: T('Anselm'), title: T('Rahip Kral'), style: T('İyileştirme: az ama uzun yaşayan ordu.'),
    passive: T('Şifacılar +%25 can. Haç ağırlıklı çark.'),
    unlock: { night: 4 }, unlockText: T('Bir hükümdarla 4. geceye ulaş.'),
    pool: { cross: 2 }, core: 'holy_water',
    effects: [{ type: 'roleStat', role: 'healer', stat: 'hp', amount: 0.25 }],
    look: 'unit.king_anselm',
    epilogue: T('Anselm çarkın kırıklarını gömdü ve üstüne bir şapel yaptırdı.'),
  },
  {
    id: 'isolde', name: T('Isolde'), title: T('Kumarbaz Kraliçe'), style: T('Kumar: altın akar, kader iki kez atılır.'),
    passive: T('Günde 2 zar, 4 kez katla, +4 altınla başlar. Altın ağırlıklı çark.'),
    unlock: { night: 6 }, unlockText: T('Bir hükümdarla 6. geceye ulaş (2. perde).'),
    pool: { coin: 1 }, core: 'piggy_bank', startGold: 4, gambleMax: 4, dieThrows: 2,
    effects: [],
    look: 'unit.king_isolde',
    epilogue: T('Isolde son zarı havaya attı ve düşmesini beklemedi.'),
  },
  {
    id: 'eira', name: T('Eira'), title: T('Avcı Prenses'), style: T('Menzil: surlar okçuyla dolar.'),
    passive: T('Sur +2 yuva, menzilliler +10 menzil. Yay ağırlıklı çark.'),
    unlock: { night: 11 }, unlockText: T('Bir hükümdarla 11. geceye ulaş (3. perde).'),
    pool: { bow: 3, stake: 1 }, core: 'sticky_column',
    effects: [{ type: 'zoneCapacity', zone: 'wall', amount: 2 }, { type: 'roleStat', role: 'ranged', stat: 'range', amount: 10 }],
    look: 'unit.king_eira',
    epilogue: T('Eira\'nın okçuları surlarda kaldı; artık yalnızca kuşları sayıyorlar.'),
  },
  {
    id: 'godric', name: T('Godric'), title: T('Kuşatma Ustası'), style: T('Alan hasarı: kule dolu, kapı ince.'),
    passive: T('Kule +2 yuva, alan saldırıcıları +%25 saldırı, Taş ve Şişe 1,5 sayılır.'),
    unlock: { wins: 1 }, unlockText: T('Bir seferi kazan.'),
    pool: { boulder: 1, potion: 1 }, core: 'mirror_reel',
    effects: [{ type: 'symbolWeight', symbol: 'boulder', weight: 1.5 }, { type: 'symbolWeight', symbol: 'potion', weight: 1.5 }, { type: 'zoneCapacity', zone: 'tower', amount: 2 }, { type: 'roleStat', role: 'splash', stat: 'atk', amount: 0.25 }],
    look: 'unit.king_godric',
    epilogue: T('Godric mancınıkları söktü, köprü yaptı. En sevdiği kuşatma bu oldu.'),
  },
  {
    id: 'morgause', name: T('Morgause'), title: T('Nekromant'), style: T('Lanet: ne kadar lanet, o kadar güç.'),
    passive: T('Her lanet birliklere +%5 saldırı; lanetin düşmana etkisi −%40. Kürek 1,5 sayılır.'),
    unlock: { wins: 2 }, unlockText: T('İki sefer kazan.'),
    pool: { shovel: 2 }, core: 'echo_mirror',
    effects: [{ type: 'symbolWeight', symbol: 'shovel', weight: 1.5 }, { type: 'curseAtk', amount: 0.05 }, { type: 'curseWard', amount: 0.4 }],
    look: 'unit.king_morgause',
    epilogue: T('Morgause lanetleri tek tek topladı ve bir kavanozda sakladı. Kimse sormadı.'),
  },
];

export const DEFAULT_CONTENT: Content = {
  symbols: SYMBOLS,
  units: UNITS,
  enemies: ENEMIES,
  nights: NIGHTS,
  relics: [...RELICS, ...BUILDINGS],
  oddPairs: ODD_PAIRS,
  scenarios: SCENARIOS,
  edicts: EDICTS,
  assaultEdicts: ASSAULT_EDICTS,
  items: ITEMS,
  armyGear: ARMY_GEAR,
  rulers: RULERS,
  finalNights: FINAL_NIGHTS,
  traits: TRAITS,
  classes: CLASSES,
  combos: COMBOS,
  balance: BALANCE,
};
