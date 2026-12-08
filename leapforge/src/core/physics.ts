/**
 * Platformer physics shared by the game, the reachability solver and the level generator.
 * Being one deterministic function is the point: the solver's verdict is about the real game.
 *
 * Fixed step of 1/60 s, semi-implicit Euler, axis-separated tile collision with sub-steps so
 * no setting can tunnel through a one-tile wall.
 */
import type { Level } from './level.ts';
import { ONEWAY, SPIKE, getTile, isSolidAt, spikePointsDown } from './level.ts';
import type { ParamSpec } from './params.ts';

export const DT = 1 / 60;
export const PW = 0.7;
export const PH = 0.9;
const EPS = 1e-6;
const MAX_SUBSTEP = 0.45;

export interface Feel {
  runSpeed: number;
  groundAccel: number;
  groundDecel: number;
  airAccel: number;
  airDecel: number;
  jumpHeight: number;
  timeToApex: number;
  fallGravityMult: number;
  jumpCutMult: number;
  maxFallSpeed: number;
  coyoteTime: number;
  jumpBuffer: number;
}

export const DEFAULT_FEEL: Feel = {
  runSpeed: 8.5,
  groundAccel: 70,
  groundDecel: 85,
  airAccel: 45,
  airDecel: 18,
  jumpHeight: 3.6,
  timeToApex: 0.36,
  fallGravityMult: 1.7,
  jumpCutMult: 3,
  maxFallSpeed: 20,
  coyoteTime: 0.09,
  jumpBuffer: 0.11,
};

export const FEEL_PRESETS: Record<string, Feel> = {
  Tight: DEFAULT_FEEL,
  Floaty: { ...DEFAULT_FEEL, runSpeed: 7, groundAccel: 35, groundDecel: 40, airAccel: 30, airDecel: 6, jumpHeight: 4.2, timeToApex: 0.55, fallGravityMult: 1.1, jumpCutMult: 1.8, maxFallSpeed: 12, coyoteTime: 0.12, jumpBuffer: 0.12 },
  Heavy: { ...DEFAULT_FEEL, runSpeed: 7.5, groundAccel: 45, groundDecel: 120, airAccel: 22, airDecel: 10, jumpHeight: 3, timeToApex: 0.3, fallGravityMult: 2.6, jumpCutMult: 3.5, maxFallSpeed: 28, coyoteTime: 0.06, jumpBuffer: 0.08 },
  Slippery: { ...DEFAULT_FEEL, runSpeed: 10, groundAccel: 20, groundDecel: 9, airAccel: 18, airDecel: 4, jumpHeight: 3.4, timeToApex: 0.38 },
  Snappy: { ...DEFAULT_FEEL, runSpeed: 11, groundAccel: 160, groundDecel: 200, airAccel: 120, airDecel: 80, jumpHeight: 3.8, timeToApex: 0.3, fallGravityMult: 2.2, jumpCutMult: 4, maxFallSpeed: 24, coyoteTime: 0.1, jumpBuffer: 0.13 },
};

export const FEEL_SPECS: readonly ParamSpec<keyof Feel>[] = [
  { key: 'runSpeed', label: 'Top speed', min: 3, max: 20, step: 0.1, unit: 'tiles/s', group: 'Run' },
  { key: 'groundAccel', label: 'Ground acceleration', min: 5, max: 250, step: 1, unit: 'tiles/s²', group: 'Run' },
  { key: 'groundDecel', label: 'Ground braking', min: 5, max: 250, step: 1, unit: 'tiles/s²', group: 'Run' },
  { key: 'airAccel', label: 'Air control', min: 0, max: 250, step: 1, unit: 'tiles/s²', group: 'Run' },
  { key: 'airDecel', label: 'Air drag', min: 0, max: 250, step: 1, unit: 'tiles/s²', group: 'Run' },
  { key: 'jumpHeight', label: 'Jump height', min: 1, max: 8, step: 0.1, unit: 'tiles', group: 'Jump' },
  { key: 'timeToApex', label: 'Time to apex', min: 0.15, max: 0.8, step: 0.01, unit: 's', group: 'Jump' },
  { key: 'fallGravityMult', label: 'Fall gravity', min: 0.5, max: 4, step: 0.05, unit: '×', group: 'Jump', help: 'Gravity multiplier while falling. Above 1 makes jumps feel less floaty.' },
  { key: 'jumpCutMult', label: 'Release gravity', min: 1, max: 8, step: 0.1, unit: '×', group: 'Jump', help: 'Gravity multiplier while rising with the button released. Controls variable jump height.' },
  { key: 'maxFallSpeed', label: 'Max fall speed', min: 5, max: 40, step: 0.5, unit: 'tiles/s', group: 'Jump' },
  { key: 'coyoteTime', label: 'Coyote time', min: 0, max: 0.25, step: 0.01, unit: 's', group: 'Forgiveness', help: 'Grace period to jump after running off a ledge.' },
  { key: 'jumpBuffer', label: 'Jump buffer', min: 0, max: 0.25, step: 0.01, unit: 's', group: 'Forgiveness', help: 'A jump pressed this long before landing still fires.' },
];

export function gravityOf(feel: Feel): number {
  return (2 * feel.jumpHeight) / (feel.timeToApex * feel.timeToApex);
}

export function jumpVelocityOf(feel: Feel): number {
  return (2 * feel.jumpHeight) / feel.timeToApex;
}

export interface Input {
  x: number; // -1, 0 or 1
  jump: boolean;
  down: boolean;
}

export const NO_INPUT: Input = { x: 0, jump: false, down: false };

export interface Body {
  x: number; // top-left corner
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  onOneWay: boolean;
  coyote: number;
  buffer: number;
  prevJump: boolean;
  dropTimer: number;
  facing: number;
  /** Vertical speed at the moment of the last landing (for dust and squash). */
  impact: number;
}

export const EV_JUMP = 1;
export const EV_LAND = 2;
export const EV_BONK = 4;
export const EV_DIE = 8;

export function makeBody(x: number, y: number): Body {
  return { x, y, vx: 0, vy: 0, onGround: false, onOneWay: false, coyote: 0, buffer: 0, prevJump: false, dropTimer: 0, facing: 1, impact: 0 };
}

/** Body standing in tile (tx, ty): centred horizontally, feet on the tile's bottom edge. */
export function bodyAtTile(tx: number, ty: number): Body {
  return makeBody(tx + 0.5 - PW / 2, ty + 1 - PH);
}

export function resetBody(b: Body, x: number, y: number): void {
  b.x = x; b.y = y; b.vx = 0; b.vy = 0; b.onGround = false; b.onOneWay = false;
  b.coyote = 0; b.buffer = 0; b.prevJump = false; b.dropTimer = 0; b.facing = 1; b.impact = 0;
}

export function copyBody(dst: Body, src: Body): void {
  Object.assign(dst, src);
}

function approach(v: number, target: number, delta: number): number {
  return v < target ? Math.min(v + delta, target) : Math.max(v - delta, target);
}

export interface Mover {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** Moves horizontally by dx against solid tiles. Returns true when a wall stopped it. */
export function moveX(o: Mover, w: number, h: number, level: Level, dx: number): boolean {
  let remaining = dx;
  while (remaining !== 0) {
    const step = remaining > MAX_SUBSTEP ? MAX_SUBSTEP : remaining < -MAX_SUBSTEP ? -MAX_SUBSTEP : remaining;
    remaining -= step;
    o.x += step;
    const r0 = Math.floor(o.y);
    const r1 = Math.floor(o.y + h - EPS);
    if (step > 0) {
      const c = Math.floor(o.x + w - EPS);
      for (let r = r0; r <= r1; r++) {
        if (isSolidAt(level, c, r)) { o.x = c - w; o.vx = 0; return true; }
      }
    } else {
      const c = Math.floor(o.x);
      for (let r = r0; r <= r1; r++) {
        if (isSolidAt(level, c, r)) { o.x = c + 1; o.vx = 0; return true; }
      }
    }
  }
  return false;
}

export const LAND_SOLID = 1;
export const LAND_ONEWAY = 2;
export const BONK = 3;

/** Moves vertically by dy. Returns 0, LAND_SOLID, LAND_ONEWAY (supported only by platforms) or BONK. */
export function moveY(o: Mover, w: number, h: number, level: Level, dy: number, ignoreOneWay: boolean): number {
  let remaining = dy;
  while (remaining !== 0) {
    const step = remaining > MAX_SUBSTEP ? MAX_SUBSTEP : remaining < -MAX_SUBSTEP ? -MAX_SUBSTEP : remaining;
    remaining -= step;
    const prevBottom = o.y + h;
    o.y += step;
    const c0 = Math.floor(o.x + EPS);
    const c1 = Math.floor(o.x + w - EPS);
    if (step > 0) {
      const r = Math.floor(o.y + h - EPS);
      let hit = false;
      let solid = false;
      for (let c = c0; c <= c1; c++) {
        if (isSolidAt(level, c, r)) { hit = true; solid = true; }
        else if (!ignoreOneWay && getTile(level, c, r) === ONEWAY && prevBottom <= r + 1e-4) hit = true;
      }
      if (hit) { o.y = r - h; o.vy = 0; return solid ? LAND_SOLID : LAND_ONEWAY; }
    } else {
      const r = Math.floor(o.y);
      for (let c = c0; c <= c1; c++) {
        if (isSolidAt(level, c, r)) { o.y = r + 1; o.vy = 0; return BONK; }
      }
    }
  }
  return 0;
}

/** True when the box touches a spike's hazard area. */
export function touchesSpike(x: number, y: number, w: number, h: number, level: Level): boolean {
  const c0 = Math.floor(x);
  const c1 = Math.floor(x + w - EPS);
  const r0 = Math.floor(y);
  const r1 = Math.floor(y + h - EPS);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (getTile(level, c, r) !== SPIKE) continue;
      const down = spikePointsDown(level, c, r);
      const hx0 = c + 0.12, hx1 = c + 0.88;
      const hy0 = down ? r : r + 0.45;
      const hy1 = down ? r + 0.55 : r + 1;
      if (x + 0.06 < hx1 && x + w - 0.06 > hx0 && y < hy1 && y + h > hy0) return true;
    }
  }
  return false;
}

/**
 * Advances the player one fixed step. Mutates the body and returns event flags (EV_*).
 */
export function stepBody(b: Body, input: Input, feel: Feel, level: Level): number {
  let ev = 0;
  const g = gravityOf(feel);
  const ix = input.x > 0 ? 1 : input.x < 0 ? -1 : 0;

  // Horizontal speed: accelerate toward the target, brake harder when reversing.
  let a = b.onGround ? (ix !== 0 ? feel.groundAccel : feel.groundDecel) : ix !== 0 ? feel.airAccel : feel.airDecel;
  if (ix !== 0 && b.vx * ix < 0) a = Math.max(a, b.onGround ? feel.groundDecel : feel.airDecel);
  const vx0 = b.vx;
  b.vx = approach(b.vx, ix * feel.runSpeed, a * DT);
  if (ix !== 0) b.facing = ix;

  // Coyote time and jump buffer.
  const pressed = input.jump && !b.prevJump;
  b.prevJump = input.jump;
  if (b.onGround) b.coyote = feel.coyoteTime;
  else b.coyote -= DT;
  if (pressed) b.buffer = feel.jumpBuffer;
  else b.buffer -= DT;

  if ((pressed || b.buffer > 0) && (b.onGround || b.coyote > 0)) {
    b.vy = -jumpVelocityOf(feel);
    b.onGround = false;
    b.coyote = 0;
    b.buffer = 0;
    ev |= EV_JUMP;
  }

  // Gravity: heavier when falling, heavier still when the jump button is released on the way up.
  let gm = 1;
  if (b.vy > 0) gm = feel.fallGravityMult;
  else if (b.vy < 0 && !input.jump) gm = feel.jumpCutMult;
  const vy0 = b.vy;
  b.vy = Math.min(b.vy + g * gm * DT, feel.maxFallSpeed);

  // Drop through one-way platforms.
  if (input.down && b.onGround && b.onOneWay) b.dropTimer = 0.18;
  else if (b.dropTimer > 0) b.dropTimer -= DT;

  // Trapezoidal integration (average of old and new velocity) makes constant-gravity arcs exact,
  // so the configured jump height is the height the player gets at any frame rate of design.
  moveX(b, PW, PH, level, ((vx0 + b.vx) / 2) * DT);
  const vyBefore = b.vy;
  const wasOnGround = b.onGround;
  const res = moveY(b, PW, PH, level, ((vy0 + b.vy) / 2) * DT, b.dropTimer > 0);
  b.onGround = res === LAND_SOLID || res === LAND_ONEWAY;
  b.onOneWay = res === LAND_ONEWAY;
  if (b.onGround && !wasOnGround) {
    ev |= EV_LAND;
    b.impact = vyBefore;
  }
  if (res === BONK) ev |= EV_BONK;

  if (touchesSpike(b.x, b.y, PW, PH, level) || b.y > level.height + 2) ev |= EV_DIE;
  return ev;
}

/** Gives the body an upward kick (stomping an enemy). Holding jump keeps it high. */
export function bounce(b: Body, feel: Feel, factor: number): void {
  b.vy = -jumpVelocityOf(feel) * factor;
  b.onGround = false;
  b.coyote = 0;
}
