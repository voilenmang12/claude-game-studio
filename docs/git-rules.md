# Git and GitHub rules

Rules for every repo in the workspace. Claude follows them; the user decides anything marked **(user)**.

## 1. Repos

| Repo | Where | Remote | Visibility | Created by |
|---|---|---|---|---|
| Workspace | the workspace root (this repo) | `origin` = the workspace repo | public | the user |
| Concept | `concepts/<slug>/` | **none** | local only | `new-concept.sh` |
| Game | `<Code>-<Name>/` | `origin` = the game's own GitHub repo | **private** | `new-game.sh`, then `publish-game.sh` |

- One game = one folder = one repo. A game repo never contains another game, and the workspace repo never contains
  a game, a concept or game content (its `.gitignore` tracks only the workspace files).
- **A session commits only in the repo it was started in.** A game, concept or tool session reads sibling repos
  and the workspace but never writes or runs writing `git` commands there; a change it needs elsewhere is a request
  (`CLAUDE.md`, "Project boundaries"). The workspace session owns the workspace, `local/` and the tools, and
  commits in a game only to port a template version.
- A game repo gets its GitHub remote only after the name is locked and the first commit exists
  (`docs/game-lifecycle.md`, stages 5 to 7). Never create a GitHub repo for a concept.
- A game repo that holds paid Asset Store plugins stays **private**. Making any repo public is **(user)**.
- Never add the CCGS upstream as a remote of a game. Upstream releases come in through the workspace (`FORK.md`) and
  reach games as template versions.

## 2. Branches and history

- Trunk-based: `main` is the only long-lived branch. **One task, one branch:** every task or goal starts a branch
  from an up-to-date `main` (`task/<slug>`, `story/<story-id>`, `fix/<what>`) and ends with Claude, without asking,
  merging it into `main` with `git merge --no-ff` (one merge commit per task: `git revert -m 1 <merge>` undoes the
  task, and later tasks can build on it), pushing `main` where the repo has a remote, and deleting the branch
  locally and on `origin`. A task is done only when the tree is clean, `main` matches `origin/main` and no task
  branch is left. A conflict Claude cannot resolve with confidence keeps its branch and goes to the user.
- **Games: the managing chat merges, one Editor per game** (template v3.14, `template/CLAUDE.md`, "Autonomy"). In a
  game, task sessions started by a managing chat (the session the user talks to) work on their branch in a git
  worktree, never merge, and report; the managing chat reviews and merges with `node Tools/editor-lock.mjs merge`.
  A session working alone merges its own task as above. The game's one Unity Editor runs on the main checkout only;
  a task borrows it with `editor-lock.mjs acquire` (the main checkout switches to the task's branch) and gives it
  back with `release`. A worktree is never opened in Unity.
- Two exceptions (`template/CLAUDE.md`, "Autonomy"): a **small follow-up** in the same session goes on the task's
  branch while it is open (also in a worktree: never switch to `main` or commit it there first); work held by
  another open branch is left to that branch's session; only when the task is merged and no open branch touches
  the files does it go as one commit straight on `main` (in a worktree: a `fix/<slug>` branch); a **try** runs on
  `try/<slug>` and stays unmerged until the user says keep (merge `--no-ff`) or drop (delete the branch).
- Never rewrite pushed history: no `push --force` on `main`, no rebase of pushed commits, no amend of a pushed commit.
- Never commit with `--no-verify`: the CCGS hooks are the safety net. Fix what a hook reports.
- Every repo (workspace, `local/`, `local/project/`, games, concepts): Claude commits each finished item on the task
  branch and closes the branch at the end of the task (`template/CLAUDE.md`, "Autonomy"); never ask about it. Making
  a repo public, store uploads and `--prod` deploys stay **(user)**.
- A task that changes `template/` ends with a template release, and nothing more: the workspace session commits
  in no game. Each game ports the version in its own session when the user asks there (`bash ../sync-template.sh
  <Game>`, the Port steps, `chore: sync template vX.YY` on a task branch).
- Leave nothing behind: a branch already merged into `main` is deleted locally and on `origin`, and a finished
  worktree is removed (`git worktree remove`). `bash studio-doctor.sh` lists the ones it finds.

## 3. Commit messages

Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`), English, imperative, the subject
under about 70 characters; the body says why, and names the story or task ID (`Story: EPIC-001-S02`).

Fixed messages, so history can be searched:

| When | Message | Repo |
|---|---|---|
| Concept created | `chore: start concept <slug> from template vX.YY` | concept |
| Playtest change accepted | `iteration N: <what>` (written by `/prototype`) | concept |
| GDD version approved | `docs: production GDD vX.Y` | concept, game |
| Name locked | `docs: lock name <Product Name>` | concept |
| Game created | `chore: start <Game> from template vX.YY` | game |
| Template port | `chore: sync template vX.YY` | game |
| Template request | `docs: template request TR-<code>-<NNN>` | game |
| Template release | `release: template vX.YY` | workspace |

## 4. Tags

| Tag | Meaning | Repo |
|---|---|---|
| `vX.YY` (two-digit minor) | template release | workspace |
| `one-shot/<name>`, `baseline/<name>` | first playtest build, imported game (written by `/prototype`) | concept |
| `gdd-v1.0` | the approved production GDD | concept |
| `vMAJOR.MINOR.PATCH` | a game build sent to a store or portal | game |

Tags are annotated (`git tag -a`), and pushed on purpose (`git push origin <tag>`), never with `--tags` by habit.

## 5. What never goes into a repo

- Unity's generated folders (`Library/`, `Temp/`, `Logs/`, `obj/`, `UserSettings/`), builds, IDE state: the
  template's `.gitignore` covers them. It is the standard file for every game; change it in `template/` first.
- Secrets: API keys, tokens, `.env`, keystores, signing certificates, `project.local.yaml` values.
- Paid plugins in a public repo; personal data or machine paths in the workspace repo.
- `local/` in the workspace repo: it is the user's own layer, ignored here and kept in its own repo
  (`docs/local-layer.md`). `tools/hooks/pre-commit` refuses it and anything in `local/public-denylist.txt`.
- Vercel state: `.vercel/` (ignored). `deploy-test.sh` deploys from a temporary copy, so it never writes one;
  a test deploy is not a git step (`docs/test-deploys.md`).
- Files over 50 MB. If a game needs them, decide on Git LFS first **(user)**.

Before each commit, read `git status` and `git diff --cached`: only the files of this change, nothing generated,
nothing secret.

## 6. Game repo checklist (stage 7)

- [ ] `design/name-lock.md` is `locked`; the repo name is the one in its Locked block.
- [ ] `git status` is clean and `main` has the first commit and the product identity commit.
- [ ] `gh auth status` is signed in to the account that owns the repo.
- [ ] `bash publish-game.sh <Game>` created the repo **private** and pushed `main`.
- [ ] `git remote -v` shows only `origin`.
