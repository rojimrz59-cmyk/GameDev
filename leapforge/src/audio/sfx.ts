/**
 * Procedural sound-effect synthesiser.
 *
 * Every parameter is in a real unit (Hz, seconds, octaves per second, semitones) so a designer can
 * reason about it, and rendering is deterministic: the same parameters and seed give the same
 * samples, which makes sounds shareable as a few numbers instead of audio files.
 */
import type { ParamSpec } from '../core/params.ts';
import { clamp, roundTo, sanitize } from '../core/params.ts';
import type { Rng } from '../core/rng.ts';
import { chance, mulberry32, pick, range } from '../core/rng.ts';

export const WAVES = ['square', 'saw', 'triangle', 'sine', 'noise'] as const;
export type Wave = (typeof WAVES)[number];

export interface SfxParams {
  wave: Wave;
  attack: number;
  sustain: number;
  punch: number;
  decay: number;
  freq: number;
  slide: number;
  slideAccel: number;
  minFreq: number;
  vibratoDepth: number;
  vibratoRate: number;
  arpTime: number;
  arpSemis: number;
  duty: number;
  dutySweep: number;
  repeat: number;
  lowpass: number;
  lowpassSweep: number;
  resonance: number;
  highpass: number;
  flanger: number;
  flangerSweep: number;
  crush: number;
  volume: number;
}

type NumKey = Exclude<keyof SfxParams, 'wave'>;

export const SFX_SPECS: readonly ParamSpec<NumKey>[] = [
  { key: 'attack', label: 'Attack', min: 0, max: 1, step: 0.001, unit: 's', group: 'Envelope' },
  { key: 'sustain', label: 'Sustain', min: 0, max: 2, step: 0.001, unit: 's', group: 'Envelope' },
  { key: 'punch', label: 'Punch', min: 0, max: 1, step: 0.01, group: 'Envelope', help: 'Extra loudness at the start of the sustain.' },
  { key: 'decay', label: 'Decay', min: 0, max: 2, step: 0.001, unit: 's', group: 'Envelope' },
  { key: 'freq', label: 'Pitch', min: 20, max: 4000, step: 1, unit: 'Hz', group: 'Pitch', log: true },
  { key: 'slide', label: 'Slide', min: -24, max: 24, step: 0.1, unit: 'oct/s', group: 'Pitch' },
  { key: 'slideAccel', label: 'Slide curve', min: -100, max: 100, step: 0.5, unit: 'oct/s²', group: 'Pitch' },
  { key: 'minFreq', label: 'Cut-off pitch', min: 0, max: 1000, step: 1, unit: 'Hz', group: 'Pitch', help: 'The sound stops when the pitch slides below this.' },
  { key: 'vibratoDepth', label: 'Vibrato depth', min: 0, max: 12, step: 0.1, unit: 'st', group: 'Pitch' },
  { key: 'vibratoRate', label: 'Vibrato rate', min: 0, max: 40, step: 0.1, unit: 'Hz', group: 'Pitch' },
  { key: 'arpTime', label: 'Jump at', min: 0, max: 1, step: 0.001, unit: 's', group: 'Pitch', help: 'Time of a sudden pitch jump (0 = off).' },
  { key: 'arpSemis', label: 'Jump by', min: -24, max: 24, step: 1, unit: 'st', group: 'Pitch' },
  { key: 'duty', label: 'Duty cycle', min: 0.05, max: 0.95, step: 0.01, group: 'Tone', help: 'Square-wave width: 0.5 is hollow, small values are thin and nasal.' },
  { key: 'dutySweep', label: 'Duty sweep', min: -2, max: 2, step: 0.01, unit: '/s', group: 'Tone' },
  { key: 'repeat', label: 'Retrigger every', min: 0, max: 1, step: 0.001, unit: 's', group: 'Tone', help: 'Restarts the pitch slide and jump periodically (0 = off).' },
  { key: 'lowpass', label: 'Low-pass', min: 50, max: 20000, step: 1, unit: 'Hz', group: 'Filter', log: true },
  { key: 'lowpassSweep', label: 'Low-pass sweep', min: -12, max: 12, step: 0.1, unit: 'oct/s', group: 'Filter' },
  { key: 'resonance', label: 'Resonance', min: 0, max: 0.95, step: 0.01, group: 'Filter' },
  { key: 'highpass', label: 'High-pass', min: 0, max: 5000, step: 1, unit: 'Hz', group: 'Filter' },
  { key: 'flanger', label: 'Flanger', min: 0, max: 20, step: 0.1, unit: 'ms', group: 'Effects' },
  { key: 'flangerSweep', label: 'Flanger sweep', min: -20, max: 20, step: 0.1, unit: 'ms/s', group: 'Effects' },
  { key: 'crush', label: 'Crush', min: 0, max: 1, step: 0.01, group: 'Effects', help: 'Sample-rate reduction for a crunchy, lo-fi edge.' },
  { key: 'volume', label: 'Volume', min: 0, max: 1, step: 0.01, group: 'Effects' },
];

export const BASE_SFX: SfxParams = {
  wave: 'square', attack: 0, sustain: 0.1, punch: 0, decay: 0.2, freq: 440, slide: 0, slideAccel: 0, minFreq: 0,
  vibratoDepth: 0, vibratoRate: 0, arpTime: 0, arpSemis: 0, duty: 0.5, dutySweep: 0, repeat: 0,
  lowpass: 20000, lowpassSweep: 0, resonance: 0, highpass: 0, flanger: 0, flangerSweep: 0, crush: 0, volume: 0.5,
};

export const SAMPLE_RATE = 44100;
const MAX_SECONDS = 4;

export function sfxDuration(p: SfxParams): number {
  return Math.min(MAX_SECONDS, p.attack + p.sustain + p.decay);
}

/** Renders mono samples in [-1, 1]. */
export function renderSfx(p: SfxParams, sampleRate = SAMPLE_RATE, seed = 1): Float32Array {
  const n = Math.max(1, Math.ceil(sfxDuration(p) * sampleRate));
  const out = new Float32Array(n);
  const rng = mulberry32(seed);
  const noise = new Float32Array(32);
  const refill = (): void => { for (let i = 0; i < 32; i++) noise[i] = rng() * 2 - 1; };
  refill();

  const flangeLen = 2048;
  const flangeBuf = new Float32Array(flangeLen);
  let phase = 0;
  let hpY = 0, hpX = 0;
  let ic1 = 0, ic2 = 0;
  let held = 0;
  let holdCount = 0;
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
    f = clamp(f, 1, nyquist);

    phase += f / sampleRate;
    if (phase >= 1) {
      phase -= Math.floor(phase);
      if (p.wave === 'noise') refill();
    }

    let s: number;
    switch (p.wave) {
      case 'square': s = phase < clamp(p.duty + p.dutySweep * t, 0.02, 0.98) ? 1 : -1; break;
      case 'saw': s = 2 * phase - 1; break;
      case 'triangle': s = 1 - 4 * Math.abs(phase - 0.5); break;
      case 'sine': s = Math.sin(2 * Math.PI * phase); break;
      default: s = noise[Math.floor(phase * 32) & 31];
    }

    // Envelope.
    let env: number;
    if (t < p.attack) env = t / p.attack;
    else if (t < p.attack + p.sustain) env = 1 + p.punch * (1 - (t - p.attack) / p.sustain);
    else env = p.decay > 0 ? Math.max(0, 1 - (t - p.attack - p.sustain) / p.decay) : 0;
    s *= env;

    // Resonant low-pass (TPT state-variable filter: stable at any cutoff).
    const cutoff = clamp(p.lowpass * Math.pow(2, p.lowpassSweep * t), 20, nyquist);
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

    // One-pole high-pass.
    if (p.highpass > 0) {
      const rc = 1 / (2 * Math.PI * p.highpass);
      const a = rc / (rc + 1 / sampleRate);
      hpY = a * (hpY + s - hpX);
      hpX = s;
      s = hpY;
    }

    // Flanger: mix with a delayed copy whose delay sweeps.
    if (p.flanger > 0 || p.flangerSweep !== 0) {
      flangeBuf[i % flangeLen] = s;
      const delayMs = clamp(p.flanger + p.flangerSweep * t, 0, 40);
      const d = Math.min(flangeLen - 1, Math.floor((delayMs / 1000) * sampleRate));
      s += flangeBuf[(i - d + flangeLen) % flangeLen];
    }

    // Sample-rate crush.
    if (holdN > 1) {
      if (holdCount-- <= 0) { held = s; holdCount = holdN - 1; }
      s = held;
    }

    s *= p.volume;
    out[i] = s > 1 ? 1 : s < -1 ? -1 : s;
  }

  // Short fade at the end so truncated sounds never click.
  const fade = Math.min(n, Math.floor(sampleRate * 0.004));
  for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
  return out;
}

export const PRESETS = ['coin', 'jump', 'laser', 'explosion', 'powerup', 'hit', 'blip', 'land'] as const;
export type Preset = (typeof PRESETS)[number];

const r3 = (v: number): number => roundTo(v, 0.001);

/** Generates a sound of a given family; the seed picks the variation. */
export function presetSfx(kind: Preset, seed: number): SfxParams {
  const r: Rng = mulberry32(Math.imul(seed | 0, 2654435761));
  const p: SfxParams = { ...BASE_SFX };
  switch (kind) {
    case 'coin':
      p.wave = pick(r, ['square', 'square', 'saw', 'triangle'] as const);
      p.freq = Math.round(range(r, 700, 1500));
      p.sustain = r3(range(r, 0.02, 0.08));
      p.punch = r3(range(r, 0.3, 0.6));
      p.decay = r3(range(r, 0.12, 0.35));
      if (chance(r, 0.8)) { p.arpTime = r3(range(r, 0.03, 0.08)); p.arpSemis = pick(r, [4, 5, 7, 12]); }
      p.duty = r3(range(r, 0.2, 0.5));
      break;
    case 'jump':
      p.wave = pick(r, ['square', 'square', 'triangle'] as const);
      p.freq = Math.round(range(r, 220, 480));
      p.slide = roundTo(range(r, 1.5, 4), 0.1);
      p.sustain = r3(range(r, 0.04, 0.12));
      p.decay = r3(range(r, 0.06, 0.18));
      p.duty = r3(range(r, 0.15, 0.5));
      if (chance(r, 0.4)) p.lowpass = Math.round(range(r, 2500, 9000));
      break;
    case 'laser':
      p.wave = pick(r, ['saw', 'square', 'sine'] as const);
      p.freq = Math.round(range(r, 600, 2000));
      p.slide = roundTo(range(r, -8, -2.5), 0.1);
      p.minFreq = Math.round(range(r, 60, 200));
      p.sustain = r3(range(r, 0.05, 0.15));
      p.decay = r3(range(r, 0.05, 0.25));
      p.duty = r3(range(r, 0.1, 0.5));
      p.dutySweep = r3(range(r, 0, 0.8));
      if (chance(r, 0.3)) { p.vibratoDepth = roundTo(range(r, 0.5, 3), 0.1); p.vibratoRate = roundTo(range(r, 10, 30), 0.1); }
      break;
    case 'explosion':
      p.wave = 'noise';
      p.freq = Math.round(range(r, 40, 300));
      p.slide = roundTo(range(r, -2, 0), 0.1);
      p.sustain = r3(range(r, 0.08, 0.3));
      p.punch = r3(range(r, 0.3, 0.8));
      p.decay = r3(range(r, 0.3, 0.9));
      p.lowpass = Math.round(range(r, 1500, 8000));
      p.lowpassSweep = roundTo(range(r, -3, -0.5), 0.1);
      if (chance(r, 0.4)) { p.flanger = roundTo(range(r, 1, 8), 0.1); p.flangerSweep = roundTo(range(r, -6, 6), 0.1); }
      if (chance(r, 0.3)) p.crush = r3(range(r, 0.1, 0.4));
      p.volume = 0.6;
      break;
    case 'powerup':
      p.wave = pick(r, ['square', 'triangle', 'saw'] as const);
      p.freq = Math.round(range(r, 200, 500));
      p.slide = roundTo(range(r, 0.8, 3), 0.1);
      p.sustain = r3(range(r, 0.15, 0.4));
      p.decay = r3(range(r, 0.15, 0.4));
      if (chance(r, 0.6)) p.repeat = r3(range(r, 0.06, 0.14));
      else { p.vibratoDepth = roundTo(range(r, 0.3, 1.5), 0.1); p.vibratoRate = roundTo(range(r, 6, 16), 0.1); }
      p.duty = r3(range(r, 0.2, 0.5));
      break;
    case 'hit':
      p.wave = pick(r, ['noise', 'saw', 'square'] as const);
      p.freq = Math.round(range(r, 150, 600));
      p.slide = roundTo(range(r, -6, -2), 0.1);
      p.sustain = r3(range(r, 0.02, 0.08));
      p.decay = r3(range(r, 0.08, 0.22));
      p.punch = r3(range(r, 0, 0.5));
      if (chance(r, 0.5)) p.highpass = Math.round(range(r, 100, 600));
      break;
    case 'blip':
      p.wave = pick(r, ['square', 'sine', 'triangle'] as const);
      p.freq = Math.round(range(r, 400, 1200));
      p.sustain = r3(range(r, 0.03, 0.08));
      p.decay = r3(range(r, 0.02, 0.06));
      p.duty = r3(range(r, 0.2, 0.5));
      break;
    case 'land':
      p.wave = 'noise';
      p.freq = Math.round(range(r, 50, 160));
      p.slide = roundTo(range(r, -3, -1), 0.1);
      p.sustain = r3(range(r, 0.01, 0.03));
      p.decay = r3(range(r, 0.04, 0.1));
      p.lowpass = Math.round(range(r, 600, 2000));
      p.volume = 0.35;
      break;
  }
  return p;
}

/** Fully random sound within musical bounds. */
export function randomSfx(seed: number): SfxParams {
  const r = mulberry32(Math.imul(seed | 0, 40503) + 17);
  return presetSfx(pick(r, PRESETS), Math.floor(r() * 1e9));
}

/** Nudges every numeric parameter by up to `amount` of its range; keeps silent params silent. */
export function mutateSfx(p: SfxParams, seed: number, amount = 0.06): SfxParams {
  const r = mulberry32(Math.imul(seed | 0, 97) + 3);
  const out: SfxParams = { ...p };
  for (const s of SFX_SPECS) {
    if (s.key === 'volume') continue;
    const v = p[s.key];
    if (v === 0 && s.key !== 'slide' && s.key !== 'dutySweep') continue;
    if (s.key === 'lowpass' && v >= 20000) continue;
    const span = s.log ? v * 0.5 : s.max - s.min;
    out[s.key] = roundTo(clamp(v + (r() * 2 - 1) * amount * span, s.min, s.max), s.step);
  }
  return out;
}

export function sanitizeSfx(input: unknown): SfxParams {
  const out = sanitize<SfxParams>(input, SFX_SPECS, BASE_SFX);
  const w = (input as { wave?: unknown } | null)?.wave;
  out.wave = WAVES.includes(w as Wave) ? (w as Wave) : 'square';
  return out;
}
