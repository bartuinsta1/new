# Blender brief: Reelkeep environment kit

Everything a modeller (or Claude driving Blender) needs to build models that drop into
Reelkeep's 3D diorama without guesswork. The numbers come from the live game
(`src/render3d/world.ts`, `src/render/art.ts`).

## What we model and what we don't

- **We model:** the environment (walls, gate, keep tower, courtyard ground details), props
  (vines, mushrooms, candles, skull posts, ritual circle), the Kader Zarı die and the Kader
  Sunağı altar, pre-broken pieces of the gate and walls.
- **We do NOT model characters.** Soldiers, raiders and the king are flat paper puppets drawn
  in code. Don't make 3D characters; only use a stand-in to judge scale.

## Scale

Model at a believable real-world scale. **1 Blender metre = 20 game units**; the game applies
that factor when importing.

| Thing | Game units | In Blender |
|---|---|---|
| Ordinary soldier (paper puppet, helmet included) | ~32 tall | **1.6 m** |
| The king | ~46 tall | 2.3 m |
| Boss (baron, black knight) | ~55 tall | 2.75 m |
| Battering ram, catapult | ~30 long | 1.5 m |
| Visible width of the scene at the road | ~545 | 27 m |
| Curtain wall (archers stand on top) | 104 wide, 87 tall | **5.2 m wide, 4.3 m tall** |
| Gate opening | ~18 wide, 52 tall | 0.9 m wide, 2.6 m tall |
| Keep tower (king's tower, units stand on top) | 71 wide, 113 tall | **3.5 m wide, 5.7 m tall** |
| Kader Zarı (die) | 13 edge | 0.65 m |

Rules:
- The **wall top** and **tower top** must have a **flat walkway** (at least 0.6 m deep).
  Defenders stand there.
- The gate needs a separate **door object**, because the game swings and breaks it.

## Camera and layout (diorama)

- The camera is perspective, with a **30° vertical field of view**. It sits about **15 m**
  away, in front, pitched **30° down**, so the world is seen like a stage from the front.
- In Blender, **front = −Y** (it becomes +Z, towards the camera, in the game). Backs and
  undersides are never seen, so they can stay simple or open, which saves triangles.
- The battle line runs along X:
  - Raiders come from the **left (−X)** along a dirt road.
  - Next come the curtain wall with its gate.
  - Then the courtyard (about 6 m wide).
  - Then the keep tower on the right (+X). The king stands in front of the tower.
- Depth: the road and gate are at the front, the courtyard is in the middle, and the wall
  and tower sit about 0.5–0.8 m further back.

## Style

- **Stylised storybook, hand-made:** chunky shapes, soft bevels, slightly crooked lines (no
  perfectly straight edges), exaggerated proportions. Inspired by the warmth of Cult of the
  Lamb, but **never a copy** of its assets or characters.
- **Mood:** an overgrown, half-ruined monastery-keep. Vines, moss in the cracks, dripping
  candles, small mushrooms, skull posts, a ritual circle in the courtyard. Eerie, but
  cute rather than gory.
- **Colour:** flat colours, using vertex colours or one simple base colour per material.
  - No PBR texture sets, normal maps or roughness maps: the game shades everything with a
    toon (cel) shader.
  - If a texture is truly needed, at most 512×512.
- **Outlines:** don't model them. The game adds a dark ink outline in code.
- **Baked ambient occlusion (AO)** into vertex colours is welcome: it gives depth for free.

### Palette

| Use | Hex |
|---|---|
| Stone (light / shadow) | `#9893ad` / `#6f6a7d` |
| Moss (light / shadow) | `#5f8a4a` / `#3f6234` |
| Wood (light / shadow) | `#a8743e` / `#6f4826` |
| Bone, candle wax | `#efe6cf` |
| Roof and banner red | `#b23a3a`, `#d9453b` |
| Wine (cloth) | `#8e2f4a` |
| Gold accents | `#f2c84b` |
| Ink (darkest) | `#120a10` |
| Fog / sky tint the game adds | `#4a3a63` (keep colours readable against purple) |

The game's lighting is a warm sun (`#fff1d6`) plus a lilac sky light (`#c9b8ff`). At night
it goes blue, and candles and windows should glow. Name glowing parts with `_glow` (window
panes, candle flames) and the game makes them emissive.

## Pieces (first kit)

1. `wall_straight`: curtain wall segment with a crenellated top and a walkway.
2. `wall_arch`: a wall segment with the **gate arch**. The arch opening is empty.
3. `gate_door`: wooden door with iron bands, fitted to the arch, pivot on the left hinge.
4. `wall_broken`: crumbled segment (rubble at its foot).
5. `keep_tower`: ruined bell-tower keep, with a flat top for defenders, one big window
   (`window_glow`) and a broken spire.
6. `vine_a`, `vine_b`: vines hanging over a wall edge.
7. `mushroom_cluster_a/b/c`
8. `candle_cluster_a/b/c`: dripping candles. The flames are separate `_glow` objects.
9. `skull_post`: wooden stake with a skull.
10. `ritual_circle`: flat stone circle with carved runes for the courtyard floor (about 3 m).
11. `die`: Kader Zarı, a rounded cube. Each face has a slightly **recessed square panel**
    (the game prints the symbols there). Origin at the centre.
12. `altar`: Kader Sunağı, a low stone altar where the die lands (about 1.2 m wide,
    0.8 m tall).
13. *(optional)* `gate_door_broken_*` and `wall_broken_chunk_*`: pre-split pieces the
    physics engine can scatter when the gate breaks.

## Export

- **Format:** glTF Binary (`.glb`), **+Y up** (Blender's default glTF export).
- **Apply all transforms** (Ctrl+A → All Transforms) before exporting.
- **Origin** at the **bottom centre** of each piece, which sits at height 0. The die is the
  exception: its origin is at its centre.
- **Objects:** one object per piece, named as above. No cameras, lights, armatures or
  animations.
- **Budget:** the whole kit must stay **under 15,000 triangles** and **under 1.5 MB**.
  The game is a single small web file. Prefer few, chunky shapes.
- **File:** `ruins_kit.glb` (the die and altar can be a separate `die_altar.glb`).

## Where it goes

Send the `.glb` file to the Reelkeep session, or commit it to `reelkeep/public/models/` on
branch `claude/inspiring-mccarthy-iyhugf`. The game side then loads it, applies the ×20
scale, the toon shader, the ink outline and the night glow, and places the pieces.
