# Reelkeep Astra — Photogenic 3D graphics plan

I read `AGENTS.md` and reviewed all seven TypeScript files in `src/render3d/`. No files were changed.

The renderer already has a strong foundation, including act-specific palettes, toon shading, directional shadows, animated torches, particles and an HDR post-processing chain. I would build on these systems.

**Performance target:** 60 FPS within a 16.67 ms frame budget. Costs below are estimated incremental frame times at 1080p on a mid-range laptop GPU. They require profiling to confirm.

## 1. Fix graphics quality and accessibility controls — P0

**Files:** `world.ts` → `setQuality()`, `resize()`, `render()`, `updateEnvironment()`, `animateActors()`.

- Fix an existing issue where `updateEnvironment()` overwrites the bloom intensity set by Low graphics every frame.
- Centralize quality-dependent effect settings and bypass disabled expensive passes.
- Apply `comfort.flash` to actor flashes, torch flicker, damage glows and impact effects.
- Apply `comfort.shake` consistently to camera kicks, gate movement, fort movement and chromatic impact distortion.
- Establish baseline screenshots and frame timings using `?seed=5`.

**Frame cost:** ~0 ms, potentially a performance improvement.

**Low:** Preserve disabled shadows and DPR 1. Explicitly bypass bloom and future expensive effects.

**Accessibility:** Establish consistent controls before introducing any additional animation or lighting effects.

## 2. Rework cinematic lighting and shadows — P1

**Files:** `world.ts` → `ACT_PAL`, `buildWorld()`, `castShadows()`, `updateEnvironment()`, `applyForts()`.

- Give dusk a stronger amber directional key, lavender shadow fill and warm reflected ground light.
- Transition into cool, desaturated blue moonlight while retaining warm windows, lamps and torches.
- Tune the existing 2048² shadow camera bounds, bias and filtering for softer, more detailed contact shadows.
- Add inexpensive warm light pools beneath lamps using transparent radial textures.
- Preserve the distinct autumn, plague and burning-ash act palettes.

**Frame cost:** +0.10–0.35 ms.

**Low:** Retain palette improvements and baked light pools. Keep shadow maps disabled and avoid additional dynamic lights.

**Accessibility:** Smooth day/night transitions. Reduce flicker amplitude through `comfort.flash`. Introduce no camera movement.

## 3. Build a layered storybook sky — P1

**Files:** `world.ts` → `buildWorld()`, `updateEnvironment()`, existing sky shader, moon sprite and star field.

- Expand the current two-color gradient into a four-band sky with a luminous horizon and deeper zenith.
- Replace the soft-dot celestial sprite with a crisp sun/moon disc surrounded by a broad, subtle halo.
- Add two slowly drifting cloud layers using a cached procedural noise texture.
- Give stars individual brightness and phase variation.
- Check celestial placement against the actual camera framing and UI coverage.

**Frame cost:** +0.10–0.30 ms.

**Low:** Use the improved gradient, celestial disc and static clouds. Disable animated cloud sampling.

**Accessibility:** Disable star twinkling and halo variation when flashing is reduced. Keep cloud movement slow and independent of camera shake.

## 4. Add atmospheric depth and water mist — P1

**Files:** `world.ts` → `buildWorld()`, `updateEnvironment()`, `setupParticles()`, `updateParticles()`.

- Extend existing linear fog with low-altitude haze concentrated behind the battlefield.
- Add two or three depth-tested, feathered light shafts aligned with the dusk sun.
- Place translucent drifting mist directly over the existing water geometry.
- Improve water with inexpensive scrolling ripple highlights and moonlight reflections.
- Refine existing embers, fireflies and act-specific motes with smoother fading and controlled movement.

Keep the gate, active combat lane and characters visually clear.

**Frame cost:** +0.25–0.65 ms.

**Low:** Retain linear fog, static water shading and approximately 35% of ambient particles. Disable shafts and animated mist.

**Accessibility:** Use continuous opacity transitions, suppress particle pulsing under reduced flashing and avoid camera-driven atmospheric movement.

## 5. Enrich materials while preserving the low-poly style — P2

**Files:** `ruins.ts` → `loadRuins()`; `village.ts` → `buildVillage()`; `world.ts` → `buildWorld()`, `buildCastle()`, `buildProps()`, `applyRuins()`, `applyVillage()`.

| Surface | Treatment |
|---|---|
| Stone | Subtle block variation, weathering and moss near foundations |
| Wood | Directional grain, darker seams and worn edges |
| Roofs | Staggered tile patterns and restrained tonal variation |
| Grass | Broad color patches, path wear and foundation shading |
| Metal | Controlled edge highlights and cool shadow tones |

Generate small, seeded, reusable procedural textures at initialization. Preserve the imported ruins kit's vertex colors and toon ramp. Use object-space mapping where imported geometry lacks suitable UVs.

**Frame cost:** +0.15–0.45 ms, with additional one-time texture generation during loading.

**Low:** Retain cached textures and baked color variation. Disable additional shader detail layers.

**Accessibility:** Static material detail with mipmapping to minimize shimmering. No shake or flashing dependency.

## 6. Refine HDR post-processing and miniature focus — P2

**Files:** `world.ts` → constructor, `GRUNGE_FRAG`, `setQuality()`, `resize()`, `render()`, `updateEnvironment()`.

- Add a controlled tone-mapping stage to the existing half-float composer.
- Reserve bloom for fire and magic through explicit emissive classification, preventing bright scenery, coins and ordinary highlights from blooming.
- Reduce the current grain, vignette and grunge intensity to preserve material detail.
- Introduce a subtle half-resolution tilt-shift blur around the distant background and extreme foreground.
- Keep the projected combat area sharp and the Canvas2D UI untouched.
- Preserve the existing negative-color clamp before soft-light grain.

**Frame cost:** +0.45–1.10 ms.

**Low:** Retain inexpensive tone mapping and color grading. Bypass tilt-shift, bloom and chromatic aberration.

**Accessibility:** Scale impact distortion and transient bloom through comfort settings. Avoid exposure pumping and animated focus changes.

## 7. Improve combat impact, destruction and boss presence — P2

**Files:** `world.ts` → `attach()`, `impact()`, `footfall()`, `killActor()`, `updateEnvironment()`, `burst()`; `vfx.ts` → `star()`, `streak()`, `puff()`, `flame()`, `flicker()`, `shock()`; `debris.ts` → `throw()`, `step()`; `puppet.ts` → `pose()`.

- Add directional sparks, short-lived smoke and material-specific impact fragments.
- Layer flames with darker bases, warm cores and rising smoke.
- Extend existing gate damage stages with visible cracks, splintered wood and progressive soot on both procedural and imported doors.
- Emphasize boss weight through stronger planted poses, larger contact shadows, footfall dust and broad impact rings.
- Cap concurrent particles, smoke sprites and debris. Reuse buffers to reduce garbage collection during crowded battles.

Preserve gameplay timing, attack contact frames, collision positions and damage calculations.

**Frame cost:** +0.10–0.30 ms normally, up to +0.80 ms during heavy combat.

**Low:** Reduce burst counts, simplify smoke, cap debris and retain essential hit feedback.

**Accessibility:** Scale flashes with `comfort.flash` and physical kicks with `comfort.shake`. Communicate heavy impacts through silhouettes, dust and debris even with both settings minimized.

## 8. Profile, validate and polish — P3

**Files:** All modified `src/render3d/` files, including regression checks for `kingdie.ts` → `throw()`, `update()`.

Capture matching before/after frames using `?seed=5` and the existing `__game` and `__world` hooks.

| Test scene | Acceptance criteria |
|---|---|
| Daytime recruitment | Warm atmosphere, readable units and unobstructed UI |
| Night defense | Clear silhouettes, convincing moonlight and torch contrast |
| All three act palettes | Distinct color identity and consistent readability |
| Crowded boss wave | Stable frame pacing and visible attack feedback |
| Damaged gate | Immediately recognizable damage progression |
| Low graphics | Expensive effects genuinely disabled |
| Reduced shake and flashing | Clear feedback without excessive motion or brightness changes |
| Zoom, cinematics and king die | Correct positioning, focus and effect composition |

Measure CPU/GPU frame times, draw calls, particle counts and frame-time spikes. Run `npm run typecheck`, `npm test` and `npm run build`.

**Frame cost:** Zero production overhead from validation. Optimize or simplify effects if the measured frame budget is exceeded.

**Low and accessibility:** Validate independently and in combination, including live setting changes.

---

## Estimated performance budget

| Component | Additional frame time |
|---|---:|
| Quality and accessibility fixes | ~0 ms |
| Lighting | 0.10–0.35 ms |
| Sky | 0.10–0.30 ms |
| Atmosphere | 0.25–0.65 ms |
| Materials | 0.15–0.45 ms |
| Post-processing | 0.45–1.10 ms |
| Combat effects | 0.10–0.80 ms |
| **Total estimated additional cost** | **1.15–3.65 ms** |

These are planning estimates, not benchmark results. The existing renderer's baseline determines how much of this budget is available.

**Recommended implementation order:** Complete steps 1–4 first and review screenshots before committing to materials and post-processing. Lighting, sky and atmospheric depth should deliver the largest visual improvement across every frame.

Throughout the pass, leave `src/core/`, UI positions, base camera projection, `at()`, `atGround()` and the original `../reelkeep` project unchanged.