// Procedural sound synthesis. Deterministic: the same parameters and seed give the same samples.
// This file has no imports on purpose: sfx.mjs embeds its source verbatim in the browser runtime
// (sfx.js), so the game plays exactly what the WAV files contain. Keep it self-contained.

export const WAVES = ['square', 'saw', 'triangle', 'sine', 'noise'];

export const BASE_SFX = {
  wave: 'square', attack: 0, sustain: 0.1, punch: 0, decay: 0.2, freq: 440, slide: 0, slideAccel: 0, minFreq: 0,
  vibratoDepth: 0, vibratoRate: 0, arpTime: 0, arpSemis: 0, duty: 0.5, dutySweep: 0, repeat: 0,
  lowpass: 20000, lowpassSweep: 0, resonance: 0, highpass: 0, flanger: 0, flangerSweep: 0, crush: 0, volume: 0.5,
};

export const MAX_SECONDS = 4;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampN(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

export function sfxDuration(p) {
  return Math.min(MAX_SECONDS, p.attack + p.sustain + p.decay);
}

/** Renders one voice (mono, samples in [-1, 1]). */
export function renderSfx(p, sampleRate, seed) {
  sampleRate = sampleRate || 44100;
  const n = Math.max(1, Math.ceil(sfxDuration(p) * sampleRate));
  const out = new Float32Array(n);
  const rng = mulberry32(seed === undefined ? 1 : seed);
  const noise = new Float32Array(32);
  const refill = function () { for (let i = 0; i < 32; i++) noise[i] = rng() * 2 - 1; };
  refill();

  const flangeLen = 2048;
  const flangeBuf = new Float32Array(flangeLen);
  let phase = 0;
  let hpY = 0, hpX = 0, ic1 = 0, ic2 = 0, held = 0, holdCount = 0;
  const holdN = 1 + Math.round(p.crush * 24);
  const arpMul = Math.pow(2, p.arpSemis / 12);
  const nyquist = sampleRate * 0.45;

  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const tr = p.repeat > 0 ? t % p.repeat : t;

    let f = p.freq * Math.pow(2, p.slide * tr + 0.5 * p.slideAccel * tr * tr);
    if (p.arpTime > 0 && tr >= p.arpTime) f *= arpMul;
    if (p.vibratoDepth > 0) f *= Math.pow(2, (p.vibratoDepth / 12) * Math.sin(2 * Math.PI * p.vibratoRate * t));
    if (p.minFreq > 0 && f < p.minFreq) break;
    f = clampN(f, 1, nyquist);

    phase += f / sampleRate;
    if (phase >= 1) {
      phase -= Math.floor(phase);
      if (p.wave === 'noise') refill();
    }

    let s;
    switch (p.wave) {
      case 'square': s = phase < clampN(p.duty + p.dutySweep * t, 0.02, 0.98) ? 1 : -1; break;
      case 'saw': s = 2 * phase - 1; break;
      case 'triangle': s = 1 - 4 * Math.abs(phase - 0.5); break;
      case 'sine': s = Math.sin(2 * Math.PI * phase); break;
      default: s = noise[Math.floor(phase * 32) & 31];
    }

    let env;
    if (t < p.attack) env = t / p.attack;
    else if (t < p.attack + p.sustain) env = 1 + p.punch * (1 - (t - p.attack) / p.sustain);
    else env = p.decay > 0 ? Math.max(0, 1 - (t - p.attack - p.sustain) / p.decay) : 0;
    s *= env;

    // Resonant low-pass (TPT state-variable filter: stable at any cut-off).
    const cutoff = clampN(p.lowpass * Math.pow(2, p.lowpassSweep * t), 20, nyquist);
    if (cutoff < nyquist * 0.99 || p.resonance > 0) {
      const g = Math.tan((Math.PI * cutoff) / sampleRate);
      const k = 2 - 2 * p.resonance;
      const a1 = 1 / (1 + g * (g + k));
      const a2 = g * a1;
      const a3 = g * a2;
      const v3 = s - ic2;
      const v1 = a1 * ic1 + a2 * v3;
      const v2 = ic2 + a2 * ic1 + a3 * v3;
      ic1 = 2 * v1 - ic1;
      ic2 = 2 * v2 - ic2;
      s = v2;
    }

    if (p.highpass > 0) {
      const rc = 1 / (2 * Math.PI * p.highpass);
      const a = rc / (rc + 1 / sampleRate);
      hpY = a * (hpY + s - hpX);
      hpX = s;
      s = hpY;
    }

    if (p.flanger > 0 || p.flangerSweep !== 0) {
      flangeBuf[i % flangeLen] = s;
      const delayMs = clampN(p.flanger + p.flangerSweep * t, 0, 40);
      const d = Math.min(flangeLen - 1, Math.floor((delayMs / 1000) * sampleRate));
      s += flangeBuf[(i - d + flangeLen) % flangeLen];
    }

    if (holdN > 1) {
      if (holdCount-- <= 0) { held = s; holdCount = holdN - 1; }
      s = held;
    }

    s *= p.volume;
    out[i] = s > 1 ? 1 : s < -1 ? -1 : s;
  }

  const fade = Math.min(n, Math.floor(sampleRate * 0.004));
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
  return out;
}

// ---------------------------------------------------------------------------------------------
// Jingles: a note sequence played by one voice.

const PITCH_CLASS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C5 E5 G5:2 - C6:3" → [{ midi, len }]; "-" or "r" is a rest, ":n" a length in steps. */
export function parseNotes(text) {
  const out = [];
  for (const tok of String(text).trim().split(/\s+/)) {
    if (!tok) continue;
    const m = /^([A-Ga-g])([#b]?)(-?\d)(?::(\d+(?:\.\d+)?))?$|^([-rR])(?::(\d+(?:\.\d+)?))?$/.exec(tok);
    if (!m) throw new Error('bad note "' + tok + '" (expected like C5, F#4, Bb3, C5:2, or - for a rest)');
    if (m[5]) { out.push({ midi: null, len: m[6] ? Number(m[6]) : 1 }); continue; }
    const pc = PITCH_CLASS[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    out.push({ midi: 12 * (Number(m[3]) + 1) + pc, len: m[4] ? Number(m[4]) : 1 });
  }
  if (out.length === 0) throw new Error('a jingle needs at least one note');
  return out;
}

export function jingleVoice(j) {
  const v = Object.assign({}, BASE_SFX, { wave: 'square', duty: 0.25, attack: 0.004, sustain: 0.03, decay: 0.12, volume: 0.35 });
  return Object.assign(v, j.voice || {});
}

export function jingleDuration(j) {
  const notes = parseNotes(j.notes);
  const step = j.step || 0.1;
  const v = jingleVoice(j);
  let t = 0, end = 0;
  for (const n of notes) {
    if (n.midi !== null) end = Math.max(end, t + v.attack + v.sustain + (n.len - 1) * step + v.decay);
    t += n.len * step;
  }
  return Math.min(MAX_SECONDS, Math.max(end, t));
}

export function renderJingle(j, sampleRate, seed) {
  sampleRate = sampleRate || 44100;
  const notes = parseNotes(j.notes);
  const step = j.step || 0.1;
  const voice = jingleVoice(j);
  const total = Math.max(1, Math.ceil(jingleDuration(j) * sampleRate));
  const out = new Float32Array(total);
  let t = 0;
  notes.forEach(function (n, i) {
    if (n.midi !== null) {
      const p = Object.assign({}, voice, {
        freq: 440 * Math.pow(2, (n.midi + (j.transpose || 0) - 69) / 12),
        sustain: voice.sustain + (n.len - 1) * step,
      });
      const s = renderSfx(p, sampleRate, (seed === undefined ? 1 : seed) + i);
      const o = Math.round(t * sampleRate);
      for (let k = 0; k < s.length && o + k < total; k++) out[o + k] += s[k];
    }
    t += n.len * step;
  });
  for (let k = 0; k < total; k++) out[k] = out[k] > 1 ? 1 : out[k] < -1 ? -1 : out[k];
  return out;
}

/** Renders a sound definition: an effect (SFX parameters) or a jingle ({ type: 'jingle', ... }). */
export function renderSound(def, sampleRate, seed) {
  return def.type === 'jingle' ? renderJingle(def, sampleRate, seed) : renderSfx(def, sampleRate, seed);
}

// ---------------------------------------------------------------------------------------------
// Presets: a family name plus a seed picks one variation.

export const PRESETS = ['coin', 'jump', 'laser', 'explosion', 'powerup', 'hit', 'blip', 'land', 'dash', 'bounce', 'ui', 'win', 'lose', 'levelup'];

function range(r, lo, hi) { return lo + r() * (hi - lo); }
function pick(r, list) { return list[Math.floor(r() * list.length) % list.length]; }
function chance(r, p) { return r() < p; }
function rnd(v, step) { return Math.round(v / step) * step; }
function r3(v) { return Math.round(v * 1000) / 1000; }
function r1(v) { return Math.round(v * 10) / 10; }

export function presetSound(kind, seed) {
  const r = mulberry32(Math.imul(seed | 0, 2654435761));
  const p = Object.assign({}, BASE_SFX);
  switch (kind) {
    case 'coin':
      p.wave = pick(r, ['square', 'square', 'saw', 'triangle']);
      p.freq = Math.round(range(r, 700, 1500));
      p.sustain = r3(range(r, 0.02, 0.08));
      p.punch = r3(range(r, 0.3, 0.6));
      p.decay = r3(range(r, 0.12, 0.35));
      if (chance(r, 0.8)) { p.arpTime = r3(range(r, 0.03, 0.08)); p.arpSemis = pick(r, [4, 5, 7, 12]); }
      p.duty = r3(range(r, 0.2, 0.5));
      return p;
    case 'jump':
      p.wave = pick(r, ['square', 'square', 'triangle']);
      p.freq = Math.round(range(r, 220, 480));
      p.slide = r1(range(r, 1.5, 4));
      p.sustain = r3(range(r, 0.04, 0.12));
      p.decay = r3(range(r, 0.06, 0.18));
      p.duty = r3(range(r, 0.15, 0.5));
      if (chance(r, 0.4)) p.lowpass = Math.round(range(r, 2500, 9000));
      return p;
    case 'laser':
      p.wave = pick(r, ['saw', 'square', 'sine']);
      p.freq = Math.round(range(r, 600, 2000));
      p.slide = r1(range(r, -8, -2.5));
      p.minFreq = Math.round(range(r, 60, 200));
      p.sustain = r3(range(r, 0.05, 0.15));
      p.decay = r3(range(r, 0.05, 0.25));
      p.duty = r3(range(r, 0.1, 0.5));
      p.dutySweep = r3(range(r, 0, 0.8));
      if (chance(r, 0.3)) { p.vibratoDepth = r1(range(r, 0.5, 3)); p.vibratoRate = r1(range(r, 10, 30)); }
      return p;
    case 'explosion':
      p.wave = 'noise';
      p.freq = Math.round(range(r, 40, 300));
      p.slide = r1(range(r, -2, 0));
      p.sustain = r3(range(r, 0.08, 0.3));
      p.punch = r3(range(r, 0.3, 0.8));
      p.decay = r3(range(r, 0.3, 0.9));
      p.lowpass = Math.round(range(r, 1500, 8000));
      p.lowpassSweep = r1(range(r, -3, -0.5));
      if (chance(r, 0.4)) { p.flanger = r1(range(r, 1, 8)); p.flangerSweep = r1(range(r, -6, 6)); }
      if (chance(r, 0.3)) p.crush = r3(range(r, 0.1, 0.4));
      p.volume = 0.6;
      return p;
    case 'powerup':
      p.wave = pick(r, ['square', 'triangle', 'saw']);
      p.freq = Math.round(range(r, 200, 500));
      p.slide = r1(range(r, 0.8, 3));
      p.sustain = r3(range(r, 0.15, 0.4));
      p.decay = r3(range(r, 0.15, 0.4));
      if (chance(r, 0.6)) p.repeat = r3(range(r, 0.06, 0.14));
      else { p.vibratoDepth = r1(range(r, 0.3, 1.5)); p.vibratoRate = r1(range(r, 6, 16)); }
      p.duty = r3(range(r, 0.2, 0.5));
      return p;
    case 'hit':
      p.wave = pick(r, ['noise', 'saw', 'square']);
      p.freq = Math.round(range(r, 150, 600));
      p.slide = r1(range(r, -6, -2));
      p.sustain = r3(range(r, 0.02, 0.08));
      p.decay = r3(range(r, 0.08, 0.22));
      p.punch = r3(range(r, 0, 0.5));
      if (chance(r, 0.5)) p.highpass = Math.round(range(r, 100, 600));
      return p;
    case 'blip':
      p.wave = pick(r, ['square', 'sine', 'triangle']);
      p.freq = Math.round(range(r, 400, 1200));
      p.sustain = r3(range(r, 0.03, 0.08));
      p.decay = r3(range(r, 0.02, 0.06));
      p.duty = r3(range(r, 0.2, 0.5));
      return p;
    case 'land':
      p.wave = 'noise';
      p.freq = Math.round(range(r, 50, 160));
      p.slide = r1(range(r, -3, -1));
      p.sustain = r3(range(r, 0.01, 0.03));
      p.decay = r3(range(r, 0.04, 0.1));
      p.lowpass = Math.round(range(r, 600, 2000));
      p.volume = 0.35;
      return p;
    case 'dash':
      p.wave = 'noise';
      p.freq = Math.round(range(r, 400, 1200));
      p.attack = r3(range(r, 0.03, 0.08));
      p.sustain = r3(range(r, 0.04, 0.1));
      p.decay = r3(range(r, 0.12, 0.3));
      p.lowpass = Math.round(range(r, 500, 1400));
      p.lowpassSweep = r1(range(r, 1.5, 4));
      p.resonance = r3(range(r, 0.3, 0.7));
      p.volume = 0.5;
      return p;
    case 'bounce':
      p.wave = pick(r, ['sine', 'triangle', 'square']);
      p.freq = Math.round(range(r, 140, 300));
      p.slide = r1(range(r, 3, 6));
      p.slideAccel = rnd(range(r, -40, -18), 0.5);
      p.sustain = r3(range(r, 0.08, 0.16));
      p.decay = r3(range(r, 0.12, 0.25));
      p.vibratoDepth = r1(range(r, 0.4, 1.4));
      p.vibratoRate = r1(range(r, 14, 26));
      p.duty = 0.5;
      return p;
    case 'ui':
      p.wave = pick(r, ['square', 'sine', 'triangle']);
      p.freq = Math.round(range(r, 1400, 2600));
      p.sustain = r3(range(r, 0.005, 0.02));
      p.decay = r3(range(r, 0.02, 0.05));
      p.duty = r3(range(r, 0.3, 0.5));
      p.highpass = 300;
      p.volume = 0.3;
      return p;
    case 'win':
      return {
        type: 'jingle',
        notes: pick(r, ['C5 E5 G5 C6:3', 'G4 C5 E5 G5 - E5 G5:4', 'C5 C5 C5 G5:3', 'E5 G5 C6 E6:3', 'C5 E5 D5 F5 E5 G5:4']),
        step: r3(range(r, 0.07, 0.11)),
        transpose: Math.round(range(r, -3, 4)),
        voice: { wave: pick(r, ['square', 'square', 'triangle']), duty: pick(r, [0.125, 0.25, 0.5]), decay: r3(range(r, 0.08, 0.16)), volume: 0.35 },
      };
    case 'lose':
      return {
        type: 'jingle',
        notes: pick(r, ['G4 F#4 F4 E4:4', 'C5 G4 E4 C4:4', 'E4 D#4 D4 C#4:5', 'A4 E4 C4:4']),
        step: r3(range(r, 0.16, 0.24)),
        transpose: Math.round(range(r, -3, 2)),
        voice: { wave: pick(r, ['triangle', 'square', 'saw']), duty: 0.5, decay: r3(range(r, 0.15, 0.3)), vibratoDepth: 0.15, vibratoRate: 6, volume: 0.35, lowpass: 4000 },
      };
    case 'levelup':
      return {
        type: 'jingle',
        notes: pick(r, ['C5 E5 G5 C6 E6 G6 C7:3', 'C5 D5 E5 G5 A5 C6:3', 'G4 B4 D5 G5 B5 D6 G6:3']),
        step: r3(range(r, 0.045, 0.06)),
        transpose: Math.round(range(r, -2, 3)),
        voice: { wave: pick(r, ['square', 'triangle']), duty: 0.25, decay: r3(range(r, 0.06, 0.1)), volume: 0.3 },
      };
    default:
      throw new Error('unknown preset "' + kind + '" (presets: ' + PRESETS.join(', ') + ')');
  }
}
