/** Measures what a Feel can actually do by running the physics on a flat test strip. */
import type { Level } from './level.ts';
import { SOLID, createLevel } from './level.ts';
import type { Feel } from './physics.ts';
import { EV_JUMP, PH, PW, bodyAtTile, stepBody } from './physics.ts';

export interface JumpProfile {
  /** Peak height of a full jump, feet above the take-off surface, in tiles. */
  height: number;
  /** Peak height of the shortest possible hop. */
  hopHeight: number;
  /** Horizontal distance of a full-speed full jump landing at the same height. */
  distance: number;
  airtime: number;
  /** Full-speed full-jump arc as [dx, rise] pairs relative to take-off (rise > 0 is up). */
  arc: number[];
  /** Shortest hop arc from standstill-to-full-speed take-off, same format. */
  hopArc: number[];
}

const FLOOR = 70;
let strip: Level | null = null;

function testStrip(): Level {
  if (strip) return strip;
  const lvl = createLevel(1000, 80);
  for (let y = FLOOR; y < 80; y++) for (let x = 0; x < lvl.width; x++) lvl.tiles[y * lvl.width + x] = SOLID;
  strip = lvl;
  return lvl;
}

function simulate(feel: Feel, holdFrames: number): { arc: number[]; airtime: number; height: number } {
  const level = testStrip();
  const b = bodyAtTile(2, FLOOR - 1);
  b.onGround = true;
  const runFrames = Math.min(240, Math.ceil(feel.runSpeed / Math.max(1, feel.groundAccel) / (1 / 60)) + 3);
  for (let f = 0; f < runFrames; f++) stepBody(b, { x: 1, jump: false, down: false }, feel, level);
  const arc: number[] = [];
  let ox = 0;
  let oy = 0;
  let height = 0;
  let frames = 0;
  let jumped = false;
  for (let f = 0; f < 600; f++) {
    const ev = stepBody(b, { x: 1, jump: f < holdFrames, down: false }, feel, level);
    if (ev & EV_JUMP) {
      jumped = true;
      ox = b.x + PW / 2 - b.vx / 60;
      oy = FLOOR;
      arc.push(0, 0);
    }
    if (!jumped) continue;
    frames++;
    const rise = oy - (b.y + PH);
    height = Math.max(height, rise);
    arc.push(b.x + PW / 2 - ox, rise);
    if (b.onGround) break;
  }
  return { arc, airtime: frames / 60, height };
}

const cache = new Map<string, JumpProfile>();

export function measureJump(feel: Feel): JumpProfile {
  const key = JSON.stringify(feel);
  const hit = cache.get(key);
  if (hit) return hit;
  const full = simulate(feel, 600);
  const hop = simulate(feel, 1);
  const distance = full.arc.length >= 2 ? full.arc[full.arc.length - 2] : 0;
  const prof: JumpProfile = { height: full.height, hopHeight: hop.height, distance, airtime: full.airtime, arc: full.arc, hopArc: hop.arc };
  if (cache.size > 64) cache.clear();
  cache.set(key, prof);
  return prof;
}

/** Furthest horizontal travel at which the full-jump arc is still at least `rise` tiles up. */
export function reachAt(p: JumpProfile, rise: number): number {
  let best = -1;
  for (let i = 0; i < p.arc.length; i += 2) if (p.arc[i + 1] >= rise) best = Math.max(best, p.arc[i]);
  return best;
}
