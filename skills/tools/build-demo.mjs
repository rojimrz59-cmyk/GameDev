#!/usr/bin/env node
// Builds examples/demo/index.html: the template with the sprite atlas (pixel-sprites) and the
// sound runtime (sfx-forge) inlined, so the demo is a single self-contained file.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { encodePng } from '../pixel-sprites/scripts/raster.mjs';
import { buildSprites, packAtlas, spritesJs } from '../pixel-sprites/scripts/sprites.mjs';
import { resolveSound, sfxJs } from '../sfx-forge/scripts/sfx.mjs';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));

export function buildDemo() {
  const built = buildSprites(JSON.parse(readFileSync(at('../pixel-sprites/examples/starter.json'), 'utf8')));
  const packed = packAtlas(built);
  const sprites = spritesJs(built, packed, encodePng(packed.atlas));
  const raw = JSON.parse(readFileSync(at('../examples/demo/sounds.json'), 'utf8'));
  const sounds = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, resolveSound(k, v)]));
  const html = readFileSync(at('../examples/demo/template.html'), 'utf8')
    .replace('/*SPRITES*/', () => sprites)
    .replace('/*SFX*/', () => sfxJs(sounds));
  const out = at('../examples/demo/index.html');
  writeFileSync(out, html);
  return { out, bytes: Buffer.byteLength(html) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { out, bytes } = buildDemo();
  console.log(`${out} (${(bytes / 1024).toFixed(1)} KB)`);
}
