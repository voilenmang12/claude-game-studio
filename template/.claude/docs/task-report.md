# Task report (with images)

The user often follows from a phone (Remote Control), so every finished task shows its result in a form they can
judge without opening the project. How much depends on the task size (`CLAUDE.md`, "Autonomy"):

| Size | What the user gets |
|---|---|
| **S** | No report file. The closing message: what changed in 2-3 sentences, **one** "after" image of the screen (`ui-check`; a "before" only when the request compares them), the merge commit (no undo line: the user asks when they want to undo). Non-visual: the one line that proves it (test or check output). |
| **M** | A short report file (sections 1-3), one image per touched screen, no "before" shots unless they show the change. |
| **L** (goals, audits, reworks) | The full report below, before and after shots. |

## 1. Images
- **Visual work, L** (UI, scenes, art, effects): an image of every screen touched, taken by you with `ui-check`, or
  with `playmode.mjs` when Play Mode is allowed (`CLAUDE.md`, "Play Mode gate"); what only Play Mode can show goes
  under "Needs Play Mode". Take a **before** shot when you start, an **after** shot when you finish, same screen
  and window size. HTML playtests and WebGL builds: browser screenshots.
- **New art:** the PNGs themselves, or one contact sheet of them.
- **Non-visual work** (logic, tools, data): no screenshots; quote test counts and the one line that proves it.
- At most about 10 images, PNG, longest side 1600 px or less. Save them in `production/reports/<date>-<slug>/`.

## 2. Report file
`production/reports/<YYYY-MM-DD>-<slug>.md`, committed with the work:

```markdown
# <task or goal title> (<done | stalled>)
Request: <user's words>
## Result
<2-4 sentences: what changed for the player or the team>
## Images
![Main menu, after](<date>-<slug>/main-menu-after.png)
## Checks
- <item> — <evidence>   (tests: N passed; scan: 0 faults on 16:9; build: 38 MB)
## Commits
- <hash> <subject>      (pushed: yes/no)
- <merge hash> Merge branch '<branch>' (branch deleted: yes/no)
## Decided alone
- <decision> — <why>    (from the goal Log or the decision log)
## Needs you
- <only what a human must do: taste call, money, publishing, sign-in>
```

## 3. Send it
- Send the images and the report file with the `SendUserFile` tool (status `proactive` when the user did not just
  write; `normal` when replying), in one call, with a one-line caption. Where that tool does not exist, list the
  file paths.
- The closing message, in the user's language: result in two or three sentences, the images, then "Needs you".
- **Language.** The report file, its headings and the captions are in the user's language too (`CLAUDE.md`,
  "Language"); the skeleton above is in English only as a shape. Commit hashes, subjects, paths and test output stay
  as they are.
  No question unless something is actually waiting on them.
