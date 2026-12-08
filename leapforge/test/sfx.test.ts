import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_SFX, PRESETS, SAMPLE_RATE, mutateSfx, presetSfx, randomSfx, renderSfx, sanitizeSfx, sfxDuration } from '../src/audio/sfx.ts';
import { encodeWav } from '../src/audio/wav.ts';

const peak = (s: Float32Array) => s.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

test('every preset renders audible, finite, bounded audio of the right length', () => {
  for (const kind of PRESETS) {
    for (const seed of [1, 2, 3, 50]) {
      const p = presetSfx(kind, seed);
      const s = renderSfx(p);
      assert.equal(s.length, Math.ceil(sfxDuration(p) * SAMPLE_RATE));
      assert.ok(s.every(Number.isFinite), `${kind}/${seed} has NaN`);
      assert.ok(peak(s) <= 1);
      assert.ok(peak(s) > 0.05, `${kind}/${seed} is silent`);
    }
  }
});

test('rendering is deterministic, presets vary by seed', () => {
  const p = presetSfx('explosion', 7);
  assert.deepEqual(renderSfx(p), renderSfx(p));
  assert.notDeepEqual(presetSfx('coin', 1), presetSfx('coin', 2));
  assert.deepEqual(randomSfx(9), randomSfx(9));
});

test('pitch cut-off ends the sound early', () => {
  const p = { ...BASE_SFX, freq: 800, slide: -10, minFreq: 200, sustain: 1, decay: 0 };
  const s = renderSfx(p);
  const lastLoud = s.findLastIndex((v) => Math.abs(v) > 0);
  assert.ok(lastLoud / SAMPLE_RATE < 0.25, `stopped at ${lastLoud / SAMPLE_RATE}s`);
});

test('extreme settings stay stable', () => {
  const p = { ...BASE_SFX, wave: 'saw' as const, lowpass: 50, resonance: 0.95, lowpassSweep: 12, highpass: 5000, flanger: 20, flangerSweep: 20, crush: 1, sustain: 0.5 };
  const s = renderSfx(p);
  assert.ok(s.every(Number.isFinite));
});

test('mutation keeps values in range and sanitising repairs bad input', () => {
  let p = presetSfx('laser', 3);
  for (let i = 0; i < 50; i++) p = mutateSfx(p, i, 0.3);
  assert.deepEqual(sanitizeSfx(p), p);
  const bad = sanitizeSfx({ wave: 'kazoo', freq: 1e9, decay: -4, sustain: 'x' });
  assert.equal(bad.wave, 'square');
  assert.equal(bad.freq, 4000);
  assert.equal(bad.decay, 0);
  assert.equal(bad.sustain, BASE_SFX.sustain);
});

test('WAV encoding writes a valid PCM header', () => {
  const s = renderSfx(presetSfx('blip', 1));
  const wav = encodeWav(s, SAMPLE_RATE);
  const v = new DataView(wav.buffer);
  const tag = (o: number) => String.fromCharCode(...wav.subarray(o, o + 4));
  assert.equal(tag(0), 'RIFF');
  assert.equal(tag(8), 'WAVE');
  assert.equal(v.getUint32(24, true), SAMPLE_RATE);
  assert.equal(v.getUint16(34, true), 16);
  assert.equal(v.getUint32(40, true), s.length * 2);
  assert.equal(wav.length, 44 + s.length * 2);
});
