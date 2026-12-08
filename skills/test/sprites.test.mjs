import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { decodePng, encodePng } from '../pixel-sprites/scripts/raster.mjs';
import { atlasJson, buildSprites, gridToImage, importSheet, packAtlas, runBuild, spritesJs } from '../pixel-sprites/scripts/sprites.mjs';

const STARTER = new URL('../pixel-sprites/examples/starter.json', import.meta.url).pathname;
const one = (frames, extra = {}) => ({ palette: 'forge', sprites: { s: { frames, ...extra } } });
const rows = (built, name = 's', i = 0) => built.sprites.find((s) => s.name === name).frames[i].map((r) => r.join(''));

test('the starter example builds with the documented sizes', () => {
  const built = buildSprites(JSON.parse(readFileSync(STARTER, 'utf8')));
  const size = Object.fromEntries(built.sprites.map((s) => [s.name, `${s.width}x${s.height}x${s.frames.length}`]));
  assert.deepEqual(size, { hero: '12x16x7', coin: '10x10x4', slime: '14x10x2', slime_fire: '14x10x2', slime_ice: '14x10x2', tiles: '8x8x3' });
  assert.deepEqual(built.warnings, []);
});

test('mirror x doubles the row, x-center shares the middle column', () => {
  assert.deepEqual(rows(buildSprites(one([['kr']], { mirror: 'x' }))), ['krrk']);
  assert.deepEqual(rows(buildSprites(one([['kr']], { mirror: 'x-center' }))), ['krk']);
  assert.deepEqual(rows(buildSprites(one([['k', 'r']], { mirror: 'y' }))), ['k', 'r', 'r', 'k']);
});

test('ref frames shift, flip and recolour an earlier frame', () => {
  const b = buildSprites(one([['k..', '...'], { ref: 0, shift: [1, 1] }, { ref: 0, flipX: true, replace: { k: 'r' } }]));
  assert.deepEqual(rows(b, 's', 1), ['...', '.k.']);
  assert.deepEqual(rows(b, 's', 2), ['..r', '...']);
  const lost = buildSprites(one([['..k'], { ref: 0, shift: [1, 0] }]));
  assert.match(lost.warnings.join(), /pushed 1 pixel/);
});

test('outline grows the frame by one pixel and rings opaque pixels', () => {
  const b = buildSprites(one([['r']], { outline: 'k' }));
  assert.deepEqual(rows(b), ['.k.', 'krk', '.k.']);
  const b8 = buildSprites(one([['r']], { outline: 'k', outlineMode: '8' }));
  assert.deepEqual(rows(b8), ['kkk', 'krk', 'kkk']);
  assert.deepEqual(b.sprites[0].origin, [1, 3]);
});

test('variants recolour every frame under a new name', () => {
  const b = buildSprites(one([['gG']], { variants: { red: { g: 'r', G: 'R' } } }));
  assert.deepEqual(rows(b, 'red'), ['rR']);
});

test('mistakes are reported with their exact location', () => {
  assert.throws(() => buildSprites(one([['kk', 'k']])), /sprites\.s frame 0 row 2: 1 pixels, expected 2/);
  assert.throws(() => buildSprites(one([['kZ']])), /row 1 col 2: unknown colour key "Z"/);
  assert.throws(() => buildSprites(one([{ ref: 0 }])), /ref must point to an earlier frame/);
  assert.throws(() => buildSprites(one([['k'], ['kk']])), /frame 1: 2×1, but frame 0 is 1×1/);
  assert.throws(() => buildSprites(one([['k']], { animations: { run: [0, 3] } })), /frame 3 does not exist/);
  assert.throws(() => buildSprites({ palette: 'nope', sprites: {} }), /unknown palette "nope"/);
  assert.throws(() => buildSprites(one([['k']], { mirror: 'z' })), /mirror: "z"/);
});

test('custom palettes extend built-in ones', () => {
  const b = buildSprites({ palette: { extends: 'forge', '#': '#ff00ff' }, sprites: { s: { frames: [['#k']] } } });
  const img = gridToImage(b.sprites[0].frames[0], b.palette);
  assert.deepEqual([...img.data.slice(0, 4)], [255, 0, 255, 255]);
});

test('atlas frames do not overlap and hold the right pixels at any scale', () => {
  const built = buildSprites(JSON.parse(readFileSync(STARTER, 'utf8')));
  for (const scale of [1, 3]) {
    const packed = packAtlas(built, { scale, padding: 1 });
    const atlas = decodePng(encodePng(packed.atlas));
    const all = [...packed.rects.values()].flat();
    for (let i = 0; i < all.length; i++) {
      const [x, y, w, h] = all[i];
      assert.ok(x >= 0 && y >= 0 && x + w <= atlas.width && y + h <= atlas.height);
      for (let j = i + 1; j < all.length; j++) {
        const [x2, y2, w2, h2] = all[j];
        assert.ok(x + w <= x2 || x2 + w2 <= x || y + h <= y2 || y2 + h2 <= y, 'rects overlap');
      }
    }
    for (const s of built.sprites) {
      s.frames.forEach((g, fi) => {
        const src = gridToImage(g, built.palette);
        const [ax, ay] = packed.rects.get(s.name)[fi];
        for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
          const a = (y * src.width + x) * 4, b = ((ay + y * scale) * atlas.width + ax + x * scale) * 4;
          assert.deepEqual([...atlas.data.slice(b, b + 4)], [...src.data.slice(a, a + 4)]);
        }
      });
    }
    const json = atlasJson(built, packed);
    assert.equal(Object.keys(json.frames).length, all.length);
    assert.deepEqual(json.animations.hero_run, ['hero_2', 'hero_3', 'hero_4', 'hero_5']);
  }
});

test('importing a sheet gives back the same frames', () => {
  const built = buildSprites(JSON.parse(readFileSync(STARTER, 'utf8')));
  const hero = built.sprites.find((s) => s.name === 'hero');
  const sheet = { width: hero.width * hero.frames.length, height: hero.height, data: null };
  const imgs = hero.frames.map((g) => gridToImage(g, built.palette));
  sheet.data = new Uint8Array(sheet.width * sheet.height * 4);
  imgs.forEach((img, i) => {
    for (let y = 0; y < img.height; y++) sheet.data.set(img.data.subarray(y * img.width * 4, (y + 1) * img.width * 4), (y * sheet.width + i * hero.width) * 4);
  });
  const { spec } = importSheet(decodePng(encodePng(sheet)), { grid: [hero.width, hero.height], name: 'hero' });
  const again = buildSprites(spec);
  const h2 = again.sprites[0];
  assert.equal(h2.frames.length, hero.frames.length);
  h2.frames.forEach((g, i) => {
    assert.deepEqual([...gridToImage(g, again.palette).data], [...imgs[i].data], `frame ${i}`);
  });
  // Mnemonic keys survive: the ink outline is still "k".
  assert.equal(spec.palette.k, '#16151b');
});

test('the build command writes every file and the JS loader works', () => {
  const out = mkdtempSync(join(tmpdir(), 'sprites-'));
  const log = console.log;
  console.log = () => {};
  try { runBuild(STARTER, { out, js: true }); } finally { console.log = log; }
  for (const f of ['atlas.png', 'atlas.json', 'preview.png', 'sprites.js', 'strips/hero.png']) assert.ok(existsSync(join(out, f)), f);
  const code = readFileSync(join(out, 'sprites.js'), 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  const S = sandbox.window.Sprites;
  assert.equal(S.frameAt('hero', 'run', 0), 2);
  assert.equal(S.frameAt('hero', 'run', 0.35), 5); // 10 fps: frame 3 of the loop
  assert.equal(S.frameAt('hero', 'jump', 9), 6);
  assert.deepEqual({ ...S.size('coin') }, { w: 10, h: 10 });
  const drawn = [];
  const ctx = { save() {}, restore() {}, translate() {}, scale() {}, drawImage: (...a) => drawn.push(a) };
  S.draw(ctx, 'coin', 0, 0, 0); // image not loaded yet: draws nothing, no error
  assert.equal(drawn.length, 0);
  assert.throws(() => S.draw(ctx, 'nope', 0, 0, 0), /unknown sprite/);
});

test('spritesJs embeds a decodable PNG', () => {
  const built = buildSprites(one([['kr']]));
  const packed = packAtlas(built);
  const js = spritesJs(built, packed, encodePng(packed.atlas));
  const b64 = /base64,([A-Za-z0-9+/=]+)/.exec(js)[1];
  assert.equal(decodePng(Buffer.from(b64, 'base64')).width, packed.atlas.width);
});
