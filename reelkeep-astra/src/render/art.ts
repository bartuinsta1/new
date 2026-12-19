// ART: "storybook macabre" style. Chunky chibi characters with big heads,
// thick dark outlines, flat colour + one shade band + a soft highlight.
// Every character is a PUPPET: head, body, weapon, off-hand, back item and
// feet are separate textures, so world3d can animate them like a paper rig.
// UI icons (reel symbols, hearts) are drawn here too, at high resolution.
// Keys are the same sprite keys content.ts uses (unit.archer, sym.crown, ...).

export const INK = '#1a1216';

/** One drawable part. w/h in world units (≈ logical pixels), pivot in 0..1 from the left / bottom. */
export interface PartTex { canvas: HTMLCanvasElement; w: number; h: number; px: number; py: number }

export type Mood = 'joy' | 'fear' | 'love';
export const MOODS: Mood[] = ['joy', 'fear', 'love'];

export interface Rig {
  key: string;
  scale: number;
  machine?: 'catapult' | 'ram';
  head?: PartTex;
  blink?: PartTex;
  /** the same head with an expression (joy ^^, fear, heart eyes) */
  moods?: Partial<Record<Mood, PartTex>>;
  body: PartTex;
  weapon?: PartTex;
  off?: PartTex;
  back?: PartTex;
  foot: PartTex;
  /** glowing eyes drawn as an extra additive layer (bloom picks them up at night) */
  glow?: string;
  /** hand grip for the weapon, neck for the head, relative to the feet (world units, unscaled) */
  hand: [number, number];
  neck: [number, number];
  /** eye positions on the head texture (0..1 from left/bottom); GLOW_EYES when missing */
  eyes?: [number, number][];
}

type Helm = 'round' | 'kettle' | 'great' | 'hood' | 'pointy' | 'mitre' | 'crown' | 'horned' | 'coif' | 'skull' | 'beak' | 'spiky' | 'bandana' | 'cap' | 'halo' | 'none';
type Weapon = 'sword' | 'spear' | 'bow' | 'axe' | 'club' | 'mace' | 'hammer' | 'dagger' | 'staff' | 'crossbow' | 'banner' | 'flask' | 'greatsword' | 'crossstaff' | 'lantern';

interface Look {
  skin: string; hair?: string; beard?: string;
  helm: Helm; helmC?: string; plume?: string;
  eyes: 'cute' | 'angry' | 'glow' | 'hollow' | 'none';
  eyeC?: string;
  body: string; bodyS: string; trim?: string; emblem?: 'cross' | 'star' | 'skull' | 'tower';
  robe?: boolean; belt?: string;
  weapon?: Weapon; weaponC?: string;
  off?: 'shield' | 'kite' | 'buckler'; offC?: string; offE?: string;
  back?: 'quiver' | 'cape' | 'tatters'; backC?: string;
  feet: string;
  scale?: number;
  machine?: 'catapult' | 'ram';
  blush?: boolean;
}

// ---- palette: worn storybook print. Earthy and muted: dirty reds, charcoal,
// parchment, olive, dusty steel; our blue team is a slate blue so it still reads.
const P = {
  skin: '#f0cfae', skinS: '#c99a7a', pale: '#e6dccb', green: '#a3b872',
  steel: '#b4b3bd', steelS: '#74727f', dark: '#383036', black: '#241e22',
  blue: '#5b7aaa', blueS: '#3c5079', cream: '#f1e4c8', creamS: '#c6b28e',
  gold: '#e2b24a', goldS: '#a67a28', red: '#bf2f37', redS: '#7a1c24',
  wine: '#86283c', brown: '#7e5436', brownS: '#513523', wood: '#956840', woodS: '#614428',
  moss: '#6a8048', mossS: '#435532', purple: '#6c4f8a', purpleS: '#46345e',
  plague: '#6f7e40', plagueS: '#4b562c', bone: '#efe5ce', boneS: '#bdac8a',
  hair: '#5a3a28', ginger: '#b05e2e',
};

const LOOKS: Record<string, Look> = {
  // ---- defenders (drawn facing right, flipped in the world to face the road)
  'unit.shieldbearer': { skin: P.skin, helm: 'round', helmC: P.steel, eyes: 'cute', blush: true, body: P.blue, bodyS: P.blueS, trim: P.gold, belt: P.brownS, weapon: 'sword', off: 'kite', offC: P.blue, offE: P.gold, feet: P.dark },
  'unit.spearman': { skin: P.skin, helm: 'kettle', helmC: P.steel, eyes: 'cute', blush: true, body: P.blue, bodyS: P.blueS, trim: P.cream, belt: P.brownS, weapon: 'spear', feet: P.dark },
  'unit.archer': { skin: P.skin, helm: 'hood', helmC: P.moss, eyes: 'cute', blush: true, body: P.moss, bodyS: P.mossS, belt: P.brownS, weapon: 'bow', back: 'quiver', backC: P.brown, feet: P.brownS },
  'unit.knight': { skin: P.skin, helm: 'great', helmC: P.steel, plume: P.red, eyes: 'glow', eyeC: '#9fd8ff', body: P.steel, bodyS: P.steelS, trim: P.blue, emblem: 'cross', weapon: 'sword', back: 'cape', backC: P.blue, feet: P.dark },
  'unit.priest': { skin: P.skin, helm: 'mitre', helmC: P.cream, eyes: 'cute', blush: true, beard: P.cream, body: P.cream, bodyS: P.creamS, trim: P.gold, emblem: 'cross', robe: true, weapon: 'crossstaff', feet: P.creamS },
  'unit.alchemist': { skin: P.skin, helm: 'pointy', helmC: P.purple, eyes: 'cute', blush: true, beard: '#d8d2c4', body: P.purple, bodyS: P.purpleS, trim: P.gold, emblem: 'star', robe: true, belt: P.brownS, weapon: 'flask', feet: P.purpleS },
  'unit.paladin': { skin: P.skin, helm: 'halo', helmC: P.gold, eyes: 'glow', eyeC: '#fff2b0', body: P.cream, bodyS: P.creamS, trim: P.gold, emblem: 'cross', weapon: 'hammer', back: 'cape', backC: P.gold, feet: P.goldS },
  'unit.revenant': { skin: P.bone, helm: 'skull', helmC: P.purpleS, eyes: 'glow', eyeC: '#ff4a4a', body: P.purpleS, bodyS: '#3a2350', trim: P.redS, weapon: 'sword', weaponC: '#9c8f86', back: 'tatters', backC: P.purpleS, feet: P.black },
  'unit.bannerman': { skin: P.skin, helm: 'round', helmC: P.steel, eyes: 'cute', blush: true, body: P.blue, bodyS: P.blueS, trim: P.gold, emblem: 'tower', belt: P.brownS, weapon: 'banner', feet: P.dark },
  'unit.catapult': { skin: P.skin, helm: 'none', eyes: 'none', body: P.wood, bodyS: P.woodS, feet: P.woodS, machine: 'catapult', scale: 1.15 },
  // ---- odd units (Tuhaf Birleşimler)
  'unit.militia': { skin: P.skin, hair: P.hair, helm: 'cap', helmC: P.brown, eyes: 'cute', blush: true, body: '#b08a5a', bodyS: '#8a6a40', belt: P.brownS, weapon: 'spear', weaponC: P.wood, feet: P.brownS, scale: 0.95 },
  'unit.arbalest': { skin: P.skin, helm: 'kettle', helmC: P.steel, eyes: 'cute', blush: true, body: P.blue, bodyS: P.blueS, trim: P.steel, belt: P.brownS, weapon: 'crossbow', back: 'quiver', backC: P.brown, feet: P.dark },
  'unit.hunter': { skin: P.skin, helm: 'pointy', helmC: P.black, eyes: 'cute', body: P.dark, bodyS: P.black, trim: P.gold, emblem: 'cross', weapon: 'crossbow', back: 'cape', backC: P.wine, feet: P.black },
  'unit.rider': { skin: P.skin, helm: 'round', helmC: P.gold, plume: P.blue, eyes: 'cute', blush: true, body: P.blue, bodyS: P.blueS, trim: P.gold, weapon: 'sword', back: 'cape', backC: P.blueS, feet: P.brownS, scale: 1.1 },
  'unit.digger': { skin: P.pale, hair: '#5a5a5a', helm: 'hood', helmC: '#5a4a3a', eyes: 'hollow', body: '#5a4a3a', bodyS: '#3a2e24', belt: P.black, weapon: 'hammer', weaponC: P.steelS, feet: P.black },
  'unit.pyro': { skin: P.skin, helm: 'bandana', helmC: P.red, eyes: 'cute', blush: true, body: '#c25a1a', bodyS: '#8a3a12', trim: P.gold, robe: true, weapon: 'flask', weaponC: '#ff9a3a', feet: P.brownS },
  'unit.penitent': { skin: P.bone, helm: 'none', eyes: 'hollow', body: P.boneS, bodyS: '#9c8f76', trim: P.purple, robe: true, weapon: 'lantern', feet: P.boneS },
  'unit.heretic': { skin: P.skin, helm: 'mitre', helmC: P.black, eyes: 'angry', beard: '#8a8072', body: P.wine, bodyS: '#5e1f31', trim: P.redS, emblem: 'skull', robe: true, weapon: 'crossstaff', weaponC: '#6f6474', feet: P.black },
  'unit.leaky': { skin: P.skin, helm: 'pointy', helmC: P.plague, eyes: 'cute', blush: true, hair: P.ginger, body: P.plague, bodyS: P.plagueS, trim: P.gold, emblem: 'star', robe: true, belt: P.brownS, weapon: 'flask', weaponC: '#9fe07a', feet: P.plagueS },
  'unit.flask_cat': { skin: P.skin, helm: 'none', eyes: 'none', body: P.wood, bodyS: P.woodS, feet: P.woodS, machine: 'catapult', scale: 1.1 },
  'unit.usurer': { skin: P.skin, helm: 'cap', helmC: P.wine, eyes: 'angry', beard: '#b8a98a', body: P.gold, bodyS: P.goldS, trim: P.wine, belt: P.brownS, weapon: 'mace', off: 'buckler', offC: P.gold, offE: P.wine, feet: P.dark, scale: 1.08 },
  'unit.vain_ghoul': { skin: P.plague, helm: 'crown', helmC: P.gold, eyes: 'glow', eyeC: '#b6ff8a', body: P.purple, bodyS: P.purpleS, trim: P.gold, weapon: 'greatsword', back: 'cape', backC: P.wine, feet: P.black },
  'unit.weeping': { skin: P.skin, helm: 'great', helmC: P.steelS, plume: P.blue, eyes: 'hollow', body: P.steel, bodyS: P.steelS, trim: P.blueS, emblem: 'tower', weapon: 'sword', back: 'cape', backC: P.blueS, feet: P.dark },
  'unit.poet': { skin: P.skin, helm: 'bandana', helmC: P.red, eyes: 'cute', blush: true, hair: P.hair, body: P.red, bodyS: P.redS, trim: P.gold, belt: P.gold, weapon: 'staff', back: 'cape', backC: P.gold, feet: P.redS },
  'unit.princess': { skin: P.skin, helm: 'crown', helmC: P.gold, eyes: 'cute', blush: true, hair: P.ginger, body: '#e88bb0', bodyS: '#b85f85', trim: P.gold, robe: true, weapon: 'bow', back: 'quiver', backC: P.gold, feet: '#b85f85' },

  // ---- kaynaşma (combo) classes: a fused unit takes on its new class's own look
  'combo.pikethrower': { skin: P.skin, helm: 'kettle', helmC: P.steel, plume: P.moss, eyes: 'cute', blush: true, body: P.moss, bodyS: P.mossS, trim: P.steel, emblem: 'tower', belt: P.brownS, weapon: 'spear', weaponC: P.steel, back: 'quiver', backC: P.brown, feet: P.dark, scale: 1.04 },
  'combo.templar': { skin: P.skin, helm: 'great', helmC: P.cream, plume: P.gold, eyes: 'glow', eyeC: '#fff2b0', body: P.cream, bodyS: P.creamS, trim: P.red, emblem: 'cross', weapon: 'sword', weaponC: P.cream, off: 'kite', offC: P.cream, offE: P.red, back: 'cape', backC: P.red, feet: P.goldS, scale: 1.08 },
  'combo.crusher': { skin: '#e3ad8a', beard: P.ginger, helm: 'round', helmC: P.steelS, plume: P.red, eyes: 'angry', body: P.brown, bodyS: P.brownS, trim: P.steel, belt: P.black, weapon: 'hammer', weaponC: P.steel, back: 'cape', backC: P.blueS, feet: P.black, scale: 1.14 },
  'combo.standardbearer': { skin: P.skin, helm: 'round', helmC: P.gold, plume: P.blue, eyes: 'cute', blush: true, body: P.blue, bodyS: P.blueS, trim: P.gold, emblem: 'tower', weapon: 'banner', off: 'buckler', offC: P.blue, offE: P.gold, back: 'cape', backC: P.gold, feet: P.dark, scale: 1.06 },
  'combo.blessedbow': { skin: P.skin, hair: P.ginger, helm: 'halo', helmC: P.gold, eyes: 'cute', blush: true, body: P.cream, bodyS: P.creamS, trim: P.gold, emblem: 'cross', belt: P.goldS, weapon: 'bow', weaponC: P.gold, back: 'quiver', backC: P.gold, feet: P.creamS },
  'combo.firearcher': { skin: P.skin, helm: 'bandana', helmC: P.red, eyes: 'cute', blush: true, body: '#c25a1a', bodyS: '#8a3a12', trim: P.gold, emblem: 'star', belt: P.black, weapon: 'bow', weaponC: '#ff9a3a', back: 'quiver', backC: P.redS, feet: P.black },
  'combo.scout': { skin: P.skin, hair: P.hair, helm: 'cap', helmC: P.moss, plume: P.gold, eyes: 'cute', blush: true, body: P.brown, bodyS: P.brownS, trim: P.moss, belt: P.black, weapon: 'crossbow', back: 'cape', backC: P.moss, feet: P.brownS, scale: 0.98 },
  'combo.alchemist': { skin: P.skin, helm: 'beak', helmC: P.dark, eyes: 'cute', body: P.dark, bodyS: P.black, trim: P.green, emblem: 'star', robe: true, belt: P.brownS, weapon: 'flask', weaponC: '#9fe07a', back: 'cape', backC: P.plagueS, feet: P.black },
  'combo.siegemaster': { skin: P.skin, beard: '#d8d2c4', helm: 'kettle', helmC: P.brownS, eyes: 'cute', body: P.brown, bodyS: P.brownS, trim: P.gold, emblem: 'tower', belt: P.black, weapon: 'hammer', weaponC: P.steel, back: 'quiver', backC: P.woodS, feet: P.brownS, scale: 1.08 },
  'combo.abbot': { skin: P.skin, beard: '#efe9dc', helm: 'mitre', helmC: P.gold, eyes: 'cute', blush: true, body: P.wine, bodyS: '#5e1e33', trim: P.gold, emblem: 'cross', robe: true, weapon: 'crossstaff', weaponC: P.gold, back: 'cape', backC: P.gold, feet: '#5e1e33', scale: 1.06 },

  // ---- the ruler (one look per generation, cycling; see rulerLook)
  'unit.ruler0': { skin: P.skin, beard: P.hair, helm: 'crown', helmC: P.gold, eyes: 'cute', blush: true, body: P.wine, bodyS: '#5e1e33', trim: P.gold, emblem: 'tower', robe: true, weapon: 'mace', weaponC: P.gold, back: 'cape', backC: P.red, feet: P.black, scale: 1.12 },
  'unit.ruler1': { skin: P.skin, beard: P.ginger, helm: 'crown', helmC: P.gold, eyes: 'cute', blush: true, body: P.blue, bodyS: P.blueS, trim: P.gold, emblem: 'cross', robe: true, weapon: 'mace', weaponC: P.gold, back: 'cape', backC: P.wine, feet: P.black, scale: 1.12 },
  'unit.ruler2': { skin: '#e3ad8a', beard: '#d8d2c4', helm: 'crown', helmC: P.gold, eyes: 'cute', blush: true, body: P.moss, bodyS: P.mossS, trim: P.gold, emblem: 'star', robe: true, weapon: 'mace', weaponC: P.gold, back: 'cape', backC: P.purple, feet: P.black, scale: 1.12 },
  'unit.ruler3': { skin: P.skin, hair: P.hair, helm: 'crown', helmC: P.gold, eyes: 'cute', blush: true, body: P.purple, bodyS: P.purpleS, trim: P.gold, emblem: 'tower', robe: true, weapon: 'mace', weaponC: P.gold, back: 'cape', backC: P.blue, feet: P.black, scale: 1.08 },
  // ---- the six rulers of the title screen (one look each)
  'unit.king_berengar': { skin: P.skin, beard: P.hair, helm: 'crown', helmC: P.gold, eyes: 'cute', blush: true, body: P.steel, bodyS: P.steelS, trim: P.blue, emblem: 'tower', weapon: 'sword', off: 'kite', offC: P.blue, offE: P.gold, back: 'cape', backC: P.blue, feet: P.dark, scale: 1.12 },
  'unit.king_anselm': { skin: P.skin, beard: '#d8d2c4', helm: 'crown', helmC: P.gold, eyes: 'cute', blush: true, body: P.cream, bodyS: P.creamS, trim: P.gold, emblem: 'cross', robe: true, weapon: 'crossstaff', weaponC: P.gold, back: 'cape', backC: P.gold, feet: P.creamS, scale: 1.12 },
  'unit.king_isolde': { skin: P.skin, hair: '#2a2230', helm: 'crown', helmC: P.gold, eyes: 'cute', blush: true, body: P.wine, bodyS: '#5e1e33', trim: P.gold, emblem: 'star', robe: true, weapon: 'dagger', weaponC: P.gold, back: 'cape', backC: P.gold, feet: '#5e1e33', scale: 1.08 },
  'unit.king_eira': { skin: P.skin, hair: P.ginger, helm: 'crown', helmC: P.gold, eyes: 'cute', blush: true, body: P.moss, bodyS: P.mossS, trim: P.gold, belt: P.brownS, weapon: 'bow', back: 'quiver', backC: P.brown, feet: P.brownS, scale: 1.08 },
  'unit.king_godric': { skin: '#e3ad8a', beard: P.ginger, helm: 'crown', helmC: P.gold, eyes: 'angry', body: P.brown, bodyS: P.brownS, trim: P.steel, belt: P.black, weapon: 'hammer', weaponC: P.steel, back: 'cape', backC: P.redS, feet: P.black, scale: 1.14 },
  'unit.king_morgause': { skin: P.pale, hair: P.black, helm: 'crown', helmC: P.boneS, eyes: 'glow', eyeC: '#b98cff', body: P.purpleS, bodyS: '#3a2350', trim: P.bone, emblem: 'skull', robe: true, weapon: 'staff', weaponC: '#6f6474', back: 'tatters', backC: P.purpleS, feet: P.black, scale: 1.08 },

  // ---- raiders
  'enemy.raider': { skin: P.skin, hair: P.hair, beard: P.hair, helm: 'none', eyes: 'angry', body: P.red, bodyS: P.redS, belt: P.brownS, weapon: 'axe', feet: P.brownS },
  'enemy.runner': { skin: P.skin, helm: 'bandana', helmC: P.red, eyes: 'angry', body: P.brown, bodyS: P.brownS, belt: P.redS, weapon: 'dagger', feet: P.brownS, scale: 0.92 },
  'enemy.brute': { skin: '#e3ad8a', beard: P.ginger, helm: 'horned', helmC: P.steelS, eyes: 'angry', body: P.redS, bodyS: '#6e1f22', belt: P.brownS, weapon: 'club', feet: P.brownS, scale: 1.3 },
  'enemy.ram': { skin: P.skin, helm: 'none', eyes: 'none', body: P.wood, bodyS: P.woodS, feet: P.woodS, machine: 'ram', scale: 1.25 },
  'enemy.crossbow': { skin: P.skin, helm: 'cap', helmC: P.brown, eyes: 'angry', body: P.brown, bodyS: P.brownS, trim: P.redS, belt: P.black, weapon: 'crossbow', feet: P.brownS },
  'enemy.shaman': { skin: P.green, helm: 'hood', helmC: P.plague, eyes: 'glow', eyeC: '#b6ff6a', body: P.plague, bodyS: P.plagueS, robe: true, trim: P.bone, weapon: 'staff', feet: P.plagueS },
  'enemy.man_at_arms': { skin: P.skin, helm: 'coif', helmC: P.steel, eyes: 'angry', body: P.red, bodyS: P.redS, trim: P.gold, emblem: 'skull', weapon: 'mace', off: 'buckler', offC: P.steelS, feet: P.dark },
  'enemy.baron': { skin: P.skin, beard: P.ginger, helm: 'crown', helmC: P.gold, eyes: 'angry', body: P.wine, bodyS: '#5e1e33', trim: P.gold, emblem: 'skull', weapon: 'greatsword', back: 'cape', backC: P.red, feet: P.black, scale: 1.7 },
  'enemy.plague_mother': { skin: P.bone, helm: 'beak', helmC: P.plagueS, eyes: 'glow', eyeC: '#b6ff6a', body: P.plague, bodyS: P.plagueS, robe: true, trim: P.bone, weapon: 'lantern', back: 'tatters', backC: P.plagueS, feet: P.black, scale: 1.7 },
  'enemy.reel_lord': { skin: '#cfc6e0', helm: 'crown', helmC: P.gold, eyes: 'glow', eyeC: '#ffd35a', body: P.purple, bodyS: P.purpleS, trim: P.gold, emblem: 'star', robe: true, weapon: 'staff', weaponC: P.gold, back: 'cape', backC: P.wine, feet: P.black, scale: 2.1 },
  'enemy.siege_master': { skin: '#e3ad8a', beard: P.hair, helm: 'kettle', helmC: P.steelS, plume: P.red, eyes: 'angry', body: P.brown, bodyS: P.brownS, trim: P.red, emblem: 'tower', belt: P.black, weapon: 'hammer', weaponC: P.steel, back: 'quiver', backC: P.woodS, feet: P.black, scale: 1.7 },
  'enemy.rat_king': { skin: '#a8988a', helm: 'crown', helmC: P.goldS, eyes: 'glow', eyeC: '#ff4a4a', body: '#6a5a4a', bodyS: '#4a3e32', trim: P.goldS, robe: true, weapon: 'staff', weaponC: P.bone, back: 'tatters', backC: P.plagueS, feet: '#4a3e32', scale: 1.6 },
  'enemy.raven_queen': { skin: P.pale, hair: P.black, helm: 'crown', helmC: P.black, eyes: 'glow', eyeC: '#9fd8ff', body: P.black, bodyS: '#17121c', trim: P.purple, emblem: 'star', robe: true, weapon: 'staff', weaponC: '#5a5266', back: 'cape', backC: '#2a2240', feet: P.black, scale: 1.75 },
  'enemy.black_knight': { skin: P.skin, helm: 'spiky', helmC: P.black, eyes: 'glow', eyeC: '#ff3b2f', body: P.black, bodyS: '#17121c', trim: P.redS, emblem: 'skull', weapon: 'greatsword', weaponC: '#5a5266', back: 'cape', backC: P.redS, feet: P.black, scale: 1.8 },
  // ---- Savaş 2.0 raiders
  'enemy.wolf': { skin: P.skin, helm: 'hood', helmC: '#8a8a92', eyes: 'angry', beard: P.hair, body: '#8a8a92', bodyS: '#5d5d66', belt: P.brownS, weapon: 'dagger', back: 'tatters', backC: '#6d6d76', feet: P.brownS, scale: 0.95 },
  'enemy.bomber': { skin: P.skin, helm: 'cap', helmC: P.black, eyes: 'cute', blush: true, body: P.brown, bodyS: P.brownS, trim: P.red, belt: P.black, weapon: 'lantern', weaponC: '#ff9a3a', back: 'quiver', backC: P.black, feet: P.brownS },
  'enemy.thief': { skin: P.skin, helm: 'hood', helmC: P.black, eyes: 'angry', body: P.dark, bodyS: P.black, belt: P.gold, weapon: 'dagger', feet: P.black, scale: 0.9 },
  'enemy.shieldwall': { skin: P.skin, helm: 'kettle', helmC: P.steelS, eyes: 'angry', body: P.redS, bodyS: '#6e1f22', trim: P.steel, weapon: 'spear', off: 'kite', offC: P.redS, offE: P.black, feet: P.dark, scale: 1.1 },
  'enemy.necro': { skin: P.pale, helm: 'hood', helmC: P.black, eyes: 'glow', eyeC: '#9fffd8', body: P.black, bodyS: '#17121c', robe: true, trim: P.bone, emblem: 'skull', weapon: 'staff', weaponC: P.bone, feet: P.black },
  'enemy.skeleton': { skin: P.bone, helm: 'skull', helmC: P.boneS, eyes: 'glow', eyeC: '#9fffd8', body: P.boneS, bodyS: '#9c8f76', weapon: 'sword', weaponC: '#8a8072', off: 'buckler', offC: P.woodS, feet: P.boneS, scale: 0.9 },
  'enemy.standard': { skin: P.skin, beard: P.hair, helm: 'round', helmC: P.steelS, eyes: 'angry', body: P.red, bodyS: P.redS, trim: P.gold, weapon: 'banner', feet: P.brownS },
  'enemy.berserker': { skin: '#e3ad8a', hair: P.ginger, beard: P.ginger, helm: 'horned', helmC: P.steel, eyes: 'angry', body: '#e3ad8a', bodyS: '#c08a6a', belt: P.brownS, weapon: 'axe', feet: P.brownS, scale: 1.1 },
  'enemy.ogre': { skin: '#9fb070', helm: 'none', eyes: 'angry', body: P.brown, bodyS: P.brownS, belt: P.black, weapon: 'club', feet: P.brownS, scale: 1.6 },
  'enemy.witch': { skin: P.green, helm: 'pointy', helmC: P.black, eyes: 'glow', eyeC: '#d6ff6a', hair: '#3a2a3a', body: P.purpleS, bodyS: '#3a2350', robe: true, trim: P.plague, weapon: 'staff', feet: P.black },
  'enemy.harpy': { skin: P.pale, helm: 'beak', helmC: P.brown, eyes: 'angry', body: P.brown, bodyS: P.brownS, back: 'cape', backC: '#6a4a3a', weapon: 'dagger', weaponC: P.bone, feet: P.goldS, scale: 0.9 },
  'enemy.sapper': { skin: P.skin, helm: 'kettle', helmC: P.brownS, eyes: 'angry', beard: '#5a4030', body: '#7a6248', bodyS: '#5a4630', belt: P.black, weapon: 'hammer', feet: P.brownS, scale: 0.95 },
  'enemy.mangonel': { skin: P.skin, helm: 'none', eyes: 'none', body: P.woodS, bodyS: '#4a3018', feet: '#4a3018', machine: 'catapult', scale: 1.4 },
  'enemy.ghost': { skin: '#dfe8ff', helm: 'hood', helmC: '#cfd8f0', eyes: 'hollow', body: '#cfd8f0', bodyS: '#9fa8c8', robe: true, back: 'tatters', backC: '#bfc8e6', feet: '#9fa8c8' },
  'enemy.troll': { skin: P.moss, helm: 'none', eyes: 'angry', hair: P.mossS, body: P.mossS, bodyS: '#2f4a28', belt: P.brownS, weapon: 'club', weaponC: P.boneS, feet: P.mossS, scale: 1.45 },
  'enemy.assassin': { skin: P.skin, helm: 'bandana', helmC: P.black, eyes: 'glow', eyeC: '#ff5a5a', body: P.black, bodyS: '#17121c', trim: P.redS, weapon: 'dagger', back: 'cape', backC: P.black, feet: P.black },
  'enemy.golem': { skin: '#9893ad', helm: 'none', eyes: 'glow', eyeC: '#7ad8ff', body: '#8a85a0', bodyS: '#6a6680', weapon: 'club', weaponC: '#7a7590', feet: '#6a6680', scale: 1.6 },
  'enemy.pebble': { skin: '#9893ad', helm: 'none', eyes: 'glow', eyeC: '#7ad8ff', body: '#8a85a0', bodyS: '#6a6680', feet: '#6a6680', scale: 0.7 },
  'enemy.lancer': { skin: P.skin, helm: 'great', helmC: P.steelS, plume: P.red, eyes: 'glow', eyeC: '#ffb05a', body: P.red, bodyS: P.redS, trim: P.steel, weapon: 'spear', back: 'cape', backC: P.redS, feet: P.black, scale: 1.1 },
  'enemy.drummer': { skin: P.skin, helm: 'cap', helmC: P.red, eyes: 'cute', blush: true, body: P.red, bodyS: P.redS, trim: P.gold, belt: P.brownS, weapon: 'club', off: 'buckler', offC: P.wood, offE: P.cream, feet: P.brownS },
  'enemy.rat': { skin: '#a8988a', helm: 'none', eyes: 'glow', eyeC: '#ff4a4a', body: '#8a7a6a', bodyS: '#6a5a4a', feet: '#6a5a4a', scale: 0.55 },
};

const RES = 10; // texture pixels per world unit
const OUT = 8.5;  // outline width in the 128-unit drawing space

// ---------- canvas helpers ----------

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const x = c.getContext('2d')!;
  x.lineJoin = 'round';
  x.lineCap = 'round';
  return [c, x];
}

type PathFn = (x: CanvasRenderingContext2D) => void;

/** Fill + shade band (bottom-right, light from the top-left) + soft highlight + ink outline. */
function blob(x: CanvasRenderingContext2D, path: PathFn, base: string, shade?: string, opts: { hi?: boolean; line?: number; shadeOff?: number } = {}) {
  x.save();
  x.beginPath(); path(x); x.closePath();
  x.fillStyle = base; x.fill();
  if (shade) {
    x.save();
    x.clip();
    x.fillStyle = shade;
    x.fillRect(-500, -500, 2000, 2000);
    const o = opts.shadeOff ?? 9;
    x.translate(-o, -o);
    x.beginPath(); path(x); x.closePath();
    x.fillStyle = base; x.fill();
    x.restore();
  }
  x.beginPath(); path(x); x.closePath();
  x.lineWidth = opts.line ?? OUT;
  x.strokeStyle = INK;
  x.stroke();
  x.restore();
}

const ellipse = (cx: number, cy: number, rx: number, ry: number): PathFn => (x) => x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
const rrect = (l: number, t: number, w: number, h: number, r: number): PathFn => (x) => x.roundRect(l, t, w, h, r);
const poly = (...pts: number[]): PathFn => (x) => { x.moveTo(pts[0]!, pts[1]!); for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i]!, pts[i + 1]!); };

function line(x: CanvasRenderingContext2D, color: string, w: number, ...pts: number[]) {
  x.beginPath(); x.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i]!, pts[i + 1]!);
  x.lineWidth = w + OUT; x.strokeStyle = INK; x.stroke();
  x.lineWidth = w; x.strokeStyle = color; x.stroke();
}

function dot(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fillStyle = color; x.fill();
}

/** Draw in a 128-unit square space onto a part canvas of world size w×h. */
function part(w: number, h: number, px: number, py: number, draw: (x: CanvasRenderingContext2D) => void, space = 128): PartTex {
  const [c, x] = canvas(w * RES, h * RES);
  x.scale(c.width / space, c.height / (space * h / w));
  draw(x);
  wear(c);
  return { canvas: c, w, h, px, py };
}

let wearSeed = 1;
/**
 * Worn print: ink specks, pale flecks where the paint rubbed off, and a few
 * fine scratches, only on painted pixels. Stable per part (seeded in order).
 */
function wear(c: HTMLCanvasElement) {
  const x = c.getContext('2d')!;
  let s = (wearSeed++ * 7919) % 2147483647 || 1;
  const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  // mottled paint: soft darker and paler patches
  for (let i = 0; i < Math.round((c.width * c.height) / 900); i++) {
    const r = 5 + R() * 12;
    x.fillStyle = R() < 0.6 ? 'rgba(26,18,22,0.10)' : 'rgba(240,228,204,0.08)';
    x.beginPath(); x.ellipse(R() * c.width, R() * c.height, r, r * (0.5 + R() * 0.5), R() * 3, 0, Math.PI * 2); x.fill();
  }
  // specks
  const n = Math.round((c.width * c.height) / 45);
  for (let i = 0; i < n; i++) {
    const r = R() < 0.7 ? 1.3 : 2.4;
    x.fillStyle = R() < 0.62 ? 'rgba(26,18,22,0.18)' : 'rgba(240,228,204,0.14)';
    x.fillRect(R() * c.width, R() * c.height, r, r);
  }
  x.strokeStyle = 'rgba(26,18,22,0.14)';
  x.lineWidth = 1.1;
  for (let i = 0; i < Math.round(c.width / 25); i++) {
    const x0 = R() * c.width, y0 = R() * c.height, a = R() * Math.PI, l = 5 + R() * 12;
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); x.stroke();
  }
  // a faint darker belly: light comes from above
  const g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(0, 'rgba(26,18,22,0)'); g.addColorStop(1, 'rgba(26,18,22,0.22)');
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  x.restore();
}

// ---------- heads ----------

function head(L: Look, blink: boolean, mood?: Mood): PartTex {
  return part(15, 19, 0.49, 0.22, (x) => {
    x.translate(10, 44);
    const cx = 62, cy = 72, r = 42;
    const hc = L.helmC ?? P.steel;
    // things behind the face
    if (L.helm === 'hood' || L.helm === 'coif' || L.helm === 'beak') blob(x, ellipse(cx - 4, cy - 4, r + 14, r + 12), hc, shadeOf(hc));
    if (L.hair && L.helm === 'none') blob(x, ellipse(cx - 10, cy - 4, r + 6, r + 4), L.hair, shadeOf(L.hair));
    if (L.helm === 'great' || L.helm === 'spiky') {
      if (L.plume) blob(x, (p) => { p.moveTo(cx - 6, cy - r + 2); p.bezierCurveTo(cx - 10, cy - r - 30, cx - 50, cy - r - 20, cx - 56, cy - r + 6); p.bezierCurveTo(cx - 40, cy - r - 4, cx - 24, cy - r + 6, cx - 6, cy - r + 2); }, L.plume, shadeOf(L.plume));
      if (L.helm === 'spiky') for (const s of [-26, -6, 14]) blob(x, poly(cx + s - 8, cy - r + 8, cx + s, cy - r - 22, cx + s + 8, cy - r + 8), P.dark);
      blob(x, rrect(cx - r - 2, cy - r - 4, 2 * r + 8, 2 * r + 10, 30), hc, shadeOf(hc));
      // visor slit
      x.fillStyle = INK; x.beginPath(); x.roundRect(cx - 18, cy - 4, 64, 13, 6); x.fill();
      if (L.helm === 'great') { x.fillStyle = INK; x.fillRect(cx + 20, cy + 14, 5, 18); x.fillRect(cx + 32, cy + 14, 5, 18); }
      eyes(x, L, cx, cy + 2, blink, true, mood);
      return;
    }
    // face
    const skin = L.skin;
    blob(x, ellipse(cx, cy, r, r - 2), skin, shadeOf(skin));
    if (L.blush) { x.globalAlpha = 0.6; x.fillStyle = '#e86a78'; for (const bx of [cx - 2, cx + 48]) { x.beginPath(); x.ellipse(bx, cy + 25, 10, 6, 0, 0, 7); x.fill(); } x.globalAlpha = 1; }
    if (L.helm === 'skull') {
      // bone face with sockets and teeth
      x.fillStyle = INK; x.beginPath(); x.ellipse(cx + 18, cy, 11, 13, 0, 0, 7); x.fill();
      x.beginPath(); x.ellipse(cx + 44, cy, 9, 12, 0, 0, 7); x.fill();
      for (let i = 0; i < 4; i++) x.fillRect(cx + 16 + i * 8, cy + 24, 4, 8);
    }
    if (L.beard) blob(x, (p) => { p.moveTo(cx - 14, cy + 6); p.quadraticCurveTo(cx + 2, cy + 58, cx + 30, cy + 50); p.quadraticCurveTo(cx + 50, cy + 40, cx + 44, cy + 12); p.quadraticCurveTo(cx + 20, cy + 26, cx - 14, cy + 6); }, L.beard, shadeOf(L.beard));
    if (L.helm !== 'skull') eyes(x, L, cx, cy, blink, false, mood);
    // hats and helmets on top
    switch (L.helm) {
      case 'round':
        blob(x, (p) => { p.moveTo(cx - r - 4, cy - 2); p.bezierCurveTo(cx - r - 4, cy - r - 30, cx + r + 4, cy - r - 30, cx + r + 4, cy - 2); }, hc, shadeOf(hc));
        blob(x, rrect(cx - r - 8, cy - 10, 2 * r + 16, 13, 6), shadeOf(hc));
        blob(x, rrect(cx + 18, cy - 8, 9, 26, 4), hc); // nasal guard between the eyes
        break;
      case 'kettle':
        blob(x, (p) => { p.moveTo(cx - r + 4, cy - 10); p.bezierCurveTo(cx - r + 4, cy - r - 30, cx + r - 4, cy - r - 30, cx + r - 4, cy - 10); }, hc, shadeOf(hc));
        blob(x, ellipse(cx, cy - 10, r + 22, 11), shadeOf(hc));
        break;
      case 'hood':
        blob(x, (p) => { p.moveTo(cx - r - 12, cy + 30); p.bezierCurveTo(cx - r - 20, cy - r - 30, cx + r + 10, cy - r - 30, cx + r + 6, cy - 14); p.quadraticCurveTo(cx + 10, cy - 30, cx - 20, cy - 8); p.quadraticCurveTo(cx - 30, cy + 10, cx - r - 12, cy + 30); }, hc, shadeOf(hc));
        break;
      case 'coif':
        blob(x, (p) => { p.moveTo(cx - r - 10, cy + 40); p.bezierCurveTo(cx - r - 18, cy - r - 26, cx + r + 14, cy - r - 26, cx + r + 8, cy - 14); p.quadraticCurveTo(cx + 10, cy - 26, cx - 18, cy - 6); p.quadraticCurveTo(cx - 26, cy + 20, cx - r - 10, cy + 40); }, hc, shadeOf(hc));
        x.fillStyle = shadeOf(hc); for (let i = 0; i < 18; i++) dot(x, cx - 40 + (i % 6) * 12, cy - 40 + Math.floor(i / 6) * 14, 2.5, shadeOf(hc));
        break;
      case 'pointy':
        blob(x, (p) => { p.moveTo(cx - r - 2, cy - 18); p.quadraticCurveTo(cx - 20, cy - r - 40, cx - 46, cy - r - 54); p.quadraticCurveTo(cx + 10, cy - r - 24, cx + r + 2, cy - 18); }, hc, shadeOf(hc));
        blob(x, ellipse(cx, cy - 18, r + 18, 10), shadeOf(hc));
        dot(x, cx - 46, cy - r - 54, 6, P.gold);
        break;
      case 'mitre':
        blob(x, (p) => { p.moveTo(cx - 30, cy - 18); p.lineTo(cx - 36, cy - r - 30); p.quadraticCurveTo(cx, cy - r - 62, cx + 36, cy - r - 30); p.lineTo(cx + 30, cy - 18); }, hc, shadeOf(hc));
        line(x, P.gold, 6, cx, cy - r - 36, cx, cy - 28);
        line(x, P.gold, 6, cx - 12, cy - r - 18, cx + 12, cy - r - 18);
        break;
      case 'crown':
      case 'halo':
        if (L.helm === 'halo') { x.save(); x.globalAlpha = 0.9; x.lineWidth = 7; x.strokeStyle = P.gold; x.beginPath(); x.ellipse(cx - 6, cy - r - 18, 40, 11, 0, 0, 7); x.stroke(); x.restore(); }
        blob(x, (p) => { p.moveTo(cx - r + 6, cy - 22); p.bezierCurveTo(cx - r + 6, cy - r - 20, cx + r - 6, cy - r - 20, cx + r - 6, cy - 22); }, L.helm === 'halo' ? P.steel : (L.hair ?? P.hair), L.helm === 'halo' ? P.steelS : shadeOf(L.hair ?? P.hair));
        if (L.helm === 'crown') {
          blob(x, poly(cx - 34, cy - 24, cx - 38, cy - r - 24, cx - 18, cy - r - 6, cx, cy - r - 30, cx + 18, cy - r - 6, cx + 38, cy - r - 24, cx + 34, cy - 24), hc, shadeOf(hc));
          dot(x, cx, cy - r + 4, 5, P.red);
        }
        break;
      case 'horned':
        blob(x, (p) => { p.moveTo(cx - 30, cy - 26); p.quadraticCurveTo(cx - 60, cy - 40, cx - 52, cy - r - 30); p.quadraticCurveTo(cx - 40, cy - 50, cx - 16, cy - r + 4); }, P.bone, P.boneS);
        blob(x, (p) => { p.moveTo(cx + 30, cy - 26); p.quadraticCurveTo(cx + 60, cy - 40, cx + 52, cy - r - 30); p.quadraticCurveTo(cx + 40, cy - 50, cx + 16, cy - r + 4); }, P.bone, P.boneS);
        blob(x, (p) => { p.moveTo(cx - r + 2, cy - 12); p.bezierCurveTo(cx - r + 2, cy - r - 26, cx + r - 2, cy - r - 26, cx + r - 2, cy - 12); }, hc, shadeOf(hc));
        break;
      case 'beak':
        blob(x, (p) => { p.moveTo(cx + 20, cy + 2); p.quadraticCurveTo(cx + 76, cy + 20, cx + 60, cy + 34); p.quadraticCurveTo(cx + 36, cy + 34, cx + 20, cy + 26); }, P.bone, P.boneS);
        blob(x, (p) => { p.moveTo(cx - r - 14, cy + 34); p.bezierCurveTo(cx - r - 20, cy - r - 30, cx + r + 6, cy - r - 30, cx + r + 4, cy - 18); p.quadraticCurveTo(cx + 6, cy - 30, cx - 22, cy - 10); p.quadraticCurveTo(cx - 30, cy + 10, cx - r - 14, cy + 34); }, hc, shadeOf(hc));
        break;
      case 'bandana':
        blob(x, (p) => { p.moveTo(cx - r - 2, cy - 6); p.bezierCurveTo(cx - r, cy - r - 24, cx + r, cy - r - 24, cx + r + 2, cy - 10); p.lineTo(cx + r - 4, cy - 2); p.quadraticCurveTo(cx, cy - 28, cx - r - 2, cy - 6); }, hc, shadeOf(hc));
        blob(x, poly(cx - r, cy - 14, cx - r - 26, cy - 2, cx - r - 20, cy + 14), hc);
        break;
      case 'cap':
        blob(x, (p) => { p.moveTo(cx - r + 2, cy - 14); p.bezierCurveTo(cx - r + 2, cy - r - 22, cx + r - 2, cy - r - 22, cx + r - 2, cy - 14); }, hc, shadeOf(hc));
        blob(x, poly(cx + 14, cy - 18, cx + r + 22, cy - 12, cx + r - 2, cy - 22), shadeOf(hc));
        break;
      case 'skull':
        blob(x, (p) => { p.moveTo(cx - r - 12, cy + 36); p.bezierCurveTo(cx - r - 18, cy - r - 28, cx + r + 8, cy - r - 28, cx + r + 4, cy - 20); p.quadraticCurveTo(cx + 8, cy - 32, cx - 20, cy - 12); p.quadraticCurveTo(cx - 30, cy + 10, cx - r - 12, cy + 36); }, hc, shadeOf(hc));
        break;
      default:
        break;
    }
  }, 148);
}

function eyes(x: CanvasRenderingContext2D, L: Look, cx: number, cy: number, blink: boolean, inHelm: boolean, mood?: Mood) {
  const ex = [cx + 8, cx + 37], ey = cy + 10;
  if (L.eyes === 'none') return;
  if (L.eyes === 'glow') {
    // drawn dim here; world3d adds a bright additive copy for bloom
    for (const e of ex) dot(x, e, ey, blink ? 2 : 6, L.eyeC ?? '#fff');
    return;
  }
  if (mood) { moodEyes(x, mood, ex, ey, inHelm); return; }
  if (blink) {
    for (const e of ex) line(x, INK, 1, e - 7, ey + 2, e + 7, ey + 2);
    return;
  }
  // big round ink dots with one small glint: cute until they stare at you
  for (const e of ex) {
    x.fillStyle = INK; x.beginPath(); x.ellipse(e, ey, 9.5, 11, 0, 0, 7); x.fill();
    dot(x, e + 3, ey - 4, 2.6, '#fff');
  }
  if (L.eyes === 'angry' && !inHelm) {
    x.lineWidth = 6; x.strokeStyle = INK;
    x.beginPath(); x.moveTo(ex[0]! - 10, ey - 18); x.lineTo(ex[0]! + 8, ey - 11); x.stroke();
    x.beginPath(); x.moveTo(ex[1]! + 10, ey - 18); x.lineTo(ex[1]! - 8, ey - 11); x.stroke();
  }
}

/** Expression eyes: joy ^^ with blush, fear with pinprick pupils and a sweat drop, heart eyes. */
function moodEyes(x: CanvasRenderingContext2D, mood: Mood, ex: number[], ey: number, inHelm: boolean) {
  if (mood === 'joy') {
    x.lineWidth = 6; x.lineCap = 'round'; x.strokeStyle = INK;
    for (const e of ex) { x.beginPath(); x.moveTo(e - 8, ey + 4); x.quadraticCurveTo(e, ey - 10, e + 8, ey + 4); x.stroke(); }
    if (!inHelm) for (const e of ex) { x.fillStyle = 'rgba(232,106,122,0.55)'; x.beginPath(); x.ellipse(e - 2, ey + 14, 8, 4, 0, 0, 7); x.fill(); }
    return;
  }
  if (mood === 'fear') {
    for (const e of ex) {
      x.fillStyle = '#fff'; x.strokeStyle = INK; x.lineWidth = 3;
      x.beginPath(); x.ellipse(e, ey, 9, 12, 0, 0, 7); x.fill(); x.stroke();
      dot(x, e + 1, ey + 1, 2.6, INK);
    }
    if (!inHelm) {
      x.fillStyle = '#9fd8ff'; x.strokeStyle = INK; x.lineWidth = 2.5;
      const sx = ex[1]! + 18, sy = ey - 20;
      x.beginPath(); x.moveTo(sx, sy - 9); x.quadraticCurveTo(sx + 7, sy + 2, sx, sy + 5); x.quadraticCurveTo(sx - 7, sy + 2, sx, sy - 9); x.fill(); x.stroke();
    }
    return;
  }
  for (const e of ex) {
    x.fillStyle = '#e8394a'; x.strokeStyle = INK; x.lineWidth = 2.5;
    x.beginPath();
    x.moveTo(e, ey + 9);
    x.bezierCurveTo(e - 14, ey, e - 9, ey - 13, e, ey - 5);
    x.bezierCurveTo(e + 9, ey - 13, e + 14, ey, e, ey + 9);
    x.fill(); x.stroke();
    dot(x, e - 4, ey - 4, 2, '#fff');
  }
}

// ---------- bodies ----------

function body(L: Look): PartTex {
  return part(12, 12, 0.5, 0, (x) => {
    const bot = L.robe ? 124 : 110;
    const path: PathFn = L.robe
      ? (p) => { p.moveTo(44, 18); p.lineTo(84, 18); p.quadraticCurveTo(102, 22, 104, 50); p.lineTo(116, bot); p.lineTo(12, bot); p.lineTo(24, 50); p.quadraticCurveTo(26, 22, 44, 18); }
      : (p) => { p.moveTo(42, 18); p.lineTo(86, 18); p.quadraticCurveTo(104, 22, 104, 54); p.lineTo(104, bot - 12); p.quadraticCurveTo(104, bot, 90, bot); p.lineTo(38, bot); p.quadraticCurveTo(24, bot, 24, bot - 12); p.lineTo(24, 54); p.quadraticCurveTo(24, 22, 42, 18); };
    blob(x, path, L.body, L.bodyS);
    if (L.trim) {
      x.save(); x.beginPath(); path(x); x.clip();
      x.fillStyle = L.trim; x.fillRect(0, bot - 14, 128, 9);
      x.fillRect(58, 18, 12, 26);
      x.restore();
      x.beginPath(); path(x); x.lineWidth = OUT; x.strokeStyle = INK; x.stroke();
    }
    if (L.belt) blob(x, rrect(22, 74, 84, 12, 5), L.belt, undefined, { hi: false });
    if (L.belt) blob(x, rrect(56, 72, 16, 16, 4), P.gold, undefined, { hi: false, line: 4 });
    const e = L.emblem;
    if (e === 'cross') { line(x, L.trim ?? P.gold, 7, 64, 42, 64, 70); line(x, L.trim ?? P.gold, 7, 52, 52, 76, 52); }
    if (e === 'star') { x.fillStyle = P.gold; star(x, 64, 56, 12, 5); }
    if (e === 'skull') { dot(x, 64, 54, 11, P.bone); x.fillStyle = INK; dot(x, 60, 52, 3, INK); dot(x, 69, 52, 3, INK); }
    if (e === 'tower') { blob(x, poly(54, 66, 54, 44, 58, 44, 58, 48, 62, 48, 62, 44, 66, 44, 66, 48, 70, 48, 70, 44, 74, 44, 74, 66), P.gold, undefined, { line: 4, hi: false }); }
  });
}

function star(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, n: number) {
  x.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  x.closePath(); x.fill(); x.lineWidth = 4; x.strokeStyle = INK; x.stroke();
}

// ---------- weapons (drawn pointing up; grip at the pivot) ----------

function hand(x: CanvasRenderingContext2D, cx: number, cy: number, skin: string) {
  blob(x, ellipse(cx, cy, 13, 12), skin, shadeOf(skin), { hi: false, line: 6 });
}

function weapon(L: Look): PartTex | undefined {
  const w = L.weapon;
  if (!w) return undefined;
  const steel = L.weaponC ?? P.steel;
  const skin = L.skin;
  switch (w) {
    case 'sword': return part(5, 14, 0.5, 0.2, (x) => {
      blob(x, poly(52, 300, 52, 80, 64, 50, 76, 80, 76, 300), steel, shadeOf(steel));
      blob(x, rrect(30, 290, 68, 16, 6), P.gold, P.goldS);
      blob(x, rrect(56, 300, 16, 50, 5), P.brownS);
      hand(x, 64, 316, skin);
      dot(x, 64, 346, 8, P.gold);
    });
    case 'greatsword': return part(7, 22, 0.5, 0.16, (x) => {
      blob(x, poly(44, 300, 44, 70, 64, 30, 84, 70, 84, 300), steel, shadeOf(steel));
      blob(x, rrect(16, 292, 96, 20, 8), P.gold, P.goldS);
      blob(x, rrect(54, 306, 20, 70, 6), P.brownS);
      hand(x, 64, 336, skin);
    });
    case 'spear': return part(5, 22, 0.5, 0.22, (x) => {
      line(x, P.wood, 12, 64, 560, 64, 80);
      blob(x, (p) => { p.moveTo(64, 14); p.quadraticCurveTo(96, 70, 64, 110); p.quadraticCurveTo(32, 70, 64, 14); }, steel, shadeOf(steel));
      hand(x, 64, 440, skin);
    });
    case 'bow': return part(6, 15, 0.69, 0.5, (x) => {
      x.lineWidth = 3; x.strokeStyle = P.cream; x.beginPath(); x.moveTo(40, 30); x.lineTo(40, 290); x.stroke();
      x.lineWidth = 16 + OUT; x.strokeStyle = INK; x.beginPath(); x.moveTo(40, 30); x.quadraticCurveTo(140, 160, 40, 290); x.stroke();
      x.lineWidth = 16; x.strokeStyle = P.wood; x.stroke();
      hand(x, 88, 160, skin);
    });
    case 'axe': return part(7, 13, 0.4, 0.2, (x) => {
      line(x, P.wood, 13, 52, 230, 52, 30);
      blob(x, (p) => { p.moveTo(54, 40); p.quadraticCurveTo(120, 20, 118, 60); p.quadraticCurveTo(122, 100, 54, 92); }, steel, shadeOf(steel));
      hand(x, 52, 190, skin);
    });
    case 'club': return part(8, 15, 0.5, 0.11, (x) => {
      blob(x, (p) => { p.moveTo(54, 240); p.lineTo(40, 70); p.quadraticCurveTo(64, 10, 92, 70); p.lineTo(74, 240); }, P.wood, P.woodS);
      for (const [a, b] of [[50, 80], [84, 100], [60, 130], [80, 60]]) blob(x, poly(a! - 8, b!, a!, b! - 14, a! + 8, b!), P.steel, undefined, { line: 4, hi: false });
      hand(x, 64, 214, skin);
    });
    case 'mace': return part(5, 12, 0.5, 0.2, (x) => {
      line(x, P.brownS, 12, 64, 280, 64, 90);
      blob(x, ellipse(64, 70, 34, 34), steel, shadeOf(steel));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; dot(x, 64 + Math.cos(a) * 40, 70 + Math.sin(a) * 40, 8, steel); }
      hand(x, 64, 250, skin);
    });
    case 'hammer': return part(7, 14, 0.5, 0.14, (x) => {
      line(x, P.wood, 13, 64, 250, 64, 80);
      blob(x, rrect(14, 30, 100, 66, 12), P.gold, P.goldS);
      blob(x, rrect(40, 46, 48, 34, 6), P.cream, undefined, { line: 4, hi: false });
      hand(x, 64, 220, skin);
    });
    case 'dagger': return part(4, 8, 0.5, 0.25, (x) => {
      blob(x, poly(50, 160, 50, 40, 64, 10, 78, 40, 78, 160), steel, shadeOf(steel));
      blob(x, rrect(28, 156, 72, 14, 6), P.brownS);
      hand(x, 64, 186, skin);
    });
    case 'staff': return part(6, 19, 0.5, 0.25, (x) => {
      line(x, P.woodS, 12, 64, 400, 60, 80);
      blob(x, (p) => { p.moveTo(40, 90); p.quadraticCurveTo(20, 30, 64, 20); p.quadraticCurveTo(108, 30, 88, 90); }, P.bone, P.boneS);
      dot(x, 64, 56, 16, '#b6ff6a');
      hand(x, 62, 300, skin);
    });
    case 'crossstaff': return part(6, 18, 0.5, 0.25, (x) => {
      line(x, P.gold, 11, 64, 380, 64, 40);
      line(x, P.gold, 11, 34, 90, 94, 90);
      dot(x, 64, 40, 12, P.gold);
      hand(x, 64, 290, skin);
    });
    case 'crossbow': return part(10, 6, 0.3, 0.48, (x) => {
      blob(x, rrect(10, 52, 220, 22, 8), P.wood, P.woodS);
      x.lineWidth = 12 + OUT; x.strokeStyle = INK; x.beginPath(); x.moveTo(190, 8); x.quadraticCurveTo(230, 64, 190, 120); x.stroke();
      x.lineWidth = 12; x.strokeStyle = P.steelS; x.stroke();
      hand(x, 76, 80, skin);
    }, 256);
    case 'banner': return part(9, 22, 0.23, 0.2, (x) => {
      line(x, P.wood, 10, 30, 300, 30, 20);
      dot(x, 30, 18, 10, P.gold);
      blob(x, (p) => { p.moveTo(36, 40); p.lineTo(120, 40); p.lineTo(120, 200); p.lineTo(98, 180); p.lineTo(78, 200); p.lineTo(56, 180); p.lineTo(36, 200); }, P.blue, P.blueS);
      blob(x, poly(62, 140, 62, 90, 70, 90, 70, 100, 78, 100, 78, 90, 86, 90, 86, 100, 94, 100, 94, 90, 102, 90, 102, 140), P.gold, undefined, { line: 4, hi: false });
      hand(x, 30, 250, skin);
    });
    case 'flask': return part(6, 8, 0.5, 0.07, (x) => {
      blob(x, rrect(54, 20, 20, 40, 4), P.cream);
      blob(x, ellipse(64, 108, 44, 46), '#7ad66a', '#4a9a4a');
      dot(x, 50, 96, 8, '#e8ffd0');
      hand(x, 64, 160, skin);
    });
    case 'lantern': return part(6, 12, 0.5, 0.91, (x) => {
      line(x, P.dark, 6, 64, 0, 64, 60);
      blob(x, rrect(34, 60, 60, 80, 14), P.dark);
      blob(x, rrect(44, 72, 40, 56, 10), '#b6ff6a', '#7bc24a', { hi: false, line: 4 });
      blob(x, poly(30, 62, 64, 40, 98, 62), P.dark);
      hand(x, 64, 22, skin);
    });
  }
}

function offhand(L: Look): PartTex | undefined {
  if (!L.off) return undefined;
  const c = L.offC ?? P.blue;
  if (L.off === 'kite') return part(9, 11, 0.5, 0.45, (x) => {
    const path: PathFn = (p) => { p.moveTo(14, 20); p.lineTo(114, 20); p.quadraticCurveTo(116, 100, 64, 150); p.quadraticCurveTo(12, 100, 14, 20); };
    blob(x, path, c, shadeOf(c));
    line(x, L.offE ?? P.gold, 10, 64, 34, 64, 120); line(x, L.offE ?? P.gold, 10, 30, 62, 98, 62);
  });
  if (L.off === 'buckler') return part(7, 7, 0.5, 0.5, (x) => {
    blob(x, ellipse(64, 64, 56, 56), c, shadeOf(c));
    dot(x, 64, 64, 16, P.steel);
  });
  return part(8, 8, 0.5, 0.5, (x) => blob(x, ellipse(64, 64, 56, 56), c, shadeOf(c)));
}

function backItem(L: Look): PartTex | undefined {
  if (!L.back) return undefined;
  const c = L.backC ?? P.red;
  if (L.back === 'quiver') return part(6, 10, 0.5, 0.1, (x) => {
    for (const dx of [-10, 4, 18]) { line(x, P.cream, 4, 56 + dx, 30, 56 + dx, 80); blob(x, poly(48 + dx, 30, 56 + dx, 6, 64 + dx, 30), P.red, undefined, { line: 4, hi: false }); }
    blob(x, rrect(34, 60, 52, 140, 14), c, shadeOf(c));
  });
  // capes hang from the shoulders and flare out behind the body
  return part(11, 12, 0.72, 0.02, (x) => {
    const tat = L.back === 'tatters';
    blob(x, (p) => {
      p.moveTo(70, 12); p.quadraticCurveTo(110, 20, 112, 60);
      p.lineTo(120, 126);
      if (tat) { for (let i = 0; i < 6; i++) p.lineTo(110 - i * 18, i % 2 ? 108 : 126); }
      p.lineTo(8, 120); p.quadraticCurveTo(30, 60, 70, 12);
    }, c, shadeOf(c));
  });
}

function foot(L: Look): PartTex {
  if (L.machine) return part(5, 5, 0.5, 0.5, (x) => {
    blob(x, ellipse(64, 64, 56, 56), P.wood, P.woodS);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI; line(x, P.woodS, 6, 64 - Math.cos(a) * 44, 64 - Math.sin(a) * 44, 64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); }
    dot(x, 64, 64, 12, P.steelS);
  });
  return part(4.4, 2.6, 0.45, 0.1, (x) => blob(x, (p) => { p.moveTo(10, 72); p.quadraticCurveTo(10, 10, 70, 14); p.quadraticCurveTo(122, 20, 120, 72); }, L.feet, undefined, { hi: false, line: 10 }), 128);
}

// ---------- machines ----------

function catapult(): Pick<Rig, 'body' | 'weapon'> {
  const bodyT = part(18, 11, 0.5, 0, (x) => {
    blob(x, rrect(8, 90, 240, 26, 8), P.wood, P.woodS);
    blob(x, poly(96, 92, 128, 14, 160, 92), P.wood, P.woodS);
    line(x, P.woodS, 8, 128, 14, 200, 92);
    blob(x, ellipse(128, 22, 12, 12), P.steelS);
    blob(x, rrect(20, 70, 40, 24, 6), P.brownS);
  }, 256);
  const arm = part(4, 16, 0.5, 0.08, (x) => {
    line(x, P.wood, 16, 64, 470, 64, 90);
    blob(x, (p) => { p.moveTo(20, 40); p.quadraticCurveTo(64, 150, 108, 40); }, P.brown, P.brownS);
    blob(x, ellipse(64, 54, 30, 26), '#8a8593', '#5f5a6a');
  });
  return { body: bodyT, weapon: arm };
}

function ram(): Pick<Rig, 'body'> {
  return {
    body: part(22, 13, 0.5, 0, (x) => {
      // roof shed + log with an iron head
      blob(x, poly(30, 70, 70, 10, 200, 10, 240, 70), P.redS, '#6e1f22');
      for (let i = 0; i < 5; i++) line(x, '#6e1f22', 4, 60 + i * 32, 18, 50 + i * 36, 66);
      blob(x, rrect(30, 66, 210, 16, 4), P.wood, P.woodS);
      blob(x, rrect(10, 92, 236, 34, 16), P.wood, P.woodS);
      blob(x, (p) => { p.moveTo(232, 88); p.quadraticCurveTo(262, 109, 232, 130); }, P.steel, P.steelS);
      line(x, P.woodS, 8, 40, 82, 40, 140); line(x, P.woodS, 8, 216, 82, 216, 140);
    }, 256),
  };
}

// ---------- assembled rigs ----------

const rigCache = new Map<string, Rig>();

/** Blender-rendered parts per look (filled by puppets3d.ts before the game starts); they replace the drawn ones. */
export const PUPPETS = new Map<string, Partial<Rig>>();

export function rigFor(key: string): Rig {
  const hit = rigCache.get(key);
  if (hit) return hit;
  const L = LOOKS[key] ?? LOOKS['enemy.raider']!;
  let rig: Rig;
  if (L.machine === 'catapult') rig = { key, scale: L.scale ?? 1, machine: 'catapult', ...catapult(), foot: foot(L), hand: [1, 7.6], neck: [0, 0] };
  else if (L.machine === 'ram') rig = { key, scale: L.scale ?? 1, machine: 'ram', ...ram(), foot: foot(L), hand: [0, 0], neck: [0, 0] };
  else rig = {
    key, scale: L.scale ?? 1,
    head: head(L, false), blink: head(L, true),
    moods: L.eyes === 'none' || L.eyes === 'glow' || L.helm === 'skull' ? undefined : { joy: head(L, false, 'joy'), fear: head(L, false, 'fear'), love: head(L, false, 'love') },
    body: body(L), weapon: weapon(L), off: offhand(L), back: backItem(L), foot: foot(L),
    glow: L.eyes === 'glow' ? L.eyeC : undefined,
    hand: L.weapon === 'bow' ? [4.2, 6.4] : L.weapon === 'crossbow' ? [3.2, 6] : [4.4, 4.6],
    neck: [0.2, 9.8],
  };
  Object.assign(rig, PUPPETS.get(key));
  rigCache.set(key, rig);
  return rig;
}

export const RIG_KEYS = Object.keys(LOOKS);

/** The look a unit wears: its kaynaşma class's own design once fused, else its unit's. */
export const unitLook = (sprite: string, combo?: string | null) => (combo && LOOKS[`combo.${combo}`] ? `combo.${combo}` : sprite);

/** Glow-eye positions on the head texture (0..1 from left/bottom) for the additive bloom layer. */
export const GLOW_EYES: [number, number][] = [[(62 + 14 + 10) / 148, 1 - (72 + 2 + 44) / 187], [(62 + 38 + 10) / 148, 1 - (72 + 2 + 44) / 187]];

/** A whole character at rest pose, for UI (bench, previews). Faces left for defenders. */
export function portrait(key: string): HTMLCanvasElement {
  const id = `portrait:${key}`;
  const hit = iconCache.get(id);
  if (hit) return hit;
  const rig = rigFor(key);
  const k = rig.machine ? 1 : 1;
  const W = 26 * RES, H = 30 * RES;
  const [c, x] = canvas(W, H);
  const flip = key.startsWith('unit.') || key.startsWith('combo.');
  x.translate(W / 2, H - 2 * RES);
  if (flip) x.scale(-1, 1);
  const draw = (p: PartTex | undefined, ax: number, ay: number, rot = 0) => {
    if (!p) return;
    x.save();
    x.translate(ax * RES * k, -ay * RES * k);
    x.rotate(rot);
    x.drawImage(p.canvas, -p.px * p.w * RES, -(1 - p.py) * p.h * RES, p.w * RES, p.h * RES);
    x.restore();
  };
  const s = 26 / Math.max(26, rig.body.w + 4, (rig.head ? 22 : rig.body.h + 4));
  x.scale(s, s);
  if (rig.machine) {
    draw(rig.foot, -6, 2.2); draw(rig.foot, 6, 2.2);
    draw(rig.body, 0, 0.4);
    if (rig.weapon) draw(rig.weapon, rig.hand[0], rig.hand[1], -0.9);
  } else {
    draw(rig.back, -0.5, 8.6);
    draw(rig.foot, -2.4, 0); draw(rig.foot, 2.2, 0);
    draw(rig.body, 0, 0.6);
    draw(rig.head, rig.neck[0], rig.neck[1]);
    draw(rig.weapon, rig.hand[0], rig.hand[1], rig.key === 'unit.bannerman' ? 0 : 0.25);
    draw(rig.off, 3.4, 5.2);
  }
  iconCache.set(id, c);
  return c;
}

// ---------- icons for the reel, relics and HUD ----------

const iconCache = new Map<string, HTMLCanvasElement>();

const ICONS: Record<string, (x: CanvasRenderingContext2D) => void> = {
  'sym.shield': (x) => { blob(x, (p) => { p.moveTo(20, 18); p.lineTo(108, 18); p.quadraticCurveTo(112, 84, 64, 118); p.quadraticCurveTo(16, 84, 20, 18); }, P.blue, P.blueS); line(x, P.gold, 10, 64, 28, 64, 100); line(x, P.gold, 10, 30, 52, 98, 52); },
  'sym.spear': (x) => { line(x, P.wood, 10, 22, 108, 92, 38); blob(x, (p) => { p.moveTo(112, 14); p.quadraticCurveTo(110, 52, 86, 50); p.quadraticCurveTo(78, 40, 112, 14); }, P.steel, P.steelS); },
  'sym.bow': (x) => { x.lineWidth = 3; x.strokeStyle = P.cream; x.beginPath(); x.moveTo(28, 14); x.lineTo(28, 114); x.stroke(); x.lineWidth = 16 + OUT; x.strokeStyle = INK; x.beginPath(); x.moveTo(28, 14); x.quadraticCurveTo(120, 64, 28, 114); x.stroke(); x.lineWidth = 16; x.strokeStyle = P.wood; x.stroke(); line(x, P.cream, 5, 18, 64, 100, 64); blob(x, poly(100, 54, 118, 64, 100, 74), P.steel); },
  'sym.sword': (x) => { blob(x, poly(30, 88, 96, 22, 112, 16, 106, 32, 40, 98), P.steel, P.steelS); line(x, P.gold, 10, 22, 76, 52, 106); line(x, P.brownS, 10, 30, 98, 16, 112); },
  'sym.cross': (x) => { line(x, P.gold, 22, 64, 14, 64, 114); line(x, P.gold, 22, 26, 48, 102, 48); dot(x, 64, 48, 8, P.cream); },
  'sym.potion': (x) => { blob(x, rrect(52, 10, 24, 30, 4), P.brown); blob(x, ellipse(64, 80, 42, 40), '#7ad66a', '#4a9a4a'); dot(x, 50, 68, 9, '#e8ffd0'); },
  'sym.crown': (x) => { blob(x, poly(14, 100, 14, 30, 40, 62, 64, 18, 88, 62, 114, 30, 114, 100), P.gold, P.goldS); dot(x, 64, 78, 10, P.red); dot(x, 34, 82, 7, P.blue); dot(x, 94, 82, 7, P.blue); },
  'sym.skull': (x) => { blob(x, (p) => { p.moveTo(64, 10); p.bezierCurveTo(124, 10, 124, 86, 92, 92); p.lineTo(92, 116); p.lineTo(36, 116); p.lineTo(36, 92); p.bezierCurveTo(4, 86, 4, 10, 64, 10); }, P.bone, P.boneS); x.fillStyle = INK; x.beginPath(); x.ellipse(44, 60, 14, 16, 0, 0, 7); x.ellipse(84, 60, 14, 16, 0, 0, 7); x.fill(); dot(x, 44, 62, 4, '#ff4a4a'); dot(x, 84, 62, 4, '#ff4a4a'); for (let i = 0; i < 3; i++) x.fillRect(48 + i * 13, 98, 5, 16); },
  'sym.coin': (x) => { blob(x, ellipse(64, 64, 52, 52), P.gold, P.goldS); x.lineWidth = 5; x.strokeStyle = P.goldS; x.beginPath(); x.arc(64, 64, 36, 0, 7); x.stroke(); x.fillStyle = P.goldS; x.font = 'bold 54px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('✠', 64, 66); },
  'sym.boulder': (x) => { blob(x, poly(20, 80, 30, 34, 70, 16, 108, 40, 112, 86, 76, 112, 34, 106), '#a39fb0', '#6f6a7d'); line(x, '#6f6a7d', 3, 50, 50, 64, 64); },
  'sym.banner': (x) => { line(x, P.wood, 9, 22, 118, 22, 10); blob(x, (p) => { p.moveTo(28, 16); p.lineTo(112, 16); p.lineTo(112, 92); p.lineTo(90, 76); p.lineTo(70, 92); p.lineTo(50, 76); p.lineTo(28, 92); }, P.blue, P.blueS); dot(x, 70, 46, 12, P.gold); },
  'relic.bone': (x) => { line(x, P.bone, 16, 30, 98, 98, 30); for (const [cx, cy] of [[24, 92], [36, 104], [92, 24], [104, 36]]) blob(x, ellipse(cx!, cy!, 13, 13), P.bone, P.boneS); },
  'relic.horn': (x) => { blob(x, (p) => { p.moveTo(18, 104); p.quadraticCurveTo(30, 40, 104, 18); p.lineTo(114, 40); p.quadraticCurveTo(56, 62, 44, 112); }, P.gold, P.goldS); blob(x, ellipse(109, 29, 10, 14), P.goldS); line(x, P.brown, 6, 34, 108, 50, 88); },
  'relic.flag': (x) => { line(x, P.wood, 9, 24, 118, 24, 10); blob(x, (p) => { p.moveTo(30, 16); p.quadraticCurveTo(70, 6, 112, 22); p.lineTo(104, 50); p.lineTo(114, 78); p.quadraticCurveTo(70, 64, 30, 78); }, P.red, P.redS); dot(x, 66, 44, 11, P.gold); },
  'relic.book': (x) => { blob(x, rrect(18, 16, 92, 98, 10), P.blue, P.blueS); blob(x, rrect(96, 22, 12, 86, 4), P.cream); star(x, 58, 62, 20, 5); },
  'relic.beads': (x) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; dot(x, 64 + Math.cos(a) * 40, 54 + Math.sin(a) * 34, 11, INK); dot(x, 64 + Math.cos(a) * 40, 54 + Math.sin(a) * 34, 8, i % 3 ? P.wood : P.gold); } line(x, P.gold, 8, 64, 92, 64, 120); line(x, P.gold, 8, 52, 104, 76, 104); },
  'relic.chest': (x) => { blob(x, rrect(14, 52, 100, 60, 8), P.wood, P.woodS); blob(x, (p) => { p.moveTo(14, 56); p.quadraticCurveTo(64, 10, 114, 56); }, P.brown, P.brownS); line(x, P.gold, 7, 14, 74, 114, 74); blob(x, rrect(54, 64, 20, 22, 4), P.gold, P.goldS); },
  'relic.scales': (x) => { line(x, P.gold, 8, 64, 20, 64, 112); line(x, P.gold, 7, 20, 34, 108, 34); line(x, P.gold, 4, 24, 36, 12, 76); line(x, P.gold, 4, 24, 36, 40, 76); line(x, P.gold, 4, 104, 36, 88, 76); line(x, P.gold, 4, 104, 36, 116, 76); blob(x, (p) => { p.moveTo(8, 76); p.quadraticCurveTo(26, 100, 44, 76); }, P.gold, P.goldS); blob(x, (p) => { p.moveTo(84, 76); p.quadraticCurveTo(102, 100, 120, 76); }, P.gold, P.goldS); blob(x, rrect(40, 106, 48, 12, 4), P.goldS); },
  'relic.die': (x) => { blob(x, rrect(18, 18, 92, 92, 18), P.bone, P.boneS); for (const [cx, cy] of [[42, 42], [86, 42], [64, 64], [42, 86], [86, 86]]) dot(x, cx!, cy!, 9, P.red); },
  'relic.hinge': (x) => { blob(x, rrect(18, 18, 36, 92, 6), P.steelS, P.dark); blob(x, rrect(50, 28, 62, 22, 6), P.steel, P.steelS); blob(x, rrect(50, 78, 62, 22, 6), P.steel, P.steelS); for (const y of [39, 89]) dot(x, 98, y, 5, INK); },
  'relic.cauldron': (x) => { blob(x, (p) => { p.moveTo(14, 50); p.lineTo(114, 50); p.quadraticCurveTo(114, 116, 64, 116); p.quadraticCurveTo(14, 116, 14, 50); }, P.dark, P.black); blob(x, ellipse(64, 50, 50, 10), '#ff9a3a', '#c25a1a'); for (const [cx, cy] of [[44, 30], [70, 18], [86, 34]]) dot(x, cx!, cy!, 7, '#ffcf6a'); },
  'ui.heart': (x) => blob(x, (p) => { p.moveTo(64, 112); p.bezierCurveTo(-10, 60, 20, 0, 64, 34); p.bezierCurveTo(108, 0, 138, 60, 64, 112); }, P.red, P.redS),
  'ui.coin': (x) => blob(x, ellipse(64, 64, 52, 52), P.gold, P.goldS),
  'sym.pitchfork': (x) => { line(x, P.wood, 9, 64, 120, 64, 44); line(x, P.steel, 6, 36, 46, 92, 46); for (const cx of [36, 64, 92]) line(x, P.steel, 6, cx, 46, cx, 10); },
  'sym.bolt': (x) => { line(x, P.wood, 10, 20, 108, 92, 36); blob(x, poly(84, 28, 116, 12, 100, 44), P.steel, P.steelS); blob(x, poly(16, 96, 34, 100, 20, 118), P.red); blob(x, poly(30, 110, 34, 94, 14, 112), P.redS); },
  'sym.stake': (x) => { blob(x, poly(56, 8, 72, 8, 74, 92, 64, 122, 54, 92), P.wood, P.woodS); line(x, P.gold, 8, 40, 40, 88, 40); dot(x, 64, 40, 7, P.cream); },
  'sym.horseshoe': (x) => { x.lineWidth = 26 + OUT; x.strokeStyle = INK; x.beginPath(); x.arc(64, 70, 38, Math.PI * 0.85, Math.PI * 2.15); x.stroke(); x.lineWidth = 26; x.strokeStyle = P.steel; x.stroke(); for (const a of [1, 1.3, 1.7, 2]) dot(x, 64 + Math.cos(a * Math.PI) * 38, 70 + Math.sin(a * Math.PI) * 38, 4, P.steelS); },
  'sym.shovel': (x) => { line(x, P.wood, 9, 64, 10, 64, 76); line(x, P.wood, 8, 48, 14, 80, 14); blob(x, (p) => { p.moveTo(42, 72); p.lineTo(86, 72); p.lineTo(84, 104); p.quadraticCurveTo(64, 124, 44, 104); }, P.steel, P.steelS); },
  'sym.fire': (x) => { blob(x, (p) => { p.moveTo(64, 8); p.quadraticCurveTo(110, 54, 100, 88); p.quadraticCurveTo(92, 120, 64, 120); p.quadraticCurveTo(28, 120, 26, 86); p.quadraticCurveTo(26, 56, 50, 40); p.quadraticCurveTo(52, 60, 62, 64); p.quadraticCurveTo(54, 30, 64, 8); }, '#ff7a2a', '#c2401a'); blob(x, (p) => { p.moveTo(64, 56); p.quadraticCurveTo(88, 84, 80, 102); p.quadraticCurveTo(64, 116, 48, 102); p.quadraticCurveTo(44, 84, 64, 56); }, '#ffcf6a'); },
  // ---- Pazar gear
  'item.whetstone': (x) => { blob(x, rrect(14, 58, 100, 34, 14), '#8a85a0', '#5d5970'); line(x, '#c9c4dc', 4, 28, 66, 96, 66); blob(x, poly(50, 56, 92, 12, 104, 10, 100, 24, 60, 62), P.steel, P.steelS); },
  'item.mail': (x) => { blob(x, (p) => { p.moveTo(30, 18); p.lineTo(98, 18); p.lineTo(116, 40); p.lineTo(104, 54); p.lineTo(98, 112); p.lineTo(30, 112); p.lineTo(24, 54); p.lineTo(12, 40); }, P.steel, P.steelS); for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) dot(x, 42 + c * 15 + (r % 2) * 7, 40 + r * 15, 4, P.steelS); },
  'item.boots': (x) => { blob(x, (p) => { p.moveTo(30, 12); p.lineTo(64, 12); p.lineTo(64, 82); p.lineTo(110, 88); p.quadraticCurveTo(118, 112, 100, 114); p.lineTo(26, 114); }, P.brown, P.brownS); line(x, P.gold, 6, 30, 30, 64, 30); blob(x, poly(70, 20, 96, 6, 92, 30), P.cream); },
  'item.string': (x) => { x.lineWidth = 14 + OUT; x.strokeStyle = INK; x.beginPath(); x.moveTo(36, 10); x.quadraticCurveTo(116, 64, 36, 118); x.stroke(); x.lineWidth = 14; x.strokeStyle = P.wood; x.stroke(); line(x, '#fff2b0', 4, 36, 10, 36, 118); dot(x, 36, 64, 7, P.gold); },
  'item.frost': (x) => { blob(x, poly(64, 8, 104, 48, 64, 120, 24, 48), '#9fd8ff', '#5a9ad0'); blob(x, poly(64, 20, 84, 48, 64, 92), '#e8f8ff'); },
  'item.holy': (x) => { blob(x, rrect(54, 8, 20, 18, 4), P.cream); blob(x, (p) => { p.moveTo(50, 26); p.lineTo(78, 26); p.quadraticCurveTo(116, 60, 98, 108); p.lineTo(30, 108); p.quadraticCurveTo(12, 60, 50, 26); }, '#bfe4ff', '#7aa8d8'); line(x, P.gold, 9, 64, 50, 64, 96); line(x, P.gold, 9, 46, 66, 82, 66); },
  'item.boss': (x) => { blob(x, ellipse(64, 64, 54, 54), P.wood, P.woodS); blob(x, ellipse(64, 64, 24, 24), P.steel, P.steelS); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; dot(x, 64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42, 5, P.steelS); } },
  'item.chalice': (x) => { blob(x, (p) => { p.moveTo(22, 14); p.lineTo(106, 14); p.quadraticCurveTo(104, 64, 64, 70); p.quadraticCurveTo(24, 64, 22, 14); }, P.gold, P.goldS); blob(x, ellipse(64, 20, 40, 8), P.redS); line(x, P.gold, 10, 64, 70, 64, 104); blob(x, ellipse(64, 108, 30, 9), P.gold, P.goldS); },
  'item.thorns': (x) => { blob(x, (p) => { p.moveTo(30, 18); p.lineTo(98, 18); p.lineTo(108, 112); p.lineTo(20, 112); }, P.moss, P.mossS); for (const [cx, cy] of [[20, 40], [108, 40], [16, 76], [112, 76], [40, 112], [88, 112], [64, 14]]) blob(x, poly(cx! - 7, cy! + 4, cx!, cy! - 12, cx! + 7, cy! + 4), P.bone); },
  'item.amulet': (x) => { x.lineWidth = 5; x.strokeStyle = P.gold; x.beginPath(); x.arc(64, 30, 30, Math.PI, 0); x.stroke(); blob(x, ellipse(64, 78, 38, 38), '#2f5fb0', '#1f3f80'); blob(x, ellipse(64, 78, 26, 26), '#f4ead2'); blob(x, ellipse(64, 78, 15, 15), '#5ab0ff'); dot(x, 64, 78, 7, INK); },
  'item.fork': (x) => { line(x, P.wood, 8, 16, 112, 82, 46); blob(x, poly(80, 36, 112, 8, 96, 44), P.steel, P.steelS); blob(x, poly(92, 48, 124, 30, 100, 56), P.steel, P.steelS); blob(x, poly(14, 104, 30, 98, 22, 118), P.red); },
  'item.rabbit': (x) => { blob(x, (p) => { p.moveTo(46, 14); p.quadraticCurveTo(80, 10, 82, 60); p.quadraticCurveTo(100, 84, 84, 110); p.quadraticCurveTo(50, 122, 40, 96); p.quadraticCurveTo(28, 60, 46, 14); }, '#efe6cf', '#bfb093'); for (const [cx, cy] of [[56, 108], [72, 110], [86, 100]]) dot(x, cx!, cy!, 6, '#d49a7a'); line(x, P.gold, 6, 50, 30, 78, 30); },
  'ui.skull': (x) => ICONS['sym.skull']!(x),
};

/** High-res icon for a sprite key, or null when this key has no new art (callers fall back to pixel art). */
export function icon(key: string): HTMLCanvasElement | null {
  const hit = iconCache.get(key);
  if (hit) return hit;
  const f = ICONS[key];
  if (!f) {
    if (LOOKS[key]) return portrait(key);
    return null;
  }
  const [c, x] = canvas(128, 128);
  f(x);
  iconCache.set(key, c);
  return c;
}

function shadeOf(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.round(v * 0.72));
  const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/** Each new ruler of the dynasty wears a different look (cycling every four). */
export const rulerLook = (ruler: number) => `unit.ruler${(Math.max(1, ruler) - 1) % 4}`;
