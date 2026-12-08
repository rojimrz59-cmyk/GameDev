/** A project bundles everything a game needs: the level, the controller feel and the sounds. */
import type { SfxParams } from '../audio/sfx.ts';
import { presetSfx, sanitizeSfx } from '../audio/sfx.ts';
import type { GenOptions } from './generator.ts';
import { DEFAULT_GEN, GEN_SPECS, generateLevel } from './generator.ts';
import type { Level } from './level.ts';
import { levelToRows, rowsToLevel } from './level.ts';
import { sanitize } from './params.ts';
import type { Feel } from './physics.ts';
import { DEFAULT_FEEL, FEEL_SPECS } from './physics.ts';

export const SOUND_EVENTS = ['jump', 'land', 'coin', 'stomp', 'hurt', 'win'] as const;
export type SoundEvent = (typeof SOUND_EVENTS)[number];
export const SOUND_LABELS: Record<SoundEvent, string> = { jump: 'Jump', land: 'Land', coin: 'Coin', stomp: 'Stomp', hurt: 'Hurt', win: 'Goal' };

export interface Project {
  title: string;
  level: Level;
  feel: Feel;
  sounds: Record<SoundEvent, SfxParams>;
  gen: GenOptions;
}

export interface ProjectFile {
  format: 'leapforge';
  version: 1;
  title: string;
  level: { rows: string[] };
  feel: Feel;
  sounds: Record<SoundEvent, SfxParams>;
  gen: GenOptions;
}

export function defaultSounds(): Record<SoundEvent, SfxParams> {
  return {
    jump: presetSfx('jump', 3),
    land: presetSfx('land', 1),
    coin: presetSfx('coin', 5),
    stomp: presetSfx('hit', 2),
    hurt: presetSfx('explosion', 4),
    win: presetSfx('powerup', 6),
  };
}

export function defaultProject(): Project {
  const gen = { ...DEFAULT_GEN };
  const { level } = generateLevel(gen, DEFAULT_FEEL);
  return { title: 'Untitled run', level, feel: { ...DEFAULT_FEEL }, sounds: defaultSounds(), gen };
}

export function projectToFile(p: Project): ProjectFile {
  return {
    format: 'leapforge',
    version: 1,
    title: p.title,
    level: { rows: levelToRows(p.level) },
    feel: { ...p.feel },
    sounds: { ...p.sounds },
    gen: { ...p.gen },
  };
}

export function projectToJSON(p: Project): string {
  return JSON.stringify(projectToFile(p), null, 1);
}

/** Validates untrusted input (an imported file or share code). Throws an Error with a readable message. */
export function projectFromFile(raw: unknown): Project {
  if (!raw || typeof raw !== 'object') throw new Error('Not a project: expected a JSON object');
  const o = raw as Record<string, unknown>;
  if (o.format !== 'leapforge') throw new Error('Not a Leapforge project (missing "format": "leapforge")');
  const lv = o.level as { rows?: unknown } | undefined;
  if (!lv || !Array.isArray(lv.rows)) throw new Error('Project has no level rows');
  const level = rowsToLevel(lv.rows as string[]);
  const feel = sanitize<Feel>(o.feel, FEEL_SPECS, DEFAULT_FEEL);
  const defaults = defaultSounds();
  const src = (o.sounds && typeof o.sounds === 'object' ? o.sounds : {}) as Record<string, unknown>;
  const sounds = {} as Record<SoundEvent, SfxParams>;
  for (const ev of SOUND_EVENTS) sounds[ev] = src[ev] ? sanitizeSfx(src[ev]) : defaults[ev];
  const g = (o.gen && typeof o.gen === 'object' ? o.gen : {}) as Record<string, unknown>;
  const gen: GenOptions = {
    ...sanitize(g, GEN_SPECS, DEFAULT_GEN),
    seed: typeof g.seed === 'number' && Number.isFinite(g.seed) ? Math.floor(Math.abs(g.seed)) % 1e9 : DEFAULT_GEN.seed,
    coins: typeof g.coins === 'boolean' ? g.coins : true,
    enemies: typeof g.enemies === 'boolean' ? g.enemies : true,
  };
  const title = typeof o.title === 'string' && o.title.trim() ? o.title.trim().slice(0, 60) : 'Untitled run';
  return { title, level, feel, sounds, gen };
}

export function projectFromJSON(text: string): Project {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('That is not valid JSON');
  }
  return projectFromFile(raw);
}

// Share codes: deflate-compressed JSON in URL-safe base64, prefixed so they are recognisable.
const CODE_PREFIX = 'LF1.';

async function pipeThrough(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function projectToCode(p: Project): Promise<string> {
  const json = JSON.stringify(projectToFile(p));
  const bytes = await pipeThrough(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  return CODE_PREFIX + toBase64Url(bytes);
}

export async function projectFromCode(code: string): Promise<Project> {
  const clean = code.trim().replace(/\s+/g, '');
  if (!clean.startsWith(CODE_PREFIX)) throw new Error('Share codes start with LF1.');
  let json: string;
  try {
    const bytes = await pipeThrough(fromBase64Url(clean.slice(CODE_PREFIX.length)), new DecompressionStream('deflate-raw'));
    json = new TextDecoder().decode(bytes);
  } catch {
    throw new Error('That share code is damaged or incomplete');
  }
  return projectFromJSON(json);
}

/** Accepts either a share code or project JSON. */
export async function importProject(text: string): Promise<Project> {
  const t = text.trim();
  if (t.startsWith(CODE_PREFIX)) return projectFromCode(t);
  return projectFromJSON(t);
}
