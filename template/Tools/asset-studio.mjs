#!/usr/bin/env node
// Client for Codex Asset Studio (https://github.com/voilenmang12/codex-asset-studio), API v2 (tested with 2.0.0).
// ASSET_STUDIO_API sets its URL, ASSET_STUDIO_DIR its repo folder (only used in error hints);
// without them, assetStudioApi and assetStudioDir in the workspace's local/studio.config.json.
// Submit jobs and read the worker's PNG path. `pull` is an optional local copy into Assets/Art/ (pixel)
// or Assets/ArtRaster/ (raster). Guide: Assets/Integration/AssetStudio.md.
//
//   node Tools/asset-studio.mjs caps
//   node Tools/asset-studio.mjs init
//   node Tools/asset-studio.mjs submit --name Items/iron_sword --type item --view "front view" --asset "Common iron sword, grip at the bottom, tip pointing straight up" [--rarity common] [--size-hint 32] [--margin 10]
//     Pixel sprites have no fixed size: the PNG takes the pixel grid detected in the F1 plus --margin percent per side.
//   node Tools/asset-studio.mjs submit --name UI/Panels/panel_modal --type ui_9_slice --size 64 --border 16 --colors 8 --view "flat front view" --asset "..."   (UI: Assets/Integration/UIPrompting.md)
//   node Tools/asset-studio.mjs submit --pipeline raster --name Backgrounds/bg_menu --width 1600 --height 900 --background opaque --view "wide front view" --asset "..."
//   Any submit: [--ref <job-id | path/to/file.png> | --no-ref] [--style "..."]. --pipeline defaults to "pipeline" in the config.
//   [--prompt-provider auto|codex|agy]: who drafts the image prompt (default: the project's defaults.prompt_provider).
//   node Tools/asset-studio.mjs status
//   node Tools/asset-studio.mjs pull <job-id>... | --all [--force]
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG_PATH = join(ROOT, "design/art/asset-studio-project.json");
// Names before template v2.04, when this client was Tools/pixel-asset.mjs.
const OLD_CONFIG_PATH = join(ROOT, "design/art/pixel-asset-project.json");
const LEDGER_PATH = join(ROOT, "design/asset-ledger.csv");
function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

// The studio config is local/studio.config.json in the nearest parent folder that has one (the workspace root for a
// game, two levels up for local/project/).
function studioConfig() {
  let path = null;
  for (let dir = resolve(ROOT, ".."); ; dir = dirname(dir)) {
    if (existsSync(join(dir, "local", "studio.config.json"))) { path = join(dir, "local", "studio.config.json"); break; }
    if (dirname(dir) === dir) break;
  }
  if (!path) return {};
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    console.error(`ERROR: ${path} is not valid JSON (${error.message})`);
    process.exit(1);
  }
}
const STUDIO = studioConfig();
for (const [old, now] of [["pixelAssetApi", "assetStudioApi"], ["pixelAssetConnectorDir", "assetStudioDir"]]) {
  if (old in STUDIO) fail(`local/studio.config.json: rename "${old}" to "${now}" (template v2.04).`);
}
for (const [old, now] of [["PIXEL_ASSET_API", "ASSET_STUDIO_API"], ["PIXEL_ASSET_CONNECTOR_DIR", "ASSET_STUDIO_DIR"]]) {
  if (process.env[old]) fail(`Environment variable ${old} is now ${now} (template v2.04).`);
}
if (existsSync(OLD_CONFIG_PATH)) fail(`Rename ${OLD_CONFIG_PATH} to ${CONFIG_PATH} (template v2.04: git mv).`);
const API = process.env.ASSET_STUDIO_API || STUDIO.assetStudioApi || "http://127.0.0.1:3941";
const STUDIO_DIR = process.env.ASSET_STUDIO_DIR || STUDIO.assetStudioDir || "<codex-asset-studio>";
const API_MAJOR = "2";
// Unity import roots: PixelArtImporter owns Assets/Art/, RasterArtImporter owns Assets/ArtRaster/.
const ART_ROOTS = { pixel: "Assets/Art", raster: "Assets/ArtRaster" };

async function api(method, path, body) {
  let response;
  try {
    response = await fetch(API + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(process.env.ASSET_API_TOKEN ? { Authorization: `Bearer ${process.env.ASSET_API_TOKEN}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  } catch (error) {
    fail(`Asset Studio not reachable at ${API} (${error.message}). Start it: cd "${STUDIO_DIR}" && node asset-connector/server.mjs --worker`);
  }
  const data = await response.json();
  if (!response.ok) fail(`${method} ${path}: ${data.error ?? response.status}`);
  return data;
}

// A job's PNG: the worker's file when this machine can read it, else the artifact download (needed with project
// tokens, which hide worker paths).
async function jobPng(job) {
  if (job.export_path && existsSync(job.export_path)) return readFileSync(job.export_path);
  const url = job.artifacts?.png;
  if (!url) throw new Error(`PNG not found: ${job.export_path ?? "no export_path and no artifacts.png"}`);
  const response = await fetch(new URL(url, API), {
    headers: process.env.ASSET_API_TOKEN ? { Authorization: `Bearer ${process.env.ASSET_API_TOKEN}` } : {},
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`GET ${url}: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

const PROMPT_PROVIDERS = ["auto", "codex", "agy"];

function readConfig() {
  return JSON.parse(readFileSync(CONFIG_PATH, "utf8"));
}

function requireProjectId(config) {
  if (!config.project_id) fail(`No project_id in ${CONFIG_PATH}. Run: node Tools/asset-studio.mjs init`);
  return config.project_id;
}

async function init() {
  const config = readConfig();
  if (config.project_id) fail(`Already registered as ${config.project_id}. To change the prompt, use PATCH /v1/projects/{id}/master-prompt.`);
  for (const key of ["name", "master_prompt"]) {
    if (typeof config[key] !== "string" || !config[key].trim() || config[key].includes("TODO")) {
      fail(`Fill "${key}" in ${CONFIG_PATH} first (from the game's art bible).`);
    }
  }
  const project = await api("POST", "/v1/projects", {
    name: config.name,
    description: config.description ?? "",
    master_prompt: config.master_prompt,
    defaults: config.defaults,
  });
  config.project_id = project.id;
  writeFileSync(CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`);
  console.log(`Project ${project.id}: ${project.name}`);
}

async function caps() {
  const data = await api("GET", "/v1/capabilities");
  console.log(JSON.stringify(data, null, 2));
  if (!String(data.api_version).startsWith(`${API_MAJOR}.`)) fail(`Asset Studio API ${data.api_version} is not ${API_MAJOR}.x; update this client.`);
}

function readReference(values) {
  if (values["no-ref"]) return null;
  if (!values.ref) return undefined; // inherit the project default reference, if any
  if (/^[0-9a-f-]{36}$/i.test(values.ref)) return { job_id: values.ref };
  const file = resolve(ROOT, values.ref);
  if (!existsSync(file)) fail(`--ref is neither a job ID nor a file: ${values.ref}`);
  const png = readFileSync(file);
  try { pngSize(png); } catch { fail(`--ref must be a PNG: ${values.ref}`); }
  return { png_base64: png.toString("base64") };
}

async function submit(values) {
  const config = readConfig();
  const projectId = requireProjectId(config);
  const pipeline = values.pipeline ?? config.pipeline ?? "pixel";
  if (!(pipeline in ART_ROOTS)) fail(`--pipeline must be pixel or raster: ${pipeline}`);
  const raster = pipeline === "raster";
  if (raster && values.colors) fail("--colors is for the pixel pipeline only.");
  if (!raster && (values.width || values.height || values.background)) fail("--width, --height and --background are for the raster pipeline.");
  // Asset Studio takes camera angle and orientation from the brief and has no default for them.
  if (!values.name || !values.asset || !values.view) fail("submit needs --name, --view (camera angle) and --asset (with facing or orientation).");
  const nineSlice = values.type === "ui_9_slice";
  const pixelSprite = !raster && !nineSlice;
  // API 2.0: a pixel sprite takes the pixel grid detected in the F1; --size-hint only guides the prompt.
  if (pixelSprite && values.size) fail("Pixel sprites have no fixed size in API 2.0: drop --size (use --size-hint N to aim the prompt at an N-pixel grid).");
  if (!pixelSprite && (values["size-hint"] || values.margin)) fail("--size-hint and --margin are for pixel sprites only.");
  if (values.size && !nineSlice) fail("--size is for ui_9_slice jobs; raster jobs use --width/--height.");
  if (values.size && (values.width || values.height)) fail("Use --size or --width/--height, not both.");
  if (!/^[a-z0-9_]+(\/[a-z0-9_]+)*$/i.test(values.name)) fail(`--name must look like Items/iron_sword: ${values.name}`);
  const width = Number(values.width ?? values.size ?? NaN);
  const height = Number(values.height ?? values.width ?? values.size ?? NaN);
  const request = {
    pipeline,
    asset: values.asset,
    ...(values.type ? { asset_type: values.type } : {}),
    view: values.view,
    output_name: values.name.replaceAll("/", "__"),
    asset_path: `${ART_ROOTS[pipeline]}/${values.name}.png`,
    ...(values.style ? { style: values.style } : {}),
    ...(values.background ? { background: values.background } : {}),
    ...(values.rarity ? { rarity: values.rarity } : {}),
    ...(Number.isFinite(width) ? { width, height } : {}),
    ...(values["size-hint"] ? { size_hint: Number(values["size-hint"]) } : {}),
    ...(values.margin ? { margin_percent: Number(values.margin) } : {}),
    ...(values.colors ? { color_groups: Number(values.colors) } : {}),
    ...(values.border ? { slice_border: Number(values.border) } : {}),
  };
  if (values["prompt-provider"]) {
    if (!PROMPT_PROVIDERS.includes(values["prompt-provider"])) fail(`--prompt-provider must be ${PROMPT_PROVIDERS.join(", ")}`);
    request.prompt_provider = values["prompt-provider"];
  }
  const reference = readReference(values);
  const route = values.type === "ui_9_slice" ? "ui-9-slice" : "jobs";
  const job = await api("POST", `/v1/projects/${projectId}/${route}`, { request, ...(reference !== undefined ? { reference } : {}) });
  console.log(`Queued ${job.id} (${pipeline} ${jobSize(job)}, rules ${job.rules_version ?? "?"}) -> ${request.asset_path}`);
  console.log(`GET ${API}/v1/jobs/${job.id}. When status is done, pull it: node Tools/asset-studio.mjs pull ${job.id}`);
}

// The job's size: the PNG's real size once done (export_size), else the requested grid, else "detected" for a
// pixel sprite still in the queue.
function jobSize(job) {
  const size = job.export_size ?? (job.request.width !== undefined ? job.request : null);
  return size ? `${size.width}x${size.height}` : "detected";
}

function ledgerText() {
  return existsSync(LEDGER_PATH) ? readFileSync(LEDGER_PATH, "utf8") : "";
}

async function status() {
  const projectId = requireProjectId(readConfig());
  const jobs = await api("GET", `/v1/jobs?project_id=${projectId}&limit=100`);
  const ledger = ledgerText();
  for (const job of jobs) {
    const pulled = ledger.includes(job.id) ? "pulled" : "-";
    console.log(`${job.id}  ${job.status.padEnd(10)}  ${pulled.padEnd(6)}  ${(job.request.pipeline ?? "pixel").padEnd(6)}  ${jobSize(job).padEnd(9)}  ${(job.prompt_provider_used ?? job.prompt_model ?? "-").padEnd(16)}  ${job.export_path ?? assetPathFor(job.request) ?? "-"}${job.error ? `  ${job.error}` : ""}`);
  }
  if (!jobs.length) console.log("No jobs.");
}

function assetPathFor(request) {
  const legacy = typeof request.art_source_path === "string"
    ? /^ArtSource\/([a-z0-9_]+(?:\/[a-z0-9_]+)*)\.pxo$/i.exec(request.art_source_path)
    : null;
  return request.asset_path ?? (legacy ? `Assets/Art/${legacy[1]}.png` : null);
}

function csvField(value) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function pngSize(png) {
  if (png.length < 33 || png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
      png.readUInt32BE(8) !== 13 || png.toString("ascii", 12, 16) !== "IHDR") {
    throw new Error("Asset Studio export is not a valid PNG");
  }
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

async function pullJob(job, config, force) {
  if (job.status !== "done") throw new Error(`job is ${job.status}, not done`);
  const assetPath = assetPathFor(job.request);
  const root = ART_ROOTS[job.request.pipeline ?? "pixel"];
  if (typeof assetPath !== "string" || !root || !assetPath.startsWith(`${root}/`) ||
      !/^Assets\/Art(?:Raster)?\/[A-Za-z0-9_]+(?:\/[A-Za-z0-9_]+)*\.png$/.test(assetPath)) {
    throw new Error(`bad PNG destination: ${assetPath}`);
  }
  const ledger = ledgerText();
  const target = join(ROOT, assetPath);
  const alreadyPulled = ledger.includes(job.id);
  const targetExists = existsSync(target);
  if (alreadyPulled && targetExists && !force) return "up to date (already in the ledger)";
  const incoming = await jobPng(job);
  const [width, height] = pngSize(incoming);
  const expected = job.export_size ?? (job.request.width !== undefined ? job.request : null);
  if (expected && (width !== expected.width || height !== expected.height)) throw new Error(`${assetPath} is ${width}x${height}, the job says ${expected.width}x${expected.height}`);
  const sameContent = targetExists && readFileSync(target).equals(incoming);
  if (targetExists && !sameContent && !force) throw new Error(`${assetPath} already exists with other content; use --force to replace it`);
  if (!sameContent) {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, incoming, { flag: force ? "w" : "wx" });
  }

  if (!alreadyPulled) {
    const exporter = job.pixelorama_project_path ? "Pixelorama" : "Pillow";
    const raster = job.request.pipeline === "raster";
    const row = [
      assetPath, "ai-tool", `asset-studio job ${job.id}`, config.ai_license,
      raster ? `${config.ai_plan}; Pillow` : `${config.ai_plan}; Pixel Art Fixer (MIT); ${exporter}`,
      "Asset Studio worker", new Date().toISOString().slice(0, 10),
      raster ? "Resized with Pillow (Lanczos), raster pipeline" : `Grid recovered with Pixel Art Fixer, colors grouped, exported with ${exporter}`,
      `F1: ${job.image_path ?? "(worker path hidden)"}; prompt ${job.prompt_provider_used ?? job.prompt_model ?? "?"}; rules ${job.rules_version ?? "?"}`,
    ];
    appendFileSync(LEDGER_PATH, `${row.map(csvField).join(",")}\n`);
  }
  return `${assetPath} (${width}x${height})`;
}

async function pull(ids, values) {
  const config = readConfig();
  for (const key of ["ai_plan", "ai_license"]) {
    if (!config[key]) fail(`Fill "${key}" in ${CONFIG_PATH} first: every asset needs its license recorded in the ledger.`);
  }
  let jobs;
  if (values.all) {
    if (ids.length) fail("Use either job IDs or --all.");
    const all = await api("GET", `/v1/jobs?project_id=${requireProjectId(config)}&status=done&limit=100`);
    jobs = all.filter((job) => values.force || !ledgerText().includes(job.id));
  } else {
    if (!ids.length) fail("pull needs job IDs or --all.");
    jobs = [];
    for (const id of ids) jobs.push(await api("GET", `/v1/jobs/${encodeURIComponent(id)}`));
  }
  let failed = 0;
  for (const job of jobs) {
    try {
      console.log(`OK    ${job.id}: ${await pullJob(job, config, Boolean(values.force))}`);
    } catch (error) {
      console.error(`FAIL  ${job.id}: ${error.message}`);
      failed += 1;
    }
  }
  console.log(`Pulled ${jobs.length - failed} of ${jobs.length}.`);
  if (failed) process.exit(1);
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: "string" }, asset: { type: "string" }, type: { type: "string" }, view: { type: "string" },
    rarity: { type: "string" }, size: { type: "string" }, "size-hint": { type: "string" }, margin: { type: "string" }, colors: { type: "string" }, border: { type: "string" }, all: { type: "boolean" }, force: { type: "boolean" },
    pipeline: { type: "string" }, width: { type: "string" }, height: { type: "string" }, background: { type: "string" },
    style: { type: "string" }, ref: { type: "string" }, "no-ref": { type: "boolean" },
    "prompt-provider": { type: "string" },
  },
});
const [command, ...rest] = positionals;
switch (command) {
  case "caps": await caps(); break;
  case "init": await init(); break;
  case "submit": await submit(values); break;
  case "status": await status(); break;
  case "pull": await pull(rest, values); break;
  default: fail("Commands: caps, init, submit, status, pull. See the top of Tools/asset-studio.mjs.");
}
