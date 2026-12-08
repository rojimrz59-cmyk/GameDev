import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { PRESETS, parseNotes, presetSound, renderSound } from '../sfx-forge/scripts/synth.mjs';
import { durationOf, encodeWav, measure, normalize, resolveSound, sfxJs } from '../sfx-forge/scripts/sfx.mjs';

test('rendering is deterministic', () => {
  for (const kind of PRESETS) {
    const def = resolveSound(kind, { preset: kind, seed: 3 });
    assert.deepEqual(renderSound(def, 22050, 1), renderSound(def, 22050, 1), kind);
  }
});

test('every preset and seed gives a finite, audible, bounded sound', () => {
  for (const kind of PRESETS) {
    for (let seed = 1; seed <= 6; seed++) {
      const def = resolveSound(kind, { preset: kind, seed });
      const s = renderSound(def, 22050, 1);
      const m = measure(s, 22050);
      assert.ok(s.every(Number.isFinite), `${kind}#${seed} has NaN`);
      assert.ok(m.peakDb <= 0.001, `${kind}#${seed} peak ${m.peakDb}`);
      assert.ok(m.rmsDb > -45, `${kind}#${seed} nearly silent (${m.rmsDb.toFixed(1)} dB)`);
      assert.ok(m.seconds > 0.02 && m.seconds <= 4, `${kind}#${seed} lasts ${m.seconds}`);
      assert.ok(Math.abs(m.seconds - durationOf(def)) < 0.01, `${kind}#${seed} duration mismatch`);
    }
  }
});

test('seeds give different variations', () => {
  assert.notDeepEqual(presetSound('coin', 1), presetSound('coin', 2));
});

test('notes parse to MIDI numbers', () => {
  assert.deepEqual(parseNotes('C4 A4 Bb3 F#5:2 - r:3').map((n) => [n.midi, n.len]), [[60, 1], [69, 1], [58, 1], [78, 2], [null, 1], [null, 3]]);
  assert.throws(() => parseNotes('H4'), /bad note "H4"/);
  assert.throws(() => parseNotes(''), /at least one note/);
});

test('a preset with overrides keeps the preset and changes only what is given', () => {
  const base = resolveSound('c', { preset: 'coin', seed: 4 });
  const high = resolveSound('c', { preset: 'coin', seed: 4, freq: 1800 });
  assert.equal(high.freq, 1800);
  assert.equal(high.decay, base.decay);
  const j = resolveSound('w', { preset: 'win', seed: 2, transpose: 5, voice: { wave: 'sine' } });
  assert.equal(j.type, 'jingle');
  assert.equal(j.transpose, 5);
  assert.equal(j.voice.wave, 'sine');
});

test('bad parameters are explained, out-of-range ones clamped with a warning', () => {
  assert.throws(() => resolveSound('x', { freqq: 300 }), /unknown parameter "freqq" \(did you mean "freq"\?\)/);
  assert.throws(() => resolveSound('x', { wave: 'pulse' }), /not one of square, saw/);
  assert.throws(() => resolveSound('x', { preset: 'coins' }), /did you mean "coin"/);
  assert.throws(() => resolveSound('x', { type: 'jingle', notes: 'C4 X9' }), /bad note/);
  const warnings = [];
  const def = resolveSound('x', { freq: 99999 }, warnings);
  assert.equal(def.freq, 4000);
  assert.match(warnings[0], /clamped/);
});

test('WAV files have a correct header', () => {
  const wav = encodeWav(new Float32Array([0, 1, -1, 0.5]), 22050);
  assert.equal(wav.toString('latin1', 0, 4), 'RIFF');
  assert.equal(wav.toString('latin1', 8, 12), 'WAVE');
  assert.equal(wav.readUInt32LE(24), 22050);
  assert.equal(wav.readUInt32LE(40), 8);
  assert.equal(wav.readInt16LE(46), 32767);
  assert.equal(wav.readInt16LE(48), -32768);
});

test('normalisation reaches the loudness target or stops at -1 dBFS peak', () => {
  for (const kind of ['coin', 'explosion', 'ui']) {
    const s = renderSound(resolveSound(kind, { preset: kind, seed: 1 }), 22050, 1);
    const m = measure(normalize(s, -20), 22050);
    assert.ok(Math.abs(m.rmsDb + 20) < 0.05 || Math.abs(m.peakDb + 1) < 0.05, `${kind}: rms ${m.rmsDb}, peak ${m.peakDb}`);
  }
});

test('the browser runtime plays exactly what the WAV files contain', () => {
  const sounds = {
    coin: resolveSound('coin', { preset: 'coin', seed: 2 }),
    boom: resolveSound('boom', { preset: 'explosion', seed: 5 }),
    win: resolveSound('win', { preset: 'win', seed: 1 }),
  };
  const started = [];
  class FakeContext {
    constructor() { this.sampleRate = 44100; this.state = 'running'; this.destination = {}; }
    createGain() { return { gain: { value: 1 }, connect() {} }; }
    createBuffer(ch, n, rate) { const data = new Float32Array(n); return { length: n, sampleRate: rate, getChannelData: () => data }; }
    createBufferSource() { const s = { playbackRate: { value: 1 }, connect() {}, start() { started.push(s); } }; return s; }
    resume() {}
  }
  const window = { AudioContext: FakeContext, addEventListener() {}, removeEventListener() {} };
  vm.runInNewContext(sfxJs(sounds), { window, Math, Float32Array, Object, Error });
  const Sfx = window.Sfx;
  assert.deepEqual([...Sfx.names], ['coin', 'boom', 'win']);
  for (const [name, def] of Object.entries(sounds)) {
    assert.deepEqual([...Sfx.render(Sfx.sounds[name], 44100, 1)], [...renderSound(def, 44100, 1)], name);
  }
  const src = Sfx.play('coin', { pitch: 12 });
  assert.equal(src.playbackRate.value, 2);
  assert.equal(started.length, 1);
  Sfx.mute(true);
  assert.equal(Sfx.play('coin'), null);
  assert.throws(() => { Sfx.mute(false); Sfx.play('nope'); }, /unknown sound "nope"/);
});
