#!/usr/bin/env node
// pixel-sprites: turns pixel art written as text into a PNG atlas, atlas JSON, per-sprite strips,
// a labelled preview and an optional embeddable JS loader. No dependencies beyond Node 18+.
//
//   node sprites.mjs build <spec.json> [--out DIR] [--js] [--preview-scale N]
//   node sprites.mjs check <spec.json>
//   node sprites.mjs import <image.png> [--grid WxH] [--spacing N] [--margin N]
//                          [--palette auto|forge|...] [--max-colors N] [--name NAME] [--out spec.json]
//   node sprites.mjs palette [name]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PALETTES } from './palettes.mjs';
import { blit, checker, createImage, decodePng, drawText, encodePng, fillRect, parseColor, textWidth, toHex } from './raster.mjs';

export class SpecError extends Error {}

const MIRRORS = new Set(['x', 'x-center', 'y', 'y-center']);
const MAX_SIDE = 4096;

// ---------------------------------------------------------------------------------------------
// Palette

/** Resolves a palette spec to a Map of key → [r,g,b,a] (null = transparent). */
export function resolvePalette(spec) {
  let src;
  if (spec === undefined) src = PALETTES.forge;
  else if (typeof spec === 'string') {
    src = PALETTES[spec];
    if (!src) throw new SpecError(`unknown palette "${spec}" (built-in: ${Object.keys(PALETTES).join(', ')})`);
  } else if (spec && typeof spec === 'object' && !Array.isArray(spec)) {
    let base = { '.': null };
    if (spec.extends !== undefined) {
      base = PALETTES[spec.extends];
      if (!base) throw new SpecError(`palette.extends: unknown palette "${spec.extends}"`);
    }
    src = { ...base };
    for (const [k, v] of Object.entries(spec)) if (k !== 'extends') src[k] = v;
  } else throw new SpecError('palette must be a palette name or an object of key → colour');

  const map = new Map();
  for (const [k, v] of Object.entries(src)) {
    if ([...k].length !== 1) throw new SpecError(`palette key "${k}" must be a single character`);
    if (v === null || v === 'transparent') map.set(k, null);
    else {
      try { map.set(k, parseColor(v)); } catch (e) { throw new SpecError(`palette key "${k}": ${e.message}`); }
    }
  }
  if (!map.has('.')) map.set('.', null);
  return map;
}

// ---------------------------------------------------------------------------------------------
// Frames are arrays of equal-length strings, one character per pixel.

function validateRows(rows, where, palette) {
  if (!Array.isArray(rows) || rows.length === 0 || rows.some((r) => typeof r !== 'string')) {
    throw new SpecError(`${where}: a frame is a non-empty array of strings, or {"ref": index, ...}`);
  }
  const w = [...rows[0]].length;
  if (w === 0) throw new SpecError(`${where}: empty row`);
  rows.forEach((row, y) => {
    const chars = [...row];
    if (chars.length !== w) throw new SpecError(`${where} row ${y + 1}: ${chars.length} pixels, expected ${w} like row 1`);
    chars.forEach((ch, x) => {
      if (!palette.has(ch)) {
        throw new SpecError(`${where} row ${y + 1} col ${x + 1}: unknown colour key "${ch}" (palette: ${[...palette.keys()].join(' ')})`);
      }
    });
  });
  return rows.map((r) => [...r]);
}

function applyMirror(grid, mode) {
  switch (mode) {
    case 'x': return grid.map((r) => [...r, ...[...r].reverse()]);
    case 'x-center': return grid.map((r) => [...r, ...r.slice(0, -1).reverse()]);
    case 'y': return [...grid, ...[...grid].reverse()].map((r) => [...r]);
    case 'y-center': return [...grid, ...grid.slice(0, -1).reverse()].map((r) => [...r]);
    default: return grid;
  }
}

function transform(grid, op, where, warnings) {
  const h = grid.length, w = grid[0].length;
  let out = grid.map((r) => [...r]);
  if (op.flipX) out = out.map((r) => r.reverse());
  if (op.flipY) out.reverse();
  if (op.shift !== undefined) {
    if (!Array.isArray(op.shift) || op.shift.length !== 2 || !op.shift.every(Number.isInteger)) {
      throw new SpecError(`${where}: shift must be [dx, dy] integers`);
    }
    const [dx, dy] = op.shift;
    const shifted = Array.from({ length: h }, () => new Array(w).fill('.'));
    let lost = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (out[y][x] === '.') continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) lost++;
        else shifted[ny][nx] = out[y][x];
      }
    }
    if (lost) warnings.push(`${where}: shift [${dx}, ${dy}] pushed ${lost} pixel(s) out of the frame`);
    out = shifted;
  }
  if (op.replace !== undefined) out = recolor(out, op.replace, where);
  return out;
}

function recolor(grid, map, where) {
  if (!map || typeof map !== 'object') throw new SpecError(`${where}: replace must be an object of key → key`);
  return grid.map((r) => r.map((ch) => (Object.hasOwn(map, ch) ? map[ch] : ch)));
}

function addOutline(grid, key, mode) {
  const h = grid.length + 2, w = grid[0].length + 2;
  const out = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => grid[y - 1]?.[x - 1] ?? '.'));
  const opaque = (x, y) => x >= 0 && y >= 0 && x < w && y < h && out[y][x] !== '.' && out[y][x] !== '\0';
  const marks = [];
  const n8 = mode === '8';
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (out[y][x] !== '.') continue;
      let hit = opaque(x - 1, y) || opaque(x + 1, y) || opaque(x, y - 1) || opaque(x, y + 1);
      if (!hit && n8) hit = opaque(x - 1, y - 1) || opaque(x + 1, y - 1) || opaque(x - 1, y + 1) || opaque(x + 1, y + 1);
      if (hit) marks.push([x, y]);
    }
  }
  for (const [x, y] of marks) out[y][x] = key;
  return out;
}

function normalizeAnimations(anims, count, fps, where) {
  const out = {};
  if (anims === undefined) {
    out.default = { frames: Array.from({ length: count }, (_, i) => i), fps, loop: true };
    return out;
  }
  if (!anims || typeof anims !== 'object' || Array.isArray(anims)) throw new SpecError(`${where}.animations must be an object`);
  for (const [name, a] of Object.entries(anims)) {
    const def = Array.isArray(a) ? { frames: a } : a;
    if (!def || !Array.isArray(def.frames) || def.frames.length === 0) {
      throw new SpecError(`${where}.animations.${name}: expected [frame indices] or {"frames": [...], "fps": n, "loop": bool}`);
    }
    for (const f of def.frames) {
      if (!Number.isInteger(f) || f < 0 || f >= count) {
        throw new SpecError(`${where}.animations.${name}: frame ${f} does not exist (the sprite has ${count} frame(s), 0 to ${count - 1})`);
      }
    }
    const afps = def.fps ?? fps;
    if (!(afps > 0)) throw new SpecError(`${where}.animations.${name}: fps must be > 0`);
    out[name] = { frames: def.frames, fps: afps, loop: def.loop ?? true };
  }
  return out;
}

/** Validates a spec and expands it into final sprites (frames as character grids). */
export function buildSprites(spec) {
  if (!spec || typeof spec !== 'object') throw new SpecError('the spec must be a JSON object');
  const palette = resolvePalette(spec.palette);
  const warnings = [];
  if (!spec.sprites || typeof spec.sprites !== 'object' || Object.keys(spec.sprites).length === 0) {
    throw new SpecError('the spec needs a non-empty "sprites" object');
  }
  const sprites = [];
  const names = new Set();
  const addSprite = (s) => {
    if (names.has(s.name)) throw new SpecError(`duplicate sprite name "${s.name}"`);
    names.add(s.name);
    sprites.push(s);
  };

  for (const [name, def] of Object.entries(spec.sprites)) {
    const where = `sprites.${name}`;
    if (!/^[A-Za-z0-9_-]+$/.test(name)) throw new SpecError(`${where}: names may only use letters, digits, _ and -`);
    if (!def || !Array.isArray(def.frames) || def.frames.length === 0) throw new SpecError(`${where}: needs a non-empty "frames" array`);
    const mirrors = def.mirror === undefined ? [] : String(def.mirror).split(',').map((m) => m.trim());
    for (const m of mirrors) if (!MIRRORS.has(m)) throw new SpecError(`${where}.mirror: "${m}" is not one of ${[...MIRRORS].join(', ')}`);

    const frames = [];
    def.frames.forEach((f, i) => {
      const fw = `${where} frame ${i}`;
      if (Array.isArray(f)) {
        let grid = validateRows(f, fw, palette);
        for (const m of mirrors) grid = applyMirror(grid, m);
        frames.push(grid);
      } else if (f && typeof f === 'object' && 'ref' in f) {
        if (!Number.isInteger(f.ref) || f.ref < 0 || f.ref >= i) throw new SpecError(`${fw}: ref must point to an earlier frame (0 to ${i - 1})`);
        frames.push(transform(frames[f.ref], f, fw, warnings));
      } else throw new SpecError(`${fw}: a frame is an array of strings, or {"ref": index, "shift": [dx, dy], "flipX": true, "replace": {...}}`);
    });
    const h = frames[0].length, w = frames[0][0].length;
    frames.forEach((g, i) => {
      if (g.length !== h || g[0].length !== w) {
        throw new SpecError(`${where} frame ${i}: ${g[0].length}×${g.length}, but frame 0 is ${w}×${h}; all frames of a sprite share one size`);
      }
      for (const row of g) for (const ch of row) if (!palette.has(ch)) throw new SpecError(`${where} frame ${i}: replace produced unknown key "${ch}"`);
    });

    let final = frames;
    let pad = 0;
    if (def.outline !== undefined && def.outline !== null && def.outline !== false) {
      if (!palette.has(def.outline) || palette.get(def.outline) === null) {
        throw new SpecError(`${where}.outline: "${def.outline}" is not an opaque palette key`);
      }
      const mode = String(def.outlineMode ?? '4');
      if (mode !== '4' && mode !== '8') throw new SpecError(`${where}.outlineMode must be "4" or "8"`);
      final = frames.map((g) => addOutline(g, def.outline, mode));
      pad = 1;
    }
    const fw = final[0][0].length, fh = final.length ? final[0].length : 0;
    let origin = [Math.floor(fw / 2), fh];
    if (def.origin !== undefined) {
      if (!Array.isArray(def.origin) || def.origin.length !== 2 || !def.origin.every(Number.isFinite)) {
        throw new SpecError(`${where}.origin must be [x, y]`);
      }
      origin = [def.origin[0] + pad, def.origin[1] + pad];
    }
    const fps = def.fps ?? 8;
    const animations = normalizeAnimations(def.animations, final.length, fps, where);

    for (let i = 1; i < final.length; i++) {
      if (final[i].every((r, y) => r.join('') === final[i - 1][y].join(''))) warnings.push(`${where}: frame ${i} is identical to frame ${i - 1}`);
    }
    if (final.every((g) => g.every((r) => r.every((ch) => palette.get(ch) === null)))) warnings.push(`${where}: every pixel is transparent`);

    addSprite({ name, width: fw, height: fh, frames: final, origin, fps, animations });

    if (def.variants !== undefined) {
      if (!def.variants || typeof def.variants !== 'object') throw new SpecError(`${where}.variants must be an object of name → {key: key}`);
      for (const [vname, map] of Object.entries(def.variants)) {
        if (!/^[A-Za-z0-9_-]+$/.test(vname)) throw new SpecError(`${where}.variants: bad name "${vname}"`);
        for (const [from, to] of Object.entries(map ?? {})) {
          if (!palette.has(from) || !palette.has(to)) throw new SpecError(`${where}.variants.${vname}: "${from}" → "${to}" uses a key missing from the palette`);
        }
        addSprite({ name: vname, width: fw, height: fh, frames: final.map((g) => recolor(g, map, where)), origin, fps, animations, variantOf: name });
      }
    }
  }

  const used = new Set();
  for (const s of sprites) for (const g of s.frames) for (const r of g) for (const ch of r) used.add(ch);
  return { palette, sprites, warnings, used };
}

export function gridToImage(grid, palette) {
  const h = grid.length, w = grid[0].length;
  const img = createImage(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = palette.get(grid[y][x]);
      if (c) img.data.set(c, (y * w + x) * 4);
    }
  }
  return img;
}

function scaleImage(img, s) {
  if (s === 1) return img;
  const out = createImage(img.width * s, img.height * s);
  blit(out, img, 0, 0, s);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Atlas

/** Shelf-packs every frame; returns atlas image (at `scale`) and frame rectangles in atlas pixels. */
export function packAtlas(built, { scale = 1, padding = 1 } = {}) {
  const items = [];
  for (const s of built.sprites) s.frames.forEach((g, i) => items.push({ sprite: s, index: i, img: gridToImage(g, built.palette) }));
  const order = [...built.sprites].sort((a, b) => b.height - a.height);
  const sorted = order.flatMap((s) => items.filter((it) => it.sprite === s));
  const maxW = Math.max(...items.map((it) => it.img.width));
  const area = items.reduce((sum, it) => sum + (it.img.width + padding) * (it.img.height + padding), 0);
  const targetW = Math.max(maxW + 2 * padding, Math.ceil(Math.sqrt(area) * 1.25));
  let x = padding, y = padding, shelf = 0;
  for (const it of sorted) {
    if (x + it.img.width + padding > targetW && x > padding) { x = padding; y += shelf + padding; shelf = 0; }
    it.x = x; it.y = y;
    x += it.img.width + padding;
    shelf = Math.max(shelf, it.img.height);
  }
  const width = targetW, height = y + shelf + padding;
  if (width * scale > MAX_SIDE || height * scale > MAX_SIDE) {
    throw new SpecError(`atlas would be ${width * scale}×${height * scale}, above ${MAX_SIDE}px; lower the scale or split the spec`);
  }
  const atlas = createImage(width * scale, height * scale);
  for (const it of items) blit(atlas, it.img, it.x * scale, it.y * scale, scale);
  const rects = new Map();
  for (const s of built.sprites) rects.set(s.name, []);
  for (const it of items) rects.get(it.sprite.name)[it.index] = [it.x * scale, it.y * scale, it.img.width * scale, it.img.height * scale];
  return { atlas, rects, scale };
}

/** TexturePacker-style "JSON hash", readable by Phaser (load.atlas) and PixiJS (Spritesheet). */
export function atlasJson(built, packed, imageName = 'atlas.png') {
  const frames = {};
  const animations = {};
  const sprites = {};
  for (const s of built.sprites) {
    const rects = packed.rects.get(s.name);
    rects.forEach(([x, y, w, h], i) => {
      frames[`${s.name}_${i}`] = {
        frame: { x, y, w, h },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w, h },
        sourceSize: { w, h },
        pivot: { x: s.origin[0] / s.width, y: s.origin[1] / s.height },
      };
    });
    sprites[s.name] = { width: s.width, height: s.height, frames: rects.length, origin: s.origin, animations: s.animations };
    for (const [name, a] of Object.entries(s.animations)) {
      animations[name === 'default' ? s.name : `${s.name}_${name}`] = a.frames.map((f) => `${s.name}_${f}`);
    }
  }
  return {
    frames,
    animations,
    meta: {
      app: 'pixel-sprites',
      version: '1',
      image: imageName,
      format: 'RGBA8888',
      size: { w: packed.atlas.width, h: packed.atlas.height },
      scale: String(packed.scale),
      sprites,
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Preview: every sprite, frame by frame, enlarged and labelled, plus the palette in use.

const BG = [29, 28, 36, 255];
const INK = [236, 233, 226, 255];
const DIM = [140, 138, 152, 255];
const EDGE = [255, 210, 63, 255];
const CHECK_A = [196, 197, 206, 255];
const CHECK_B = [222, 223, 230, 255];

export function renderPreview(built, { scale } = {}) {
  const maxDim = Math.max(...built.sprites.map((s) => Math.max(s.width, s.height)));
  const P = scale ?? Math.max(2, Math.min(10, Math.floor(112 / maxDim)));
  const margin = 12, gap = 8, maxWidth = 1400;
  const T = 2; // label text scale

  // Layout pass.
  const rows = [];
  let y = margin;
  const swatchKeys = [...built.used].filter((k) => built.palette.get(k));
  const swatchH = swatchKeys.length ? 18 + 7 * T + gap : 0;
  y += swatchH;
  let width = 0;
  for (const s of built.sprites) {
    const cw = s.width * P, ch = s.height * P;
    const perRow = Math.max(1, Math.floor((maxWidth - 2 * margin + gap) / (cw + gap)));
    const lines = Math.ceil(s.frames.length / perRow);
    const labelH = 7 * T + 4;
    rows.push({ s, y, cw, ch, perRow });
    width = Math.max(width, margin * 2 + Math.min(perRow, s.frames.length) * (cw + gap) - gap);
    y += labelH + lines * (ch + 10) + gap;
  }
  const label = (s) => {
    const anims = Object.entries(s.animations).filter(([n]) => n !== 'default').map(([n, a]) => `${n} ${a.frames.join(',')}`);
    return `${s.name}  ${s.width}x${s.height}  ${s.frames.length}f${anims.length ? '  ' + anims.join('  ') : ''}`;
  };
  for (const r of rows) width = Math.max(width, margin * 2 + textWidth(label(r.s), T));
  width = Math.max(width, margin * 2 + swatchKeys.length * 30);
  const img = createImage(width, y + margin - gap, BG);

  // Palette swatches with their keys.
  if (swatchKeys.length) {
    drawText(img, 'PALETTE', margin, margin, T, DIM);
    swatchKeys.forEach((k, i) => {
      const x = margin + i * 30;
      fillRect(img, x, margin + 7 * T + 2, 16, 16, built.palette.get(k));
      fillRect(img, x, margin + 7 * T + 2 + 16, 16, 1, DIM);
      drawText(img, k, x + 19, margin + 7 * T + 7, T, INK);
    });
  }

  for (const r of rows) {
    drawText(img, label(r.s).toUpperCase(), margin, r.y, T, INK);
    const top = r.y + 7 * T + 4;
    r.s.frames.forEach((g, i) => {
      const col = i % r.perRow, line = Math.floor(i / r.perRow);
      const x = margin + col * (r.cw + gap);
      const fy = top + line * (r.ch + 10);
      checker(img, x, fy, r.cw, r.ch, Math.max(4, P * 2), CHECK_A, CHECK_B);
      blit(img, gridToImage(g, built.palette), x, fy, P);
      // Frame bounds and origin marker.
      fillRect(img, x - 1, fy - 1, r.cw + 2, 1, DIM);
      fillRect(img, x - 1, fy + r.ch, r.cw + 2, 1, DIM);
      fillRect(img, x - 1, fy, 1, r.ch, DIM);
      fillRect(img, x + r.cw, fy, 1, r.ch, DIM);
      const ox = x + r.s.origin[0] * P, oy = fy + r.s.origin[1] * P;
      fillRect(img, ox - 2, oy, 5, 1, EDGE);
      fillRect(img, ox, oy - 2, 1, 5, EDGE);
      drawText(img, String(i), x, fy + r.ch + 3, 1, DIM);
    });
  }
  return img;
}

// ---------------------------------------------------------------------------------------------
// Embeddable loader for single-file games.

export function spritesJs(built, packed, png) {
  const data = {
    image: `data:image/png;base64,${png.toString('base64')}`,
    scale: packed.scale,
    frames: Object.fromEntries([...packed.rects]),
    origins: Object.fromEntries(built.sprites.map((s) => [s.name, s.origin])),
    animations: Object.fromEntries(built.sprites.map((s) => [s.name, s.animations])),
  };
  return `/* Generated by pixel-sprites. Usage:
 *   await Sprites.load();
 *   Sprites.draw(ctx, 'hero', Sprites.frameAt('hero', 'run', seconds), x, y, { scale: 4, flipX: facingLeft });
 * (x, y) is where the sprite's origin lands (default: bottom centre). */
(function (root) {
  var atlas = ${JSON.stringify(data)};
  var img = null, ready = null;
  function load() {
    if (!ready) ready = new Promise(function (resolve, reject) {
      img = new Image();
      img.onload = function () { resolve(api); };
      img.onerror = reject;
      img.src = atlas.image;
    });
    return ready;
  }
  function draw(ctx, name, frame, x, y, opts) {
    var fr = atlas.frames[name];
    if (!fr) throw new Error('Sprites.draw: unknown sprite "' + name + '"');
    if (!img || !img.complete) return;
    var f = fr[(((frame | 0) % fr.length) + fr.length) % fr.length];
    var s = (opts && opts.scale) || 1, k = s / atlas.scale, o = atlas.origins[name];
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (opts && opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
    ctx.translate(Math.round(x), Math.round(y));
    if (opts && (opts.flipX || opts.flipY)) ctx.scale(opts.flipX ? -1 : 1, opts.flipY ? -1 : 1);
    ctx.drawImage(img, f[0], f[1], f[2], f[3], -o[0] * s, -o[1] * s, f[2] * k, f[3] * k);
    ctx.restore();
  }
  function frameAt(name, anim, seconds) {
    var a = atlas.animations[name] && atlas.animations[name][anim || 'default'];
    if (!a) throw new Error('Sprites.frameAt: unknown animation "' + anim + '" on "' + name + '"');
    var i = Math.floor(Math.max(0, seconds) * a.fps);
    return a.frames[a.loop ? i % a.frames.length : Math.min(i, a.frames.length - 1)];
  }
  function size(name) { var f = atlas.frames[name][0]; return { w: f[2] / atlas.scale, h: f[3] / atlas.scale }; }
  var api = { load: load, draw: draw, frameAt: frameAt, size: size, atlas: atlas };
  root.Sprites = api;
})(typeof window !== 'undefined' ? window : globalThis);
`;
}

// ---------------------------------------------------------------------------------------------
// Import: PNG sprite sheet → spec, so existing art can be read and edited as text.

const KEY_POOL = '0123456789dDeEfFhHiIjJnNqQuUvVxXzZ!$%&*+=?@^~<>'.split('');

export function importSheet(img, opts = {}) {
  const [gw, gh] = opts.grid ?? [img.width, img.height];
  const spacing = opts.spacing ?? 0, margin = opts.margin ?? 0;
  const cols = Math.floor((img.width - 2 * margin + spacing) / (gw + spacing));
  const rowsN = Math.floor((img.height - 2 * margin + spacing) / (gh + spacing));
  if (cols < 1 || rowsN < 1) throw new SpecError(`grid ${gw}x${gh} does not fit in a ${img.width}x${img.height} image`);
  const warnings = [];
  const usedW = 2 * margin + cols * gw + (cols - 1) * spacing, usedH = 2 * margin + rowsN * gh + (rowsN - 1) * spacing;
  if (usedW !== img.width || usedH !== img.height) warnings.push(`the grid covers ${usedW}x${usedH} of the ${img.width}x${img.height} image; the rest is ignored`);

  const px = (x, y) => {
    const i = (y * img.width + x) * 4;
    return img.data[i + 3] < 128 ? null : (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
  };
  // Count colours.
  const freq = new Map();
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const c = px(x, y);
    if (c !== null) freq.set(c, (freq.get(c) ?? 0) + 1);
  }
  const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

  const keyOf = new Map();
  let palette;
  const paletteName = opts.palette ?? 'auto';
  if (paletteName === 'auto') {
    const maxColors = opts.maxColors ?? 32;
    const ranked = [...freq.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
    const kept = ranked.slice(0, maxColors);
    if (ranked.length > maxColors) warnings.push(`${ranked.length} colours reduced to the ${maxColors} most frequent; raise --max-colors to keep more`);
    // Prefer the mnemonic forge key of the nearest colour, so the text stays readable.
    const forge = [...resolvePalette('forge')].filter(([, v]) => v);
    const taken = new Set(['.']);
    const assigned = new Map();
    for (const c of kept) {
      let best = null, bd = 40 * 40 * 3;
      for (const [k, v] of forge) {
        if (taken.has(k)) continue;
        const d = dist(rgb(c), v);
        if (d < bd) { bd = d; best = k; }
      }
      if (!best) best = KEY_POOL.find((k) => !taken.has(k));
      if (!best) throw new SpecError('too many colours to name; lower --max-colors');
      taken.add(best);
      assigned.set(c, best);
    }
    for (const c of freq.keys()) {
      if (assigned.has(c)) { keyOf.set(c, assigned.get(c)); continue; }
      let best = kept[0], bd = Infinity;
      for (const k of kept) { const d = dist(rgb(c), rgb(k)); if (d < bd) { bd = d; best = k; } }
      keyOf.set(c, assigned.get(best));
    }
    palette = { '.': null };
    for (const [c, k] of assigned) palette[k] = toHex(rgb(c));
  } else {
    const pal = [...resolvePalette(paletteName)].filter(([, v]) => v);
    let maxErr = 0;
    for (const c of freq.keys()) {
      let best = pal[0][0], bd = Infinity;
      for (const [k, v] of pal) { const d = dist(rgb(c), v); if (d < bd) { bd = d; best = k; } }
      keyOf.set(c, best);
      maxErr = Math.max(maxErr, Math.sqrt(bd));
    }
    if (maxErr > 60) warnings.push(`some colours are far from the "${paletteName}" palette (max distance ${Math.round(maxErr)}); use --palette auto to keep them`);
    palette = paletteName;
  }

  const frames = [];
  let skipped = 0;
  for (let r = 0; r < rowsN; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = margin + c * (gw + spacing), y0 = margin + r * (gh + spacing);
      const rows = [];
      let any = false;
      for (let y = 0; y < gh; y++) {
        let line = '';
        for (let x = 0; x < gw; x++) {
          const v = px(x0 + x, y0 + y);
          if (v !== null) any = true;
          line += v === null ? '.' : keyOf.get(v);
        }
        rows.push(line);
      }
      if (any) frames.push(rows);
      else skipped++;
    }
  }
  if (skipped) warnings.push(`${skipped} empty cell(s) skipped`);
  if (frames.length === 0) throw new SpecError('every cell is transparent');
  const name = opts.name ?? 'sprite';
  return { spec: { palette, sprites: { [name]: { frames } } }, warnings, cells: cols * rowsN };
}

// ---------------------------------------------------------------------------------------------
// CLI

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=');
      if (v !== undefined) args[k] = v;
      else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) args[k] = argv[++i];
      else args[k] = true;
    } else args._.push(a);
  }
  return args;
}

function readSpec(file) {
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { throw new SpecError(`cannot read ${file}`); }
  try { return JSON.parse(text); } catch (e) { throw new SpecError(`${file} is not valid JSON: ${e.message}`); }
}

function summary(built) {
  const lines = [];
  for (const s of built.sprites) {
    const anims = Object.entries(s.animations).filter(([n]) => n !== 'default').map(([n, a]) => `${n}(${a.frames.join(',')})`);
    lines.push(`  ${s.name.padEnd(14)} ${`${s.width}x${s.height}`.padEnd(7)} ${String(s.frames.length).padStart(2)} frame(s)  origin ${s.origin.join(',')}${anims.length ? '  ' + anims.join(' ') : ''}${s.variantOf ? `  (variant of ${s.variantOf})` : ''}`);
  }
  return lines.join('\n');
}

export function runBuild(specFile, args) {
  const spec = readSpec(specFile);
  const built = buildSprites(spec);
  const scale = Number(args.scale ?? spec.scale ?? 1);
  if (!Number.isInteger(scale) || scale < 1 || scale > 16) throw new SpecError('scale must be an integer from 1 to 16');
  const padding = Number(spec.padding ?? 1);
  const packed = packAtlas(built, { scale, padding });
  const out = resolve(args.out ?? join(dirname(specFile), basename(specFile, extname(specFile))));
  mkdirSync(join(out, 'strips'), { recursive: true });
  const atlasPng = encodePng(packed.atlas);
  writeFileSync(join(out, 'atlas.png'), atlasPng);
  writeFileSync(join(out, 'atlas.json'), JSON.stringify(atlasJson(built, packed), null, 2) + '\n');
  for (const s of built.sprites) {
    const strip = createImage(s.width * s.frames.length * scale, s.height * scale);
    s.frames.forEach((g, i) => blit(strip, gridToImage(g, built.palette), i * s.width * scale, 0, scale));
    writeFileSync(join(out, 'strips', `${s.name}.png`), encodePng(strip));
  }
  const written = ['atlas.png', 'atlas.json', 'strips/*.png'];
  if (!args['no-preview']) {
    const pscale = args['preview-scale'] !== undefined ? Number(args['preview-scale']) : undefined;
    writeFileSync(join(out, 'preview.png'), encodePng(renderPreview(built, { scale: pscale })));
    written.push('preview.png');
  }
  if (args.js) {
    writeFileSync(join(out, 'sprites.js'), spritesJs(built, packed, atlasPng));
    written.push('sprites.js');
  }
  const frames = built.sprites.reduce((n, s) => n + s.frames.length, 0);
  const rel = shortPath(out);
  console.log(`pixel-sprites: ${built.sprites.length} sprite(s), ${frames} frame(s) → atlas ${packed.atlas.width}x${packed.atlas.height} (scale ${scale}, ${atlasPng.length} bytes)`);
  console.log(summary(built));
  console.log(`wrote ${written.map((w) => join(rel, w)).join(', ')}`);
  if (built.warnings.length) console.log('warnings:\n' + built.warnings.map((w) => '  - ' + w).join('\n'));
  if (!args['no-preview']) console.log(`check the art: open ${join(rel, 'preview.png')}`);
  return { built, packed, out };
}

/** Path relative to the working directory when inside it, absolute otherwise. */
function shortPath(p) {
  const rel = relative(process.cwd(), p);
  return rel === '' ? '.' : rel.startsWith('..') ? p : rel;
}

function main(argv) {
  const args = parseArgs(argv);
  let [cmd, file] = args._;
  if (cmd && cmd.endsWith('.json')) { file = cmd; cmd = 'build'; }
  switch (cmd) {
    case 'build':
      if (!file) throw new SpecError('usage: sprites.mjs build <spec.json> [--out DIR] [--js] [--scale N]');
      runBuild(file, args);
      return 0;
    case 'check': {
      if (!file) throw new SpecError('usage: sprites.mjs check <spec.json>');
      const built = buildSprites(readSpec(file));
      console.log(`ok: ${built.sprites.length} sprite(s)\n${summary(built)}`);
      if (built.warnings.length) console.log('warnings:\n' + built.warnings.map((w) => '  - ' + w).join('\n'));
      return 0;
    }
    case 'import': {
      if (!file) throw new SpecError('usage: sprites.mjs import <image.png> [--grid WxH] [--palette auto|forge] [--name NAME] [--out spec.json]');
      let grid;
      if (args.grid) {
        const m = /^(\d+)x(\d+)$/.exec(String(args.grid));
        if (!m) throw new SpecError('--grid must look like 16x16');
        grid = [Number(m[1]), Number(m[2])];
      }
      const img = decodePng(readFileSync(file));
      const res = importSheet(img, {
        grid,
        spacing: args.spacing ? Number(args.spacing) : 0,
        margin: args.margin ? Number(args.margin) : 0,
        palette: args.palette,
        maxColors: args['max-colors'] ? Number(args['max-colors']) : undefined,
        name: args.name ?? basename(file, extname(file)).replace(/[^A-Za-z0-9_-]/g, '_'),
      });
      const json = JSON.stringify(res.spec, null, 2) + '\n';
      if (args.out) {
        writeFileSync(args.out, json);
        console.log(`wrote ${args.out}: ${res.spec.sprites[Object.keys(res.spec.sprites)[0]].frames.length} frame(s) from ${res.cells} cell(s)`);
      } else process.stdout.write(json);
      for (const w of res.warnings) console.error(`warning: ${w}`);
      return 0;
    }
    case 'palette': {
      const names = file ? [file] : Object.keys(PALETTES);
      for (const n of names) {
        const pal = resolvePalette(n);
        console.log(`${n}:`);
        for (const [k, v] of pal) console.log(`  ${k}  ${v ? toHex(v) : 'transparent'}`);
      }
      return 0;
    }
    default:
      console.log(`usage:
  node sprites.mjs build <spec.json> [--out DIR] [--js] [--scale N] [--preview-scale N]
  node sprites.mjs check <spec.json>
  node sprites.mjs import <image.png> [--grid WxH] [--spacing N] [--margin N] [--palette auto|forge|dmg|grey] [--max-colors N] [--name NAME] [--out spec.json]
  node sprites.mjs palette [name]`);
      return cmd ? 2 : 0;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    if (e instanceof SpecError) {
      console.error(`error: ${e.message}`);
      process.exitCode = 1;
    } else throw e;
  }
}
