# VFX recipes and settings

Reference for the `vfx` skill. Unity 6.6, URP 2D, Built-in Particle System (Shuriken). VFX Graph is not used: it
needs compute shaders, which WebGL does not have.

## Spec form: `design/vfx/<id>.md`

```markdown
# VFX <id>: <one-line name>

Status: planned | textures | built | fitted | done
Story: <story id or none>

| Field | Value |
|---|---|
| Event | <what triggers it, in which code or config> |
| Message | <what the player reads: where, how strong, element, good or bad> |
| Kind | one-shot / loop attached to <object> / trail |
| Size source | `<config key>`; size = <formula>; range <min> to <max> world units |
| Timing | total <s>; anticipation <s>, peak at <s>, dissipation <s> |
| Colors | core <hex>, mid <hex>, edge <hex> (art bible) |
| Blend | additive / alpha per layer |
| Sorting | layer <name>, order <n> (above <what>, below <what>) |
| Tier | frequent / normal / hero; budget <max particles>, <max systems> |
| Sound | <sfx id or none> |

## Layers
| Layer | Recipe | Texture | Source | Material |
|---|---|---|---|---|

## Probe
<VfxProbe.Check output, pasted>

## Evidence
production/qa/evidence/vfx-<id>/

## Decisions
- <decision and why>
```

## Index form: `design/vfx/index.md`

```markdown
# VFX index

Every effect and every particle texture of the game. Reuse a texture before making a new one.

## Effects
| Id | Prefab | Event | Size key | Tier | Peak particles | Probe (halfX/halfY, linearity) | Status |
|---|---|---|---|---|---|---|---|

## Textures
| Texture | Shape | Source | Used by |
|---|---|---|---|
```

## The 1-unit contract

- The prefab root sits at scale 1 and the whole effect stays inside a 1x1 box around it: every particle edge at most
  0.5 units from the root on X and Y. The main shape reaches 0.4 to 0.5, so a `size` of 3 really covers 3 units.
- Author in unit space: a shape radius of 0.25 with particles flying 0.25 further, a start size of 0.1 to 0.6.
  Rule of thumb per layer: `shape radius + start speed * lifetime * (speed falloff) + start size / 2 <= 0.5`.
- Orientation: an effect with a direction (slash, cone, projectile trail) points along +X at rotation 0; the caller
  passes the rotation.
- A projectile body or a status aura uses the size of the object it sits on: `size = target width`.

## Scaling

`VfxEffect.Play` sets the root's `localScale` to `size`. Every system uses **Scaling Mode Hierarchy** and
**Simulation Space Local**, so the root scale reaches start size, shape and travel. Values set in world terms may not
follow the root scale: gravity modifier, Force over Lifetime and External Forces, Noise strength, Limit Velocity,
Inherit Velocity, and anything in World simulation space. Unity's docs do not state exactly which of these follow
a Hierarchy scale, so trust the probe's linearity ratio, not memory. Measured in Unity 6.6 (2026-11-30): start
size, shape, start speed and Size over Lifetime follow the root (ratio 1.000); a gravity modifier does not (a smoke
layer with gravity -1.5 gave 0.371).

- Ratio 1.00 ± 0.05: done.
- Off: replace the world-valued module with a unit-space equivalent (Velocity over Lifetime with a curve instead of
  gravity, Size over Lifetime instead of a force that spreads particles), or keep it and check by eye at the
  game's smallest and largest size in Play Mode, and write the reason in the spec's Decisions.
- A trail that must stay behind a mover keeps World space; it is measured only by eye, at its real sizes.

## Module defaults

| Module | Setting |
|---|---|
| Main | Duration = effect length; Looping off (on for loops); Start Lifetime short (0.2 to 0.6 s for hits); Start Speed in unit space; Start Size 0.1 to 0.6; Start Color white or core color; Gravity 0; **Simulation Space Local**; **Scaling Mode Hierarchy**; Play On Awake off; Max Particles = tier budget share; root **Stop Action Callback** |
| Emission | Bursts for one-shots (time 0, count 5 to 20); Rate over Time only for loops |
| Shape | Circle (2D burst), Edge or Box (line), Cone pointed +X (directional); Radius thickness 0 for a ring spawn |
| Velocity over Lifetime | Speed Modifier curve 1 to 0.1 for a fast burst that slows (reads as impact) |
| Color over Lifetime | Gradient core to edge color; alpha 1 at 0 to 0.1, 0 at the end |
| Size over Lifetime | Pop: 0.6 to 1.2 in the first 15 %, then down to 0.3; rings: 0.2 to 1 |
| Rotation over Lifetime | Random small spin for debris; none for glows |
| Texture Sheet Animation | Only for hand-drawn Pixelorama frames (Sprites mode) or a random tile pick (Grid, Random Row) |
| Noise, Collision, Lights, Trails | Off unless the spec needs them (CPU and overdraw on web) |
| Renderer | Billboard (Stretched Billboard for sparks: speed scale 0.05 to 0.15, length scale 1 to 2); sorting layer and order from the spec; Max Particle Size 0.5 (screen fraction) for large glows |

## Materials

- Shader `Universal Render Pipeline/Particles/Unlit`: Surface Type Transparent; Blending Mode **Additive** for glow,
  sparks, flashes, rings; **Alpha** for smoke, debris, dust, leaves. Color Mode Multiply. Soft Particles off (2D).
- Name `mat_vfx_<texture>_<add|alpha>`, in `Assets/Vfx/Materials/`, shared across effects: fewer materials, fewer
  batches.
- Lit particles (a game with 2D lights where the effect must take the scene light): a material on
  `Universal Render Pipeline/2D/Sprite-Lit-Default`. Glow stays unlit.
- `VfxEffect` tints through Start Color; it works when Start Color is a single color. With a gradient Start Color,
  set `allowTint` off on that prefab. The tint multiplies the authored colors (a blue tint on a yellow flash gives
  green), so an effect meant to be recolored by element is authored in white and greys.
- Made by script (tested on URP 17.6): `new Material(Shader.Find("Universal Render Pipeline/Particles/Unlit"))`,
  `_BaseMap` = the texture, `_Surface` 1, `_Blend` 2 (additive) or 0 (alpha), `_SrcBlend` SrcAlpha, `_DstBlend`
  One (additive) or OneMinusSrcAlpha (alpha), `_ZWrite` 0, keyword `_SURFACE_TYPE_TRANSPARENT`, render queue 3000,
  then `AssetDatabase.CreateAsset`.

## Layer recipes (unit space, before scaling)

| Recipe | Texture | Settings |
|---|---|---|
| Flash | glow | 1 particle, size 0.8 to 1.0, lifetime 0.08 to 0.12, Size over Lifetime 1 to 1.2, additive, core color |
| Shockwave ring | ring | 1 particle, size 0.2 to 1.0 over 0.25 s (Size over Lifetime), alpha fade, additive |
| Spark burst | spark | burst 8 to 16, Circle radius 0.05, speed 1.2 to 2 with Speed Modifier falloff, lifetime 0.2 to 0.3, size 0.05 to 0.12, Stretched Billboard, additive |
| Debris | shaped (shard, chip) | burst 4 to 8, speed 0.8 to 1.4, Velocity over Lifetime Y curve going down (not gravity), Rotation over Lifetime, alpha blend |
| Smoke puff | smoke | burst 3 to 6, speed 0.2 to 0.4, size 0.3 to 0.5 growing 1 to 1.4, lifetime 0.5 to 0.8, alpha 0.6 to 0, alpha blend, sorted under the flash |
| Pickup sparkle | star4 | burst 4 to 6 on Circle radius 0.3, speed 0.1, size 0.1 to 0.2, Size over Lifetime 0 to 1 to 0, additive |
| Aura loop | soft + star4 | Rate over Time 6 to 10, Circle Edge radius 0.4, Velocity over Lifetime Y 0.3, lifetime 0.8, alpha in and out, additive |
| Heal / buff rise | soft or plus shape | Rate 10, Box 0.8 x 0.1 at the feet, Velocity Y 0.5, lifetime 0.6 to 0.8 |
| Slash | slash arc (Asset Studio) | 1 particle along +X, size 1.0, lifetime 0.15, Size over Lifetime 0.8 to 1.05, alpha 1 to 0, additive, plus a spark burst at the tip |

## Pixel-art games

- Textures from `gen-particle-textures.mjs --pixel` (8 to 16 px, hard edges) or Pixelorama, imported by
  `PixelArtImporter` (point filter, no compression).
- Start sizes in whole pixels: `size = pixels / PixelsPerUnit` at the authored scale, and few distinct sizes.
- No smooth rotation (Rotation off, or Random between 0, 90, 180, 270 through Texture Sheet frames), no Stretched
  Billboard, no soft gradients; fade with Color over Lifetime steps (a few gradient keys, Fixed mode).
- Fewer, bigger particles read better than many small ones.

## Budgets (WebGL, mid laptop)

- Live particles on screen at the worst moment of a fight: about 300 in total; per tier as in SKILL.md step 1.
- Overdraw: a full-screen additive layer costs as much as hundreds of small particles. Keep big glows to 1 or 2
  particles, and Max Particle Size on.
- Systems: each child system is a draw and a CPU update; merge layers that share a material and timing.
- `VfxPool.Prewarm` frequent effects on load; never `Instantiate` per hit.
- Textures: 64 to 256 px for raster particle textures; one atlas later if the effect count grows (Sprite Atlas,
  Texture Sheet Animation in Sprites mode).

## Filmstrip

One `eval:` per beat, then its `snap:`. It hides the effects of the last beat, plays the prefab at three sizes side
by side and freezes each at time `T` (seconds of effect time), so the picture shows that exact beat however long
the step takes. Use the game's namespace for `VfxEffect` and a camera framing x from -4 to 4.

```
eval:foreach (var o in UnityEngine.Object.FindObjectsByType<Game.Vfx.VfxEffect>(UnityEngine.FindObjectsSortMode.None)) o.gameObject.SetActive(false); var fx = UnityEditor.AssetDatabase.LoadAssetAtPath<Game.Vfx.VfxEffect>("Assets/Vfx/Prefabs/vfx_<id>.prefab"); float[] xs = { -3f, -1.2f, 1.9f }; float[] ss = { <min>f, <normal>f, <max>f }; for (int i = 0; i < 3; i++) { var e = Game.Vfx.VfxPool.Play(fx, new UnityEngine.Vector3(xs[i], 0, 0), ss[i]); var ps = e.GetComponent<UnityEngine.ParticleSystem>(); ps.Simulate(T, true, true, true); ps.Pause(true); } return "T";
```

Then `"<id>-T=snap:<id>-T"` with `--size 1280x720 --out production/qa/evidence/vfx-<id>`. Hidden effects never
fire `Finished`, which is fine in a check. To see the box each size should fill, draw a `LineRenderer` square of
side `size` around each position in the first `eval:`.

## Common faults

| Seen | Cause | Fix |
|---|---|---|
| Effect too big or too small in game | size passed in the wrong unit (radius instead of width) | size = radius * 2; check the spec's Size source |
| Probe halfX > 0.5 | speed * lifetime too long, or a big start size | shorten lifetime or slow with Speed Modifier |
| Linearity far from 3 | gravity, force, noise or World space | see Scaling |
| Particles pop out at the end | alpha not 0 at the end of Color over Lifetime | add the alpha key |
| Black or grey boxes around particles | texture without alpha, or alpha blend on a glow | regenerate with alpha; use Additive for glows |
| Effect hidden behind sprites | sorting layer Default/0 | set the spec's layer and order |
| Never returns to the pool | root Stop Action not Callback, or root Looping on | set both on the root |
| Colors wrong | colored texture tinted by a colored Start Color | white texture, color in the system |
