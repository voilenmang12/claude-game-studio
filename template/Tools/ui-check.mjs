#!/usr/bin/env node
// UI check in Edit Mode, without starting the game: draws each popup prefab or scene screen on a fixed screen, saves
// a PNG and runs the layout audit (Assets/Editor/PlayMode/UiPrefabCheck.cs, UiAudit.cs). Use it while editing UI;
// Play Mode (Tools/playmode.mjs) is the last step of a long audit, not the check of every change.
//
//   node Tools/ui-check.mjs [options] <target>...
//   node Tools/ui-check.mjs --all                   every Popup* prefab and every enabled build scene
//   node Tools/ui-check.mjs --list                  print what --all would check
//
// A target is a prefab or scene path, or its file name: "Popup Shop", "Assets/Scenes/Main UI.unity", "Main UI".
//
// Options
//   --size <WxH>       the screen (default 1280x720, the standard 16:9 screen; 720x1280 for a portrait game)
//   --out <dir>        where <name>.png, <name>.txt and summary.txt go (default Logs/ui-check/<time>, git-ignored);
//                      production/qa/evidence/<story> for images a story keeps
//   --show <a,b>       objects set active on the copy first (a panel of a scene, a tab of a popup)
//   --hide <a,b>       objects set inactive on the copy first
//   --batch            use Unity in batch mode even when an Editor has the project open (it cannot then; close it)
//   --project <path>   Unity project (default: this script's project); UNITY_CLI overrides the unity CLI,
//                      UNITY_EDITOR the Unity.exe used in batch mode
// With an Editor open on the project it runs there (refresh, compile, check; nothing is saved). Without one it runs
// Unity in batch mode (slower: the project opens first). Output: one line per target ("ok|FAIL|skip <target>: ...
// -> <png>"), the faults under it, then a summary. Exit code 1 when a target has a fault or fails.
// What only Play Mode shows is not checked here: Awake/Start, text set by code, the open animation, the runtime fit.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { assertEditorAllowed } from "./editor-lock.mjs";

const args = process.argv.slice(2);
const opt = { size: "1280x720", out: null, show: "", hide: "", batch: false, all: false, list: false, project: null, targets: [] };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  const next = () => { if (i + 1 >= args.length) die(2, `${a} needs a value`); return args[++i]; };
  if (a === "--size") opt.size = next();
  else if (a === "--out") opt.out = next();
  else if (a === "--show") opt.show = next();
  else if (a === "--hide") opt.hide = next();
  else if (a === "--batch") opt.batch = true;
  else if (a === "--all") opt.all = true;
  else if (a === "--list") opt.list = true;
  else if (a === "--project") opt.project = next();
  else if (a === "-h" || a === "--help") { usage(); process.exit(0); }
  else if (a.startsWith("--")) die(2, `unknown option ${a}`);
  else opt.targets.push(a);
}
if (!opt.all && !opt.list && !opt.targets.length) { usage(); process.exit(2); }
const size = /^(\d+)x(\d+)$/.exec(opt.size);
if (!size) die(2, `--size must be WxH, got ${opt.size}`);
const [W, H] = [Number(size[1]), Number(size[2])];

const ROOT = resolve(opt.project ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
if (!existsSync(join(ROOT, "ProjectSettings"))) die(2, `not a Unity project: ${ROOT}`);
try { assertEditorAllowed(ROOT); } catch (error) { die(3, error.message); } // one Editor per game (editor-lock.mjs)
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const OUT = resolve(ROOT, opt.out ?? join("Logs", "ui-check", stamp));
const INSIDE = !relative(ROOT, OUT).startsWith("..") && !isAbsolute(relative(ROOT, OUT));
const CHECK = "GameStudio.Editor.UiPrefabCheck";

function usage() {
  const src = readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n");
  console.log(src.slice(1, src.findIndex(l => l.startsWith("import"))).map(l => l.replace(/^\/\/ ?/, "")).join("\n"));
}
function die(code, msg) { console.error(`ui-check: ${msg}`); process.exit(code); }
function sleep(sec) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.max(0, sec * 1000)); }
function shown(p) { return (INSIDE ? relative(ROOT, p) || "." : p).replace(/\\/g, "/"); }
function findUnityCli() {
  if (process.env.UNITY_CLI) return process.env.UNITY_CLI;
  const r = spawnSync(process.platform === "win32" ? "where" : "which", ["unity"], { encoding: "utf8" });
  if (r.status === 0) return "unity";
  const local = process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "Unity", "bin", "unity.exe");
  return local && existsSync(local) ? local : null;
}
function findEditor() {
  if (process.env.UNITY_EDITOR) return process.env.UNITY_EDITOR;
  const v = /m_EditorVersion: (\S+)/.exec(readFileSync(join(ROOT, "ProjectSettings", "ProjectVersion.txt"), "utf8"))?.[1];
  const hub = process.platform === "win32" ? join("C:", "Program Files", "Unity", "Hub", "Editor", v ?? "", "Editor", "Unity.exe")
    : join("/Applications", "Unity", "Hub", "Editor", v ?? "", "Unity.app", "Contents", "MacOS", "Unity");
  return existsSync(hub) ? hub : null;
}

const UNITY = findUnityCli();
function cli(argv, timeoutSec = 60) {
  if (!UNITY) return { success: false, errors: [{ message: "Unity CLI not found" }] };
  const r = spawnSync(UNITY, ["--no-banner", "--format", "json", ...argv], {
    encoding: "utf8", timeout: (timeoutSec + 30) * 1000, maxBuffer: 64 << 20, windowsHide: true,
  });
  try { return JSON.parse(r.stdout); }
  catch { return { success: false, errors: [{ code: "NO_JSON", message: (r.stderr || r.stdout || String(r.error ?? "")).trim().slice(0, 400) }] }; }
}
function cmd(name, params = {}, timeoutSec = 60) {
  const fence = Object.entries(params).flatMap(([k, v]) => [`--${k}`, typeof v === "string" ? v : JSON.stringify(v)]);
  const env = cli(["command", name, "--project-path", ROOT, "--timeout", String(timeoutSec), ...(fence.length ? ["--", ...fence] : [])], timeoutSec);
  return { ok: env.success === true, result: env.data?.result, error: env.errors?.[0]?.message ?? env.errors?.[0]?.code };
}
function evalCs(code, timeoutSec = 60) {
  const r = cmd("eval", { code, timeout: timeoutSec * 1000 }, timeoutSec + 5);
  if (!r.ok) return { ok: false, value: r.error ?? "eval failed" };
  const res = r.result ?? {};
  if (res.success === false) return { ok: false, value: (res.diagnostics ?? []).map(d => d.message ?? d).join("; ") || res.error || "eval failed" };
  return { ok: true, value: res.result };
}
function status() { return cmd("editor_status", {}, 15).result ?? null; }
function waitReady(timeoutSec = 180) {
  for (const end = Date.now() + timeoutSec * 1000; Date.now() < end; sleep(1)) {
    const s = status();
    if (!s) { cli(["status", "--until-ready", "--project-path", ROOT], 30); continue; }
    if (["ready", "playing", "paused"].includes(s.status) && !s.compiling && !s.domainReloadInProgress) return s;
  }
  return null;
}
const q = s => JSON.stringify(String(s));

mkdirSync(OUT, { recursive: true });
const editor = opt.batch ? null : status();

if (editor) {
  // --- Open Editor: refresh (picks up saved prefab and code edits), wait for any compile, check each target. ---------
  if (editor.playMode === "playing" || editor.playMode === "paused") die(1, "the Editor is in Play Mode; stop it first (an Edit Mode check reads the saved prefabs)");
  evalCs("UnityEditor.AssetDatabase.Refresh(); return \"ok\";", 120);
  if (!waitReady(300)) die(1, "the Editor did not come back after the refresh");
  const probe = evalCs(`return ${CHECK}.List();`);
  if (!probe.ok) die(1, /UiPrefabCheck|GameStudio/.test(String(probe.value)) ? "UiPrefabCheck missing: copy Assets/Editor/PlayMode/ from the template" : `eval failed: ${probe.value}`);
  const targets = opt.all || opt.list ? String(probe.value).split(/\r?\n/).filter(Boolean) : opt.targets;
  if (opt.list) { console.log(targets.join("\n")); process.exit(0); }
  let failed = 0;
  const summary = [];
  for (const t of targets) {
    const name = String(evalCs(`return ${CHECK}.NameOf(${q(t)});`).value ?? "ui");
    const r = evalCs(`return ${CHECK}.Run(${q(t)}, ${W}, ${H}, ${q(OUT)}, ${q(name)}, ${q(opt.show)}, ${q(opt.hide)});`, 120);
    const lines = String(r.value ?? "").split(/\r?\n/);
    const ok = r.ok && lines[0].startsWith("OK"), skip = r.ok && lines[0].startsWith("NOT ASSESSED");
    if (!ok && !skip) failed++;
    const png = join(OUT, `${name}.png`);
    summary.push(`${ok ? "ok  " : skip ? "skip" : "FAIL"} ${t}: ${lines[0]}${existsSync(png) ? " -> " + shown(png) : ""}`);
    for (const d of lines.slice(1, 31)) summary.push("     " + d);
    if (lines.length > 31) summary.push(`     ... ${lines.length - 31} more in ${shown(join(OUT, name + ".txt"))}`);
  }
  writeFileSync(join(OUT, "summary.txt"), summary.join("\n") + "\n");
  console.log(summary.join("\n"));
  console.log(`${failed ? "FAIL" : "ok  "} ${targets.length} targets, ${failed} with faults; images in ${shown(OUT)}`);
  process.exit(failed ? 1 : 0);
}

// --- No Editor on the project: Unity in batch mode. ----------------------------------------------------------------
if (opt.list) die(2, "--list needs an Editor open on the project");
const exe = findEditor();
if (!exe) die(2, "no Editor has the project open and Unity.exe for its version was not found (set UNITY_EDITOR)");
const log = join(OUT, "unity.log");
const argv = ["-batchmode", "-projectPath", ROOT, "-logFile", log, "-executeMethod", `${CHECK}.Batch`, "-uiSize", `${W}x${H}`, "-uiOut", OUT];
if (opt.all || opt.list) argv.push("-uiCheckAll"); else argv.push("-uiCheck", opt.targets.join("|"));
if (opt.show) argv.push("-uiShow", opt.show);
if (opt.hide) argv.push("-uiHide", opt.hide);
console.log(`batch: ${shown(exe)} (no Editor has the project open; the project opens first)`);
const r = spawnSync(exe, argv, { encoding: "utf8", timeout: 30 * 60 * 1000, windowsHide: true });
const sumFile = join(OUT, "summary.txt");
if (!existsSync(sumFile)) {
  const tail = existsSync(log) ? readFileSync(log, "utf8").split(/\r?\n/).filter(l => /error|exception|another unity instance/i.test(l)).slice(-8) : [];
  die(1, `batch run gave no summary (exit ${r.status}); log ${shown(log)}${tail.length ? "\n  " + tail.join("\n  ") : ""}`);
}
const lines = readFileSync(sumFile, "utf8").trimEnd().split(/\r?\n/);
console.log(lines.map(l => l.replace(OUT.replace(/\\/g, "/"), shown(OUT))).join("\n"));
const failed = lines.filter(l => l.startsWith("FAIL")).length;
console.log(`${failed ? "FAIL" : "ok  "} ${lines.filter(l => /^(ok|FAIL|skip)/.test(l)).length} targets, ${failed} with faults; images in ${shown(OUT)}`);
process.exit(r.status === 0 && !failed ? 0 : 1);
