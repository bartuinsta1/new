# Reelkeep · Astra edition: brief for the coding agent

You are working in `reelkeep-astra/`, a separate copy of the game Reelkeep made for a
**photogenic graphics pass**. The original game lives in `../reelkeep` and must not be
changed: edit files inside this folder only.

## The game
Medieval slot machine + auto-battler + castle defense roguelite. By day the player spins a
reel to earn gold and recruit units; by night waves of raiders, wolves, ghosts and bosses
attack the castle gate. The tone is "cute-dark storybook": a small castle diorama at dusk
and night. All characters are human (no animal people).

## How it is built
- TypeScript + Vite + Vitest, three.js r186 with the `postprocessing` library.
- `src/core/` is the deterministic game rules (`Game`, `dispatch`, events on `bus`).
  **Do not change gameplay or balance** — this pass is visuals only.
- `src/render/` draws the 2D UI on a Canvas2D at 480×270 logical pixels, on top of the 3D view.
  Keep the UI readable; do not move UI elements.
- `src/render3d/world.ts` is the 3D world behind the UI: camera, lights, fog, terrain,
  castle, village, water, particles and the post-processing chain (bloom, hue/saturation,
  vignette, chromatic aberration, grain, a custom "grunge" pass). Most of the work happens here.
- `src/render3d/puppet.ts` builds the low-poly characters; `vfx.ts` spells and hits;
  `village.ts`, `ruins.ts`, `debris.ts`, `kingdie.ts` other scenery and effects.
- Screen-to-world mapping uses a fixed base camera (`at()`, `atGround()`): units and enemies
  are placed through it, so do not change the base camera's position, pitch or FOV.

## Second pass (current): what is new since your last look
You already did the first graphics pass; it is in the code. The game has grown since, and these
parts were drawn quickly and need the same polish. Look at each one first, then improve it:

1. **The crown passes on** (`src/render/succession.ts`): shown when the king dies. The player picks
   a testament (veteran, heirloom, purse, Embers) for the heir. This should feel like a reward and
   a small ceremony, not a game-over screen: light on the heir, the crown changing hands, dust and
   candle light, a satisfying pick animation.
2. **Last Stand**: the king refuses to fall and the army rages for 8 seconds (event on the bus,
   effects in `src/render3d/`). Make it a clear, dramatic moment, within the flash setting.
3. **Revenge night**: a night the ancestor fell on (+25% attack). Give the night its own colour mood.
4. **End screen** (`src/render/`, victory and defeat summary), **Custom Run** and **Daily / Weekly**
   pages (`src/render/pages.ts`), and the last page of How to Play.
5. **Relic, item and achievement icons**: the newest relics and items (about 48 icons) use simple sprites. Bring
   them to the level of the older ones; they must stay readable at 16 px.
6. Anything in the 3D world that still looks plain next to the rest.

Things to keep in mind:
- The game now speaks nine languages. All text goes through `T('Turkish source')`; do not add or
  change text, and leave room for long words (Russian, German, Spanish).
- After the visual work, the store images must be made again from the new look:
  `npx vite --port 5179`, then `node scripts/trailer/store-shots.cjs store/shots`,
  `node scripts/trailer/store-shots.cjs store/plates en plates`, `node scripts/trailer/store-art.cjs`,
  `node scripts/trailer/achievement-icons.cjs`. They need Playwright; skip them if it is missing and say so.
- Work in small commits, and finish with a short list of what changed.

## Goal of the first pass (still the standard)
Make every frame look like a screenshot worth putting on a Steam store page:
- Lighting: warm dusk key light vs. cool moonlit night, soft shadows, torch and lamp glow,
  a sky that sells the time of day.
- Atmosphere: depth haze or height fog, god rays at dusk, drifting embers, fireflies, mist on water.
- Materials: richer stone, wood, roof tiles and grass (procedural textures or shaders are fine;
  keep the stylised low-poly look, not photoreal).
- Post: tone mapping and color grading, a gentle tilt-shift/depth-of-field "miniature diorama"
  feel, bloom on fire and magic only.
- Impact: better hit sparks, fire, smoke and gate damage; the boss should feel big.

## Rules
- Do not copy art, names or text from other games (Cult of the Lamb, Gates of Olympus,
  Slotbound or any other). Mechanics-level inspiration only.
- Keep it running at 60 fps on a mid-range laptop GPU, and respect the existing "low"
  graphics setting (it turns shadows off; make new heavy effects follow it too).
- Respect the accessibility settings (reduced shake and reduced flashing).
- Keep `npm run typecheck` and `npm test` passing.

## Commands
```
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm test
npm run build
```
Debug hooks in the browser console: `__game` (state, dispatch), `__world` (the World3D instance).
URL `?seed=5` starts a fixed-seed run.
