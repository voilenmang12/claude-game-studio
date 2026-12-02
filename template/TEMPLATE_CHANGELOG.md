# Template changelog

Every game made from `template/` keeps two files at its root:

- `TEMPLATE_VERSION`: the template version the game is synced to (one line, for example `1.00`).
- `TEMPLATE_CHANGELOG.md`: a copy of this file as it was at that version.

To see what a game is missing, compare its `TEMPLATE_VERSION` with the template's and read the
entries in between. Each entry lists what changed and how to port it.

## Version numbers

`MAJOR.MINOR`, minor always two digits: `1.00`, `1.01` … `1.99`, `2.00`.

- **Minor** (`1.00` → `1.01`): additive or compatible. A game can take it by copying the listed files.
- **Major** (`1.xx` → `2.00`): breaking. A game must run the entry's migration steps (scene, data,
  save format, folder layout or API changes), and some steps may need the user.

Git tags are `v1.00`, `v1.01`, …, one per release commit.

## How to release a version (in `template/`)

1. Commit the work as usual. Add each change under `## Unreleased` below as you go.
2. Test it in a Unity project that has the template applied (compile, plus what the change needs).
3. Rename `## Unreleased` to `## vX.YY (YYYY-MM-DD)`, fill **Port** and **Requests**, add a new empty
   `## Unreleased`, and write the new number into `TEMPLATE_VERSION`.
4. Commit `release: template vX.YY` and tag it: `git tag -a vX.YY -m "Template vX.YY"`.

## How to port a version to a game

1. The game's working tree is clean (commit or stash the game's own work first).
2. Apply each entry after the game's `TEMPLATE_VERSION`, oldest first, by its **Port** steps.
   `bash sync-template.sh <Game> --dry-run` (workspace root) shows which shared files differ.
   Before overwriting a file, diff it: if the game changed it on purpose, merge by hand.
3. Copy `TEMPLATE_CHANGELOG.md`, write the new number into the game's `TEMPLATE_VERSION`, set the game's
   tickets that this version released to `released vX.YY`, and commit `chore: sync template vX.YY` in the game repo.

Entry format: **Added / Changed / Fixed / Removed**, then **Port** (files to copy and steps to run),
then **Breaking** for major versions, then **Requests** (the game tickets the version closes). A line that comes
from a game ticket ends with its ID, for example `(TR-CG01-001)`.

## How a game requests a change

A game never edits `template/`. It files a ticket `TR-<game code>-<NNN>` in its own
`design/template-requests/`, with the form and rules in `design/template-requests/README.md`. The template lists
them with `bash list-template-requests.sh --open` (workspace root), the user approves each accept or reject, and the
table below records the decision. A release names every ticket it closes; porting that version sets the game's
ticket to `released vX.YY`.

## Template requests

| ID | Game | Title | Status | Version or reason |
|---|---|---|---|---|
| TR-CG01-001 | CG01 | Ignore `_to_delete/` in the standard .gitignore | released v2.01 | v2.01 |
| TR-CG01-002 | CG01 | UI layout audit tool for Play Mode | released v3.01 | v3.01 |
| TR-CG01-003 | CG01 | Asset Studio API 2.0 in `Tools/asset-studio.mjs` and the docs | released v3.13 | v3.13 (accepted by the user 2026-11-28) |
| TR-CG01-004 | CG01 | Slim the docs every game session loads on every turn | released v3.13 | v3.13 |

## Unreleased

## v3.22 (2026-12-02)

Minor. Less always-loaded text: `CLAUDE.md` and its imports are read on every turn of every game session, so the
long manuals move to docs read on demand. No rule changes meaning; each one keeps a short form in `CLAUDE.md`.

- `CLAUDE.md`: 264 to about 185 lines. Moved out: the task tracker rules (`.claude/docs/tracker.md`), the
  `ui-check` and `playmode.mjs` manuals (`.claude/docs/editor-checks.md`), the port procedure and template requests
  (`.claude/docs/template-updates.md`). "Autonomy" and "Autonomous runs" cut to their essentials
  (`autonomy.md` keeps them in full). "Project Structure" and "Coding Standards" are short summaries instead of
  `@` imports of `directory-structure.md` (51 lines) and `coding-standards.md` (105 lines), which are now read on
  demand.
- `.claude/docs/coordination-rules.md`: Model Tier, Subagents vs Agent Teams and the parallel protocol moved to
  `.claude/docs/subagents.md`; a five-line summary stays. 88 to 53 lines.
- Section names cited elsewhere ("Autonomy", "Autonomous runs", "Play Mode gate", "Task tracker", "UI is scenes,
  then popups", "UI on one screen", "One Editor per game", "Template updates", "Art style", "Helpers in
  .claude/scripts/") all remain.
- **Port:** `sync-template.sh` copies the docs. `CLAUDE.md` is game-owned: take the template's text for the
  sections "Studio template" (the "Template updates", "Task tracker", "UI is scenes, then popups", "Play Mode gate"
  and "Play Mode" bullets), "Project Structure", "Autonomy", "Autonomous runs" and "Coding Standards", and keep the
  game's own lines (Technology Stack values, game-only bullets). Check that no game-only rule was in the removed
  text; if one was, keep it as a short bullet.

## v3.21 (2026-12-02)

Minor. An optional Play Mode gate, enforced by a hook, and every Play Mode step in the docs and skills made to
follow it. A CG01 session ran `playmode.mjs` seven times on a UI rebuild although its studio rules required the
user's go-ahead: the `ui-demo` skill and the core docs still named Play Mode steps without that condition.

- `.claude/hooks/playmode-gate.mjs` and `.sh` (PreToolUse, Bash and PowerShell): off unless `.claude/playmode-gate`
  exists; then `playmode.mjs` (not `--help`) is refused without `production/session-state/playmode-ok` younger than
  6 h in the main checkout, written after the user's yes. Worktrees use the main checkout's approval.
- `CLAUDE.md`: new "Play Mode gate" bullet (every Play Mode step means "when allowed"; otherwise compile, EditMode
  tests, `ui-check`, scripts, "Needs Play Mode", evidence `NOT RUN: Play Mode not allowed`, not blocking). Autonomy:
  S and M checks use `ui-check` images; "Do and check", "Tries", "Batch before Play Mode" and "Audits" follow the
  gate.
- `.claude/docs/autonomy.md`, `task-report.md`, `coding-standards.md` (screenshot = `ui-check` image or an allowed
  Play Mode image; motion evidence may be `NOT RUN`), `run-and-observe.md`: the same.
- Skills: `ui-demo` (Play Mode only when allowed; a screen built only by code is built as a scene or prefab
  instead), `run-goal`, `vfx` (filmstrip only when allowed), `dev-story`, `story-done`, `ui-resolution-check`
  (asking for the skill is the go-ahead).
- **Port:** `sync-template.sh` copies the hook, `settings.json`, the docs and the skills. Merge into the game's
  `CLAUDE.md` by hand: the "Play Mode gate" bullet before "Play Mode", and the Autonomy lines "Size the task first",
  "Do and check the work yourself", "Tries", "Batch before Play Mode" and "Audits in two passes". Restart sessions
  so the new hook loads.

## v3.20 (2026-12-02)

Minor. Progress and loading bars use Image fill, not scale or 9-slice width.

- `Assets/Integration/UIPopupStandard.md`, section 3, "Progress and loading bars": a frame and a progress image
  exported at the same standard size; the progress is a full-rect child of the frame, Image Type `Filled`, driven
  only by `fillAmount`; no scaled or Sliced fill; a new length is a new pair. A checklist line in section 7.
- `Assets/Integration/UIPrompting.md`: bars leave the 9-slice rows (section 4 and the section 5 table).
- **Port:** copy both files (`sync-template.sh` does). Bars already built with a scaled or Sliced fill are
  changed when the game next works on that UI; no migration step.

## v3.19 (2026-12-02)

Minor. Reports stop repeating how to undo a merge: git keeps the history, and the user asks when they want to
undo.

- `.claude/docs/task-report.md`: no undo line in the S closing message or under "Commits".
- Workspace `CLAUDE.md` (no port): the closing message names the merge commit, without undo instructions.
- **Port:** copy `task-report.md` (`sync-template.sh` does); no other step.

## v3.18 (2026-12-02)

Minor. Rules for running several sessions at once, from a CG01 limit reset that cost a third of a 5-hour window
in four minutes.

- `.claude/docs/autonomy.md`, "Several sessions (the managing chat)": wake one task session at a time, no FYI or
  "done" messages between sessions, archive merged sessions, compact a big idle session before resuming it, and a
  model per task session (`haiku` read-only, `sonnet` S and most M, the session model for design and judgment),
  also for subagents.
- `CLAUDE.md`, "Autonomous runs": one bullet pointing to it.
- **Port:** copy `autonomy.md` (`sync-template.sh` does); add the "Several sessions" bullet to the game's
  `CLAUDE.md` by hand, before "One task per session".

## v3.17 (2026-12-01)

Minor. Claude Code 2.1.309 to 2.1.333 checked for what helps the studio; only opt-in notes, no setting changed.

- `.claude/docs/autonomy.md`, "Session economy": `CLAUDE_CODE_SUBAGENT_EFFORT` (subagent default effort, set per
  user in `settings.local.json`), `permissions.denyInsteadOfPrompting` (user settings, unattended runs), and why
  `blockWritesOutsideWorkingDirectories` is not used (it turns off worktrees).
- `.claude/docs/setup-requirements.md`: keep Claude Code current with `claude update`; notes checked against 2.1.333.
- **Port:** copy the two files (`sync-template.sh` does); no other step.

## v3.16 (2026-11-30)

Minor. The `vfx` skill checked end to end in a Unity 6.6 URP 2D project: a four-layer hit effect built by script,
probed, and played through `VfxPool` at sizes 0.6, 1.5 and 3 (same shape in each size box, tint applied, all three
back in the pool, no console errors).

**Fixed**
- `AgentScripts/VfxProbe.cs`: the linearity line expects **1.00**, not 3.00 (both extents are divided by their
  root scale). Checked both ways: 1.000 for the plain effect, 0.371 with a gravity modifier on one layer.
- `.claude/skills/vfx/SKILL.md` step 5: linearity 1.00 ± 0.05.

**Changed**
- `.claude/skills/vfx/SKILL.md` step 6: the filmstrip freezes each beat with `Simulate` + `Pause` in the same
  `eval:` that plays the effect; `wait:` between steps lasts longer than a hit effect, so it showed empty frames.
- `.claude/skills/vfx/references/recipes.md`: what was measured to follow the root scale (start size, shape, speed,
  Size over Lifetime) and what does not (gravity modifier); tint multiplies the authored colors; the URP particle
  material properties for a material made by script; the "Filmstrip" snippet.

**Port** (in the game's own session, when the user asks)
1. `bash ../sync-template.sh <Game>`.

## v3.15 (2026-11-30)

Minor. The `vfx` skill: particle effects from the gameplay event to a checked prefab, fitted to a 1x1 unit box and
sized from gameplay config at runtime.

**Added**
- `.claude/skills/vfx/`: `SKILL.md` (0 first use, 1 define, 2 plan layers and textures, 3 textures, 4 build the
  prefab, 5 fit to 1 unit with the probe, 6 wire and check in Play Mode, 7 record), `references/recipes.md` (spec
  and index forms, the 1-unit contract, scaling, module defaults, materials, layer recipes, pixel-art rules, web
  budgets, common faults), `gen-particle-textures.mjs` (white particle textures with the shape in alpha: soft,
  glow, circle, ring, spark, star4, smoke, square; `--pixel` for hard-edged pixel versions; no dependencies, no
  Asset Studio quota), `templates/VfxEffect.cs.txt` (`VfxEffect` and `VfxPool`, copied into a game on first use:
  `Play(position, size, tint, rotation)` scales the root to `size` world units, pooled on the root's stop
  callback).
- `AgentScripts/VfxProbe.cs`: `VfxProbe.Check` simulates a VFX prefab in a preview scene at root scale 1 and 3 and
  prints the half extents in root units, the peak particle count, the scale-3/scale-1 linearity ratio and notes
  (scaling mode, stop action, material, sorting, and what it did not measure: trails, stretched billboards,
  meshes). Compiled against the Unity 6.6 assemblies; not yet run in a game's Editor.

**Changed**
- `.claude/rules/art-assets.md`: covers `Assets/Vfx/**` and `design/vfx/**`; particle effects follow the `vfx`
  skill.
- `.claude/agents/technical-artist.md`: VFX work follows the `vfx` skill.
- `README.md`: lists the skill and the probe.
- Workspace `sync-template.sh`: copies `AgentScripts/VfxProbe.cs`.

**Port** (in the game's own session, when the user asks)
1. `bash ../sync-template.sh <Game>` (copies the skill, the rule, the agent and `AgentScripts/VfxProbe.cs`).
2. Nothing else: the skill copies `VfxEffect.cs` into the game and creates `design/vfx/` the first time an effect
   is made.

## v3.14 (2026-11-30)

Minor. One Unity Editor per game, shared by every task session; the managing chat reviews and merges.

**Added**
- `Tools/editor-lock.mjs`: `status`, `acquire --branch <b> --by <session>` (the main checkout must be on `main` and
  clean; it detaches the branch from its worktree, switches the main checkout to it and merges `main` in; exit 2
  BUSY when another task holds the Editor), `release --by <session>` (back to `main`), `merge --branch <b> --by
  <manager>` (`--no-ff`, push, branch deleted locally and on `origin`, worktree removed) and `break` for a lock
  left by an ended session. The lock is `<git common dir>/editor-lock.json`, shared by every worktree.

**Changed**
- `Tools/playmode.mjs`, `Tools/ui-check.mjs`: refuse to run in a git worktree, or in the main checkout while
  another branch holds the Editor (exit 3), so no second Library is imported and no second Editor opened.
- `CLAUDE.md` and `.claude/docs/autonomy.md`: "One task, one branch" (the managing chat merges; a task session it
  started reports; a session working alone merges its own task) and the new "One Editor per game": say at the start
  whether the task needs the Editor; no Editor: do it now; Editor: do every part that needs none first (code,
  assets, balance runs, SVG mockups), then acquire, work in the main checkout in one batch, release, report; BUSY:
  tell the managing chat and wait. "A new session only for work that runs apart" now runs sessions in worktrees.
- Workspace `docs/git-rules.md` and `CLAUDE.md`: the same rule for games.

**Port** (in the game's own session, when the user asks)
1. `bash ../sync-template.sh <Game>` (copies `Tools/` and `autonomy.md`).
2. In the game's `CLAUDE.md`, replace the "One task, one branch, closed by you" item of "Autonomy" with the
   template's "One task, one branch" and "One Editor per game", and the "Unity CLI drives the open Editor" line
   with the template's.
3. Close every Editor opened on a worktree, then for each worktree: commit its work and leave it on its branch
   (its session goes on with the new flow), or, when its branch is merged, `git worktree remove`. A worktree's
   `Library/` is no longer needed: move it to `_to_delete/`.
4. Leave the main checkout on `main` and clean, and add `.git/editor-lock.json` nowhere: it lives in git's own
   folder and is never committed.

## v3.13 (2026-11-28)

Minor. The Asset Studio client speaks API 2.0 (pixel sprites take the detected grid), and a game session loads
about 11 KB less on every turn.

**Added**
- `.claude/docs/autonomy.md`: the full "Autonomy" and "Autonomous runs" rules moved out of `CLAUDE.md`, plus a new
  "Session economy" section with the CG01 numbers (110k tokens at start, 250-360k a turn in a long session, Play Mode
  runs of 45-160 s): a new session per task, batch edits before one Play Mode run, Sonnet or low effort for a session
  that only waits, keep imported files short. (TR-CG01-004)
- `docs/engine-reference/unity/release-history.md`: release dates, sources, timeline notes and the 2022 → 6.3
  change list, moved out of `VERSION.md`. (TR-CG01-004)

**Changed**
- `Tools/asset-studio.mjs`: API 2.x. Pixel sprites send no size (`--size` refused for them); new `--size-hint`
  and `--margin`; `--size` only for `ui_9_slice`; `submit`, `status` and `pull` print and check the job's
  `export_size`; `caps` expects API 2.x. (TR-CG01-003)
- `AssetStudio.md`: API 2.0, detected-size pixel sprites, static sprites only (animate with tweens or by hand in
  Pixelorama). `UIPrompting.md`: icons use `--size-hint` and `export_size` × S with Preserve Aspect; frames
  unchanged. (TR-CG01-003)
- `CLAUDE.md`: "Autonomy" and "Autonomous runs" cut to a short form that always applies and points to
  `.claude/docs/autonomy.md` (24.7 KB → 19.4 KB); "One task per session" and "Batch before Play Mode" added.
  (TR-CG01-004)
- `docs/engine-reference/unity/VERSION.md`: the pin, the two gap warnings and a one-line timeline (8.5 KB →
  2.4 KB). `/setup-engine` (sections 7 and 11) keeps it short and writes migration notes to
  `release-history.md`. (TR-CG01-004)

**Port** (in the game's own session, when the user asks)
1. `bash ../sync-template.sh <Game>` (copies the client, the docs, `autonomy.md`, `release-history.md`, the
   setup-engine references).
2. `VERSION.md`: if the game never changed its copy, take the template's. If it did (a re-pin), keep its table and
   warnings in `VERSION.md` and move its dates, sources and migration notes to `release-history.md`.
3. In the game's `CLAUDE.md`, replace "Autonomy" and "Autonomous runs" with the template's sections; keep any
   game-specific lines the game added there.
4. Pixel sprite jobs: drop `--size` from `asset-studio.mjs submit` calls and scripts (use `--size-hint`); size
   sprites from the job's `export_size`.

**Requests**
- TR-CG01-003: Asset Studio API 2.0 (pixel sprites without a size, no animation).
- TR-CG01-004: Slim the docs every game session loads on every turn.

## v3.12 (2026-11-27)

Minor. UI is worked on where it lives: a popup in its prefab, a screen in its scene, checked in Edit Mode without
starting the game. Play Mode is the last step of a long audit.

**Added**
- `Tools/ui-check.mjs` and `Assets/Editor/PlayMode/UiPrefabCheck.cs`: `node Tools/ui-check.mjs "Popup Shop" "Main UI"`
  (or `--all`: every `Popup*` prefab and enabled build scene) draws each prefab or scene canvas on a fixed screen
  (`--size`, default 1280x720) in a preview scene, scaled as the game's Canvas Scaler would, saves `<name>.png`
  and runs the layout audit on it; `--show`/`--hide` for panels. Runs in the open Editor, or Unity in batch mode
  when no Editor has the project open. Nothing is saved. Exit 1 on any fault.

**Changed**
- `CLAUDE.md`: new item "UI is scenes, then popups; work on it there": a UI change is made and checked in the
  prefab or scene of that UI, never by playing through the game. "Play Mode": for UI it is the last step of a long
  audit (whole-game UI pass, release check, looks that need game state), after `ui-check` passes.
- `UiAudit.cs`: `Run(root, screen)` and `Collect(root, screen)` audit one object tree on a given screen size;
  `ProjectSettings/UiAudit.json` takes `referenceResolution` and `screenMatch` for `ui-check`.
- `UIPopupStandard.md`: section 6 "Layout audit" row and section 7 checklist use `ui-check` on the prefab.
- Skills: `ui-demo` step 5 builds in the prefab or scene and compares the `ui-check` PNG with the demo;
  `run-goal` checks UI items with `ui-check`; `ui-resolution-check` runs `ui-check --all --size` per size first.

**Port** (in the game's own session, when the user asks)
1. `bash ../sync-template.sh <Game>` (copies the tool, the Editor scripts, the docs and the skills).
2. In the game's `CLAUDE.md`, add the template's item "UI is scenes, then popups; work on it there" before "Play
   Mode", and the template's "For UI, Play Mode is the last step of a long audit only ..." sentence in "Play Mode".
3. Run `node Tools/ui-check.mjs --all` once; if the scale it prints is wrong (its Canvas Scaler is not in the first
   build scene), set `referenceResolution` and `screenMatch` in `ProjectSettings/UiAudit.json`.

## v3.11 (2026-11-20)

Minor. A UI demo step before a screen is built: SVG mockup, two demos (Claude and AGY), then the parts.

**Added**
- Skill `ui-demo` (`/ui-demo <screen>`): 1. SVG mockup and an element list, screenshot sent to the user;
  approval 1 (the user's); 2. one brief (mockup, elements, art style) to two makers at once, a Claude subagent and
  AGY, each writing one self-contained HTML demo, both screenshotted and sent; approval 2 (the user's: one, a
  mix or a revision, written in `decision.md`); 3. the chosen look split into parts (`parts.md`, tool per part by
  `UIPrompting.md`); 4. one request per part, each checked against the demo; 5. the screen built and compared
  with the demo in Play Mode. Files in `production/ui/<screen>/demo/`. A missing AGY is reported as NOT RUN.
- `Tools/agy-html.mjs`: runs AGY in plan mode with no tools and saves the HTML page it prints; lists external
  URLs and ids it finds.

**Changed**
- `CLAUDE.md`, "Art style": a new screen or a redesign starts with `/ui-demo`.
- `team-ui` skill: Phase 1d runs `/ui-demo` before visual design.
- `.claude/docs/automation-modes.md`: `ui-demo` is exempt; its two approvals always wait for the user.

**Port** (in the game's own session, when the user asks)
1. `bash ../sync-template.sh <Game>` (copies the skill, the tool and the docs).
2. In the game's `CLAUDE.md`, add the template's "A new screen or a redesign starts with `/ui-demo`" lines to the
   "Art style" item.

## v3.10 (2026-11-20)

Minor. Porting moves to the game: the workspace releases, each game ports in its own session when the user asks.

**Added**
- `CLAUDE.md`, "Template updates (this game ports them)": when and how a game ports a release (its own task
  branch, `bash ../sync-template.sh <this folder>`, the Port steps, game-owned files merged by hand).
- `.claude/hooks/session-start.sh`: the line "TEMPLATE: vX.YY available" when the workspace's template is newer.

**Changed**
- `.claude/docs/coordination-rules.md`, rule 10: the game ports template versions itself; tools stay with the
  workspace.
- Workspace: `CLAUDE.md` "The template" and "Project boundaries", `docs/git-rules.md`, `docs/local-layer.md`,
  `docs/commands.md`: a release ends the workspace task; the workspace session never ports or commits in a game.

**Port** (in the game's own session, when the user asks)
1. `bash ../sync-template.sh <Game>` (copies the hook and `coordination-rules.md`).
2. In the game's `CLAUDE.md`, add the template's "Template updates (this game ports them)" item before
   "Template requests".

## v3.09 (2026-11-20)

Minor. Small follow-ups no longer jump to `main` while their task is still on a branch.

**Fixed**
- `CLAUDE.md`, "Autonomy": "Small follow-ups go where the work is" replaces "Small follow-ups stay here". A small fix
  on work in progress goes on this session's open task branch, also in a worktree: never `git switch main`, never
  the main checkout or another worktree, never a quick commit on `main` first. Work held by another open branch is
  left to its session. Only a merged task with no open branch on those files gets a commit straight on `main` (in
  a worktree: a `fix/<slug>` branch). Before, a session in a worktree took "the task is done" from the request and
  committed the fix on `main`, which then conflicted with its own branch.
- Workspace: `docs/git-rules.md` section 2 says the same.

**Port**
1. `bash sync-template.sh --all` (no shared file changes).
2. In each game's `CLAUDE.md`, replace the "Small follow-ups stay here, on no new branch." item with the
   template's "Small follow-ups go where the work is." item.

## v3.08 (2026-11-17)

Minor. The task tracker becomes part of every game's base workflow: linked when the game is made, shown at every
session start, one command for every call.

**Added**
- `.claude/scripts/tracker.mjs`: `node .claude/scripts/tracker.mjs <action> key=value ...` adds the game's
  `projectId` and `tracker.actor` from `project.yaml` and runs the tracker's CLI (installed skill, else the
  workspace copy); `--status` shows what it uses; `--session-start` prints the hook block.
- `.claude/hooks/session-start.sh`: a "TASK TRACKER" block with the digest (inbox, flows, next tasks), capped at
  40 lines, or "NOT CHECKED" with the reason. Silent for a game with no tracker project.
- Workspace: `tools/tracker/link-game.sh <Game>` creates the game's tracker project (id from the folder, actor
  `claude-<code>`) and writes it into `project.yaml`; `new-game.sh` runs it before the first commit.

**Changed**
- `CLAUDE.md`, "Task tracker": the one command, the session-start block.
- `next-step` skill: the tracker's inbox and `NEXT` tasks come before the catalog.
- `run-goal` skill: a goal is one tracker task (started, ticked per item, closed with the merge or blocked).
- Workspace docs: `docs/setup.md` "Task tracker", `docs/game-lifecycle.md` stage 6.

**Port**
1. `bash sync-template.sh --all` (copies the script, the hook and the two skills).
2. In each game's `CLAUDE.md`, replace the first two items of the "Task tracker" bullet with the template's
   ("One command" and "Session start").
3. A game with an empty `tracker.project_id`: `bash tools/tracker/link-game.sh <Game>` and commit `project.yaml`
   with the port.

## v3.07 (2026-11-17)

Minor. A hook enforces the project boundary of v3.06.

**Added**
- `.claude/hooks/project-boundary.sh` and `project-boundary.mjs` (PreToolUse on Write, Edit, NotebookEdit, Bash,
  PowerShell, wired in `.claude/settings.json`): refuses a write that lands in the workspace but outside the
  project the session was started in, and points to a ticket. Reads, tool CLIs and paths outside the workspace
  pass; shell commands are checked by their text. `node .claude/hooks/project-boundary.mjs --self-test`.
- `.claude/docs/hooks-reference.md` and `coordination-rules.md` name the hook.

**Port**
1. `bash sync-template.sh --all` (copies the hook, the settings and the two docs).
2. Sessions already open keep their old hooks: restart Claude Code in the game.

## v3.06 (2026-11-17)

Minor. Project boundaries: a child project (a game, a concept, a tool) writes only inside its own repository;
sibling projects and the workspace are read-only, and a change there is a request.

**Added**
- `.claude/docs/coordination-rules.md`, "Project Boundary" (rules 8 to 10): write only inside this project, read
  others for reference, use tools through their API or CLI; a change elsewhere is a ticket; template versions and
  tool updates are made by the workspace session.
- `design/template-requests/README.md`: a ticket may target the workspace, a tool or another game (`Target:` line).
- Workspace: `CLAUDE.md` "Project boundaries"; `docs/git-rules.md` section 1; `list-template-requests.sh` also
  lists tickets with another target and the tools' `requests/REQ-*.md`. The two tools carry the rule in their
  `AGENTS.md`.

**Port**
1. `bash sync-template.sh --all` (copies the two files above).

## v3.05 (2026-11-16)

Minor. The task tracker (2.5.0) adds the work loop: a plan made in chat becomes a proposed flow the user reviews,
then runs, with a report per task and per flow. The rule for game sessions follows it.

**Changed**
- `CLAUDE.md`, "Task tracker" bullet: the digest shows flows and their last reports; new item "The work loop
  (instead of plan mode)": plan in chat, one `plan.apply` with `after` arrows and a `flow`, stop for review, never
  start a proposed flow, run it in the session only on the user's words (`flow.update userSaid`), leave flows of
  tracker runs (`run-<n>`) alone, `flow.report` when the flow ends or stops.
- `docs/setup.md` (workspace), "Task tracker": what the web UI shows now, the work loop, what Run needs.

**Port**
1. Update the tracker to 2.5.0: in `project-task-tracking/`, stop the server, copy `.local/`, `git pull --ff-only`,
   `npm ci`, `npm test`, `npm run build`, start it; replace `~/.claude/skills/nhanh-project-tracking` with the
   repository's `skills/nhanh-project-tracking` (skill 2.4.0). Data needs no step.
2. `bash sync-template.sh --all` (no shared file changes in this version).
3. In each game's `CLAUDE.md`, replace the "Task tracker" bullet with the template's.
4. Copy `TEMPLATE_CHANGELOG.md`, write `3.05` into `TEMPLATE_VERSION`, commit `chore: sync template v3.05`.

**Requests**
- None.

## v3.04 (2026-11-16)

Minor. The task tracker is version 2 (a control room for autonomous agents), and the rule for game sessions
follows it.

**Changed**
- `CLAUDE.md`, "Task tracker" bullet, rewritten for tracker v2: `digest` at session start with the user's inbox
  first; the first plan with `plan.apply` (milestones as groups, sized tasks with checkable criteria); what S, M,
  L and `/run-goal` record; work found on the way (`task.add` with a reason, `task.ask` when outside the GDD);
  "Needs you" as `task.ask` or `task.block`; subagents and `team-*` skills never write, the session records for
  them with `agent=<name>`; wording in the user's language.
- `docs/setup.md` (workspace), "Task tracker": version 2, `project.create`, where tracker rules live.

**Port**
1. Update the tracker: in `project-task-tracking/`, stop the server, copy `.local/`, `git pull --ff-only`,
   `npm ci`, `npm test`, `npm run build`; move `~/.claude/skills/nhanh-project-tracking` away and run
   `bash studio-setup.sh --tracker`, then `--tracker-start`. Version 1 data is converted on first start.
2. `bash sync-template.sh --all` (no shared file changes in this version).
3. In each game's `CLAUDE.md`, replace the "Task tracker" bullet with the template's.
4. Copy `TEMPLATE_CHANGELOG.md`, write `3.04` into `TEMPLATE_VERSION`, commit `chore: sync template v3.04`.

**Requests**
- None.

## v3.03 (2026-11-15)

Minor. An optional task tracker in the workflow, and Codex Asset Studio inside the workspace.

**Added**
- Task tracker (optional): [project-task-tracking](https://github.com/voilenmang12/project-task-tracking), a local API
  and web UI where the user follows each game's scope and progress. `studio-setup.sh --tracker [dir]` clones it into
  `project-task-tracking/`, installs, builds, installs its skill `nhanh-project-tracking` for Claude Code and
  writes `trackerDir`; `--tracker-start` starts it now and at Windows sign-in (`tools/tracker/start-tracker.ps1`);
  the check lists it as the optional part `tracker`. `docs/setup.md`, "Task tracker".
- `project.yaml`: `tracker.project_id` and `tracker.actor` (empty = not tracked). `CLAUDE.md`, "Task tracker"
  bullet: a tracked game records its M and L tasks and goals there (create or find, claim, evidence, done or
  blocked); S tasks are not tracked; a tracker that does not answer never stops the work.

**Changed**
- Codex Asset Studio lives in the workspace (workspace, no port needed): `studio-setup.sh --asset-studio` clones it
  into `codex-asset-studio/` by default (was a folder next to the workspace); `new-game.sh` reserves the name;
  `docs/setup.md` says how Claude runs, updates, changes and moves it. A studio that already has it elsewhere keeps
  its `assetStudioDir`.

**Port**
1. `bash sync-template.sh --all` (no shared file changes in this version).
2. In each game: append the `tracker:` block of the template's `project.yaml` to the game's, and copy the "Task
   tracker" bullet of "Studio template" from the template's `CLAUDE.md` (before the Git bullet). To track the
   game, create its project in the tracker and write its ID and an actor into `tracker`.
3. Copy `TEMPLATE_CHANGELOG.md`, write `3.03` into `TEMPLATE_VERSION`, commit `chore: sync template v3.03`.

**Requests**
- None.

## v3.02 (2026-11-15)

Minor. One flow for every repo: each update is a release, ported to every game at once. No game file changes.

**Added**
- `sync-template.sh --all [--dry-run]` (workspace): syncs every game folder and `local/project/` in one command; a
  project with uncommitted changes is named at the end and the others still run.
- `studio-doctor.sh`: lists branches already merged into `main`, open branches and extra worktrees in the
  workspace, `local/`, `local/project/` and every game.
- `docs/beginner-guide.md` (workspace, no port needed): working with Claude Code and the studio with no coding
  background (which folder to start in, how to ask for changes, tries and goals, the lifecycle step by step, what is
  left to the user, troubleshooting, glossary); `docs/commands.md` gains `/start`, undo, port, `@file`, `!`, Esc,
  `/model` and `/help`; `README.md` links both (and its agent count is 26).

**Changed**
- Git flow (workspace `CLAUDE.md`, `docs/git-rules.md` section 2): the branch-per-task flow, closed without asking,
  is the rule in the workspace, `local/` and `local/project/` too (it was an option a user's `local/RULES.md` could
  set). A task that changes `template/` ends with a release and its port to every game. Merged branches and
  finished worktrees are removed.
- Workspace `CLAUDE.md`: the `_to_delete/` rule, and what is public (the tool: workflow, rules, scripts, template)
  against what stays local (projects, design docs, brainstorms, platform, plugins, accounts).

**Port**
1. From the workspace root: `bash sync-template.sh --all` (after v3.01 it changes nothing; a game on an older
   version takes that version's Port steps first).
2. In each game: copy `TEMPLATE_CHANGELOG.md`, write `3.02` into `TEMPLATE_VERSION`, commit
   `chore: sync template v3.02`.

**Requests**
- None.

## v3.01 (2026-11-14)

Minor. Fewer, autonomous-only agents, and a measured UI layout audit in the Play Mode tool.

**Added**
- `Assets/Editor/PlayMode/UiAudit.cs` (`GameStudio.Editor.UiAudit`): layout audit of the uGUI on screen in Play Mode.
  Lists TEXT (cut, wrapped button label, glyphs past the box), OFFSCREEN, ESCAPE (outside the framed piece it sits
  in), RIM (on a 9-slice frame's visible border, read from the sprite pixels), OVERLAP and PANEL faults; measures
  glyphs, opaque pixels, masks and veils; says `NOT ASSESSED` when nothing on screen can be measured. The game's names
  (decor, tooltip component, popup root, veils, edge pieces) go in `ProjectSettings/UiAudit.json`. Made generic from
  CG01's tool (TR-CG01-002).
- `Tools/playmode.mjs`: `audit[:<WxH>]` step; fails on any fault or `NOT ASSESSED`, prints the fault lines, and a
  named step (`shop-audit=audit`) saves the full report next to its screenshot. `audit:<WxH>` sets the Game view.
- `CLAUDE.md` Play Mode bullet, `UIPopupStandard.md` (section 6 and the checklist), `/ui-resolution-check` (uses
  `audit:<WxH>` instead of a game-written Game view helper) and `docs/commands.md` point to it.

**Removed**
- 23 of the 49 agents. None had ever been spawned in a studio session (CG01, CG02 and the base project's session
  logs show no agent call), and none fits a solo Unity 2D web game: the 5 `godot-*`, 4 `ue-*` and
  `unreal-specialist`, `unity-dots-specialist`, `ai-programmer`, `engine-programmer`, `tools-programmer`,
  `network-programmer`, `security-engineer`, `devops-engineer`, `analytics-engineer`, `localization-lead`,
  `accessibility-specialist`, `world-builder`, `live-ops-designer`, `community-manager`, with their
  `studio-tests/agents/` specs and catalog entries.
- `/team-live-ops`: its whole team was removed.

**Changed**
- The 26 kept agents are autonomous only: "Collaboration Protocol" (ask, propose, "May I write?", end the turn on a
  question) is replaced in each by one "Working protocol (autonomous)": read the brief, decide and record, write
  directly, check, report; never ask, never ask twice, human-only steps under "Needs you". The registry and
  prototype steps that asked first now write and report.
- Work of a removed agent goes to the kept agent that covers it (`agent-roster.md`, rewritten): AI, engine and tools
  → `gameplay-programmer` / `unity-specialist`; security and netcode → `lead-programmer`; build and deploy →
  `release-manager`; strings, translation and player messages → `writer`; accessibility → `ux-designer`; lore →
  `narrative-director`; events → `economy-designer`; analytics → `producer`. Skills (`team-*`, `design-review`,
  `design-system`, `dev-story`, `localize`, `security-audit`, `patch-notes`, `day-one-patch`, `ux-design`), docs
  (`effects-map.md`, `model-tiers.md`, `quick-start.md`, `skills-reference.md`, `technical-preferences.md`,
  `workflow-catalog.yaml`) and `project.yaml` (`specialists.additional`) point to them.
- `CLAUDE.md` "Autonomy": the agents are autonomous whatever `modes.automation` says; a question answered in the
  session or the decision log is never asked again.
- `.claude/rules/art-assets.md`: with no art bible, an autonomous run runs `/art-bible` and picks the style from the
  brief instead of asking the user.
- Upstream reference docs (`docs/WORKFLOW-GUIDE.md`, `docs/CCGS-*.md`) and the remaining `studio-tests/` specs still
  name the removed agents; they describe upstream CCGS, not this template.

**Port** (from v3.00, in the game's own session)
1. `bash sync-template.sh <Game>` (copies `.claude/agents/`, `.claude/skills/`, `.claude/docs/`, `.claude/rules/`,
   `Tools/playmode.mjs`, `Assets/Editor/PlayMode/`; it never deletes).
2. `git rm` the 23 removed agent files from `.claude/agents/` and `.claude/skills/team-live-ops/`; in
   `project.yaml` drop `unity-dots-specialist` from `specialists.additional`.
3. In the game's `CLAUDE.md`: copy the new sentences of "Decide and proceed" in "Autonomy" and the `audit`
   sentence of the Play Mode bullet from the template; copy section 6's "Layout audit" row and the checklist line
   into the game's `UIPopupStandard.md` if it keeps its own copy.
4. A game with its own UI audit (CG01's `Assets/Editor/UiAudit.cs`): write its extra decor names and tooltip type
   into `ProjectSettings/UiAudit.json` (CG01: `{"decor":["Scene","Banner"],"tooltip":"<its namespace>.Game.HoverTip"}`),
   run both once on the same screen, then remove its copy and point its playtest driver to
   `GameStudio.Editor.UiAudit`.
5. Recompile, then `node Tools/playmode.mjs home=snap home-audit=audit`; start a new session (the agent list loads
   at session start).

**Requests**
- TR-CG01-002 (UI layout audit tool), released.

## v3.00 (2026-11-14)

Major: the flow and rules every project follows are reset to one version. A game on any 2.xx takes it in one
migration: the "Autonomy", "Autonomous runs" and "Language" sections of its `CLAUDE.md` are replaced whole by the
template's, not patched bullet by bullet. Includes everything in v2.61 for games that have not ported it.

**Added**
- `docs/commands.md` (workspace): useful commands per folder (game, concept, workspace root, built into Claude
  Code), the phrases that hand work to Claude (small follow-ups, "try", "run it to the end") and what each brings.

**Changed**
- Small follow-ups (`CLAUDE.md`, `concept-kit/CLAUDE.md`, "Autonomy"; `docs/git-rules.md` section 2): a small
  change asked after a task stays in the same session with no new branch: on the task's branch while it is open,
  otherwise one commit straight on `main`.
- Tries: `try/<slug>` is the one branch Claude does not close. Asked to try or preview a change, Claude makes it on
  that branch with before and after screenshots and leaves it unmerged until the user says keep (merge) or drop
  (delete). Two options are two `try/` branches in one session, not two sessions.
- A new session only for work that runs apart (other topic, other files, no Unity Editor at the same time) or when
  the context is too long; two sessions never recompile or run Play Mode in one project at once.

**Breaking**
- Git flow: not every change is a branch any more. Small follow-ups land on the open task branch or straight on
  `main`; `try/` branches stay unmerged until the user answers. A game still on the 2.xx rules opens a branch per
  follow-up and merges tries without asking.
- `CLAUDE.md` sections are replaced whole: a game's own edits inside "Autonomy", "Autonomous runs" or "Language"
  are lost unless moved first (game-specific rules belong in their own section or in `.claude/studio-rules.md`).

**Port** (from any 2.xx, in the game's own session, working tree clean)
1. `bash sync-template.sh <Game> --dry-run`, then `bash sync-template.sh <Game>` (copies `Tools/playmode.mjs`,
   `Assets/Editor/PlayMode/`, `settings.json`, the `goal-check` hook, `/run-goal`, `/ui-resolution-check`,
   `ui-code.md`, `test-standards.md`, `task-report.md`).
2. In the game's `CLAUDE.md`: move any game-only lines out of "Autonomy", "Autonomous runs" and "Language", then
   replace those three sections and the "Play Mode" and "Git" bullets of "Studio template" with the template's.
   A game from before v2.60 also replaces "Collaboration Protocol" / "Goals, long runs and sessions" (v2.60 Port).
3. `project.yaml`: `modes.automation: autonomous`.
4. Recompile in the Editor, then `node Tools/playmode.mjs list home=snap`. A game with its own Play Mode helper keeps
   its game-only methods and drops the generic ones.
5. Copy `TEMPLATE_CHANGELOG.md`, write `3.00` into `TEMPLATE_VERSION`, commit `chore: sync template v3.00`, then
   start a new Claude Code session in the game (rules and hooks load at session start).
- Each open concept: replace "Autonomy" in `concepts/<slug>/CLAUDE.md` with `concept-kit/CLAUDE.md`'s.

**Requests**
- None.

## v2.61 (2026-11-14)

Minor. Leaner autonomous runs: one branch per task closed without asking, tasks sized S / M / L, audits in two
passes, a one-command Play Mode check, UI checked on the 16:9 screen only, replies in the user's language, and
edits through the Edit tool. No game takes it automatically: each game ports it from its own session when ready.

**Added**
- `Tools/playmode.mjs`: one Play Mode check in one command. Refreshes assets and recompiles (stops on compile
  errors), enters Play Mode once from the first build scene, proves frames advance, runs the given steps, saves
  `<out>/<name>.png` after each named step (`<name>=<step>`), stops, and prints one line per step with the image
  path and the console errors that step raised. Steps: `snap`, `click:<GameObject name | path suffix | @label>`,
  `show:`/`hide:`, `scene:`, `waitfor:<target>[@sec]`, `wait:<sec>`, `eval:<C#>`, `state`, `list`; options
  `--out`, `--size`, `--scene`, `--settle`, `--no-compile`, `--keep` (`--keep` then `--no-compile` reuses one Play
  Mode session). Replaces the `ev.sh` / `click.sh` / `snap.sh` / `restart.sh` helpers sessions wrote themselves.
- `Assets/Editor/PlayMode/PlayModeDriver.cs` (`GameStudio.Editor.PlayModeDriver`): the generic Editor side of the
  tool: clicks uGUI clickables as a pointer would (UI Toolkit buttons as a fallback), activates panels, loads scenes,
  lists what is clickable, and keeps `PlayerSettings.runInBackground` on only while the tool plays (an unfocused
  Editor otherwise freezes the game at frame 1), restoring it and the Play Mode start scene afterwards.
- `sync-template.sh`: `Assets/Editor/PlayMode` is template-owned.

**Changed**
- Branch per task (`CLAUDE.md` "Autonomy" and Git bullet, `concept-kit/CLAUDE.md`, `docs/git-rules.md` section 2,
  workspace `CLAUDE.md`): every task or goal runs on its own branch from `main` (`task/<slug>`, `story/<id>`,
  `fix/<what>`); at its end Claude, without asking, merges it with `git merge --no-ff` (one merge commit per task,
  undone with `git revert -m 1 <merge>`), pushes `main` (games only; concepts have no remote) and deletes the
  branch locally and on `origin`. Never asks "commit?", "merge?", "push?" or "delete the branch?".
- Task size S / M / L (`CLAUDE.md` and `concept-kit/CLAUDE.md`, "Autonomy"): Claude sizes each task first and checks
  only as much as the size needs. S (an icon, a color, a text, a small UI fix) is a recompile and one "after"
  screenshot, reported in the closing message with no report file; M gets a short report; L (goals, audits,
  reworks) the full one. New "Stay in scope" rule: nothing next to the request, extras go under "Left".
- Audit and QA in two passes (`CLAUDE.md`, "Autonomous runs"): find first (one sweep, a ranked findings list in
  `production/qa/audit-<date>.md`, no fixes), then fix finding by finding; one Play Mode session per sweep.
- Play Mode bullet: only the screenshots the task size asks for, one Play Mode session per check, run with
  `Tools/playmode.mjs` (no hand-written helpers; game-only steps are static Editor methods called with `eval:`).
  `/run-goal` takes its visual checks with the same tool.
- `.claude/docs/task-report.md`: what each size delivers; the full before/after report is for L only.
- `.claude/rules/ui-code.md`: fitted to 2D web games: check at the reference resolution, other sizes only when layout,
  anchors or scaling change; gamepad, full localization and colorblind modes only when the GDD asks.
- `.claude/rules/test-standards.md`: the regression-test rule covers logic bugs; visual-only fixes are checked with a
  screenshot.
- Language (`CLAUDE.md`, `concept-kit/CLAUDE.md`, workspace `CLAUDE.md`, `task-report.md`): everything meant for the
  user is in their language (closing messages, recap and question, captions, task reports with their headings,
  audit findings lists), also after a compaction or skill and in English-heavy sessions; task reports and audit
  lists are the one exception to "the repo is English".
- UI on one screen (`CLAUDE.md`, `concept-kit/CLAUDE.md`, `ui-code.md`, `/run-goal`, `task-report.md`): every UI
  task, L included, is done and checked on the standard 16:9 screen only (9:16 for a portrait game).
- Added `/ui-resolution-check` (`.claude/skills/ui-resolution-check/`): the deep check across sizes and aspect ratios,
  run only when the user asks; an audit that lists faults and fixes nothing.
- Workspace `CLAUDE.md`: "Working style" for sessions started in the workspace (task size, stay in scope, read once,
  no polling, Edit tool, retry cap, one task per session).
- "Edit with the Edit tool" (`CLAUDE.md`, `concept-kit/CLAUDE.md`, "Autonomous runs"): read the needed range, then
  Edit; no `python - <<` or `sed -i` rewrites for a few changes (about 240 such edits in the 2026-11-14 session audit).
- `/run-goal` finishes by closing the goal's branch; `.claude/docs/task-report.md` lists the merge commit and how to
  undo it.

**Port**
- Each game, from its own session: `bash sync-template.sh <Game>`, then in the game's `CLAUDE.md` replace the
  "Commit as you go" bullet of "Autonomy" and the Git bullet's last clause with the template's; add the "Size the
  task first", "Stay in scope", "UI on one screen", "Report by size" bullets, the "Audit and QA", "Edit with the
  Edit tool" bullets of "Autonomous runs", the new Play Mode bullet and the "Language" section from the template.
- The sync copies `Tools/playmode.mjs`, `Assets/Editor/PlayMode/`, `/ui-resolution-check`, `ui-code.md`,
  `test-standards.md` and `task-report.md`; recompile in the Editor, then check with
  `node Tools/playmode.mjs list home=snap`. A game with its own Play Mode helper (for example a `Click` that calls
  `onClick.Invoke()`) can keep its game-only methods and drop the generic ones.
- Start a new Claude Code session in the game: rules load at session start.

**Requests**
- None.

## v2.60 (2026-11-13)

Minor, numbered 2.60 for its weight: CGS becomes a hard fork of CCGS built for full-AI runs. A goal runs to the end
with no action from the user, cannot loop on its stop check, reads less, and ends with an illustrated report.

**Changed**
- Hard fork: CCGS files are edited in place; upstream releases are no longer merged (`FORK.md`, "Hard fork changes").
- `CLAUDE.md` (template, `concept-kit/`): "Collaboration Protocol" and "Goals, long runs and sessions" become
  "Autonomy" (decide and proceed, do and check the work, commit as you go and push the private repo at the end, a
  short list of things never done alone, a report with images) and "Autonomous runs" (`/run-goal`, read once,
  no polling or re-checking, a retry cap of three, one task per session). Claude runs Play Mode itself (unity-cli
  play-mode loop); an unset art style is chosen from the brief.
- `project.yaml` (template, `concept-kit/`): `modes.automation: autonomous`.
- `.claude/settings.json`: `defaultMode: acceptEdits` and every tool allowed (Bash, PowerShell, edits, web, the
  Pixelorama MCP); the destructive deny list stays. `sync-template.sh` now copies this file to games.
- `automation_always_ask` defaults to none (`yaml-helper.sh`, `automation-modes.md`, `config-resolution.md`,
  `effects-map.md`): no category interrupts an autonomous run unless the project lists it.
- Workspace `CLAUDE.md` and `docs/git-rules.md`: Claude commits in game and concept repos as it works; the workspace
  and `local/` still commit only when the user asks.

**Added**
- `/run-goal` (`.claude/skills/run-goal/`): writes `production/session-state/goal.md`, a checklist in which every
  item names its check, works through it without questions, commits per item and reports at the end.
- `goal-check` Stop hook (`.claude/hooks/goal-check.sh`, `goal-check.mjs`): no model judge. While goal.md has open
  items it sends Claude to the next one, but only if goal.md changed since the last nudge; a stop with no new tick or
  Log line, or `Max nudges` (default 40), ends the goal as `stalled`. All items ticked: one last nudge to verify,
  report and set `Status: done`.
- `.claude/docs/task-report.md`: every task and goal ends with `production/reports/<date>-<slug>.md` (result,
  before/after screenshots, checks, commits, decisions taken alone, "Needs you"), sent with `SendUserFile`.

**Port**
- Each game: `bash sync-template.sh <Game>` (copies `settings.json`, the hook, the skill and the doc), then in the
  game's `CLAUDE.md` replace "Collaboration Protocol" (and "Goals, long runs and sessions") with "Autonomy" and
  "Autonomous runs" from `template/CLAUDE.md`, the Play Mode bullet with the template's, and the Git bullet's "commit
  and push only when the user asks" with "commit as you work and push at the end of a task or goal".
- In the game's `project.yaml`: `automation: autonomous` under `modes:`.
- Start a new Claude Code session in the game: settings and hooks load at session start.

**Requests**
- None.

## v2.51 (2026-11-13)

Minor. Fewer questions, fewer wasted turns: rules for `/goal`, long runs and one task per session, and a
Collaboration Protocol that follows `modes.automation`. From a review of CG01's sessions: a goal whose last part was
the user's own judgment kept its Stop hook firing about 25 times in a few minutes, a batch of 886 asset jobs was
waited on with 71 polling turns, and one session ran for three days (1,350 turns, six compactions).

**Changed**
- `CLAUDE.md` (template and `concept-kit/`): the Collaboration Protocol states the rules of each `modes.automation`
  mode (`collaborative` when unset, `guided`, `autonomous`) instead of only the collaborative ones, so a project in
  `guided` no longer asks before every write. "No commits without user instruction" stays for every mode.

**Added**
- `CLAUDE.md` (template and `concept-kit/`), section "Goals, long runs and sessions": check that every part of a
  `/goal` can be shown in the transcript and reword one that ends in the user's own step; when only the user's step is
  left, say so once with `/goal clear`; run anything over about two minutes as one background command, never poll turn
  after turn; one session per task, with `production/session-state/active.md` updated before the next.

**Port**
- Each game: `bash sync-template.sh <Game>`, then in the game's `CLAUDE.md` replace the Collaboration Protocol bullets
  and add the "Goals, long runs and sessions" section from `template/CLAUDE.md`.
- Optional: `modes.automation: guided` under `modes:` in the game's `project.yaml` (or `/project-settings
  modes.automation=guided`) to ask only for major decisions.

**Requests**
- None.

## v2.50 (2026-11-11)

Minor, numbered 2.50 for its size: one command sets up a whole machine, and the asset connector is Codex Asset Studio
everywhere. Workspace files (not copied to games): `studio-setup.sh`, the `/studio-setup` skill, `docs/setup.md`.

**Added**
- `studio-setup.sh` and the workspace skill `/studio-setup` (`.claude/skills/studio-setup/`): check, install and
  sign in to everything the studio uses, one part at a time: required `git`, `node`, `python`, `unity` (Hub, CLI,
  sign-in, license, the template's Editor); optional `github`, `vercel`, `codex`, `agy`, `assetstudio`, `pixelorama`,
  chosen with `--choose` (`setup` in `local/studio.config.json`). Installs through winget, npm or the Unity CLI;
  sign-ins through each tool's own login (`--login <id>`, run by the user in their terminal; Claude never types a
  password). `--asset-studio [dir]` clones Codex Asset Studio, installs its Python packages and runs its doctor;
  `--autostart` starts its worker at Windows sign-in; `--smoke` runs one real image job. `docs/setup.md` has the
  table of parts.
- README "Quick start": paste the repo URL into Claude Code in an empty folder, then `/studio-setup` in it.
- `Tools/asset-studio.mjs`: `--prompt-provider auto|codex|agy` picks who drafts the image prompt (AGY with Codex
  fallback, Codex only, or AGY only); `defaults.prompt_provider` in `design/art/asset-studio-project.json` sets it per
  project; `status` and the ledger row show the drafting model. `pull` downloads `artifacts.png` when the job hides the
  worker's paths (project tokens). Tested with Asset Studio API 1.9.0.

**Changed**
- The asset connector is called by its name, Codex Asset Studio, everywhere: it makes assets in every style, not
  only pixel art. Renamed: `Tools/pixel-asset.mjs` → `Tools/asset-studio.mjs`, `design/art/pixel-asset-project.json`
  → `design/art/asset-studio-project.json`, the variables `PIXEL_ASSET_API` → `ASSET_STUDIO_API` and
  `PIXEL_ASSET_CONNECTOR_DIR` → `ASSET_STUDIO_DIR`, the `local/studio.config.json` keys `pixelAssetApi` →
  `assetStudioApi` and `pixelAssetConnectorDir` → `assetStudioDir`. `ASSET_STUDIO_DIR` is the Asset Studio repo
  folder (it was its `asset-connector/` subfolder). New ledger rows say `asset-studio job <id>`; old rows still count
  as pulled (the client matches the job ID). The client stops with the new name when it finds an old one.
- `PixelArt.md` section 6 is now its own guide, `Assets/Integration/AssetStudio.md`; `PixelArt.md` section 7 becomes
  section 6. Docs and rules say "Asset Studio" instead of "the connector".
- `sync-template.sh` renames files the template renamed (`git mv`, so a game keeps its history and its project JSON
  with `project_id`) before it copies.

**Port**
- Each game: `bash sync-template.sh <Game>` (renames `Tools/pixel-asset.mjs` and `design/art/pixel-asset-project.json`,
  adds `AssetStudio.md`). A game script that calls `Tools/pixel-asset.mjs` (for example `Tools/asset_batch.py`) moves
  to `Tools/asset-studio.mjs`.
- In the game's `CLAUDE.md`, take the "Art style" bullet of `template/CLAUDE.md` (it says Asset Studio and points to
  `AssetStudio.md`).
- Once per workspace: rename the two keys in `local/studio.config.json` and point `assetStudioDir` at the repo
  folder; rename `PIXEL_ASSET_API` and `PIXEL_ASSET_CONNECTOR_DIR` if you set them.
- Once per machine: `bash studio-setup.sh` (or `/studio-setup` in a Claude Code session started in the workspace) and
  fix what it lists. A game made before 2.50 keeps its `design/art/asset-studio-project.json`; add
  `"prompt_provider": "auto"` to its `defaults` only to record the choice (the worker default is `auto`).

**Requests**
- None.

## v2.03 (2026-11-11)

Minor. Pixel art is optional: Pixelorama and its MCP server are turned on per game by the `pixel-art` skill, only
when the game's art style is pixel art. Released together with v2.02.

**Added**
- The `pixel-art` skill (`.claude/skills/pixel-art/`): confirms the art style, turns on Pixelorama and its MCP
  server for a pixel-art game through `node Tools/pixel-art.mjs enable | disable | status` (writes or removes the
  `pixelorama` server in `.mcp.json`, then lists what is missing: server packages, Pixelorama with PixMcpBridge), and
  holds the pixel workflow. `CLAUDE.md` ("Art style"), `.claude/rules/art-assets.md`, `PixelArt.md` and the UI
  profile's "Art style" row point to it.

**Changed**
- `.mcp.json` is a game file. The template's declares no server; `sync-template.sh` creates it only when a game has
  none and never overwrites it, so a pixel game keeps its `pixelorama` entry. A studio whose games are all pixel art
  puts a `.mcp.json` with the server in `local/seed/`.

**Port**
- Each game: `bash sync-template.sh <Game>` (adds the skill and `Tools/pixel-art.mjs`; `.mcp.json` stays as it is).
  Replace the old "Art is pixel art from Pixelorama" bullet of the game's `CLAUDE.md` with the "Art style" bullet of
  `template/CLAUDE.md`. A game whose style is not pixel art runs `node Tools/pixel-art.mjs disable`.

**Requests**
- None.

## v2.02 (2026-11-11)

Minor. The Pixelorama MCP becomes Pixelorama-MCP 0.2.1: 106 tools instead of 13. Released together with v2.03 (no
tag of its own).

**Changed**
- The Pixelorama MCP is now [Pixelorama-MCP](https://github.com/abidoo22/Pixelorama-MCP) v0.2.1 (MIT, commit
  `56fd8aa`): the `PixMcpBridge` extension (port 7373) and the upstream server. Workspace `tools/pixelorama-mcp/`:
  `PixMcpBridge.pck`, `server/` (built JavaScript, packages installed per machine), `pixelorama-mcp.mjs` (same path
  in `.mcp.json`, now starts the server), `test-connection.mjs` (bridge health, tool list, `--draw`). The old
  `PixeloramaMCP.zip` (0.1.0, port 7651) is gone.
- `Tools/ui-kit-template.mjs` draws with `create_canvas`, `draw_pixels_fast` and `save_project` (the popup kit comes
  out the same, pixel for pixel), and finds `tools/pixelorama-mcp/` in the nearest parent folder.
  `Tools/pixel-asset.mjs` finds `local/studio.config.json` the same way.
- `PixelArt.md` section 5 and `UIPrompting.md` section 3 use the new tools and setup.

**Port**
- Once per machine, for pixel-art games: in Pixelorama → Edit → Preferences → Extensions, remove `PixeloramaMCP`, add
  `tools/pixelorama-mcp/PixMcpBridge.pck`, enable it, restart Pixelorama; then
  `npm ci --omit=dev --prefix tools/pixelorama-mcp/server` and `node tools/pixelorama-mcp/test-connection.mjs`.
- Each game: `bash sync-template.sh <Game>` (copies `Tools/` and the `Assets/Integration` docs). A game script that
  calls the old tools (`new_project`, `draw_pixels` with `rows`, `get_image`, `read_pixels`) moves to the new names.

**Requests**
- None.

## v2.01 (2026-11-11)

Minor. A place for files waiting to be deleted, the idea backlog in your own layer, and game versions in the doctor.

**Added**
- `_to_delete/`: the folder for files waiting to be deleted, since the CCGS settings deny `rm -rf`. `.gitignore`
  ignores it and `CLAUDE.md` ("Studio template", "Deleting files") says how to use it. (TR-CG01-001)
- `studio-doctor.sh` lists every game (and `local/project/`) with its template and local versions, and how to port
  the ones behind.
- `backlog` in `local/studio.config.json`: where `new-concept.sh` keeps the idea backlog (a path from the workspace
  root, for example `local/docs/backlog.md`, so it lives in your own repo). Default `concepts/BACKLOG.md`.

**Port**
- `bash sync-template.sh <Game>` copies `.gitignore`. Copy the "Deleting files" bullet of `template/CLAUDE.md` into
  the game's `CLAUDE.md` (game-owned). A game that added `_to_delete/` to its own `.gitignore` drops that copy; set
  the game's ticket TR-CG01-001 to `released v2.01`. (TR-CG01-001)
- Workspace: add `"backlog": ""` (or your path) to `local/studio.config.json` if you want it; nothing else.

**Requests**
- TR-CG01-001: Ignore `_to_delete/` in the standard .gitignore.

## v2.00 (2026-11-11)

Major. The workspace gets a second owner: `local/`, the user's own layer. Workspace files stay exactly as published,
so a new version is a plain `git merge`; everything one user needs (rules, platform, accounts, paid plugins, a base
Unity project) lives in `local/`, which the workspace repo ignores. Games get the user's layer on every sync.

**Added**
- `local/` (`docs/local-layer.md`), made from `local.example/` by `bash studio-doctor.sh --init`:
  - `local/RULES.md`, imported by the workspace `CLAUDE.md` and by each concept's `CLAUDE.md`.
  - `local/overlay/`: files laid over `template/` in every game by `new-game.sh` and **every** `sync-template.sh`;
    an overlay file wins over the template's file at the same path.
  - `local/seed/`: files a new game starts with and then owns; `sync-template.sh` only creates missing ones.
  - `local/project/`: an optional Unity project every game starts from. `new-game.sh` copies it to the new game
    folder (generated and per-user folders left out, new product GUID), then the template replaces its template files.
    It can be a repo and a working Unity project of its own: `bash sync-template.sh local/project`.
  - `local/studio.config.json`: `vercelScope` (`deploy-test.sh`), `pixelAssetApi` and `pixelAssetConnectorDir`
    (`Tools/pixel-asset.mjs`); environment variables still win.
  - `local/public-denylist.txt`, `local/CHANGELOG.md`, `local/.gitignore` (ignores `project/`). Files named
    `_layer.md` are folder notes and are never copied.
- `.claude/studio-rules.md`, imported by `CLAUDE.md` (new "Studio rules" section): the studio's rules for every
  game; a placeholder until `local/overlay/.claude/studio-rules.md` replaces it.
- `studio-doctor.sh`: `--init` makes `local/` and turns on the commit hook; plain run checks `local/`, the workspace
  files you changed (they would conflict on the next pull), the hook and the upstream remote; `--fetch` lists newer
  versions.
- `studio-commit.sh "<message>" [--push]`: one change, committed in every studio repo it touched (workspace,
  `local/`, `local/project/`).
- `tools/hooks/pre-commit`: refuses workspace commits that add a file under `local/`, a `.unitypackage`, a secrets
  file, or a line or file name matching `local/public-denylist.txt`.

**Changed**
- `new-game.sh`: makes the game folder itself from `local/project/` when there is one, applies `local/seed/` and
  `local/overlay/` after the template, and sets the product name from the name lock.
- `sync-template.sh`: copies `local/overlay/` after the template's shared files (no false "update" for a path the
  overlay owns) and creates missing `local/seed/` files; `.claude/studio-rules.md` is a game file.
- `deploy-test.sh` and `Tools/pixel-asset.mjs` read `local/studio.config.json`.

**Breaking**
- Rules and values you had written into workspace files must move into `local/` before you merge, or the merge
  conflicts. `bash studio-doctor.sh` lists the files you changed.
- Each game's `CLAUDE.md` (game-owned) needs the "Studio rules" section with the `@.claude/studio-rules.md` import.

**Port**
- Workspace, once: `bash studio-doctor.sh --init`, move your own changes to workspace files into `local/` and restore
  the files (`git checkout -- <file>`), then `git merge v2.00`. Fill `local/RULES.md`, `local/studio.config.json`,
  `local/public-denylist.txt`; make `local/` a private repo of its own.
- Each game: `bash sync-template.sh <Game>`; copy the "Studio rules" section from `template/CLAUDE.md` into the
  game's `CLAUDE.md` (above "Studio template"); then the Port steps of `local/CHANGELOG.md` for your layer.

**Requests**
- None.

## v1.04 (2026-11-10)

Minor. Playtests and WebGL builds can be put on Vercel for testing, on a phone too.

**Added**
- Workspace `deploy-test.sh <folder> [--prod] [--dry-run]`: puts a concept's HTML playtest
  (`concepts/<slug>/prototypes/<name>/`) or a Unity WebGL build (`<Game>/Builds/WebGL/`) on Vercel and prints
  `TEST_URL=<url>`, so the user can play it on a phone, also when Claude Code runs under Remote Control. It deploys a
  temporary copy with the `Content-Encoding` and `Content-Type` headers a Brotli or gzip Unity build needs, and
  writes nothing into the folder. Deploys are previews only the signed-in Vercel account can open (a new project's
  first deploy too); `--prod` gives the public stable URL, only when the user asks. It never starts a Vercel sign-in
  itself. Setup and rules: `docs/test-deploys.md`; the lifecycle (stages 3 and 8), the git rules, the concept kit,
  `CLAUDE.md` and `README.md` point to it.
- `.gitignore` ignores `.vercel/`.

**Port**
- Copy `.gitignore` (`sync-template.sh` does it). `deploy-test.sh` is a workspace script: nothing to copy into games.
- Once per machine: `npm i -g vercel`, then the user runs `vercel login` (or sets `VERCEL_TOKEN`).

**Requests**
- None.

## v1.03 (2026-11-10)

Minor. The popup kit's colors are a game file; the kit script is the template's again.

**Changed**
- The popup kit's colors moved out of `Tools/ui-kit-template.mjs` into `design/art/ui-kit-palette.json`, a game file.
  The script is template-owned again: it reads the file, fails on a missing layer, a bad color or an unknown key,
  draws one `button_<role>` per entry under `buttons`, and `--check` validates the file without Pixelorama. With the
  template's palette it draws the same 11 pieces as before, pixel for pixel. `UIPopupStandard.md` section 6,
  `ui-prompt-profile.md` and `game-ui-design/SOURCE.md` say where the colors live. `sync-template.sh` copies the
  script again and creates the palette file only when the game has none.

**Port**
- **Before** `sync-template.sh`: if the game changed `PALETTE` in its `Tools/ui-kit-template.mjs`, write those colors
  into `design/art/ui-kit-palette.json` first (template file as the start; `cardSel` is now `cardSelected`; every
  key that is not a layer goes under `buttons`, for example `danger`). Then sync, and run
  `node Tools/ui-kit-template.mjs --check`: the piece list must match the sprites in `Assets/Art/UI/`.

**Requests**
- None.

## v1.02 (2026-11-10)

Minor. The asset connector is named and linked.

**Changed**
- The asset connector is named and linked: [Codex Asset Studio](https://github.com/voilenmang12/codex-asset-studio) in the workspace `README.md` (setup and
  use), `Assets/Integration/PixelArt.md` section 6, `CLAUDE.md` and `Tools/pixel-asset.mjs` (header and the
  `PIXEL_ASSET_CONNECTOR_DIR` hint).

**Port**
- `bash sync-template.sh <Game>` copies `PixelArt.md` and `pixel-asset.mjs`. In `CLAUDE.md`, replace "the asset
  connector REST API (a separate service)" with the template's line.

**Requests**
- None.

## v1.01 (2026-11-10)

Minor. Claude Code Game Studios v1.3.0 merged, and the road from an idea to a game repo written down.

**Changed**
- CCGS `v1.2.0` → `v1.3.0` ("make me a game"): `/prototype` asks one round of questions from a genre sheet, writes
  `design/game-brief.md`, builds a browser game in `prototypes/<name>/`, checks it, and changes it after play; new
  `/cut`; `/help`, `/settings` and `/changelog` renamed `/next-step`, `/project-settings` and `/write-changelog`
  (the old names still work); new `.claude/genres/` and `.claude/engines/`; hooks that exit cleanly on Windows
  without Git Bash; 28 more read-only permissions in `.claude/settings.json`. Upstream notes:
  `docs/CCGS-CHANGELOG.md`, `docs/CCGS-UPGRADING.md`. `FORK.md` (workspace) records the merge.
- `CLAUDE.md`: fork note says v1.3.0; upstream's new engine-import comment; a **Git** bullet pointing to the
  workspace's `docs/git-rules.md`.
- `project.yaml`: `framework.version: 1.3.0`; comments name `/project-settings`.

**Added (workspace, outside `template/`)**
- `docs/game-lifecycle.md`: stages 0 to 8 from idea to production, each with its gate: brief, GDD draft, HTML
  playtest (PROCEED, PIVOT, KILL), GDD v1.0, name lock, game project, private GitHub repo.
- `docs/git-rules.md`: repos and visibility, trunk `main`, commit messages and fixed messages, tags, what never goes
  into a repo, the stage 7 checklist.
- `new-concept.sh` and `concept-kit/`: a concept folder with the CCGS layer and no engine set, the GDD, playtest
  record and name lock forms, and a local git repo with no remote.
- `new-game.sh --concept <slug>`: refuses an unlocked name or a folder that differs from it, and copies the concept's
  design, `prototypes/` and `references/` into the first commit. `--no-concept` for an existing game.
- `publish-game.sh`: creates the game's GitHub repo, private by default, and pushes `main`.
- `sync-template.sh` also carries `.claude/genres`, `.claude/engines` and the CCGS docs.

**Port**
- `bash sync-template.sh <Game>`: takes the CCGS 1.3.0 files. Delete what it lists as `only in game` under
  `studio-tests/` (`sprint/changelog.md`, `utility/help.md`, `utility/settings.md`: renamed upstream).
- `.claude/settings.json`: copy the template's file if the game never edited it; otherwise replace every hook
  `"command"` line and add the new allow rules by hand (`docs/CCGS-UPGRADING.md`, "Merge Carefully").
- `CLAUDE.md`: replace the engine-import comment with the template's, keep the import line, and add the **Git**
  bullet and the fork note version.
- `project.yaml`: `framework.version: 1.3.0`, `last_upgraded`, and the `/project-settings` comment.
- A game already past stage 6 keeps its history; it does not need the concept files. Add `design/name-lock.md`
  with its current names if `publish-game.sh` will be used.

**Requests**
- None.

## v1.00 (2026-11-10)

First public release. Fork of Claude Code Game Studios v1.2.0 (`05ad7c8`); `FORK.md` in the workspace root lists
every upstream file that changed. Taken from a private Unity 2D template at its v1.02 plus later rules, without the
platform-specific layer (portal SDK, web build skills) and without paid Unity plugins.

**Contents**
- CCGS v1.2.0: 49 agents, 74 skills, 18 hooks, 14 rules, docs, `project.yaml` (`modes.rigor: minimal`),
  `studio-tests/`. Upstream README and upgrade guide in `docs/CCGS-README.md` and `docs/CCGS-UPGRADING.md`.
- `/setup-engine unity` already run: Unity 6000.6.7f1 pinned, 6.4 to 6.6 changes in
  `docs/engine-reference/unity/*`, Unity specialists, naming, test command, smoke command through the Unity CLI.
  Target platforms and the build command are left `[TO BE CONFIGURED]`.
- Skill `game-ui-design`, vendored from omer-metin/skills-for-antigravity (Apache-2.0), as a UI review checklist.
- Pixel art pipeline: `ArtSource/` sources, `Tools/export-pixelorama.sh`, `Assets/Editor/Art/PixelArtImporter.cs`
  (PPU 16, Point, uncompressed; sheets with 2+ frames or tags → slices and one clip per tag; one frame → Single sprite),
  `AgentScripts/ValidatePixelArtImport.cs`, Pixelorama MCP through `.mcp.json`, guide `Assets/Integration/PixelArt.md`.
- Asset connector client `Tools/pixel-asset.mjs` (API 1.x: pixel and raster pipelines, `ui_9_slice`, references),
  `Assets/Editor/Art/RasterArtImporter.cs` for `Assets/ArtRaster/`, config `design/art/pixel-asset-project.json`,
  license ledger `design/asset-ledger.csv`, rule `.claude/rules/art-assets.md`.
- UI: `Assets/Integration/UIPrompting.md` (sizes, pixel scale, tool choice, raster UI), per-game
  `design/art/ui-prompt-profile.md`, `Assets/Integration/UIPopupStandard.md` (popup layer stack, shared kit, one
  button shape with baked role colors, contrast minimums), `Tools/ui-kit-template.mjs` (draws the kit through
  Pixelorama MCP), `Tools/ui-kit-check.py` (contrast check).
- Template versioning (this file, `TEMPLATE_VERSION`) and template requests (`design/template-requests/`).
- `.gitignore`: the standard file for every game repo.

**Port**
- New games: `bash new-game.sh <Game>` (workspace root) applies v1.00 to a Unity project.

**Requests**
- None.
