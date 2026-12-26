// ART SWAP POINT. Every sprite the game draws is looked up here by key.
// Content defs reference these keys (e.g. unit.archer → 'unit.archer').
// To change the art later, replace the entries (or swap this module for a PNG
// atlas loader that exposes the same keys); no game logic changes.
// tests/registry.test.ts fails if a content def points at a missing key.

export const PALETTE: Record<string, string> = {
  k: '#0e0b14', d: '#1f1a2e', p: '#2a2340', P: '#4a3d63', s: '#5a5470', S: '#8b8599',
  w: '#e8dcc0', g: '#c9a227', G: '#f2d45c', r: '#8e2b2b', R: '#c94a3a',
  b: '#2b4a6e', B: '#5f8fb8', n: '#6b4a2f', N: '#a07444', m: '#3d5a3a', M: '#7aa35a',
  x: '#3a2a2a', y: '#5c3b3b',
};

/** Pixel rows; '.' is transparent, every other char is a PALETTE key. */
export const SPRITES: Record<string, string[]> = {
  // ---- reel symbols (8×8)
  'sym.shield': ['.kkkkkk.', 'kBBgBBBk', 'kBBgBBBk', 'kggggggk', 'kBBgBBBk', '.kBgBBk.', '..kBBk..', '...kk...'],
  'sym.spear': ['......SS', '.....SwS', '....nSS.', '...n....', '..n.....', '.n......', 'n.......', '........'],
  'sym.bow': ['..Nn....', '.N..w...', 'N....w..', 'NSSSSSSG', 'N....w..', '.N..w...', '..Nn....', '........'],
  'sym.sword': ['......kS', '.....kSw', '....kSw.', '...kSw..', 'g.kSw...', '.gSw....', '.ng.....', 'n..g....'],
  'sym.cross': ['...gg...', '...GG...', 'gGGGGGGg', 'gggGGggg', '...GG...', '...GG...', '...gg...', '...gg...'],
  'sym.potion': ['...nn...', '...kk...', '...ww...', '..kMMk..', '.kMMMMk.', '.kMGMMk.', '.kMMMMk.', '..kkkk..'],
  'sym.crown': ['........', 'G..G..G.', 'GG.G.GG.', 'GGGGGGG.', 'GRGBGRG.', 'GGGGGGG.', 'ggggggg.', '........'],
  'sym.skull': ['..wwww..', '.wwwwww.', 'wwwwwwww', 'wkkwwkkw', 'wkkwwkkw', 'wwwkkwww', '.wwwwww.', '..wkwk..'],
  'sym.coin': ['..gggg..', '.gGGGGg.', 'gGGgGGGg', 'gGgGGGGg', 'gGGgGGGg', 'gGGGgGGg', '.gGGGGg.', '..gggg..'],
  'sym.chain': ['.SSS....', 'S...S...', 'S..SSS..', '.SSS..S.', '..S..S.S', '...SSS.S', '.....S.S', '......S.'],

  // ---- units (12×15)
  'unit.shieldbearer': ['....SSSS....', '...SSSSSS...', '...SwwwwS...', '...wkwwkw...', '...wwwwww...', '....wwww....', 'kk.bbbbbbb..', 'kBkbBBBBBb..', 'kBgkBBBBBb..', 'kggkBBBBBw..', 'kBgkBBBBb...', '.kk.bbbbbb..', '...ss..ss...', '...ss..ss...', '..kkk..kkk..'],
  'unit.spearman': ['...........S', '...SSSS...SS', '..SSSSSS..n.', '..SwwwwS..n.', '..wkwwkw..n.', '...wwww...n.', '..BBBBBBBBn.', '.BbBBBBBBbn.', '.BbBBgBBBbn.', '.wbBBBBBBwn.', '..bBBBBBBb..', '..bbbbbbbb..', '...ss..ss...', '...ss..ss...', '..kkk..kkk..'],
  'unit.archer': ['....mmmm....', '...mMMMMm...', '..mMwwwwMm..', '...wkwwkw.N.', '...wwwwww..N', '....wwww...N', '..mmmmmmmm.N', '.mMMMMMMMmwN', '.mMMMMMMMm.N', '.wmMMMMMMm.N', '..mMMMMMMmN.', '..mmmmmmmm..', '...nn..nn...', '...nn..nn...', '..kkk..kkk..'],
  'unit.knight': ['....SSSS....', '...SSSSSS...', '...SkkkkS...', '...SSSSSS...', '....SSSS....', '.g..SSSS....', '.gSSSSSSSSBB', '.gSSSSSSSBBB', 'gGgSSSSSSBgB', '.wSSSSSSSBBB', '..SSSSSSS.B.', '..ssssssss..', '...ss..ss...', '...ss..ss...', '..kkk..kkk..'],
  'unit.priest': ['....wwww....', '...wwwwww...', '...wkwwkw...', '...wwwwww...', '....wwww....', '..gwwwwwwg..', '.wwwwgwwwww.', '.wwwgggwwww.', '.wwwwgwwwww.', '.wwwwgwwwww.', '.wwwwwwwwww.', '.wwwwwwwwww.', '.wwwwwwwwww.', '..wwwwwwww..', '..kkk..kkk..'],
  'unit.alchemist': ['.....PP.....', '....PPPP....', '...PPPPPP...', '..PPPPPPPP..', '...wkwwkw...', '...wwwwww...', '..PPPPPPPP..', '.PpPPPPPPPM.', '.PPPPPPPPMM.', '.wPPPPPPP.M.', '..PPPPPPPP..', '..PPPPPPPP..', '...PP..PP...', '...PP..PP...', '..kkk..kkk..'],
  'unit.paladin': ['...G.G.G....', '...GGGGG....', '...GSSSG....', '...SkkkS....', '...SSSSS....', '.G..SSS..ww.', '.GGGGGGGGwgw', '.GwwwgwwwwGw', 'GGGwgggwwwgw', '.GwwwgwwwGw.', '..wwwgwwww..', '..GGGGGGGG..', '...SS..SS...', '...SS..SS...', '..kkk..kkk..'],
  'unit.revenant': ['....kkkk....', '...kpppk....', '...kRkRk....', '...kpppk....', '....kkk.....', '.r..ppp.....', '.rkpppppkk..', '.rkpPpppkpk.', 'rRrpppppkpk.', '.wkpppppkk..', '..kppppp....', '..kkkkkkk...', '...pp..pp...', '...pp..pp...', '..kkk..kkk..'],

  'sym.boulder': ['........', '..SSSS..', '.SSwSSS.', 'SSwSSSsS', 'SSSSSsSS', 'SsSSSSSs', '.sSSsSs.', '..ssss..'],
  'sym.banner': ['n.......', 'nBBBBBB.', 'nBGGBBB.', 'nBBGGBB.', 'nBBBBBB.', 'nBB.BBB.', 'nB...BB.', 'n.......'],
  'unit.catapult': ['..........n.', '.........nSn', '........n.n.', '.......n....', '......n.....', '.....n......', '....n.......', '...nNn......', '..nNNNn.....', '.nNNNNNNNNn.', 'nNNnNNNnNNNn', 'nnnnnnnnnnnn', '.kk......kk.', 'kSSk....kSSk', '.kk......kk.'],
  'unit.bannerman': ['n...BBBBBB..', 'n...BGGBBB..', 'n...BBGGBB..', 'n...BBBBBB..', 'n...SSSS....', 'n..SkkkkS...', 'n..SSSSSS...', 'nwBBBBBBBB..', 'n.BBBBGBBB..', 'n.BBBGGGBB..', 'n.BBBBGBBB..', 'n.ssssssss..', 'n..ss..ss...', 'n..ss..ss...', 'n.kkk..kkk..'],

  // ---- enemies (10×12, facing right)
  'enemy.raider': ['...xxxx...', '..xyyyyx..', '..xwkwky..', '...wwww...', '..rrrrrr.S', '.rRrrrrrS.', '.rrrrrrS..', '.wrrrrrr..', '..rrrrrr..', '..xx..xx..', '..xx..xx..', '.kkk.kkk..'],
  'enemy.runner': ['..........', '...yyyy...', '..ywkwky..', '...wwww...', '...rrrr..S', '..rRrrr.S.', '.rrrrrrS..', 'w.rrrr....', '..rrrr....', '.xx...xx..', 'xx.....xx.', 'kk.....kk.'],
  'enemy.brute': ['..SSSSSS..', '.SSkkkkSS.', '.SSSSSSSS.', 'xSSSSSSSSx', 'xrrrrrrrrx', 'rRrrrrrrrr', 'rrrrrrrrrr', 'wrrrrrrrrw', '.rrrrrrrr.', '.xxx..xxx.', '.xxx..xxx.', 'kkkk..kkkk'],
  'enemy.ram': ['..nnnnnn..', '.nNNNNNNn.', 'nNNNNNNNNn', 'nnnnnnnnnn', 'NNNNNNNNSS', 'nnnnnnnnSS', 'NNNNNNNNSS', 'nnnnnnnnnn', '.k..kk..k.', 'kkk.kk.kkk', '.k..kk..k.', '..........'],
  'enemy.baron': ['..r.G.G.r.', '..rGGGGGr.', '..xSSSSSx.', '..xSkkkSx.', '..xSSSSSx.', 'rrrrrrrrrr', 'rRRrrrrRRS', 'rRrrGrrrSS', 'wrrrGGrrSr', '.rrrrrrrrr', '.xxx..xxx.', 'kkkk..kkkk'],

  // ---- relics / edicts (8×8)
  'relic.bone': ['......ww', '.....wSw', '....wSw.', '...wSw..', '..wSw...', '.wSw....', 'wSw.....', 'ww......'],
  'relic.horn': ['......gG', '.....gG.', '....gGG.', '..ggGGG.', '.gGGGG..', 'gGGGg...', 'GGg.....', 'g.......'],
  'relic.flag': ['n.......', 'nRRRRR..', 'nRGRRRR.', 'nRRRRR..', 'nRRRR...', 'n.......', 'n.......', 'n.......'],
  'relic.book': ['.kkkkkk.', 'kbbbbbwk', 'kbGGbbwk', 'kbbGbbwk', 'kbbbbbwk', 'kbbbbbwk', '.kkkkkkk', '........'],
  'relic.beads': ['..gggg..', '.g....g.', 'g......g', 'g......g', '.g....g.', '..g..g..', '...gg...', '..GGGG..'],
  'relic.chest': ['........', '.nnnnnn.', 'nNNNNNNn', 'nnnggnnn', 'nNNGGNNn', 'nNNNNNNn', 'nnnnnnnn', '........'],
  'relic.scales': ['...gg...', 'gggggggg', 'g..gg..g', 'g..gg..g', 'gg.gg.gg', 'GG.gg.GG', '...gg...', '.gggggg.'],
  'relic.die': ['.wwwwww.', 'wkwwwwkw', 'wwwwwwww', 'wwwkkwww', 'wwwwwwww', 'wkwwwwkw', '.wwwwww.', '........'],
  'relic.hinge': ['SSSS....', 'SkkSSSSS', 'SkkSSSSS', 'SSSS....', 'SSSS....', 'SkkSSSSS', 'SkkSSSSS', 'SSSS....'],
  'relic.cauldron': ['.G.G.G..', '..G.G...', 'kkkkkkkk', 'ksssssSk', 'ksssssSk', '.kssssk.', '..kkkk..', '.k....k.'],

  'enemy.crossbow': ['...nnnn...', '..nNNNNn..', '..nwkwkn..', '...wwww...', 'SSnnnnnn..', '.Snnnnnnw.', 'SSnnnnnn..', '..nnnnnn..', '..nnnnnn..', '..xx..xx..', '..xx..xx..', '.kkk.kkk..'],
  'enemy.shaman': ['....mm....', '...mmmm...', '..mmMMmm..', '..mRkRkm..', '..mmmmmm.g', '.mmmmmmmmg', '.mMmmmmm.g', 'mmmmmmmm.g', '.mmmmmmm.g', '.mmmmmmm..', '.mm...mm..', 'kkk...kkk.'],
  'enemy.man_at_arms': ['...SSSS...', '..SSSSSS..', '..SkkkkS..', '..SSSSSS..', '.SSSSSSSS.', 'SSSrrrSSSS', 'SSSrrrSSS.', 'wSSSSSSSS.', '.SSSSSSSS.', '.ss....ss.', '.ss....ss.', 'kkk....kkk'],
  'enemy.plague_mother': ['...mmmm...', '..mmmmmm..', '.mmMRRMmm.', '.mmRkRkmm.', '..mmmmmm.G', '.mmmmmmmmg', 'mmMmmmmMmg', 'mmmmMmmmmg', 'mmmmmmmmmg', 'mmmmmmmmm.', '.mmm..mmm.', 'kkkk..kkkk'],
  'enemy.reel_lord': ['.G.G.G.G..', '.GGGGGGG..', '.kPPPPPk..', '.kRkPkRk..', '.kPPPPPk.G', 'PPPgPgPPPG', 'PpPPGPPpPG', 'PPgGGGgPPG', 'wPPPGPPPPG', '.PPPPPPPP.', '.PPP..PPP.', 'kkkk..kkkk'],
  'enemy.siege_master': ['..x.SS.x..', '..xSSSSSx.', '..xSkkkSx.', '..xSSSSSx.', '..xxRRxx..', 'nnnnnnnnnn', 'nNNnnnnNNS', 'nNnnGnnnSS', 'wnnnGGnnSn', '.nnnnnnnnn', '.xxx..xxx.', 'kkkk..kkkk'],
  'enemy.rat_king': ['..G.G.G...', '..GGGGG...', '.mmmmmmm..', '.mRkmmRkm.', '..mmwwmm..', '.nnnnnnnn.', 'nnmnnnnmnn', 'nnnnGnnnnn', 'wnnnnnnnnn', '.nnnnnnnn.', '.mmm..mmm.', 'kkkk..kkkk'],
  'enemy.raven_queen': ['..k.k.k...', '..kkkkk...', '..kwwwwk..', '..kBkkBk..', '..kwwwwk..', 'kppppppppk', 'kpPpppppkk', 'kppppMppkk', 'wppppppppk', '.pppppppp.', '.ppp..ppp.', 'kkkk..kkkk'],
  'enemy.black_knight': ['..k.kk.k..', '..kkkkkk..', '..kpppPk..', '..kRkkRk..', '..kkkkkk..', 'kpppppppkS', 'kpPpppppkS', 'kpppRpppSS', 'wppppppppS', '.pppppppp.', '.ppp..ppp.', 'kkkk..kkkk'],

  // ---- props
  'ui.heart': ['.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'],
  'ui.coin': ['.gGg.', 'gGgGg', 'gGgGg', 'gGgGg', '.ggg.'],
  'ui.skull': ['.www.', 'wkwkw', 'wwwww', '.wkw.'],
};

const cache = new Map<string, HTMLCanvasElement>();

/** Returns a cached canvas for the sprite at 1× scale (draw with imageSmoothing off). */
/** A solid white silhouette of a sprite, for hit flashes. */
export function flashCanvas(key: string): HTMLCanvasElement {
  const id = `flash:${key}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const src = spriteCanvas(key);
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const x = c.getContext('2d')!;
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#fff4dc';
  x.fillRect(0, 0, c.width, c.height);
  cache.set(id, c);
  return c;
}

export function spriteCanvas(key: string): HTMLCanvasElement {
  const hit = cache.get(key);
  if (hit) return hit;
  const rows = SPRITES[key] ?? SPRITES['ui.skull']!;
  const w = Math.max(...rows.map((r) => r.length));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = rows.length;
  const x = c.getContext('2d')!;
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const col = PALETTE[row[i]!];
      if (col) {
        x.fillStyle = col;
        x.fillRect(i, j, 1, 1);
      }
    }
  });
  cache.set(key, c);
  return c;
}

// odd units share the pixel fallback of their nearest kin (the storybook art draws them properly)
for (const [k, from] of [['penitent', 'priest'], ['heretic', 'priest'], ['leaky', 'alchemist'], ['flask_cat', 'catapult'], ['usurer', 'shieldbearer'], ['vain_ghoul', 'revenant'], ['weeping', 'knight'], ['poet', 'bannerman'], ['princess', 'archer']] as const) {
  SPRITES[`unit.${k}`] = SPRITES[`unit.${from}`]!;
}
// Savaş 2.0 raiders: pixel fallbacks borrowed from their nearest kin
for (const [k, from] of [['wolf', 'runner'], ['bomber', 'runner'], ['thief', 'runner'], ['shieldwall', 'man_at_arms'], ['necro', 'shaman'], ['skeleton', 'raider'],
  ['standard', 'raider'], ['berserker', 'brute'], ['ogre', 'brute'], ['witch', 'shaman'], ['harpy', 'runner'], ['sapper', 'raider'], ['mangonel', 'ram'],
  ['ghost', 'shaman'], ['troll', 'brute'], ['assassin', 'runner'], ['golem', 'brute'], ['pebble', 'raider'], ['lancer', 'man_at_arms'], ['drummer', 'raider'], ['rat', 'runner']] as const) {
  SPRITES[`enemy.${k}`] = SPRITES[`enemy.${from}`]!;
}
// Pazar gear: pixel fallbacks for the hi-res icons
for (const [k, from] of [['whetstone', 'sym.sword'], ['mail', 'sym.shield'], ['boots', 'relic.flag'], ['string', 'sym.bow'], ['frost', 'sym.potion'], ['holy', 'sym.cross'],
  ['boss', 'sym.shield'], ['chalice', 'relic.cauldron'], ['thorns', 'relic.bone'], ['amulet', 'relic.beads'], ['fork', 'sym.spear'], ['rabbit', 'relic.horn']] as const) {
  SPRITES[`item.${k}`] = SPRITES[from]!;
}
// second wave of the army: pixel fallbacks
for (const [k, from] of [['unit.militia', 'unit.spearman'], ['unit.arbalest', 'unit.archer'], ['unit.hunter', 'unit.archer'], ['unit.rider', 'unit.knight'], ['unit.digger', 'unit.revenant'], ['unit.pyro', 'unit.alchemist'],
  ['sym.pitchfork', 'sym.spear'], ['sym.bolt', 'sym.bow'], ['sym.stake', 'sym.cross'], ['sym.horseshoe', 'sym.shield'], ['sym.shovel', 'sym.spear'], ['sym.fire', 'sym.potion']] as const) {
  SPRITES[k] = SPRITES[from]!;
}
// the rule-bending relics and the second shelf of the Pazar: pixel fallbacks
for (const [k, from] of Object.entries({
  'relic.morning_star': 'sym.coin',
  'relic.skull_purse': 'sym.skull',
  'relic.wax_seal': 'sym.potion',
  'relic.lucky_shoe': 'sym.shield',
  'relic.union_ring': 'relic.beads',
  'relic.coward_coin': 'sym.coin',
  'relic.votive_candle': 'sym.cross',
  'relic.merchant_ring': 'relic.beads',
  'relic.usurer_ledger': 'relic.book',
  'relic.eye_coins': 'sym.coin',
  'relic.spiked_gate': 'relic.hinge',
  'relic.war_paint': 'relic.cauldron',
  'relic.lone_sword': 'sym.sword',
  'relic.cellar_key': 'relic.bone',
  'relic.training_dummy': 'relic.flag',
  'relic.frost_quiver': 'sym.bow',
  'relic.village_bell': 'relic.horn',
  'relic.ancestor_skull': 'sym.skull',
  'relic.hourglass': 'sym.potion',
  'relic.phoenix_feather': 'relic.flag',
  'relic.butcher_hook': 'sym.spear',
  'relic.third_eye': 'relic.beads',
  'relic.giant_tooth': 'relic.bone',
  'relic.blood_vow': 'sym.potion',
  'relic.golden_fang': 'sym.coin',
  'relic.second_die': 'relic.die',
  'relic.star_map': 'relic.book',
  'relic.recruit_horn': 'relic.horn',
  'relic.ember_lantern': 'relic.cauldron',
  'relic.last_wall': 'sym.boulder',
  'relic.healing_spring': 'sym.potion',
  'relic.bottled_storm': 'sym.potion',
  'relic.devils_contract': 'relic.book',
  'relic.undying_army': 'sym.skull',
  'relic.midas_hand': 'sym.coin',
  'relic.clockwork_heart': 'relic.scales',
  'item.lantern': 'relic.cauldron',
  'item.oak_heart': 'sym.shield',
  'item.headsman': 'sym.sword',
  'item.bear_pelt': 'relic.flag',
  'item.rage_charm': 'relic.beads',
  'item.greatsword': 'sym.sword',
  'item.raven_feather': 'relic.bone',
  'item.silver_beads': 'relic.beads',
  'item.black_powder': 'sym.boulder',
  'item.fishing_net': 'relic.scales',
  'item.royal_pin': 'sym.crown',
  'item.silver_tip': 'sym.spear',
})) {
  SPRITES[k] = SPRITES[from]!;
}
