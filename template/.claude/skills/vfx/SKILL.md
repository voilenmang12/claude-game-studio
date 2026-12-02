---
name: vfx
description: "Makes a 2D visual effect in Unity with the Particle System: defines it from the gameplay event, plans its layers and textures, makes the textures (procedural script, Asset Studio or Pixelorama), builds the prefab, fits it to a 1x1 unit box so gameplay config scales it, wires it to the event, and checks it in Play Mode. Use when the user asks for a VFX, particle effect, hit, explosion, impact, trail, aura, pickup sparkle, skill or spell effect, or to fix, resize or optimize one. Not for UI tweens or shader-only effects."
argument-hint: "[effect, e.g. fireball impact, coin pickup sparkle, heal aura]"
user-invocable: true
model: opus
---

# VFX: one effect, from the event to the checked prefab

An effect made here is a prefab `vfx_<id>` whose whole visible area fits a **1x1 unit box at root scale 1**
(half extents at most 0.5 from the root). Gameplay never edits the prefab to resize it: it passes a size in world
units (`VfxPool.Play(prefab, pos, size)`), and the root scales by `size / 1`. So an area skill with radius 2 plays its
effect at `size = 4`, and changing the radius in the skill config resizes the effect with no art work.

Read `references/recipes.md` before step 3 (module settings, materials, layer recipes, budgets, pixel-art rules).

**Size:** one new effect is **M** (spec, prefab, probe, report; the Play Mode filmstrip of step 6 only when Play
Mode is allowed, `CLAUDE.md`, "Play Mode gate"). A texture only,
a color or timing fix, or a resize is **S**. A set of effects for a feature is **L**: run steps 1 and 2 for the whole
set first, then 3 to 7 per effect. Say the size in one line. The task needs the Editor from step 4 on: do steps 1 to
3 first, commit, then take the Editor (`CLAUDE.md`, "One Editor per game").

**Mode:** in `autonomous` mode decide every open point from the GDD, the art bible and this skill, log it in the
spec's Decisions and continue. Stop for the user only if they asked to review the plan, or in `collaborative` /
`guided` mode (end of step 2).

## 0. First use in a game (once)

- No `VfxEffect.cs` in the game: copy `.claude/skills/vfx/templates/VfxEffect.cs.txt` to the game's runtime code
  (default `Assets/Scripts/Vfx/VfxEffect.cs`; follow the game's own layout and namespace if it has one). The game
  owns that copy from then on.
- No `design/vfx/index.md`: create it from the index form in `references/recipes.md`.
- Folders: `Assets/Vfx/Prefabs/`, `Assets/Vfx/Materials/`; textures in `Assets/ArtRaster/Vfx/Textures/` (raster game,
  `RasterArtImporter`) or `Assets/Art/Vfx/Textures/` (pixel game, `PixelArtImporter`). Art style: the "Art style" row
  of `design/art/ui-prompt-profile.md`.

## 1. Define: what the effect says

Write `design/vfx/<id>.md` from the spec form in `references/recipes.md`. Answer from the GDD, the story and the
art bible:

- **Event and meaning:** what triggers it (hit, cast, pickup, death, level up, status) and what the player must read
  from it (where, how strong, what element, good or bad). One effect, one message.
- **Kind:** one-shot burst, loop attached to an object (aura, status), or trail on a mover.
- **Size source:** the config value that sets its width in world units and the formula (`size = radius * 2`,
  `size = 1.2 * target.width`), plus the smallest and largest size the game uses. No config value yet: name the
  constant to add, never a number inside the prefab.
- **Timing:** total length and the three beats: anticipation (0 to 0.15 s), impact peak (the frame that counts),
  dissipation. Fast for frequent effects (hit 0.2 to 0.4 s), longer for rare ones (level up 1 to 1.5 s).
- **Look:** the 2 or 3 palette colors from the art bible (core, mid, edge), blend (glow = additive, smoke and debris
  = alpha), sorting layer and order relative to the sprites it covers.
- **Tier and budget:** frequent (on screen many at once: max 30 particles, 2 systems), normal (max 60, 4 systems),
  hero (rare, max 150, 6 systems). Web builds pay for every particle and for overdraw.
- **Sound:** the paired SFX id if any, so they land on the same frame.

## 2. Plan: layers and textures

Split the effect into layers, each a child Particle System (recipes in `references/recipes.md`): flash or core,
main shape (ring, burst, slash), particles (sparks, debris), secondary (smoke, embers), and for loops a steady
base. Two to four layers is normal; each layer must change what the player reads, or cut it.

For each layer list its texture and where it comes from, in this order:

1. **Reuse** a texture already in `design/vfx/index.md` (the library grows with every effect).
2. **Procedural** shapes (soft dot, glow, hard circle, ring, spark streak, four-point star, smoke puff, square):
   `node .claude/skills/vfx/gen-particle-textures.mjs [--pixel] [--only soft,ring] [--size 128]`. Free, white
   with the shape in alpha, so the particle color tints it. Ledger: `self`, tool `gen-particle-textures.mjs`.
3. **Asset Studio** for shaped, detailed textures only (leaf, petal, shard, slash arc, rune, coin, bone chip):
   one job per texture, `node Tools/asset-studio.mjs submit --pipeline raster --background transparent --type icon
   --name Vfx/Textures/vfx_<what> --width 256 --height 256 --view "flat front view" --asset "<shape>, pure white and
   light grey only, no color, isolated, no glow halo, no background"` (pixel game: `--pipeline pixel --size-hint 16`
   instead of `--pipeline raster`, `--background`, `--width` and `--height`). Asset Studio makes **static images only**: no flipbooks. Never ask it
   for a soft glow or a gradient (the procedural script does those better and free). Each job spends image quota.
   `node Tools/asset-studio.mjs pull <job-id>` writes the PNG and the ledger row (`Assets/Integration/AssetStudio.md`).
4. **Pixelorama** (pixel games, `pixel-art` skill) for a short hand-drawn frame animation, sliced by
   `PixelArtImporter`, played with Texture Sheet Animation.

Write the layers, textures and budget into the spec. In `collaborative` or `guided` mode, or when the user asked to
see the plan, show it and stop here.

## 3. Make the textures

Run the generator and the jobs from step 2; wait for the jobs once, in the background, not in a sleep loop. Check
each texture: white or grey with transparent background, centered, no cropped edge, no baked color (a colored
texture cannot be tinted; keep it only when the color is the point, such as a coin). Every file gets its ledger row
in the same change. Commit the spec and textures before step 4.

## 4. Build the prefab

Build it with the Unity CLI in the open Editor (the `unity-cli` skill, or an `AgentScripts/` script), by the rules in
`references/recipes.md`:

- Root GameObject `vfx_<id>` at scale 1 with `VfxEffect` and the main Particle System; one child per layer.
- Every system: **Scaling Mode Hierarchy**, **Simulation Space Local** (World only for a trail that must stay
  behind a mover), Play On Awake off, Max Particles set to the tier budget. Root: **Stop Action Callback**
  (`VfxEffect` pools it), Looping off for one-shots.
- Materials: one per texture and blend, shared by every effect that uses them (`Assets/Vfx/Materials/
  mat_vfx_<texture>_<add|alpha>.mat`), on the URP particle unlit shader. Renderer sorting layer and order from the
  spec, never Default/0.
- Colors: Start Color white or the core color, Color over Lifetime for the core-to-edge fade, alpha to zero at
  the end (no particle pops out).
- Shape and speed in **unit space**: shape radius, start size and `speed * lifetime` together stay within 0.5.

## 5. Fit to 1 unit

Measure, then fix until it fits:

```
unity --proxy-disable command run_script --file AgentScripts/VfxProbe.cs --entry VfxProbe.Check --args '["Assets/Vfx/Prefabs/vfx_<id>.prefab"]' --timeout 120
```

It simulates the prefab in a preview scene at root scale 1 and 3 and prints `halfX`, `halfY` (how far particles
reach, in root units), the peak particle count, the linearity ratio and notes. The effect is fitted when:

- `halfX` and `halfY` are at most **0.50**, and the main shape reaches at least **0.40** on its main axis (the
  effect fills its box, so `size` means its real width). A flat effect (slash, trail) fills one axis only.
- linearity is **1.00 ± 0.05** (both extents are already divided by their root scale), so any `size` scales it
  the same. Off: a module uses world values that do not follow the root (gravity, which was measured not to,
  forces, noise strength, limit velocity, World simulation space); see "Scaling" in `references/recipes.md`.
- the peak count is within the tier budget, and no note says `scalingMode`, `stopAction`, `no material` or
  `Default`. A `NOT MEASURED` note means that part was not checked: check it by eye in step 6 and say so.

A `FAIL` line or no output means the probe did not run: fix that first; never record the effect as fitted without
a probe result. Shrink with start size, shape radius, speed or lifetime, never with the root scale.

## 6. Wire and check in Play Mode

- Add the prefab reference and the size formula to the gameplay code or config that owns the event (a
  `VfxEffect` field on the skill or ability data, `VfxPool.Play(prefab, position, size, tint)` on the event,
  `VfxPool.Prewarm` while loading for frequent effects). The size comes from config, as the spec says.
- With the Play Mode gate on and no go-ahead, stop after the wiring, a compile and the probe: list the filmstrip
  under "Needs Play Mode" and report. Otherwise:
- One Play Mode run (`node Tools/playmode.mjs`) in the scene where the event happens: trigger the real event once
  to see it wired, then take a **filmstrip**: the smallest, normal and largest size side by side, each frozen at
  the beats (for example 0.03 s, the peak, the end), a `snap:` per beat, into `production/qa/evidence/vfx-<id>/`.
  Each `eval:` and `snap:` takes about a second, longer than a hit effect lives, so never `wait:` for a beat:
  in **one** `eval:` per beat, hide the effects of the last beat, play them, then freeze them at the beat
  (snippet: "Filmstrip" in `references/recipes.md`).
- Judge it against the spec: the message reads in the peak frame, the size matches the gameplay area (an area
  effect covers the hit area, not more), it reads on the game's darkest and lightest backgrounds, it sits in the
  right sorting order, nothing pops at the end, and the console has no errors. Fix and re-run once per batch of
  changes; stop after three different fixes of the same fault and report it.

## 7. Record and close

- `design/vfx/index.md`: one row (id, prefab, event, size key, textures, tier, peak particles, probe result).
- The spec's Status `done`, with the probe output and the evidence folder.
- Ledger rows for every texture; commit on the task branch (`feat: vfx <id>` with the story ID) and close the task
  as the game's `CLAUDE.md` says. Report by size, with the peak-frame screenshot.
