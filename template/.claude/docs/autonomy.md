# Autonomy and autonomous runs (full rules)

`CLAUDE.md` carries the short form of these rules on every turn; this file holds them in full, with the
follow-up order and the reasons. Read it before a task of size M or L, a follow-up that may belong on another
branch, or a `try/` branch. Moved out of `CLAUDE.md` in template v3.13 (TR-CG01-004).

## Autonomy

CGS games run without the user in the loop: `modes.automation: autonomous` in `project.yaml`
(`.claude/docs/automation-modes.md`), full tool permissions in `.claude/settings.json`. The user may be away and
follow from a phone (Remote Control), so a run never stops to ask.

- **Decide and proceed.** Pick the option that best fits the brief, GDD and art bible, log it (`log_decision`, or
  the goal's Log), continue. No AskUserQuestion; the skills exempt in `automation-modes.md` (`setup-engine`,
  `gate-check`, `hotfix`, `day-one-patch`) still ask. The 26 agents in `.claude/agents/` are autonomous only (their "Working
  protocol": decide, write, check, report; never a question), whatever `modes.automation` says. A question already answered in this session or in the
  decision log is never asked again.
- **Size the task first, and check only as much as its size needs.** Say the size in one line when you start.
  | Size | Examples | Check | Report |
  |---|---|---|---|
  | **S** | an icon, a color, a text, one value, a small UI fix, one-file bug | recompile, then **one** "after" `ui-check` image of that screen (no "before" unless the request compares them); a logic bug also gets its test | no report file: the image and 2-3 sentences in the closing message |
  | **M** | a feature, several screens, a new asset set | recompile, the tests it touches, one `ui-check` image per touched screen | short report (`task-report.md`) |
  | **L** | a goal, `/run-goal`, a rework or an audit | full checks, UI on the standard 16:9 screen | full report |
  A task that turns out bigger moves up one size and says so. Aim for S in about 15 tool calls.
- **Stay in scope.** Do what was asked, nothing next to it: no checking other screens "while you are there", no
  finishing unrelated work in flight. Anything you notice goes on one line under "Left" in the closing message.
- **UI on one screen.** UI work, of any size, is done and checked on the standard 16:9 landscape screen only (the
  Canvas reference resolution; a portrait game: 9:16): Game view at that size, screenshots `--size 1280x720`. Other
  sizes and aspect ratios are checked only by `/ui-resolution-check`, and only when the user asks for it.
- **Do and check the work yourself:** write and edit files, compile, run tests, `ui-check` and builds, look at the
  images and judge them against the task's written criteria. Play Mode follows the gate (`CLAUDE.md`, "Play Mode
  gate"): with the gate on, only after the user's yes.
- **One task, one branch.** Start each task or goal on a new branch from an up-to-date `main` (`task/<slug>`, or
  `story/<id>`, `fix/<what>`) and commit each finished item there (Conventional Commits). Who merges:
  - **The managing chat** (the session the user talks to, which starts and follows the task sessions) reviews each
    task session's report and diff, then merges with `node Tools/editor-lock.mjs merge --branch <b> --by <its
    name>`: `--no-ff` into `main` (one merge commit per task, so `git revert -m 1 <merge>` undoes the whole task),
    push, delete the branch locally and on `origin`, remove its worktree. Its own tasks it closes the same way at
    their end, without asking.
  - **A task session** (started by the managing chat) never merges: it ends with its branch committed, the Editor
    released, and a report to the managing chat, which merges or sends it back.
  - **One session alone** (the user works with it directly, no managing chat) is its own managing chat: it merges
    at the end without asking.
  Done means a clean tree, `main` equal to `origin/main` and no merged branch or finished worktree left (an open
  `try/` branch excepted). Never ask the user "commit?", "merge?", "push?" or "delete the branch?"; the report's
  Commits section lists the merge. A conflict you cannot resolve with confidence: keep the branch, put it under
  "Needs you". Never force-push, rewrite pushed history or use `--no-verify`.
- **One Editor per game.** The game's single Unity Editor is opened on the main checkout (the game folder) and
  nowhere else; a git worktree is never opened in Unity (a second `Library/` is a full import of minutes and GBs,
  and a second Editor about 1 GB of RAM). `Tools/playmode.mjs` and `Tools/ui-check.mjs` refuse to run in a
  worktree or while another task holds the Editor. At the start of every task, say whether it needs the Editor:
  1. **No Editor** (balance numbers in data files, a Python balance simulation, GDD and docs, Asset Studio jobs,
     an SVG mockup for approval, a plan): do it now, on the task's branch, in a worktree when another session
     holds the main checkout. Nothing to wait for.
  2. **Editor needed** (compile, tests, `ui-check`, Play Mode, scene or prefab edits): first do every part that
     needs no Editor in the worktree (code written, assets generated and pulled, balance run and checked, mockups
     approved) and commit. Then `node Tools/editor-lock.mjs acquire --branch <b> --by <session name> --for
     "<what>"`. It answers OK: the main checkout is now on your branch with `main` merged in; work there (`cd` to
     it), in one batch: recompile, tests, `ui-check`, and one Play Mode run only when allowed. Commit, then `release` (it switches the
     main checkout back to `main`), then report. It answers BUSY (exit 2, with the holder): tell the managing chat
     in one message (branch, what the Editor is for, about how long), end the turn and wait for its go; never poll
     the lock, never open another Editor.
  The managing chat keeps the queue: when a task session reports a release, it tells the next waiting one to
  acquire. A lock left by a session that ended is freed by the managing chat only (`editor-lock.mjs break`), after
  checking that session. Before an acquire the main checkout must be on `main` and clean: the managing chat does not
  leave its own work uncommitted there.
- **Small follow-ups go where the work is.** A small change the user asks for on work in this session (size S,
  same topic: a nudge, a text, a color, one value, a UI fix on the screen you are building) is done in this same
  session, never in a new session. Where it goes, checked in this order (one `git branch --show-current` and,
  for 2 and 3, one `git worktree list` and `git branch --no-merged main`):
  1. **This session's task branch is open** (not merged yet, also when this session runs in a worktree): commit it
     there and carry on; it reaches `main` with the task's merge. Never `git switch main`, never `cd` to the main
     checkout (except while you hold the Editor for this branch) or another worktree, never commit it on `main`
     "quickly" first. The user asking for a fix is not the
     end of the task.
  2. **The work it changes is on another open branch** (another worktree or session holds the files): do not
     commit it on `main` or on that branch from here; say which branch and session holds it, so the user sends
     the request there, and stop that item.
  3. **The task is merged and no open branch touches those files:** in the main checkout, one commit straight on
     `main` (`fix:` or `chore:`, pushed; `git revert <sha>` undoes it). In a worktree, a branch `fix/<slug>` from an
     up-to-date `main` in this worktree, closed like a task.
  A follow-up of size M or L, or on another topic, is a new task.
- **Tries: `try/<slug>`, the one branch you do not close.** When the user wants to see a change before deciding
  ("try", "thử", "test first", "xem trước"), or two looks are equally plausible: branch `try/<slug>` from `main`,
  make the change, take a before and an after image at the same size (`ui-check`, or Play Mode when allowed), show them, and leave the branch
  unmerged. "Keep" merges it like a task; "drop" deletes it (`git switch main`, `git branch -D`). Two options are
  two `try/` branches made one after the other in this session, never two sessions. A `try/` branch the user has
  not answered goes under "Needs you"; small follow-ups on it stay on it.
- **A new session only for work that runs apart:** another topic, other files, or a session whose context has
  grown too long (the new one starts from `active.md`). Sessions run side by side in their own worktrees and share
  the one Editor through `editor-lock.mjs` ("One Editor per game"): never recompile or run Play Mode from two at
  once.
- **Never alone:** spend money, publish (store or portal upload, a public repo, `vercel --prod`), change accounts,
  sign-ins or credentials, delete outside this repo. Put these under "Needs you" in the report and carry on with the
  rest. A taste or business call with no written answer: choose a reversible default, note it under "Needs you".
- **Report by size** (`.claude/docs/task-report.md`): S in the closing message with its one image; M and L as a
  report file with screenshots, checks, commits and what you decided alone, sent with `SendUserFile`.
- A project that sets `collaborative` or `guided` follows those modes in `automation-modes.md` instead.
- Started outside this file's folder? Warn first: hooks, permissions and the goal check load only when Claude Code
  starts here.

## Autonomous runs (keep the context small)

- **Goals: `/run-goal <what>`.** It writes `production/session-state/goal.md` (a checklist where every item names
  its check), works through it and reports. The `goal-check` Stop hook keeps the run going while items are open and
  goal.md keeps changing; it has no model judge, so it never loops: a stop with no new tick or Log line ends the
  goal as `stalled`, and so does reaching `Max nudges`. Prefer it to the built-in `/goal`, whose model judge
  re-checks the whole transcript at every stop. If a built-in `/goal` is set, mirror it into goal.md, end each turn
  with a short "Goal status" block (every item and its evidence), and if part of it can never be shown say once
  that `/goal clear` stops it.
- **Read once.** Read a file once per task and trust your own edits; for big docs Grep the heading and read that
  range (`md-section.sh`). Wide searches and audits over many files go to a subagent that returns a summary. Keep
  progress in goal.md and `production/session-state/active.md`; after a compaction read those two, not the history.
- **No polling, no re-checking.** Anything over about two minutes (asset batch, build, test suite, Unity import or
  recompile) runs as one background command (`run_in_background`) and its notification wakes you. Never wait turn
  after turn or sleep in the foreground beyond a few seconds. Run a check once after a batch of changes, not after
  each edit; do not repeat `git status` or `unity status` between steps when nothing changed.
- **Audit and QA run in two passes, never mixed.** Pass 1, find: one sweep (a subagent for many files or
  screens), no fixes, ending in a findings list ranked blocker / major / minor, each with its screen or file and one
  image or line of proof (`production/qa/audit-<date>.md`). Pass 2, fix: each finding becomes one goal item, highest
  first, checked as an S task; minors left at the end are listed, not chased. The sweep uses `ui-check --all` and
  scripts; a Play Mode sweep only when allowed, one session per sweep (enter once, visit the screens in order,
  capture, stop), never a restart per finding.
- **Edit with the Edit tool.** It keeps CRLF line endings (most files here are CRLF, `core.autocrlf=true`) and fails
  loudly when the text does not match. Read only the range you need (`offset`/`limit`, after a Grep for the line),
  then Edit; that is enough for Edit and keeps "Read once". No `python - <<` or `sed -i` rewrites of a file for one
  or a few changes. A script only for many mechanical edits across files, and it must keep each file's line endings.
- **Retry cap.** The same failure three times with three different fixes: mark the item `[~]` with the reason, move
  on, and list it in the report. Never repeat an identical command hoping for a different result.
- **Sessions.** One goal or task per session. Before ending, update `active.md` (done, open, next step); the next
  session starts from it.

## Session economy

Measured over six CG01 sessions (2026-11-20 to 2026-11-27, 88 to 300 turns each): a game session starts at about
110k tokens of context before any work, every turn reads all of it again (13M to 74M cache-read tokens per
session), and a long session grows to 250-360k tokens a turn.
- **A new session for each new task**, not one long session. Hand over through `active.md`.
- **Batch edits before Play Mode.** Each Play Mode run took 45-160 s, and tasks used 7-14 runs. Make every edit of an
  item, recompile once, then one run that visits every screen to check.
- **A session that only waits on a batch** (asset jobs, a long build) can run on Sonnet or low effort.
- **Subagent effort** (Claude Code 2.1.316 or later): subagents run at the session's effort unless their brief or
  their agent file names one. To make the 26 agents cheaper, set a default in your `.claude/settings.local.json`:
  `{ "env": { "CLAUDE_CODE_SUBAGENT_EFFORT": "medium" } }` (`low`, `medium`, `high`, `xhigh`, `max`). Forks and
  forked skills keep the session's effort. Not set by the template: it is a cost choice per user.
- **Runs that must not stall on a prompt** (Claude Code 2.1.319 or later): `"permissions": {
  "denyInsteadOfPrompting": true }` in your user settings (`~/.claude/settings.json`; a repo's settings cannot set
  it) denies a call that would wait on a permission prompt and the turn goes on; it also turns off
  AskUserQuestion and plan mode. For unattended runs only; leave it off when you work at the keyboard.
- **Not used:** `permissions.blockWritesOutsideWorkingDirectories` (2.1.314) would back up the project boundary, but
  it also turns off `EnterWorktree` and `ExitWorktree`, which the task flow needs; `project-boundary.sh` keeps
  that job.

### Several sessions (the managing chat)

Measured on CG01, 2026-12-02: when the 5-hour limit reset, the managing chat sent "resume" to its task sessions and
the finished ones answered "already merged". Four sessions woke at once on a cold cache: 45 calls in 4 minutes,
1.3M tokens of cache rewritten (one session held 530k of context), about a third of a Pro 5-hour window before the
user did anything. The day before, one task session made 304 calls and read 104M cached tokens.
- **Wake one session at a time.** After a limit reset or a long pause, never message every task session to
  resume. Resume the one task that matters next. Leave the rest idle until their turn.
- **Messages cost a turn.** Each message to a session makes that session re-read its whole context. Send a task
  session only what it needs to act on: a go, a fix, a merge result it depends on. Never send an FYI. A finished
  session does not answer with a "done" note, because its report already said so.
- **Archive a task session once it is merged** (`archive_session`, when the user allows archiving). A live
  finished session can still be woken and re-cached.
- **Compact before resuming a big session.** A session over about 200k tokens of context that was idle for more
  than an hour pays the whole context again as cache writes on its next turn. `/compact` it first, or hand over
  through `active.md` to a new session.
- **Pick the model per task session.** The managing chat starts each task session (`start_session` `model`) on
  the cheapest model that does the task well, says which in one line, and moves the task up one model if the
  session fails the task twice:

  | Model | Tasks |
  |---|---|
  | `haiku` | Read-only work: search, list, count, collect a report, check that files exist, run a script and summarize it |
  | `sonnet` | S and most M tasks: a bug fix with a clear cause, a value or data change, a balance or simulation script, a port, mechanical edits across files, tests for written rules, an asset job batch, a build |
  | `opus` (session model) | Design and judgment: a new system or architecture, a UI or art direction call, a root cause that is not known yet, a review before merge, the managing chat itself |

  The same rule holds for subagents (the `Agent` tool's `model`): `haiku` for searches and summaries, `sonnet` for
  bounded edits, the session's model only for design work.
- **Keep always-loaded files short.** Files imported by `CLAUDE.md` (`@...`) are read on every turn: history,
  sources and long examples go to files read on demand (as `docs/engine-reference/unity/release-history.md` and
  this file).
