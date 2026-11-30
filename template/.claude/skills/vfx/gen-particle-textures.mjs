#!/usr/bin/env node
// Procedural particle textures for the vfx skill: white RGB, shape in alpha, so a Particle System tints them with
// Start Color and Color over Lifetime. No dependencies (PNG written with node:zlib). Free: no Asset Studio quota.
//
//   node .claude/skills/vfx/gen-particle-textures.mjs [--out <dir>] [--size 128] [--pixel] [--only soft,ring]
//
//   --out    folder (default Assets/ArtRaster/Vfx/Textures, or Assets/Art/Vfx/Textures with --pixel)
//   --size   square size in px (default 128; 16 with --pixel)
//   --pixel  hard edges, no anti-aliasing, for pixel-art games (point filter through PixelArtImporter)
//   --only   comma list of shapes; default: all
//   --seed   noise seed for "smoke" (default 7)
//
// Shapes: soft (gaussian dot), glow (hot core + wide falloff), circle (hard disc), ring, spark (streak along +X,
// use Stretched Billboard), star4 (four-point twinkle), smoke (noisy puff), square.
// Every file written gets a ledger row from the caller: source_type self, tool "gen-particle-textures.mjs".

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { deflateSync } from "node:zlib";

const { values } = parseArgs({
  options: {
    out: { type: "string" }, size: { type: "string" }, pixel: { type: "boolean" },
    only: { type: "string" }, seed: { type: "string" },
  },
});
const pixel = Boolean(values.pixel);
const size = Number(values.size ?? (pixel ? 16 : 128));
if (!Number.isInteger(size) || size < 4 || size > 1024) {
  console.error("ERROR: --size must be an integer from 4 to 1024.");
  process.exit(1);
}
const out = values.out ?? (pixel ? "Assets/Art/Vfx/Textures" : "Assets/ArtRaster/Vfx/Textures");
const seed = Number(values.seed ?? 7);

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (e0, e1, x) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };

// Value noise for smoke.
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y) => 0.55 * noise(x, y) + 0.3 * noise(x * 2.1, y * 2.1) + 0.15 * noise(x * 4.3, y * 4.3);

// Each shape maps centred coordinates (x, y in -1..1, r = radius) to alpha 0..1.
const shapes = {
  soft: (x, y, r) => Math.exp(-r * r * 4.5) * smooth(1, 0.85, r),
  glow: (x, y, r) => clamp01(Math.exp(-r * r * 30) + 0.55 * Math.exp(-r * r * 4)) * smooth(1, 0.8, r),
  circle: (x, y, r) => (pixel ? (r <= 0.9 ? 1 : 0) : smooth(0.92, 0.86, r)),
  ring: (x, y, r) => (pixel ? (r <= 0.9 && r >= 0.65 ? 1 : 0) : Math.exp(-((r - 0.75) ** 2) * 220)),
  spark: (x, y) => {
    const along = 1 - Math.abs(x);
    const across = Math.exp(-(y * y) * (pixel ? 40 : 90));
    return pixel ? (Math.abs(y) < 0.2 && Math.abs(x) < 0.9 ? 1 : 0) : clamp01(along * 1.3) * across;
  },
  star4: (x, y, r) => {
    if (pixel) return (Math.abs(x) < 0.15 && Math.abs(y) < 0.85) || (Math.abs(y) < 0.15 && Math.abs(x) < 0.85) || r < 0.3 ? 1 : 0;
    const arms = Math.exp(-Math.abs(x * y) * 60) * smooth(1, 0.2, r);
    return clamp01(arms + Math.exp(-r * r * 25));
  },
  smoke: (x, y, r) => {
    const n = fbm(x * 2.5 + 10, y * 2.5 + 10);
    const a = smooth(1, 0.35, r + (n - 0.5) * 0.6) * (0.55 + 0.45 * n) * smooth(1, 0.9, r);
    return pixel ? (a > 0.45 ? 1 : 0) : a;
  },
  square: (x, y) => (Math.max(Math.abs(x), Math.abs(y)) <= 0.85 ? 1 : 0),
};

const names = values.only ? values.only.split(",").map((s) => s.trim()) : Object.keys(shapes);
for (const name of names) if (!shapes[name]) {
  console.error(`ERROR: unknown shape "${name}". Shapes: ${Object.keys(shapes).join(", ")}`);
  process.exit(1);
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (const byte of buf) {
    c = (crc ^ byte) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(alpha) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x++) {
      const o = row + 1 + x * 4;
      raw[o] = raw[o + 1] = raw[o + 2] = 255;
      raw[o + 3] = alpha[y * size + x];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync(out, { recursive: true });
const ss = pixel ? 1 : 3; // supersampling per axis for smooth edges
for (const name of names) {
  const alpha = new Uint8Array(size * size);
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    let sum = 0;
    for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
      const x = ((px + (sx + 0.5) / ss) / size) * 2 - 1;
      const y = ((py + (sy + 0.5) / ss) / size) * 2 - 1;
      sum += shapes[name](x, y, Math.hypot(x, y));
    }
    alpha[py * size + px] = Math.round(clamp01(sum / (ss * ss)) * 255);
  }
  const file = join(out, `vfx_${name}${pixel ? "_px" : ""}.png`);
  writeFileSync(file, png(alpha));
  console.log(`OK    ${file} (${size}x${size})`);
}
