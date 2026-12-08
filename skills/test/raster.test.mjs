import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, createImage, decodePng, drawText, encodePng, parseColor, toHex } from '../pixel-sprites/scripts/raster.mjs';

const FIX = new URL('./fixtures/png/', import.meta.url).pathname;

test('the raster toolkit is identical in every skill that ships it', () => {
  const a = readFileSync(new URL('../pixel-sprites/scripts/raster.mjs', import.meta.url), 'utf8');
  const b = readFileSync(new URL('../sfx-forge/scripts/raster.mjs', import.meta.url), 'utf8');
  assert.equal(a, b);
});

test('crc32 matches the reference value', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
});

test('PNG encode then decode gives the same pixels', () => {
  for (const [w, h] of [[1, 1], [37, 23], [64, 3]]) {
    const img = createImage(w, h);
    for (let i = 0; i < img.data.length; i++) img.data[i] = (i * 7919 + (i >> 3) * 31) % 256;
    const back = decodePng(encodePng(img));
    assert.equal(back.width, w);
    assert.equal(back.height, h);
    assert.deepEqual(Buffer.from(back.data), Buffer.from(img.data));
  }
});

test('the decoder matches Pillow on every PNG flavour (indexed, 1/4/16-bit, grey, RGB, interlaced)', () => {
  const expected = JSON.parse(readFileSync(join(FIX, 'expected.json'), 'utf8'));
  const files = readdirSync(FIX).filter((f) => f.endsWith('.png'));
  assert.equal(files.length, Object.keys(expected).length);
  for (const f of files) {
    const img = decodePng(readFileSync(join(FIX, f)));
    assert.deepEqual([...img.data], expected[f], f);
  }
});

test('colours parse in every hex form and round-trip', () => {
  assert.deepEqual(parseColor('#f80'), [255, 136, 0, 255]);
  assert.deepEqual(parseColor('#ff880080'), [255, 136, 0, 128]);
  assert.equal(toHex(parseColor('#16151b')), '#16151b');
  assert.throws(() => parseColor('red'), /invalid colour/);
});

test('text renders pixels, keeps case and drops accents', () => {
  const a = createImage(20, 6), b = createImage(20, 6);
  drawText(a, 'Ab', 0, 0, 1, [255, 255, 255, 255]);
  drawText(b, 'Áb', 0, 0, 1, [255, 255, 255, 255]);
  assert.ok(a.data.some((v) => v === 255));
  assert.deepEqual(a.data, b.data);
  const up = createImage(20, 6);
  drawText(up, 'AB', 0, 0, 1, [255, 255, 255, 255]);
  assert.notDeepEqual(a.data, up.data);
});
