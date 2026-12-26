// Wires the network together: Game (rules) ← input commands, Game → events → Fx,
// Renderer reads state every frame. Debug hooks: window.__game, F9 bug report,
// ?seed=123 in the URL, ?replay=<base64 bug report> to reproduce a bug.

import '@fontsource/grenze/latin-600.css';
import '@fontsource/grenze/latin-ext-600.css';
import '@fontsource/grenze/latin-800.css';
import '@fontsource/grenze/latin-ext-800.css';
import '@fontsource/vollkorn/cyrillic-600.css';
import '@fontsource/vollkorn/cyrillic-800.css';
import { KEYS, load, loadSettings, save, type SavedRun } from './app/storage';
import { Sfx } from './audio/sfx';
import { TICKS_PER_SECOND } from './core/combat';
import { DEFAULT_CONTENT } from './core/data/content';
import { DIFFICULTIES, LADDER, seededOptions, difficultiesOpen, PACT_CHAINS, engraveDie, inheritOffers, loadDynasty, newlyOpened, recordRun, rulerOpen, runOptions, unlockRelic, upgradeTreasury, type Dynasty, bequeath, ladderMods, loadCustom, revengeNight, testaments, vaultRelics } from './core/dynasty';
import { FORMATIONS, Game, type BugReport, SAVE_VERSION } from './core/game';
import type { RelicId, Slot } from './core/types';
import type { RunOptions } from './core/dynasty';
import { ZONES } from './core/types';
import { Fx } from './render/fx';
import {
  relicCardRect, scenarioCardRect, repairRect, treasureCardRect, BTN_TREASURE_REROLL, oddCardRect, vaultRect, pauseRect, TITLE_LANG, FORGE_POOL_CELLS, PAUSE_ITEMS, BTN_PAUSE, BTN_ENDLESS, BTN_FORGE, titleMenu, BTN_NIGHT, BTN_SELL, BTN_SPEED, BTN_SPIN, BTN_DIE, BTN_GAMBLE, sceneZoom, toSceneSpace, zoomForNight, FORGE_PANEL, SHOP_TABS, itemCardRect, BTN_REROLL, forgeOfferRects, forgePoolRects, H, inRect, SCENE_H, slotRects, W, absorbBtnRect, BTN_ABSORB, EDICT_RIBBON, nudgeColAt, gearCardRect, BTN_KOR_REROLL, rulerRect, PACT_ROW,
  formationRect,
} from './render/layout';
import { Renderer, type UiState } from './render/renderer';
import { HintTracker } from './render/hints';
import { Tutorial } from './render/tutorial';
import { Guide } from './render/guide';
import { DEMO } from './app/demo';
import { CHAIN_CARDS, Intro, type Card } from './render/intro';
import { drawTitle, type TitleView } from './render/title';
import { HowTo } from './render/howto';
import { setUiClock } from './render/ui';
import { drawWipe, inkWipe, notePress, shownFor, wiping } from './render/motion';
import { World3D } from './render3d/world';
import { rulerLook } from './render/art';
import { T, LANGS, lang, chooseLang, type Lang } from './i18n/index';
import { drawLangMenu, langAt } from './render/langmenu';
import { comfort } from './app/prefs';
import type { Overlay } from './render/overlay';
import { SettingsPage, toggleFullscreen } from './render/settings';
import { AchievementsPage, ChroniclePage, CreditsPage, CustomPage, HistoryPage, SeededPage, copyText, drawAchievementToast } from './render/pages';
import { loadCodex, loadHistory, loadSeeded, pushHistory, recordBest, recordSeeded, runRecord, shareText, trackCodex } from './app/meta';
import { Achievements } from './app/achievements';
import { Gamepads } from './app/gamepad';
import { scoreOf, scoreParts } from './core/score';
import { legacyLine, successionAt } from './render/succession';
import { BTN_END_RIGHT, BTN_SHARE, TITLE_EXTRAS, titleExtraRect, type TitleExtra } from './render/layout';

// canvas text does not trigger @font-face loading by itself on every browser
void document.fonts?.load('600 9px "Grenze"').catch(() => undefined);
void document.fonts?.load('600 9px "Grenze"', 'şğİı').catch(() => undefined);
void document.fonts?.load('800 9px "Grenze"', 'şğİı').catch(() => undefined);
if (lang === 'ru') for (const w of [600, 800]) void document.fonts?.load(`${w} 9px "Vollkorn"`, 'Жяё').catch(() => undefined);

document.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang;
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const params = new URLSearchParams(location.search);

// ---------- the 2.5D world layer sits behind the transparent UI canvas ----------
const stage = document.createElement('div');
stage.id = 'stage';
stage.style.position = 'relative';
canvas.parentElement!.insertBefore(stage, canvas);
const worldCanvas = document.createElement('canvas');
worldCanvas.id = 'world';
Object.assign(worldCanvas.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: `${(SCENE_H / H) * 100}%`, pointerEvents: 'none' });
Object.assign(canvas.style, { position: 'relative', width: '100%', height: '100%' });
stage.append(worldCanvas, canvas);
let world: World3D | null = null;
if (!params.has('flat')) {
  try {
    world = new World3D(worldCanvas);
  } catch (err) {
    // no WebGL: the 2D renderer draws the old flat scene instead
    console.warn('WebGL world unavailable, using the flat renderer', err);
    worldCanvas.remove();
  }
} else worldCanvas.remove();
(window as unknown as { __world: World3D | null }).__world = world;

let game: Game;
let fx: Fx;
let renderer: Renderer;
const ui: UiState = { shopTab: 'items', equip: null, selected: null, hoverX: -1, hoverY: -1, speed: 1, time: 0, forgeOpen: false, endNote: '', hint: '', paused: false, confirmAbandon: false, volume: 1 };

// ---------- what the browser remembers ----------
const settings = loadSettings();
ui.speed = settings.speed;
ui.quality = settings.quality;
world?.setQuality(settings.quality === 'low');
// a guide card that was read retires the matching one-line hint
const guide = new Guide(new Set(load<string[]>(KEYS.guide, [])), (seen) => {
  save(KEYS.guide, seen);
  for (const id of seen) hints.seen.add(id);
  save(KEYS.hints, [...hints.seen]);
});
const hints = new HintTracker(new Set(load<string[]>(KEYS.hints, [])));
const sfx = new Sfx(settings.volume);
/** Push the saved settings into the mixer, renderers and HUD. */
function applySettings() {
  sfx.volume = settings.volume;
  sfx.music = settings.music;
  sfx.effects = settings.sfx;
  comfort.shake = settings.shake;
  comfort.flash = settings.flash;
  ui.speed = settings.speed;
  if (ui.quality !== settings.quality) { ui.quality = settings.quality; world?.setQuality(settings.quality === 'low'); }
}
applySettings();
/** The action bound to this key press, if any (letters compare case-insensitively). */
function bound(e: KeyboardEvent): string | null {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  for (const [a, key] of Object.entries(settings.keys)) if (key === k) return a;
  return null;
}
// ---------- full-screen pages (settings, credits, chronicle, history, achievements) ----------
let overlay: Overlay | null = null;
function openPage(page: Overlay) {
  page.close = () => { if (overlay === page) overlay = null; };
  overlay = page;
}
const codex = loadCodex();
const achievements = new Achievements();
const ALL_BOSSES = DEFAULT_CONTENT.enemies.filter((e) => e.boss).map((e) => e.id);
let untrack: (() => void)[] = [];
const pages: Partial<Record<TitleExtra, () => Overlay>> = {
  settings: () => new SettingsPage(settings, () => { applySettings(); save(KEYS.settings, settings); }),
  credits: () => new CreditsPage(),
  history: () => new HistoryPage(loadHistory(), DEFAULT_CONTENT),
  chronicle: () => new ChroniclePage(codex, DEFAULT_CONTENT, () => game),
  achievements: () => new AchievementsPage(achievements),
};
/** Title chip "Özel Sefer": the player's own rules. */
function customClick() {
  if (DEMO) return void (title.message = T('Özel sefer tam sürümde.'));
  openPage(new CustomPage(loadCustom(load(KEYS.custom, null)), (r) => save(KEYS.custom, r), (r) => inkWipe(() => {
    save(KEYS.run, null);
    screen = 'game';
    paused = false;
    newGame(Math.floor(Math.random() * 1e9), undefined, 'debug', { ruler: title.dynasty.pick, custom: r });
  })));
}
/** Title chip "Günün Seferi": the daily and weekly seeded runs. */
function dailyClick() {
  if (DEMO) return void (title.message = T('Günün seferi tam sürümde.'));
  const now = new Date();
  openPage(new SeededPage(loadSeeded(), DEFAULT_CONTENT, now, (k) => seededOptions(k, now, DEFAULT_CONTENT).options.ruler ?? '', (k) => {
    const run = seededOptions(k, now, DEFAULT_CONTENT);
    inkWipe(() => {
      save(KEYS.run, null);
      screen = 'game';
      paused = false;
      newGame(run.seed, undefined, 'debug', run.options);
    });
  }));
}
let tutorial = new Tutorial(true, () => {});
const tutorialDone = () => load<boolean>(KEYS.tutorial, false);
/** The chest's reels have stopped (the renderer spins them for ~1.1 s after each roll). */
function chestSettled(): boolean {
  const t = game.state.treasure;
  return !!t && shownFor(`chestSpin:${t.rerolls}`, true) > 1.1;
}

function newTutorial() {
  tutorial = new Tutorial(tutorialDone() || !!replayParam || !!params.get('seed'), () => save(KEYS.tutorial, true));
}
addEventListener('pointerdown', () => sfx.unlock());
canvas.addEventListener('pointerdown', (e) => { const p = toLogical(e); notePress(p.x, p.y); });
addEventListener('keydown', () => sfx.unlock());

function saveSettings() {
  settings.speed = ui.speed;
  settings.quality = ui.quality ?? 'high';
  settings.volume = sfx.volume;
  save(KEYS.settings, settings);
}
addEventListener('keydown', (e) => { if (e.key === 'F11' && !e.defaultPrevented) { e.preventDefault(); toggleFullscreen(); } });
function cycleVolume() {
  sfx.volume = sfx.volume >= 1 ? 0.5 : sfx.volume > 0 ? 0 : 1;
  saveSettings();
  const msg = sfx.volume === 0 ? T('Ses kapalı (M)') : T('Ses %{0} (M)', sfx.volume * 100);
  title.message = msg;
  if (screen === 'game') fx.say(msg);
}

// ---------- Hanedan: the dynasty lives between runs ----------
// the opening story cards play on the first launch only
let screen: 'intro' | 'title' | 'game' = load<boolean>(KEYS.intro, false) && !params.has('intro') ? 'title' : 'intro';
save(KEYS.intro, true);
let intro = new Intro();
/** story cards owed after the run (a chain broken, or the epilogue) */
let story: Card[] = [];
let paused = false;
const title: TitleView = { dynasty: loadDynasty(load(KEYS.dynasty, null), DEFAULT_CONTENT), message: '', time: 0, canResume: false };
title.heirloom = title.dynasty.vault.at(-1);
let creditedCustom = false;
/** the story cards lead into the heir's run instead of the title */
let thenRun = false;
let credited = 0; // glory already paid out for the current run (victory, then endless)
let savedLogLength = -1;
let lastSaveAt = 0;

function saveDynasty() {
  save(KEYS.dynasty, title.dynasty);
}

/** The unfinished run, if any, as a replayable report. */
function savedRun(): SavedRun | null {
  const r = load<SavedRun | null>(KEYS.run, null);
  return r && r.report && Array.isArray(r.report.log) ? r : null;
}
title.canResume = !!savedRun();

function saveRun() {
  // a victory is kept (it can still go on into endless mode); a defeat is over
  save(KEYS.run, game.state.phase === 'defeat' ? null : ({ report: game.bugReport(), credited } satisfies SavedRun));
  savedLogLength = game.log.length;
}

function creditRun() {
  const before = title.dynasty;
  const credited0 = credited;
  const o = game.options, total = game.totalNights();
  const rec = runRecord(game);
  ui.summary = rec;
  ui.score = { total: scoreOf(game.state, total, o), parts: scoreParts(game.state, total), mult: DIFFICULTIES[o.difficulty ?? 'normal'].glory * ladderMods(o.ladder ?? 0).glory, record: false };
  if (o.custom) {
    // the player's own rules: a story for the history book, nothing for the dynasty
    if (!creditedCustom) pushHistory(rec);
    creditedCustom = true;
    ui.endNote = T('Özel sefer: şan ve vasiyet yok.');
    return;
  }
  const r = recordRun(title.dynasty, game.state, total, credited, o.difficulty, o.ruler, o.ladder ?? 0);
  title.dynasty = r.dynasty;
  if (!credited0) {
    // first credit of this run: history, seeded best, achievements
    pushHistory(rec);
    if (o.seeded) ui.score.record = recordSeeded(o.seeded, { score: ui.score.total, night: rec.night - (rec.won ? 0 : 1), won: rec.won, at: rec.at });
  }
  if (!o.seeded) ui.score.record = recordBest(ui.score.total);
  achievements.runEnded(game, (DEFAULT_CONTENT.rulers ?? []).map((q) => q.id), r.dynasty.ladder, ui.score.total, !credited0);
  if (vaultRelics(DEFAULT_CONTENT).every((q) => r.dynasty.vault.includes(q.id))) achievements.unlock('vault');
  credited += r.earned;
  saveDynasty();
  const opened = newlyOpened(before, r.dynasty, DEFAULT_CONTENT).map((q) => q.name);
  if (r.dynasty.chains > before.chains) story = [CHAIN_CARDS[r.dynasty.chains - 1]!];
  if (game.state.lordSlain && !credited0) story = epilogue(before);
  if (r.dynasty.ladder > before.ladder) story.push({ motif: 'chain', text: [T('Kâbus merdiveni: {0}. basamak açıldı.', r.dynasty.ladder), LADDER[r.dynasty.ladder - 1]!.desc] });
  ui.endNote = T('+{0} şan · hanedanın toplam şanı {1}{2}', r.earned, title.dynasty.glory, opened.length ? T(' · yeni hükümdar: {0}', opened.join(', ')) : '');
}

/** The throne passes on: three testaments to choose from, the first sealed at once so leaving early loses nothing. */
function openWill() {
  const o = game.options;
  if (o.custom || o.seeded || o.demo && game.state.phase === 'victory') return;
  const offers = testaments(game.state, o, DEFAULT_CONTENT);
  ui.heir = { open: false, offers, pick: 0, revenge: revengeNight(game.state, game.totalNights()), dynasty: title.dynasty };
  if (!ui.inherit) ui.inherit = { offers: inheritOffers(game.state, DEFAULT_CONTENT), done: null, die: [...title.dynasty.die] };
  sealWill(0);
}
function sealWill(i: number) {
  const h = ui.heir!;
  title.dynasty = bequeath(title.dynasty, h.offers[i]!, game.state, game.totalNights());
  h.pick = i;
  h.dynasty = title.dynasty;
  saveDynasty();
}

/** From the end screen: on to the testament, or home when this run leaves none. */
function endOn() {
  if (shownFor('end', true) < 0.55) return;
  if (ui.heir) { ui.heir.open = true; sfx.play('edict'); } else toTitle();
}
/** The heir takes the throne at once (after the story cards this run earned). */
function heirGo() {
  achievements.unlock('heir');
  if (!story.length) return inkWipe(startRunNow);
  inkWipe(() => { save(KEYS.run, null); intro = new Intro(story); story = []; screen = 'intro'; thenRun = true; });
}
function heirClick(px: number, py: number) {
  const h = ui.heir!;
  const hit = successionAt(ui.inherit, h, px, py);
  if (!hit) return;
  if (hit.kind === 'testament') { sealWill(hit.i); sfx.play('relicPick'); }
  else if (hit.kind === 'face') {
    const sym = ui.inherit!.offers[hit.i]!;
    title.dynasty = engraveDie(title.dynasty, sym, DEFAULT_CONTENT);
    h.dynasty = title.dynasty;
    saveDynasty();
    ui.inherit = { ...ui.inherit!, done: sym, die: [...title.dynasty.die] };
    sfx.play('die');
  } else if (hit.kind === 'relic') {
    const r = unlockRelic(title.dynasty, DEFAULT_CONTENT);
    if (typeof r === 'string' || h.opened) return;
    title.dynasty = r;
    title.heirloom = r.vault.at(-1);
    h.dynasty = r;
    h.opened = title.heirloom;
    saveDynasty();
    sfx.play('jackpot');
  } else if (hit.kind === 'go') heirGo();
  else toTitle();
}
function shareRun() {
  const k = game.options.seeded, sm = ui.summary;
  if (!k || !sm || !ui.score) return;
  copyText(shareText(k, { score: ui.score.total, night: sm.night - (sm.won ? 0 : 1), won: sm.won }, game.totalNights()));
  ui.shared = true;
}

/** The true ending: the Lord falls, the village wakes, the ruler's own line. */
function epilogue(before: Dynasty): Card[] {
  const s = game.state;
  const r = DEFAULT_CONTENT.rulers?.find((q) => q.id === game.options.ruler);
  const standing = s.houses.filter((h) => h > 0).length;
  const cards: Card[] = [
    { motif: 'wheel', text: [T('Çarkın Efendisi düştü.'), T('Çark son kez döndü ve durdu.')] },
    { motif: 'house', text: [T('Köy sabaha uyandı: {0} ev ayakta.', standing), standing ? T('Halk gecenin bittiğine inanmakta zorlandı.') : T('Geriye yalnızca kale kaldı. Yine de sabah oldu.')] },
  ];
  if (r?.epilogue && !before.slainBy.includes(r.id)) cards.push({ motif: 'crown', text: [`${r.name}, ${r.title}`, r.epilogue] });
  cards.push({ motif: 'heir', text: [T('Zar artık kimseye devredilmiyor.'), T('SON')] });
  if (before.cycle === 0) cards.push({ motif: 'chain', text: [T('Ama çark hiç unutmaz.'), T('Zincirler yeniden bağlandı. KÂBUS başlıyor: düşmanlar daha güçlü, şan iki katı.')] });
  else cards.push({ motif: 'chain', text: [T('{0}. kez düştü Efendi.', before.cycle + 1), T('Ve yine geri dönecek. Kâbus sürüyor.')] });
  return cards;
}

function toTitle() { inkWipe(toTitleNow); }
function toTitleNow() {
  if (game.state.phase === 'victory' || game.state.phase === 'defeat') save(KEYS.run, null);
  else saveRun();
  screen = 'title';
  if (story.length) { intro = new Intro(story); story = []; screen = 'intro'; }
  paused = false;
  ui.demoEnd = false;
  title.message = '';
  title.canResume = !!savedRun();
}

/** Give up the current run: it ends as a defeat on the night reached. */
function abandonRun() { inkWipe(abandonRunNow); }
function abandonRunNow() {
  if (game.state.phase !== 'victory' && game.state.phase !== 'defeat') creditRun();
  save(KEYS.run, null);
  screen = 'title';
  paused = false;
  title.canResume = false;
  if (story.length) { intro = new Intro(story); story = []; screen = 'intro'; }
  title.message = ui.endNote ? T('Taht terk edildi. {0}', ui.endNote) : '';
}

const howto = new HowTo();
function startRun() {
  // a first-time player reads the book before the first run
  if (!load(KEYS.howto, false)) {
    howto.onClose = () => { save(KEYS.howto, true); howto.onClose = () => {}; startRun(); };
    return void howto.show();
  }
  inkWipe(startRunNow);
}
function startRunNow() {
  save(KEYS.run, null);
  screen = 'game';
  paused = false;
  const left = DEMO ? null : title.dynasty.legacy;
  newGame(Math.floor(Math.random() * 1e9));
  // the testament is spent the moment the heir sits down
  if (title.dynasty.legacy) { title.dynasty = { ...title.dynasty, legacy: null }; saveDynasty(); }
  if (left) fx.flashScreen('#e9b949', legacyLine(left, DEFAULT_CONTENT));
}

function resumeRun() { inkWipe(resumeRunNow); }
function resumeRunNow() {
  const r = savedRun();
  if (!r) return void (title.canResume = false);
  try {
    newGame(r.report.seed, r.report, 'resume');
    // an older version's run is only trusted up to its first fort: past it the battle rules differ
    const fort = game.nights().findIndex((n) => n.assault) + 1;
    if (r.report.version !== SAVE_VERSION && fort && (game.state.night > fort || (game.state.night === fort && game.state.phase === 'night'))) throw new Error('older battle rules');
    credited = r.credited;
    screen = 'game';
    paused = game.state.phase === 'night';
  } catch (err) {
    // a save from an older version that no longer replays: drop it rather than crash
    console.warn('Saved run could not be restored', err);
    save(KEYS.run, null);
    title.canResume = false;
    title.message = T('Kayıt bu sürümle açılamadı, yeni bir hükümdarla başla.');
  }
}

function newGame(seed: number, report?: BugReport, mode: 'debug' | 'resume' = 'debug', seeded?: RunOptions) {
  // a new player's first run is the tutorial: its opening spins are rigged
  const first = !report && !seeded && !tutorialDone() && !params.get('seed');
  game = report ? Game.replay(report) : new Game(seed, DEFAULT_CONTENT, seeded ?? { ...runOptions(title.dynasty, title.heirloom), ...(first ? { tutorial: true } : {}), ...(DEMO ? { demo: true, final: false } : {}) });
  for (const off of untrack) off();
  untrack = [trackCodex(game, codex, (k, id) => { if (k === 'units' && DEFAULT_CONTENT.units.every((u) => codex.units.includes(u.id))) achievements.unlock('chronicle'); void id; }), achievements.watch(game, ALL_BOSSES)];
  ui.summary = undefined;
  credited = 0;
  savedLogLength = game.log.length;
  ui.endNote = '';
  ui.inherit = undefined;
  ui.heir = undefined;
  ui.score = undefined;
  ui.shared = false;
  creditedCustom = false;
  if (mode !== 'debug' || !report) newTutorial();
  sfx.attach(game);
  const debug = !!report && mode === 'debug';
  game.bus.on('itemsRolled', () => { ui.equip = null; });
  game.bus.on('phaseChanged', (e) => {
    if (!debug && (e.phase === 'victory' || e.phase === 'defeat')) {
      creditRun();
      openWill();
    }
    if (!debug) saveRun();
    if (e.phase === 'night' || (e.phase === 'day' && e.night > 1)) inkWipe(undefined, false);
  });
  fx = new Fx(game, (uid) => renderer.unitPos(uid));
  fx.reel.play = (c) => sfx.play(c);
  fx.reel.externalDie = !!world;
  if (world) {
    world.rulerKey = DEFAULT_CONTENT.rulers?.find((q) => q.id === game.options.ruler)?.look ?? rulerLook(title.dynasty.ruler);
    world.heirKey = rulerLook(title.dynasty.ruler + 1);
    world.onDieLand = (p) => fx.reel.dieLand(p);
  }
  sfx.gate = (c) => fx.reel.holds(c);
  renderer = new Renderer(ctx, game, fx, !!world);
  world?.attach(game, fx);
  ui.selected = null;
  ui.forgeOpen = false;
  (window as unknown as { __game: Game }).__game = game;
  sceneZoom.s = zoomForNight(game.state.night);
  (window as unknown as { __world?: unknown; __fx?: Fx }).__world = world;
  (window as unknown as { __fx?: Fx }).__fx = fx;
  // debug: show a story card (0..4 = chains, 'end' = the epilogue)
  (window as unknown as { __story?: (n: number | 'end') => void }).__story = (n) => { intro = new Intro(n === 'end' ? epilogue(title.dynasty) : [CHAIN_CARDS[n]!]); screen = 'intro'; };
  fx.say(debug ? T('Bug kaydı yeniden oynatıldı.') : mode === 'resume' ? T('Kaldığın yerden devam.') : T('Çarkı çevir, birimleri kaleye yerleştir.'));
}

const replayParam = params.get('replay');
newGame(Number(params.get('seed')) || Math.floor(Math.random() * 1e9), replayParam ? JSON.parse(atob(replayParam)) : undefined);
if (replayParam || params.get('seed')) screen = 'game'; // debug links skip the title
addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'game') {
    if (game.state.phase === 'night') paused = true;
    saveRun();
  }
});

// ---------- scaling: integer scale for crisp pixels ----------
let scale = 1;
function resize() {
  // whole-number steps keep the pixel art crisp, but not at any price: when the nearest whole
  // step would leave more than ~15% of the screen empty (Steam Deck 1280×800, 1366×768 laptops)
  // the stage fills the screen instead. A window narrower than 480 px shrinks to fit.
  const fit = Math.min(innerWidth / W, innerHeight / H);
  scale = fit >= 1 && Math.floor(fit) / fit >= 0.85 ? Math.floor(fit) : fit;
  const dpr = devicePixelRatio || 1;
  stage.style.width = `${W * scale}px`;
  stage.style.height = `${H * scale}px`;
  canvas.width = Math.round(W * scale * dpr);
  canvas.height = Math.round(H * scale * dpr);
  world?.resize(W * scale, SCENE_H * scale, dpr);
}
addEventListener('resize', resize);
resize();

/** Trailer recording: the 3D world fills the whole frame and the UI layer is hidden (or shown again). */
(window as unknown as { __cine?: (on: boolean) => void }).__cine = (on) => {
  worldCanvas.style.height = on ? '100%' : `${(SCENE_H / H) * 100}%`;
  canvas.style.visibility = on ? 'hidden' : 'visible';
  world?.resize(W * scale, (on ? H : SCENE_H) * scale, devicePixelRatio || 1);
  if (world && !on) world.cine = null;
};

// ---------- input → commands ----------
function toLogical(e: MouseEvent) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}

function slotAt(sx: number, sy: number): { slot: Slot; index: number } | null {
  const { x: px, y: py } = toSceneSpace(sx, sy);
  // exact hit first; otherwise the nearest slot whose box, grown by a few px, holds the point
  let best: { slot: Slot; index: number } | null = null, bestD = Infinity;
  for (const slot of [...ZONES, 'bench'] as Slot[]) {
    const rects = slotRects(slot, game.balance, game.slotCapacity(slot));
    const i = rects.findIndex((r) => inRect(r, px, py));
    if (i >= 0) return { slot, index: i };
    const pad = slot === 'bench' ? 2 : 5;
    rects.forEach((r, k) => {
      if (!inRect({ x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 }, px, py)) return;
      const d = (px - (r.x + r.w / 2)) ** 2 + (py - (r.y + r.h / 2)) ** 2;
      if (d < bestD) { bestD = d; best = { slot, index: k }; }
    });
  }
  return best;
}

function unitIn(slot: Slot, index: number) {
  return game.state.units.filter((u) => u.slot === slot).sort((a, b) => a.uid - b.uid)[index];
}

function sellSelected() {
  if (ui.selected === null) return;
  if (game.dispatch({ type: 'sell', uid: ui.selected }).ok) ui.selected = null;
}

canvas.addEventListener('mousemove', (e) => {
  const p = toLogical(e);
  ui.hoverX = p.x;
  ui.hoverY = p.y;
  pad.active = false;
  if (overlay instanceof SettingsPage) overlay.pointer(p.x, p.y, (e.buttons & 1) === 1);
});
canvas.addEventListener('pointerdown', (e) => { if (overlay instanceof SettingsPage) { const p = toLogical(e); overlay.pointer(p.x, p.y, true); } });
addEventListener('pointerup', () => { if (overlay instanceof SettingsPage) overlay.pointer(0, 0, false); });
canvas.addEventListener('wheel', (e) => { if (overlay?.scroll) { e.preventDefault(); overlay.scroll(Math.sign(e.deltaY) * 3); } }, { passive: false });

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  const p = toLogical(e);
  const hit = slotAt(p.x, p.y);
  const u = hit && unitIn(hit.slot, hit.index);
  if (u) {
    ui.selected = u.uid;
    sellSelected();
  }
});

function titleClick(px: number, py: number) {
  const ex = TITLE_EXTRAS.findIndex((_, k) => inRect(titleExtraRect(k), px, py));
  if (ex >= 0) {
    const id = TITLE_EXTRAS[ex]!;
    if (id === 'daily') return dailyClick();
    if (id === 'custom') return customClick();
    const make = pages[id];
    return void (make && openPage(make()));
  }
  const d = title.dynasty;
  const relics = vaultRelics(DEFAULT_CONTENT);
  if (inRect(PACT_ROW, px, py)) {
    if (DEMO) return void (title.message = T('Final seferi ve Çarkın Efendisi tam sürümde.'));
    if (d.chains < PACT_CHAINS) return void (title.message = T('Sözleşmenin {0} zinciri daha kırılmalı: her zafer birini kırar.', PACT_CHAINS - d.chains));
    title.dynasty = { ...d, final: !d.final };
    saveDynasty();
    return void (title.message = title.dynasty.final ? T('Final seferi: dördüncü perdede Çarkın Efendisi bekliyor.') : T('Olağan sefer: üç perde.'));
  }
  const rulers = DEFAULT_CONTENT.rulers ?? [];
  const ri = rulers.findIndex((_, k) => inRect(rulerRect(k), px, py));
  if (ri >= 0) {
    const r = rulers[ri]!;
    if (!rulerOpen(d, r)) return void (title.message = T('Kilitli: {0}', r.unlockText ?? ''));
    title.dynasty = { ...d, pick: r.id };
    saveDynasty();
    return void (title.message = T('{0}, {1} tahta çıkacak.', r.name, r.title));
  }
  const i = relics.findIndex((_, k) => inRect(vaultRect(k, relics.length), px, py));
  if (i >= 0) {
    const id: RelicId = relics[i]!.id;
    if (!d.vault.includes(id)) return void (title.message = T('Bu rölik henüz hazinede yok.'));
    title.heirloom = title.heirloom === id ? undefined : id;
    return void (title.message = '');
  }
  title.confirmNew = false;
  const tm = titleMenu(title.canResume);
  const buy = (r: Dynasty | string, ok: string) => {
    if (typeof r === 'string') return void (title.message = r);
    title.dynasty = r;
    saveDynasty();
    title.message = ok;
  };
  if (inRect(tm.unlock, px, py)) {
    const r = unlockRelic(d, DEFAULT_CONTENT);
    if (typeof r !== 'string') title.heirloom = r.vault.at(-1);
    const name = typeof r === 'string' ? '' : DEFAULT_CONTENT.relics.find((q) => q.id === r.vault.at(-1))!.name;
    return buy(r, T('{0} aile hazinesine girdi.', name));
  }
  if (inRect(tm.difficulty, px, py)) {
    // past Kâbus the ladder's open steps follow, one click each
    if (d.difficulty === 'nightmare' && d.ladderPick < d.ladder) {
      title.dynasty = { ...d, ladderPick: d.ladderPick + 1 };
      saveDynasty();
      const st = LADDER[title.dynasty.ladderPick - 1]!;
      return void (title.message = T('Kâbus {0}. basamak: {1}. {2}', title.dynasty.ladderPick, st.name, st.desc));
    }
    const open = difficultiesOpen(d);
    const i = open.indexOf(d.difficulty);
    title.dynasty = { ...d, difficulty: open[(i + 1) % open.length]!, ladderPick: 0 };
    saveDynasty();
    const df = DIFFICULTIES[title.dynasty.difficulty];
    return void (title.message = T('{0}: düşman canı ×{1}, şan ×{2}', df.name, df.hp, df.glory));
  }
  if (inRect(tm.howto, px, py)) return void howto.show();
  if (inRect(TITLE_LANG, px, py)) return void (ui.langMenu = 'title');
  if (inRect(tm.treasury, px, py)) return buy(upgradeTreasury(d), T('Hazine büyüdü: her hükümdar daha zengin başlar.'));
  if (tm.resume && inRect(tm.resume, px, py)) return resumeRun();
  if (inRect(tm.start, px, py)) {
    if (title.canResume && !title.confirmNew) {
      title.confirmNew = true;
      return void (title.message = T('Yarım kalan hükümdarlık silinecek. Emin misin? Tekrar tıkla.'));
    }
    startRun();
  }
}

/** Pick a language; the page reloads because content tables are translated when they load. */
function switchLanguage(to: Lang) {
  ui.langMenu = null;
  if (to === lang) return;
  chooseLang(to);
  if (screen === 'game' && game.state.phase !== 'victory' && game.state.phase !== 'defeat') saveRun();
  // a ?lang= in the address wins over the saved choice, so it has to follow the switch too
  const url = new URL(location.href);
  if (url.searchParams.has('lang')) { url.searchParams.set('lang', to); location.replace(url.href); } else location.reload();
}

function pauseClick(px: number, py: number) {
  const i = PAUSE_ITEMS.findIndex((_, k) => inRect(pauseRect(k), px, py));
  const item = PAUSE_ITEMS[i];
  if (item === 'resume') paused = false;
  else if (item === 'settings') openPage(pages.settings!());
  else if (item === 'speed') { ui.speed = ui.speed === 1 ? 2 : ui.speed === 2 ? 4 : 1; saveSettings(); }
  else if (item === 'quality') { ui.quality = ui.quality === 'low' ? 'high' : 'low'; world?.setQuality(ui.quality === 'low'); saveSettings(); }
  else if (item === 'language') ui.langMenu = 'pause';
  else if (item === 'title') toTitle();
  else if (item === 'abandon') {
    if (!ui.confirmAbandon) return void (ui.confirmAbandon = true);
    abandonRun();
  }
  if (item !== 'abandon') ui.confirmAbandon = false;
}

canvas.addEventListener('click', (e) => {
  const p = toLogical(e);
  if (wiping()) return;
  if (ui.langMenu) {
    const l = langAt(ui.langMenu, p.x, p.y);
    if (l) return switchLanguage(l);
    ui.langMenu = null;
    return;
  }
  if (overlay) return overlay.click(p.x, p.y);
  if (howto.click(p.x, p.y)) return;
  if (screen === 'intro') return void intro.skip();
  if (screen === 'title') return titleClick(p.x, p.y);
  if (paused) return pauseClick(p.x, p.y);
  if (tutorial.click(p.x, p.y, game)) return;
  const s = game.state;
  if (s.phase !== 'victory' && s.phase !== 'defeat' && guide.click()) return;
  if (inRect(BTN_PAUSE, p.x, p.y) && s.phase !== 'victory' && s.phase !== 'defeat') return void (paused = true, ui.confirmAbandon = false);
  // demo: the victory screen leads on to the demo's closing card, then home
  if (s.phase === 'victory' && game.options.demo) return void (ui.demoEnd ? toTitle() : (ui.demoEnd = true));
  if (s.phase === 'victory' || s.phase === 'defeat') {
    if (ui.heir?.open) return heirClick(p.x, p.y);
    if (game.options.seeded && inRect(BTN_SHARE, p.x, p.y)) return shareRun();
    if (s.phase === 'victory' && inRect(BTN_ENDLESS, p.x, p.y)) { ui.heir = undefined; ui.shared = false; return void game.dispatch({ type: 'continueEndless' }); }
    if (s.phase === 'victory' && !inRect(BTN_END_RIGHT, p.x, p.y)) return;
    return endOn();
  }
  if (s.phase === 'day' && s.oddChoice && !s.relicChoices.length && !fx.reel.busy() && p.y < SCENE_H) {
    const j = [0, 1].find((k) => inRect(oddCardRect(k), p.x, p.y));
    if (j !== undefined) game.dispatch({ type: 'pickOdd', index: j });
    return;
  }
  if (s.phase === 'day' && s.promotion && p.y < SCENE_H) {
    const j = s.promotion.options.findIndex((_, k) => inRect(scenarioCardRect(k), p.x, p.y));
    if (j >= 0) game.dispatch({ type: 'promote', index: j });
    return;
  }
  if (s.phase === 'day' && ui.absorb) {
    const a = ui.absorb;
    const k = [0, 1, 2, 3].find((i) => inRect(absorbBtnRect(i), p.x, p.y));
    if (k !== undefined && k < 3) {
      if (game.dispatch({ type: 'absorb', from: a.from, into: a.into, mode: (['trait', 'level', 'fuse'] as const)[k]! }).ok) { ui.absorb = null; ui.selected = a.into; }
      return;
    }
    ui.absorb = null;
    ui.selected = a.into;
    return;
  }
  if (s.phase === 'day' && inRect(EDICT_RIBBON, p.x, p.y)) return void game.dispatch({ type: 'changeEdict' });
  if (s.phase === 'day' && ui.selected !== null && !ui.forgeOpen && inRect(BTN_ABSORB, p.x, p.y)) return void (ui.absorbPick = !ui.absorbPick);
  if (s.phase === 'day' && s.relicChoices.length && inRect(BTN_KOR_REROLL, p.x, p.y)) return void game.dispatch({ type: 'korReroll' });
  if (s.phase === 'day' && game.nightDef()?.assault && !s.scenarioChoices.length && !s.relicChoices.length && !s.treasure) {
    const fi = FORMATIONS.findIndex((_, k) => inRect(formationRect(k), p.x, p.y));
    if (fi >= 0) return void game.dispatch({ type: 'formation', id: FORMATIONS[fi]! });
  }
  if (s.phase === 'day' && s.relicChoices.length && p.y < SCENE_H) {
    const j = s.relicChoices.findIndex((_, k) => inRect(relicCardRect(k), p.x, p.y));
    if (j >= 0) game.dispatch({ type: 'chooseRelic', index: j });
    return;
  }
  if (s.phase === 'day' && s.buildings && s.houses.some((hp) => hp < 2) && inRect(repairRect(s.relics.length, s.buildings.length), p.x, p.y)) return void game.dispatch({ type: 'repairHouse' });
  if (s.phase === 'day' && s.buildingChoices.length && !s.treasure && !s.relicChoices.length && p.y < SCENE_H) {
    const j = s.buildingChoices.findIndex((_, k) => inRect(relicCardRect(k), p.x, p.y));
    if (j >= 0) game.dispatch({ type: 'chooseBuilding', index: j });
    return;
  }
  if (s.phase === 'day' && s.scenarioChoices.length && !s.treasure && !s.relicChoices.length && !s.buildingChoices.length && p.y < SCENE_H) {
    const j = s.scenarioChoices.findIndex((_, k) => inRect(scenarioCardRect(k), p.x, p.y));
    if (j >= 0) game.dispatch({ type: 'chooseScenario', index: j });
    return;
  }
  if (s.phase === 'day' && s.treasure && p.y < SCENE_H) {
    if (!chestSettled()) return;
    if (inRect(BTN_TREASURE_REROLL, p.x, p.y)) return void game.dispatch({ type: 'rerollTreasure' });
    const j = [0, 1, 2].find((k) => inRect(treasureCardRect(k), p.x, p.y));
    if (j !== undefined) game.dispatch({ type: 'takeTreasure', index: j });
    return;
  }
  if (s.phase === 'day' && s.nudgePeek && fx.reel.peekShown()) {
    const col = nudgeColAt(p.x, p.y);
    if (col >= 0) return void game.dispatch({ type: 'nudge', col });
  }
  if (inRect(BTN_SPIN, p.x, p.y)) return void game.dispatch({ type: 'spin' });
  if (game.state.wager > 0 && !ui.forgeOpen && !fx.reel.busy() && fx.gamble.age > 0.9 && inRect(BTN_GAMBLE, p.x, p.y)) return void game.dispatch({ type: 'gamble' });
  if (inRect(BTN_DIE, p.x, p.y)) return void game.dispatch({ type: 'throwDie' });
  if (inRect(BTN_FORGE, p.x, p.y)) {
    ui.selected = null;
    return void (ui.forgeOpen = s.phase === 'day' && !ui.forgeOpen);
  }
  if (ui.forgeOpen && p.y < SCENE_H) return forgeClick(p.x, p.y);
  if (ui.equip !== null && ui.equip !== undefined && s.phase === 'day') {
    const at = slotAt(p.x, p.y);
    const who = at ? unitIn(at.slot, at.index) : undefined;
    if (who) {
      if (game.dispatch({ type: 'buyItem', index: ui.equip, uid: who.uid }).ok) { ui.equip = null; ui.selected = who.uid; }
      return;
    }
    if (p.y < SCENE_H || at) return void (ui.equip = null);
  }
  if (inRect(BTN_NIGHT, p.x, p.y) && s.phase === 'night') return void game.dispatch({ type: 'edict' });
  if (inRect(BTN_NIGHT, p.x, p.y)) {
    ui.selected = null;
    ui.forgeOpen = false;
    return void game.dispatch({ type: 'startNight' });
  }
  if (inRect(BTN_SPEED, p.x, p.y)) { ui.speed = ui.speed === 1 ? 2 : ui.speed === 2 ? 4 : 1; return saveSettings(); }
  if (inRect(BTN_SELL, p.x, p.y)) return sellSelected();

  const hit = slotAt(p.x, p.y);
  if (!hit) return void (ui.selected = null);
  const target = unitIn(hit.slot, hit.index);
  if (ui.selected === null) {
    if (target) ui.selected = target.uid;
    return;
  }
  if (target?.uid === ui.selected) return void (ui.selected = null, ui.absorbPick = false);
  // Emdir mode (button or E): the clicked unit is given up into the selected one
  const modal = s.relicChoices.length || s.treasure || s.buildingChoices.length || s.scenarioChoices.length || s.oddChoice || s.promotion;
  if (target && ui.absorbPick && s.phase === 'day' && !modal) { ui.absorbPick = false; return void (ui.absorb = { from: target.uid, into: ui.selected }); }
  ui.absorbPick = false;
  if (target) return void (ui.selected = target.uid);
  if (game.dispatch({ type: 'place', uid: ui.selected, slot: hit.slot }).ok) ui.selected = null;
});

function forgeClick(px: number, py: number) {
  if (!inRect(FORGE_PANEL, px, py)) return void (ui.forgeOpen = false);
  if (inRect(SHOP_TABS.items, px, py)) return void (ui.shopTab = 'items');
  if (inRect(SHOP_TABS.reel, px, py)) return void (ui.shopTab = 'reel');
  if (inRect(SHOP_TABS.kor, px, py)) return void (ui.shopTab = 'kor');
  if (ui.shopTab === 'kor') {
    const gear = game.reg.content.armyGear ?? [];
    for (let j = 0; j < gear.length; j++) {
      const r = gearCardRect(j);
      if (inRect(r.buy, px, py)) return void game.dispatch({ type: 'buyGear', id: gear[j]!.id });
      if (inRect(r.sell, px, py) && game.state.armyGear?.[gear[j]!.id]) return void game.dispatch({ type: 'sellGear', id: gear[j]!.id });
    }
    return;
  }
  if ((ui.shopTab ?? 'items') === 'items') {
    if (inRect(BTN_REROLL, px, py)) return void game.dispatch({ type: 'rerollItems' });
    for (let j = 0; j < game.state.itemOffers.length; j++) {
      if (!inRect(itemCardRect(j).buy, px, py)) continue;
      const price = game.itemPrice(game.state.itemOffers[j]!);
      if (game.state.gold < price) return void game.dispatch({ type: 'buyItem', index: j, uid: -1 });
      // a unit picked before opening the Pazar wears it at once; otherwise choose who
      if (ui.selected !== null) return void game.dispatch({ type: 'buyItem', index: j, uid: ui.selected });
      ui.equip = j;
      ui.forgeOpen = false;
      return;
    }
    return;
  }
  const symbols = game.reg.content.symbols;
  for (let i = 0; i < Math.min(FORGE_POOL_CELLS, symbols.length); i++) {
    const r = forgePoolRects(i);
    const id = symbols[i]!.id;
    if (symbols[i]!.kind === 'lock') continue;
    if (inRect(r.remove, px, py)) return void game.dispatch({ type: 'forgeRemove', symbol: id });
    if (inRect(r.gild, px, py) && symbols[i]!.gildable) return void game.dispatch({ type: 'forgeGild', symbol: id });
  }
  for (let j = 0; j < game.state.offers.length; j++) {
    if (inRect(forgeOfferRects(j).buy, px, py)) return void game.dispatch({ type: 'forgeBuy', index: j });
  }
}

addEventListener('keydown', (e) => {
  if (overlay) { if (overlay.key(e)) return; if (e.key === 'Escape') return overlay.close(); return; }
  const act = bound(e);
  if (act === 'mute') return cycleVolume();
  if (e.key === 'F9' && screen === 'game') { e.preventDefault(); return exportBugReport(); }
  if (wiping()) return;
  if (howto.key(e.key)) { e.preventDefault(); return; }
  if (act === 'howto' && screen !== 'intro') return void howto.show();
  if (screen === 'intro') return void intro.skip();
  if (ui.langMenu) {
    if (e.key === 'Escape') ui.langMenu = null;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const i = LANGS.findIndex((l) => l.id === lang);
      const n = LANGS[(i + (e.key === 'ArrowDown' ? 1 : LANGS.length - 1)) % LANGS.length]!.id;
      switchLanguage(n);
    }
    return void e.preventDefault();
  }
  if (screen === 'title' && (e.key === 'l' || e.key === 'L')) return void (ui.langMenu = 'title');
  if (screen === 'title') {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (title.canResume) resumeRun(); else startRun(); }
    return;
  }
  if (!paused && tutorial.key(e.key)) { e.preventDefault(); return; }
  if (!paused && game.state.phase !== 'victory' && game.state.phase !== 'defeat' && guide.key(e.key)) { e.preventDefault(); return; }
  if (paused) {
    if (e.key === 'Escape' || act === 'pause' || e.key === ' ') { e.preventDefault(); paused = false; }
    return;
  }
  if (game.state.phase === 'victory' && game.options.demo && !ui.demoEnd && (e.key === 'Enter' || e.key === ' ')) return void (ui.demoEnd = true);
  if ((game.state.phase === 'victory' || game.state.phase === 'defeat') && (e.key === 'Enter' || e.key === 'Escape' || ['1', '2', '3'].includes(e.key))) {
    e.preventDefault();
    if (e.key === 'Escape') return toTitle();
    if (!ui.heir?.open) return e.key === 'Enter' ? endOn() : undefined;
    if (e.key === 'Enter') return shownFor('heir', true) > 0.6 ? heirGo() : undefined;
    const i = Number(e.key) - 1;
    if (ui.heir.offers[i]) sealWill(i);
    return;
  }
  if (act === 'spin') { e.preventDefault(); game.dispatch({ type: 'spin' }); }
  else if (act === 'night') game.dispatch({ type: 'startNight' });
  else if (act === 'edict') game.dispatch({ type: game.state.phase === 'day' ? 'changeEdict' : 'edict' });
  else if (act === 'absorb' && game.state.phase === 'day' && ui.selected !== null) ui.absorbPick = !ui.absorbPick;
  else if (act === 'die') game.dispatch({ type: 'throwDie' });
  else if (act === 'gamble' && !fx.reel.busy() && fx.gamble.age > 0.9) game.dispatch({ type: 'gamble' });
  else if (['1', '2'].includes(e.key) && game.state.promotion && !game.state.relicChoices.length && !game.state.treasure) game.dispatch({ type: 'promote', index: Number(e.key) - 1 });
  else if (e.key === 'Escape' && (ui.absorb || ui.absorbPick)) { ui.absorb = null; ui.absorbPick = false; }
  else if (['1', '2', '3'].includes(e.key) && game.state.relicChoices.length) game.dispatch({ type: 'chooseRelic', index: Number(e.key) - 1 });
  else if (['1', '2'].includes(e.key) && game.state.scenarioChoices.length && !game.state.treasure && !game.state.relicChoices.length && !game.state.buildingChoices.length) game.dispatch({ type: 'chooseScenario', index: Number(e.key) - 1 });
  else if (['1', '2', '3'].includes(e.key) && game.state.buildingChoices.length && !game.state.treasure) game.dispatch({ type: 'chooseBuilding', index: Number(e.key) - 1 });
  else if (['1', '2', '3'].includes(e.key) && game.state.treasure && chestSettled()) game.dispatch({ type: 'takeTreasure', index: Number(e.key) - 1 });
  else if ((e.key === 'r' || e.key === 'R') && game.state.treasure && chestSettled()) game.dispatch({ type: 'rerollTreasure' });
  else if (e.key === 'Delete' || act === 'sell') sellSelected();
  else if (e.key === 'Escape' || act === 'pause') {
    if ((ui.selected !== null || ui.forgeOpen || (ui.equip ?? null) !== null) && e.key === 'Escape') { ui.selected = null; ui.forgeOpen = false; ui.equip = null; }
    else { paused = true; ui.confirmAbandon = false; }
  }
  else if (act === 'forge') ui.forgeOpen = game.state.phase === 'day' && !ui.forgeOpen;
  else if (e.key === 'F9') { e.preventDefault(); exportBugReport(); }
});

function exportBugReport() {
  const json = JSON.stringify(game.bugReport());
  const link = `${location.origin}${location.pathname}?replay=${btoa(json)}`;
  navigator.clipboard?.writeText(json).then(
    () => fx.say(T('Bug kaydı panoya kopyalandı (F9).')),
    () => fx.say(T('Bug kaydı konsola yazıldı.')),
  );
  console.log('REELKEEP BUG REPORT\n', json, '\nReplay link:\n', link);
}

// ---------- gamepad: a virtual cursor that clicks like the mouse ----------
function logicalToClient(lx: number, ly: number) {
  const r = canvas.getBoundingClientRect();
  return { clientX: r.left + (lx / W) * r.width, clientY: r.top + (ly / H) * r.height };
}
const pad = new Gamepads({
  move: (x, y) => { ui.hoverX = x; ui.hoverY = y; },
  click: (x, y) => {
    const c = logicalToClient(x, y);
    sfx.unlock();
    canvas.dispatchEvent(new PointerEvent('pointerdown', { ...c, bubbles: true }));
    canvas.dispatchEvent(new MouseEvent('click', { ...c, bubbles: true }));
    dispatchEvent(new PointerEvent('pointerup', c));
  },
  key: (k) => { sfx.unlock(); dispatchEvent(new KeyboardEvent('keydown', { key: k, cancelable: true })); },
  scroll: (dy) => overlay?.scroll?.(dy * 2),
}, () => settings.keys);

// ---------- loop: fixed-step simulation, free-running render ----------
let last = performance.now();
let acc = 0;
function frame(now: number) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  ui.time += dt;
  title.time = ui.time;
  pad.update(dt);
  setUiClock(ui.time);
  {
    // ambience + music follow where we are and what the night is doing
    const st = game?.state;
    const mood = screen !== 'game' || !st ? 'title' : st.phase === 'night' ? (st.assault ? 'assault' : 'night') : st.phase === 'day' ? 'day' : 'quiet';
    sfx.tick(mood, game?.nightDef()?.act ?? 1);
  }
  const k0 = canvas.width / W;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (screen === 'intro') {
    intro.update(dt);
    if (intro.done && thenRun) { thenRun = false; startRunNow(); inkWipe(undefined, false); }
    if (intro.done && screen === 'intro') { screen = 'title'; inkWipe(undefined, false); }
    else if (screen === 'intro') {
      // the world warms up (shaders, textures) unseen behind the cards
      world?.render(dt, ui);
      ctx.setTransform(k0, 0, 0, k0, 0, 0);
      intro.draw(ctx);
      pad.draw(ctx);
      drawWipe(ctx);
      return void requestAnimationFrame(frame);
    }
  }
  if (screen === 'title') {
    if (world) world.moodTarget = 0.25;
    world?.render(dt, ui);
    ctx.setTransform(k0, 0, 0, k0, 0, 0);
    drawTitle(ctx, DEFAULT_CONTENT, title, ui, !!world);
    howto.draw(ctx, dt, { x: ui.hoverX, y: ui.hoverY });
    if (ui.langMenu) drawLangMenu(ctx, ui.langMenu, ui.hoverX, ui.hoverY);
    overlay?.draw(ctx, ui.hoverX, ui.hoverY, ui.time);
    drawAchievementToast(ctx, achievements, now / 1000);
    pad.draw(ctx);
    drawWipe(ctx);
    return void requestAnimationFrame(frame);
  }
  const h = tutorial.active ? { hint: null, changed: false } : hints.update(game.state);
  ui.hint = h.hint?.text ?? '';
  if (h.changed) save(KEYS.hints, [...hints.seen]);
  ui.paused = paused;
  ui.volume = sfx.volume;
  // autosave during the day after every action, and every few seconds at night
  if (screen === 'game' && !replayParam) {
    const night = game.state.phase === 'night';
    if ((!night && game.log.length !== savedLogLength) || (night && ui.time - lastSaveAt > 5)) {
      saveRun();
      lastSaveAt = ui.time;
    }
  }
  tutorial.forgeOpen = ui.forgeOpen;
  tutorial.update(dt, game, fx.reel.busy());
  guide.update(dt, game, tutorial.active || paused || howto.open || fx.reel.busy() || !!replayParam);
  // the camera pulls back a little more each night (eased, so dawn reveals it)
  sceneZoom.s += (zoomForNight(game.state.night) - sceneZoom.s) * Math.min(1, dt * 0.8);
  if (game.state.phase === 'night' && !paused && !howto.open && !tutorial.modal && !guide.modal) {
    acc += dt * ui.speed * TICKS_PER_SECOND;
    const ticks = Math.floor(acc);
    if (ticks > 0) {
      acc -= ticks;
      game.dispatch({ type: 'advance', ticks });
    }
  } else acc = 0;
  fx.update(dt);
  if (world) {
    const st = game.state;
    const modal = st.phase === 'day' && (ui.forgeOpen || st.relicChoices.length > 0 || (st.scenarioChoices.length > 0 && !st.treasure) || (st.buildingChoices.length > 0 && !st.treasure) || (!!st.oddChoice && !fx.reel.busy()));
    world.moodTarget = paused || st.phase === 'victory' || st.phase === 'defeat' ? 1 : modal ? 0.6 : st.treasure && st.phase === 'day' ? 0.25 : 0;
  }
  world?.render(dt, ui);
  const k = canvas.width / W;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  renderer.draw(ui);
  if (!paused) tutorial.draw(ctx, game, ui.time);
  const ended = game.state.phase === 'victory' || game.state.phase === 'defeat';
  if (!paused && !ended) guide.draw(ctx, ui.hoverX, ui.hoverY, ui.time);
  howto.draw(ctx, dt, { x: ui.hoverX, y: ui.hoverY });
  if (ui.langMenu && paused) drawLangMenu(ctx, ui.langMenu, ui.hoverX, ui.hoverY);
  else ui.langMenu = null;
  overlay?.draw(ctx, ui.hoverX, ui.hoverY, ui.time);
  drawAchievementToast(ctx, achievements, now / 1000);
  pad.draw(ctx);
  drawWipe(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
