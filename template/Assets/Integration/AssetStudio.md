# Generated assets: Codex Asset Studio

Detailed assets in any art style (characters, items, icons, painted UI, backgrounds) come from
[Codex Asset Studio](https://github.com/voilenmang12/codex-asset-studio), a separate repo: a local service that takes
jobs over REST (default `http://127.0.0.1:3941`, `ASSET_STUDIO_API` to change it) and whose worker makes the image
with Codex ImageGen. Set it up from the workspace with `/studio-setup` (`bash studio-setup.sh --asset-studio`,
then `--autostart`); it writes `assetStudioDir` in the workspace's `local/studio.config.json` (`ASSET_STUDIO_DIR`
wins), which error hints use. When it requires a token, put the project
token in `ASSET_API_TOKEN`. Register the project once with `POST /v1/projects` and the master prompt from the art
bible, and keep the returned `project_id`.

1. Send `POST /v1/projects/{project_id}/jobs` and keep the returned `id`. Example body:
   `{"request":{"asset":"Common iron sword, grip at the bottom, tip pointing straight up","asset_type":"item","view":"front view","rarity":"common"}}`.
   A brief states the camera angle in `view` and the facing of the object or character in `asset`: Asset Studio has
   no default for either. Write the game's convention (for example weapon direction in the inventory) into the art
   bible so every job matches.
2. Poll `GET /v1/jobs/{id}` until `status: "done"`. On `failed`, read `error`.
3. Take the PNG from `export_path`, a file path on the machine that runs Asset Studio.

UI elements (frames, buttons, icons) have their own rules: read `Assets/Integration/UIPrompting.md` and fill
`design/art/ui-prompt-profile.md` before the first job. A PNG without a matching `.json` imports as one Single sprite,
pivot center, no alpha slicing.

**Prompt drafting.** The worker turns the brief into an image prompt with AGY (Antigravity CLI) and falls back to
Codex when AGY is missing or fails (`auto`); the image itself always comes from Codex ImageGen. Pick the drafter per
project with `defaults.prompt_provider` in `design/art/asset-studio-project.json` (set before `init`) or per job with
`--prompt-provider auto|codex|agy` (`agy` fails the job instead of falling back). `status` shows which model
drafted each job, and `pull` writes it in the ledger row.

`Tools/asset-studio.mjs` is an optional CLI with the settings in `design/art/asset-studio-project.json`. `init`
registers the project; `status` shows the PNG path; `pull <job-id>` copies the PNG into `Assets/Art/` and writes the
ledger row; with a project token, which hides the worker's paths, it downloads the job's `artifacts.png` instead. `caps` prints the Asset Studio API version (this client uses API 2.x, tested with 2.0.0).

**Static sprites only (API 2.0).** Asset Studio makes one static image per job; it has no animation sheets
(`request.animation` is refused). Animate a generated sprite in Unity with tweens (scale, squash, bob, rotation,
flash), or draw short frame animations by hand in Pixelorama (`PixelArt.md`).

**Pixel art** is the default pipeline (`"pipeline": "pixel"`): grid recovery and palette, PNGs in `Assets/Art/`
(`Assets/Integration/PixelArt.md` for the import rules). A pixel sprite has **no fixed size**: the PNG takes the
pixel grid the worker detects in the image, cropped to the sprite, plus a clear margin (`--margin`, percent per side,
default 10). `--size-hint N` only asks the prompt for about an N-pixel grid (16 to 512). Read the real size from the
job's `export_size` (`status` and `pull` print it), then fit the sprite to its place: a UI Image keeps the sprite's
aspect inside its RectTransform (`Preserve Aspect`), a scene object sets its scale from the game's pixels per unit.
`--size` is only for `ui_9_slice` frames, which keep a fixed square grid.

**Other styles:** add `--pipeline raster`, or set `"pipeline": "raster"` in
`design/art/asset-studio-project.json` for an all-raster game. Raster images can be rectangular (`--width`,
`--height`, 8 to 2048 px), `--background opaque` for full-bleed images, `--style` for the material. `pull` copies into
`Assets/ArtRaster/`, imported by `Assets/Editor/Art/RasterArtImporter.cs` (PPU 100, bilinear, compressed);
`Assets/Art/` stays pixel only. Raster UI: `UIPrompting.md`, section 10.

**Style references:** `--ref <job-id>` (a finished job of the same project) or `--ref path/to/image.png` (at most
8 MiB, 2048 px) keeps the same style; `--no-ref` drops the project's default reference.
