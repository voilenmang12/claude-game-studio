#!/usr/bin/env node
// One Unity Editor per game: the Editor lives in the main checkout, and one task at a time holds it.
// Tasks work on their own branch in a light git worktree (never opened in Unity) and borrow the main checkout only
// for the steps that need the Editor (compile, tests, ui-check, Play Mode, scene or prefab edits). The lock is
// <git common dir>/editor-lock.json, shared by every worktree. Rules: CLAUDE.md, "One Editor per game".
//
//   node Tools/editor-lock.mjs status
//   node Tools/editor-lock.mjs acquire --branch task/<slug> --by <session> [--for "<what>"]
//       main checkout clean and on main -> lock it, detach the branch from its worktree (when clean), switch the main
//       checkout to the branch and merge main into it. Exit 2 when another task holds the Editor.
//   node Tools/editor-lock.mjs release --by <session>
//       main checkout clean -> switch it back to main and free the lock.
//   node Tools/editor-lock.mjs merge --branch task/<slug> --by <manager>
//       for the session that approves (the managing chat): merge --no-ff into main, push, delete the branch locally
//       and on origin, remove its worktree when clean.
//   node Tools/editor-lock.mjs break --by <manager>
//       free a lock left by a session that ended (the managing chat only, after checking that session).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function git(cwd, args, allowFail = false) {
  const r = spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
  if (r.status !== 0 && !allowFail) throw new Error(`git ${args.join(" ")}: ${(r.stderr || r.stdout).trim()}`);
  return allowFail ? r : r.stdout.trim();
}

// The repo's facts, seen from any of its checkouts.
export function repoInfo(root = HERE) {
  const commonDir = git(root, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  const gitDir = git(root, ["rev-parse", "--path-format=absolute", "--git-dir"]);
  const worktrees = [];
  let current = null;
  for (const line of git(root, ["worktree", "list", "--porcelain"]).split(/\r?\n/)) {
    if (line.startsWith("worktree ")) worktrees.push(current = { path: resolve(line.slice(9)), branch: null });
    else if (line.startsWith("branch ") && current) current.branch = line.slice(7).replace(/^refs\/heads\//, "");
  }
  return {
    root: resolve(git(root, ["rev-parse", "--show-toplevel"])),
    main: worktrees[0].path,
    worktrees,
    isWorktree: resolve(gitDir) !== resolve(commonDir),
    lockPath: join(commonDir, "editor-lock.json"),
  };
}

export function readLock(info = repoInfo()) {
  if (!existsSync(info.lockPath)) return null;
  try { return JSON.parse(readFileSync(info.lockPath, "utf8")); } catch { return { by: "?", branch: "?", since: "?" }; }
}

function describe(lock) {
  return `${lock.by} holds the Editor on ${lock.branch} since ${lock.since}${lock.for ? ` (${lock.for})` : ""}`;
}

// Called by Tools/playmode.mjs and Tools/ui-check.mjs before they touch Unity.
export function assertEditorAllowed(root = HERE) {
  let info;
  try { info = repoInfo(root); } catch { return; } // not a git repo: nothing to share
  if (resolve(info.root) !== resolve(root)) return; // a project nested in another repo's folder
  if (info.isWorktree) {
    throw new Error(`Unity never runs in a worktree (${info.root}): it would import a second Library and open a second ` +
      `Editor. Commit, then borrow the main checkout: node Tools/editor-lock.mjs acquire --branch <branch> --by <session>`);
  }
  const lock = readLock(info);
  const branch = git(info.main, ["branch", "--show-current"]);
  if (lock && lock.branch !== branch) {
    throw new Error(`${describe(lock)}, but the main checkout is on ${branch || "a detached HEAD"}. Ask the managing chat.`);
  }
}

function clean(path) {
  return git(path, ["status", "--porcelain"]) === "";
}

function takeLock(info, data) {
  try {
    writeFileSync(info.lockPath, `${JSON.stringify(data, null, 2)}\n`, { flag: "wx" });
    return null;
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    return readLock(info);
  }
}

function dropLock(info) {
  if (existsSync(info.lockPath)) unlinkSync(info.lockPath);
}

function needIdleMain(info) {
  const branch = git(info.main, ["branch", "--show-current"]);
  if (branch !== "main") return `the main checkout is on ${branch || "a detached HEAD"}, not main`;
  if (!clean(info.main)) return "the main checkout has uncommitted changes (git status)";
  return null;
}

// A branch is checked out in at most one place: free it from its worktree so the main checkout can take it.
function detachFromWorktrees(info, branch) {
  for (const wt of info.worktrees.slice(1)) {
    if (wt.branch !== branch) continue;
    if (!clean(wt.path)) return `${wt.path} has uncommitted changes on ${branch}: commit them first`;
    git(wt.path, ["switch", "--detach"]);
  }
  return null;
}

function acquire({ branch, by, for: purpose }) {
  if (!branch || !by) return fail("acquire needs --branch and --by");
  const info = repoInfo();
  if (!git(info.main, ["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`], true).stdout.trim()) return fail(`no branch ${branch}`);
  const held = takeLock(info, { by, branch, for: purpose ?? "", since: new Date().toISOString() });
  if (held) {
    if (held.by === by && held.branch === branch) return ok(`Already yours: work in ${info.main}.`);
    console.log(`BUSY: ${describe(held)}.`);
    console.log("Do the work that needs no Editor now, then ask the managing chat for the Editor.");
    process.exit(2);
  }
  const problem = needIdleMain(info) ?? detachFromWorktrees(info, branch);
  if (problem) { dropLock(info); return fail(problem); }
  git(info.main, ["switch", branch]);
  const merged = git(info.main, ["merge", "--no-edit", "main"], true);
  if (merged.status !== 0) {
    git(info.main, ["merge", "--abort"], true);
    git(info.main, ["switch", "main"]);
    dropLock(info);
    return fail(`main does not merge cleanly into ${branch}; merge it in your worktree first, then acquire again`);
  }
  ok(`The Editor is yours on ${branch}: work in ${info.main}. Release it when the Editor steps are done.`);
}

function release({ by, force }) {
  const info = repoInfo();
  const lock = readLock(info);
  if (!lock) return ok("The Editor is free.");
  if (lock.by !== by && !force) return fail(`${describe(lock)}; only that session releases it`);
  if (!clean(info.main)) return fail("commit or discard the changes in the main checkout first (save scenes, stop Play Mode)");
  git(info.main, ["switch", "main"]);
  dropLock(info);
  ok(`Released. ${lock.branch} waits for the managing chat's review and merge` +
    ` (to keep working on it in your worktree: git switch ${lock.branch}).`);
}

function merge({ branch, by }) {
  if (!branch || !by) return fail("merge needs --branch and --by");
  const info = repoInfo();
  const held = takeLock(info, { by, branch: "main", for: `merge ${branch}`, since: new Date().toISOString() });
  if (held) { console.log(`BUSY: ${describe(held)}. Merge when it is released.`); process.exit(2); }
  try {
    const problem = needIdleMain(info) ?? detachFromWorktrees(info, branch);
    if (problem) return fail(problem);
    const merged = git(info.main, ["merge", "--no-ff", "--no-edit", "-m", `Merge branch '${branch}'`, branch], true);
    if (merged.status !== 0) {
      git(info.main, ["merge", "--abort"], true);
      return fail(`${branch} does not merge cleanly into main; the branch stays for its session to merge main in`);
    }
    const remote = git(info.main, ["remote"]).split(/\s+/).includes("origin");
    if (remote) {
      git(info.main, ["push", "origin", "main"]);
      if (git(info.main, ["ls-remote", "--heads", "origin", branch])) git(info.main, ["push", "origin", "--delete", branch]);
    }
    for (const wt of repoInfo().worktrees.slice(1)) {
      const head = git(wt.path, ["rev-parse", "HEAD"], true).stdout.trim();
      const atBranch = wt.branch === branch || head === git(info.main, ["rev-parse", branch]);
      if (atBranch && clean(wt.path)) git(info.main, ["worktree", "remove", wt.path]);
    }
    git(info.main, ["branch", "-d", branch]);
    ok(`Merged ${branch} into main${remote ? " and pushed" : ""}; undo with: git revert -m 1 ${git(info.main, ["rev-parse", "--short", "HEAD"])}`);
  } finally {
    dropLock(info);
  }
}

function status() {
  const info = repoInfo();
  const lock = readLock(info);
  console.log(lock ? `HELD: ${describe(lock)}.` : "FREE: no task holds the Editor.");
  console.log(`Main checkout: ${info.main} on ${git(info.main, ["branch", "--show-current"]) || "a detached HEAD"}` +
    `${clean(info.main) ? "" : " (uncommitted changes)"}.`);
  for (const wt of info.worktrees.slice(1)) console.log(`Worktree: ${wt.path} on ${wt.branch ?? "a detached HEAD"}`);
}

function ok(message) { console.log(`OK: ${message}`); }
function fail(message) { console.error(`ERROR: ${message}`); process.exit(1); }

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { branch: { type: "string" }, by: { type: "string" }, for: { type: "string" }, force: { type: "boolean" } },
  });
  try {
    switch (positionals[0]) {
      case "status": status(); break;
      case "acquire": acquire(values); break;
      case "release": release(values); break;
      case "merge": merge(values); break;
      case "break": release({ ...values, force: true }); break;
      default: fail("Commands: status, acquire, release, merge, break. See the top of Tools/editor-lock.mjs.");
    }
  } catch (error) {
    fail(error.message);
  }
}
