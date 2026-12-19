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

## Goal of this pass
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
