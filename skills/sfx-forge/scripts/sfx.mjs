#!/usr/bin/env node
// sfx-forge: procedural game sound effects and jingles → WAV files, a visual preview
// (waveform + spectrogram) and an optional zero-asset browser runtime (sfx.js).
//
//   node sfx.mjs list
//   node sfx.mjs make <preset> [<preset>...] [--variants N] [--seed S] [--out DIR] [--js] [--normalize] [--rate HZ]
//   node sfx.mjs render <sounds.json> [--out DIR] [--only a,b] [--js] [--normalize] [--rate HZ]
//   node sfx.mjs show <preset> [--seed S]          (prints the resolved parameters)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, drawText, encodePng, fillRect } from './raster.mjs';
import { BASE_SFX, PRESETS, WAVES, jingleDuration, parseNotes, presetSound, renderSound, sfxDuration } from './synth.mjs';

export class SfxError extends Error {}

const HERE = dirname(fileURLToPath(import.meta.url));

export const SPECS = {
  attack: [0, 1], sustain: [0, 2], punch: [0, 1], decay: [0, 2], freq: [20, 4000], slide: [-24, 24],
  slideAccel: [-100, 100], minFreq: [0, 1000], vibratoDepth: [0, 12], vibratoRate: [0, 40], arpTime: [0, 1],
  arpSemis: [-24, 24], duty: [0.05, 0.95], dutySweep: [-2, 2], repeat: [0, 1], lowpass: [50, 20000],
  lowpassSweep: [-12, 12], resonance: [0, 0.95], highpass: [0, 5000], flanger: [0, 20], flangerSweep: [-20, 20],
  crush: [0, 1], volume: [0, 1],
};

function suggest(word, options) {
  let best = null, bd = Infinity;
  for (const o of options) {
    const d = levenshtein(word.toLowerCase(), o.toLowerCase());
    if (d < bd) { bd = d; best = o; }
  }
  return bd <= Math.max(2, Math.floor(word.length / 3)) ? ` (did you mean "${best}"?)` : '';
}

function levenshtein(a, b) {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** Validates SFX parameters, clamping out-of-range values (reported in `warnings`). */
function checkParams(obj, where, warnings, partial) {
  const out = partial ? {} : { ...BASE_SFX };
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'wave') {
      if (!WAVES.includes(v)) throw new SfxError(`${where}.wave: "${v}" is not one of ${WAVES.join(', ')}`);
      out.wave = v;
      continue;
    }
    if (!(k in SPECS)) throw new SfxError(`${where}: unknown parameter "${k}"${suggest(k, [...Object.keys(SPECS), 'wave'])}`);
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new SfxError(`${where}.${k} must be a number`);
    const [lo, hi] = SPECS[k];
    if (v < lo || v > hi) warnings.push(`${where}.${k} = ${v} clamped to [${lo}, ${hi}]`);
    out[k] = Math.min(hi, Math.max(lo, v));
  }
  return out;
}

const META_KEYS = new Set(['preset', 'seed', 'note', '_from']);

/** Turns one entry of a sounds file into a fully specified, renderable definition. */
export function resolveSound(name, def, warnings = []) {
  const where = name;
  if (!def || typeof def !== 'object' || Array.isArray(def)) throw new SfxError(`${where}: expected an object`);
  let base = null;
  if (def.preset !== undefined) {
    if (!PRESETS.includes(def.preset)) throw new SfxError(`${where}.preset: "${def.preset}" is not a preset${suggest(String(def.preset), PRESETS)}`);
    base = presetSound(def.preset, def.seed ?? 1);
  }
  const own = Object.fromEntries(Object.entries(def).filter(([k]) => !META_KEYS.has(k)));
  const isJingle = (base && base.type === 'jingle') || own.type === 'jingle';
  if (isJingle) {
    const j = { type: 'jingle', notes: base?.notes, step: base?.step ?? 0.1, transpose: base?.transpose ?? 0, voice: { ...(base?.voice ?? {}) } };
    for (const [k, v] of Object.entries(own)) {
      if (k === 'type') continue;
      if (k === 'notes') j.notes = String(v);
      else if (k === 'step') {
        if (!(v >= 0.02 && v <= 1)) throw new SfxError(`${where}.step must be between 0.02 and 1 second`);
        j.step = v;
      } else if (k === 'transpose') {
        if (!Number.isInteger(v) || Math.abs(v) > 24) throw new SfxError(`${where}.transpose must be an integer from -24 to 24`);
        j.transpose = v;
      } else if (k === 'voice') Object.assign(j.voice, v);
      else throw new SfxError(`${where}: unknown jingle field "${k}"${suggest(k, ['notes', 'step', 'transpose', 'voice'])}`);
    }
    if (!j.notes) throw new SfxError(`${where}: a jingle needs "notes", e.g. "C5 E5 G5 C6:3"`);
    try { parseNotes(j.notes); } catch (e) { throw new SfxError(`${where}.notes: ${e.message}`); }
    j.voice = checkParams(j.voice, `${where}.voice`, warnings, true);
    return j;
  }
  if (own.type !== undefined && own.type !== 'sfx') throw new SfxError(`${where}.type must be "jingle" or left out`);
  delete own.type;
  return checkParams({ ...(base ?? {}), ...own }, where, warnings, false);
}

export function durationOf(def) {
  return def.type === 'jingle' ? jingleDuration(def) : sfxDuration(def);
}

// ---------------------------------------------------------------------------------------------
// Audio files and measurements

export function encodeWav(samples, sampleRate) {
  const dataBytes = samples.length * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0, 'latin1');
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8, 'latin1');
  buf.write('fmt ', 12, 'latin1');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'latin1');
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), 44 + i * 2);
  }
  return buf;
}

const db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity);

export function measure(samples, sampleRate) {
  let peak = 0, sum = 0, clipped = 0, dc = 0;
  for (const s of samples) {
    const a = Math.abs(s);
    if (a > peak) peak = a;
    if (a >= 0.999) clipped++;
    sum += s * s;
    dc += s;
  }
  // Audible length: up to the last sample above -50 dBFS.
  let last = samples.length - 1;
  while (last > 0 && Math.abs(samples[last]) < 0.00316) last--;
  return {
    seconds: samples.length / sampleRate,
    audible: (last + 1) / sampleRate,
    peakDb: db(peak),
    rmsDb: db(Math.sqrt(sum / Math.max(1, samples.length))),
    clipped,
    dc: dc / Math.max(1, samples.length),
  };
}

/** Scales to a loudness target (RMS, dBFS) without letting the peak exceed -1 dBFS. */
export function normalize(samples, targetRmsDb = -20) {
  const m = measure(samples, 1);
  if (!Number.isFinite(m.rmsDb)) return samples;
  const gain = Math.min(10 ** ((targetRmsDb - m.rmsDb) / 20), 10 ** ((-1 - m.peakDb) / 20));
  return samples.map((s) => s * gain);
}

// ---------------------------------------------------------------------------------------------
// Preview: waveform and spectrogram for each sound, so the shape of a sound can be checked by eye.

const BG = [22, 21, 27, 255];
const PANEL = [33, 32, 41, 255];
const INK = [236, 233, 226, 255];
const DIM = [130, 128, 142, 255];
const WAVE = [62, 167, 234, 255];
const RAMP = [[22, 21, 27], [59, 42, 107], [200, 74, 90], [255, 210, 63], [255, 246, 200]];

function heat(t) {
  t = (Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i;
  return [...RAMP[i].map((c, k) => Math.round(c + (RAMP[i + 1][k] - c) * f)), 255];
}

const SPEC_BINS = 40, F_LO = 60, F_HI = 12000;

function spectrogram(samples, sampleRate, cols) {
  const N = 512;
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
  const coeffs = Array.from({ length: SPEC_BINS }, (_, b) => {
    const f = F_LO * (F_HI / F_LO) ** (b / (SPEC_BINS - 1));
    return 2 * Math.cos((2 * Math.PI * f) / sampleRate);
  });
  const norm = (N / 4) ** 2;
  const out = [];
  for (let c = 0; c < cols; c++) {
    const center = Math.floor(((c + 0.5) / cols) * samples.length);
    const start = center - N / 2;
    const col = new Float32Array(SPEC_BINS);
    for (let b = 0; b < SPEC_BINS; b++) {
      const k = coeffs[b];
      let s1 = 0, s2 = 0;
      for (let i = 0; i < N; i++) {
        const j = start + i;
        const x = j >= 0 && j < samples.length ? samples[j] * win[i] : 0;
        const s0 = x + k * s1 - s2;
        s2 = s1;
        s1 = s0;
      }
      const power = s1 * s1 + s2 * s2 - k * s1 * s2;
      col[b] = 10 * Math.log10(Math.max(1e-12, power / norm));
    }
    out.push(col);
  }
  return out;
}

export function renderPreview(items) {
  const W = 760, margin = 12, plotW = W - 2 * margin, waveH = 48, specH = SPEC_BINS, T = 2;
  const rowH = 7 * T + 6 + waveH + 2 + specH + 14;
  const img = createImage(W, margin * 2 + items.length * rowH + 12, BG);
  drawText(img, 'WAVEFORM (BLUE) AND SPECTROGRAM 60 HZ-12 KHZ, LOW AT BOTTOM. EACH ROW SPANS ITS OWN DURATION.', margin, 6, 1, DIM);
  items.forEach((it, idx) => {
    const y0 = margin + 8 + idx * rowH;
    const m = it.stats;
    const kind = it.def.type === 'jingle' ? 'jingle' : it.def.wave;
    drawText(img, `${it.name}`, margin, y0, T, INK);
    drawText(img, `${kind}  ${m.seconds.toFixed(2)}s  peak ${m.peakDb.toFixed(1)} dB  rms ${m.rmsDb.toFixed(1)} dB${m.clipped ? `  CLIPPED x${m.clipped}` : ''}`,
      margin + Math.max(150, (it.name.length * 4 + 2) * T), y0 + 2, 1, m.clipped ? [255, 90, 60, 255] : DIM);
    const wy = y0 + 7 * T + 6;
    fillRect(img, margin, wy, plotW, waveH, PANEL);
    fillRect(img, margin, wy + waveH / 2, plotW, 1, [55, 54, 66, 255]);
    const s = it.samples;
    for (let x = 0; x < plotW; x++) {
      const a = Math.floor((x / plotW) * s.length), b = Math.max(a + 1, Math.floor(((x + 1) / plotW) * s.length));
      let lo = 1, hi = -1;
      for (let i = a; i < b && i < s.length; i++) { if (s[i] < lo) lo = s[i]; if (s[i] > hi) hi = s[i]; }
      if (hi < lo) continue;
      const yTop = Math.round(wy + waveH / 2 - (hi * waveH) / 2), yBot = Math.round(wy + waveH / 2 - (lo * waveH) / 2);
      fillRect(img, margin + x, yTop, 1, Math.max(1, yBot - yTop + 1), WAVE);
    }
    // 100 ms ticks.
    for (let t = 0.1; t < m.seconds; t += 0.1) fillRect(img, margin + Math.round((t / m.seconds) * plotW), wy + waveH, 1, 3, DIM);
    const sy = wy + waveH + 4;
    const cols = Math.floor(plotW / 2);
    const spec = spectrogram(s, it.rate, cols);
    // Brightness is relative to the loudest cell of this sound, over a 54 dB range.
    let top = -Infinity;
    for (const col of spec) for (const v of col) if (v > top) top = v;
    spec.forEach((col, c) => {
      for (let b = 0; b < SPEC_BINS; b++) fillRect(img, margin + c * 2, sy + SPEC_BINS - 1 - b, 2, 1, heat(Math.max(0, (col[b] - top + 54) / 54) ** 1.6));
    });
  });
  return img;
}

// ---------------------------------------------------------------------------------------------
// Browser runtime: the synthesiser plus the sound table, no audio files needed.

export function sfxJs(sounds) {
  const synth = readFileSync(join(HERE, 'synth.mjs'), 'utf8')
    .split('\n')
    .filter((l) => !/^\s*\/\//.test(l) && !/^\s*\/\*\*.*\*\/\s*$/.test(l))
    .map((l) => l.replace(/^export /, ''))
    .join('\n')
    .replace(/\n{2,}/g, '\n');
  return `/* Generated by sfx-forge. Usage:
 *   Sfx.play('coin');                       // after any click or key press (browsers need a gesture)
 *   Sfx.play('hit', { volume: 0.5, pitch: -3, vary: 1 });  // pitch and random variation in semitones
 *   Sfx.setVolume(0.8); Sfx.mute(true); Sfx.names
 * Sounds are synthesised on first use from the parameters below: no audio files. */
(function (root) {
${synth}
  var SOUNDS = ${JSON.stringify(sounds)};
  var ctx = null, master = null, cache = {}, muted = false, volume = 1;
  function context() {
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
    }
    return ctx;
  }
  function buffer(name) {
    if (cache[name]) return cache[name];
    var def = SOUNDS[name];
    if (!def) throw new Error('Sfx: unknown sound "' + name + '" (known: ' + Object.keys(SOUNDS).join(', ') + ')');
    var c = context();
    var data = renderSound(def, c.sampleRate, 1);
    var b = c.createBuffer(1, data.length, c.sampleRate);
    b.getChannelData(0).set(data);
    cache[name] = b;
    return b;
  }
  function unlock() { var c = context(); if (c && c.state === 'suspended') c.resume(); }
  function play(name, opts) {
    var c = context();
    if (!c || muted) return null;
    if (c.state === 'suspended') c.resume();
    var src = c.createBufferSource();
    src.buffer = buffer(name);
    var semis = (opts && opts.pitch) || 0;
    if (opts && opts.vary) semis += (Math.random() * 2 - 1) * opts.vary;
    src.playbackRate.value = Math.pow(2, semis / 12);
    var g = c.createGain();
    g.gain.value = opts && opts.volume !== undefined ? opts.volume : 1;
    src.connect(g);
    g.connect(master);
    src.start();
    return src;
  }
  function preload() { if (context()) Object.keys(SOUNDS).forEach(buffer); }
  function setVolume(v) { volume = v; if (master) master.gain.value = v; }
  function mute(m) { muted = m === undefined ? !muted : !!m; return muted; }
  if (root.addEventListener) {
    var once = function () { unlock(); root.removeEventListener('pointerdown', once, true); root.removeEventListener('keydown', once, true); };
    root.addEventListener('pointerdown', once, true);
    root.addEventListener('keydown', once, true);
  }
  root.Sfx = { play: play, unlock: unlock, preload: preload, setVolume: setVolume, mute: mute, names: Object.keys(SOUNDS), sounds: SOUNDS, render: renderSound };
})(typeof window !== 'undefined' ? window : globalThis);
`;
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

function shortPath(p) {
  const rel = relative(process.cwd(), p);
  return rel === '' ? '.' : rel.startsWith('..') ? p : rel;
}

/** Renders resolved sounds to `out`: WAVs, preview, optional runtime. Returns per-sound stats. */
export function writeSounds(sounds, out, args, warnings) {
  const rate = Number(args.rate ?? 44100);
  if (![8000, 11025, 16000, 22050, 32000, 44100, 48000].includes(rate)) throw new SfxError('--rate must be one of 8000, 11025, 16000, 22050, 32000, 44100, 48000');
  mkdirSync(out, { recursive: true });
  const items = [];
  for (const [name, def] of Object.entries(sounds)) {
    let samples = renderSound(def, rate, 1);
    if (args.normalize) samples = normalize(samples, typeof args.normalize === 'string' ? Number(args.normalize) : -20);
    const wav = encodeWav(samples, rate);
    writeFileSync(join(out, `${name}.wav`), wav);
    const stats = measure(samples, rate);
    if (stats.clipped > 8) warnings.push(`${name}: ${stats.clipped} clipped samples; lower "volume" or "punch"`);
    if (stats.audible < 0.02) warnings.push(`${name}: almost silent (audible for ${(stats.audible * 1000).toFixed(0)} ms); check minFreq, volume and the envelope`);
    items.push({ name, def, samples, stats, rate, bytes: wav.length });
  }
  const written = ['*.wav'];
  if (!args['no-preview']) {
    writeFileSync(join(out, 'preview.png'), encodePng(renderPreview(items)));
    written.push('preview.png');
  }
  if (args.js) {
    writeFileSync(join(out, 'sfx.js'), sfxJs(sounds));
    written.push('sfx.js');
  }
  return { items, written };
}

function report(items, out, written, warnings) {
  const rel = shortPath(out);
  console.log(`sfx-forge: ${items.length} sound(s) → ${rel}`);
  for (const it of items) {
    const kind = it.def.type === 'jingle' ? 'jingle' : it.def.wave;
    const m = it.stats;
    console.log(`  ${it.name.padEnd(14)} ${kind.padEnd(8)} ${m.seconds.toFixed(2)}s  peak ${m.peakDb.toFixed(1).padStart(5)} dBFS  rms ${m.rmsDb.toFixed(1).padStart(5)} dBFS  ${(it.bytes / 1024).toFixed(0)} KB`);
  }
  console.log(`wrote ${written.map((w) => join(rel, w)).join(', ')}`);
  if (warnings.length) console.log('warnings:\n' + warnings.map((w) => '  - ' + w).join('\n'));
  if (written.includes('preview.png')) console.log(`check the shapes: open ${join(rel, 'preview.png')}`);
}

function main(argv) {
  const args = parseArgs(argv);
  const [cmd, ...rest] = args._;
  switch (cmd) {
    case 'list':
      console.log(`presets: ${PRESETS.join(', ')}\nwaves: ${WAVES.join(', ')}\nparameters (range):`);
      for (const [k, [lo, hi]] of Object.entries(SPECS)) console.log(`  ${k.padEnd(13)} ${lo} .. ${hi}   (default ${BASE_SFX[k]})`);
      return 0;
    case 'show': {
      if (!rest[0]) throw new SfxError('usage: sfx.mjs show <preset> [--seed S]');
      const warnings = [];
      const def = resolveSound(rest[0], { preset: rest[0], seed: Number(args.seed ?? 1) }, warnings);
      console.log(JSON.stringify(def, null, 2));
      return 0;
    }
    case 'make': {
      if (rest.length === 0) throw new SfxError(`usage: sfx.mjs make <preset>... (presets: ${PRESETS.join(', ')})`);
      const variants = Number(args.variants ?? 1);
      const seed0 = Number(args.seed ?? 1);
      if (!Number.isInteger(variants) || variants < 1 || variants > 50) throw new SfxError('--variants must be 1 to 50');
      const warnings = [];
      const sounds = {};
      for (const kind of rest) {
        if (!PRESETS.includes(kind)) throw new SfxError(`"${kind}" is not a preset${suggest(kind, PRESETS)}; presets: ${PRESETS.join(', ')}`);
        for (let v = 0; v < variants; v++) {
          const name = variants === 1 ? kind : `${kind}_${v + 1}`;
          sounds[name] = { _from: `${kind} seed ${seed0 + v}`, ...resolveSound(name, { preset: kind, seed: seed0 + v }, warnings) };
        }
      }
      const out = resolve(args.out ?? 'sfx');
      const clean = Object.fromEntries(Object.entries(sounds).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).filter(([kk]) => kk !== '_from'))]));
      const { items, written } = writeSounds(clean, out, args, warnings);
      writeFileSync(join(out, 'sounds.json'), JSON.stringify(sounds, null, 2) + '\n');
      report(items, out, ['sounds.json', ...written], warnings);
      return 0;
    }
    case 'render': {
      const file = rest[0];
      if (!file) throw new SfxError('usage: sfx.mjs render <sounds.json> [--out DIR] [--only a,b] [--js]');
      let raw;
      try { raw = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new SfxError(`cannot read ${file}: ${e.message}`); }
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new SfxError(`${file}: expected an object of name → sound`);
      const only = args.only ? String(args.only).split(',') : null;
      const warnings = [];
      const sounds = {};
      for (const [name, def] of Object.entries(raw)) {
        if (!/^[A-Za-z0-9_-]+$/.test(name)) throw new SfxError(`sound name "${name}": use letters, digits, _ and - only`);
        if (only && !only.includes(name)) continue;
        sounds[name] = resolveSound(name, def, warnings);
      }
      if (Object.keys(sounds).length === 0) throw new SfxError('no sounds to render');
      const out = resolve(args.out ?? join(dirname(file), basename(file, extname(file))));
      const { items, written } = writeSounds(sounds, out, args, warnings);
      report(items, out, written, warnings);
      return 0;
    }
    default:
      console.log(`usage:
  node sfx.mjs list
  node sfx.mjs show <preset> [--seed S]
  node sfx.mjs make <preset>... [--variants N] [--seed S] [--out DIR] [--js] [--normalize [dB]] [--rate HZ]
  node sfx.mjs render <sounds.json> [--out DIR] [--only a,b] [--js] [--normalize [dB]] [--rate HZ]
presets: ${PRESETS.join(', ')}`);
      return cmd ? 2 : 0;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    if (e instanceof SfxError) {
      console.error(`error: ${e.message}`);
      process.exitCode = 1;
    } else throw e;
  }
}
