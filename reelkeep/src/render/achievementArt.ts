type Tone = 'red' | 'gold' | 'night' | 'green' | 'violet' | 'steel';
export const TONE: Record<Tone, [string, string]> = {
  red: ['#b3323c', '#4a121c'], gold: ['#d9a13a', '#6a3d12'], night: ['#46508c', '#171a38'],
  green: ['#5c8a4a', '#1e3520'], violet: ['#8256a8', '#2c1840'], steel: ['#7c8798', '#2a303c'],
};
/** id → [main icon, tone, corner mark (short text or a second icon key)] */
export const ART: Record<string, [string, Tone, string?]> = {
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
