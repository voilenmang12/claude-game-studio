# Editor checks: ui-check and Play Mode

Moved out of `CLAUDE.md` in template v3.22; `CLAUDE.md` keeps "UI is scenes, then popups", "Play Mode gate" and
"Play Mode" in short form. Read this file before the first `ui-check.mjs` or `playmode.mjs` run of a task.

## ui-check (Edit Mode, no go-ahead needed)

`node Tools/ui-check.mjs "Popup Shop"` (a prefab or scene name or path; `--all` for every `Popup*` prefab and build
scene; `--show <panel>` for a panel of a scene) draws the UI on the standard 16:9 screen without starting the game,
saves `<name>.png` and runs the layout audit (text cut or wrapped, pieces off screen, outside or on the rim of their
frame, overlaps). It runs in the open Editor, or in batch mode when none has the project open. Run it on every
prefab and scene a UI task touches, and fix until it passes. Its image is the screenshot of S and M UI work.

## Play Mode (`playmode.mjs`, by the Play Mode gate)

`node Tools/playmode.mjs`, one command per check: it refreshes and recompiles, enters Play Mode once from the
first build scene, confirms frames advance, runs the steps (`click:<button name, path or @label>`,
`show:`/`hide:` a panel, `scene:`, `waitfor:`, `wait:`, `eval:<C#>`), saves `<name>.png` after each step written
`<name>=<step>`, stops, and prints one line per step with the image and any console errors. `audit`
(`"shop-audit=audit"`) measures the UI on screen and fails on the same layout faults as `ui-check`.

- **When:** for UI, Play Mode is the last step of a long audit only (a UI pass over the whole game, a release check,
  a look that needs game state or code: text filled at runtime, the open animation, the popup's fit to the safe
  area), after `ui-check` passes; never the check of each UI change. With the Play Mode gate on, only after the
  user's yes (`CLAUDE.md`, "Play Mode gate").
- **Usage:** `node Tools/playmode.mjs home=snap "shop=click:Btn Shop" "click:Btn Back"`; `list` shows the buttons
  on screen; `--out production/qa/evidence/<story>` for screenshots a story keeps; `--keep` then `--no-compile`
  reuses one Play Mode session across runs; `node Tools/playmode.mjs --help` for the rest.
- Never write your own ev/click/snap/restart helpers; a game-only step (start a level, grant gold) is a static
  method in the game's own Editor code, called with `eval:`.
- One Play Mode session per check: enter once, visit every screen you need, stop. Judge what you see against the
  task's criteria; take only the screenshots the task size asks for. UI checks use the standard 16:9 screen
  (`CLAUDE.md`, "UI on one screen").
- WebGL builds are checked in the browser (`/cg-webgl-build` where the studio has it, and the browser tools).
