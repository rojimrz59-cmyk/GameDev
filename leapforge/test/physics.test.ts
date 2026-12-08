import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLevel, rowsToLevel, SOLID, setTile } from '../src/core/level.ts';
import { DEFAULT_FEEL, EV_DIE, EV_JUMP, EV_LAND, FEEL_PRESETS, PH, PW, bodyAtTile, stepBody } from '../src/core/physics.ts';
import type { Body, Feel, Input } from '../src/core/physics.ts';
import { measureJump } from '../src/core/measure.ts';

const idle: Input = { x: 0, jump: false, down: false };

function flat(width = 40, height = 12) {
  const lvl = createLevel(width, height);
  for (let x = 0; x < width; x++) setTile(lvl, x, height - 1, SOLID);
  return lvl;
}

function settle(b: Body, lvl = flat(), feel: Feel = DEFAULT_FEEL) {
  for (let i = 0; i < 120; i++) stepBody(b, idle, feel, lvl);
  return b;
}

test('a body comes to rest exactly on the floor', () => {
  const lvl = flat();
  const b = settle(bodyAtTile(5, 3), lvl);
  assert.equal(b.onGround, true);
  assert.ok(Math.abs(b.y + PH - 11) < 1e-9);
});

test('full jump peaks within 5% of the configured height', () => {
  for (const feel of Object.values(FEEL_PRESETS)) {
    const p = measureJump(feel);
    assert.ok(Math.abs(p.height - feel.jumpHeight) / feel.jumpHeight < 0.05, `${p.height} vs ${feel.jumpHeight}`);
    assert.ok(p.hopHeight < p.height * 0.8, 'releasing early gives a lower jump');
  }
});

test('walls stop horizontal motion, even at extreme speeds', () => {
  const lvl = flat();
  for (let y = 0; y < 11; y++) setTile(lvl, 20, y, SOLID);
  const fast: Feel = { ...DEFAULT_FEEL, runSpeed: 20, groundAccel: 250 };
  const b = settle(bodyAtTile(15, 10), lvl, fast);
  for (let i = 0; i < 120; i++) stepBody(b, { x: 1, jump: false, down: false }, fast, lvl);
  assert.ok(Math.abs(b.x + PW - 20) < 1e-9, `x=${b.x}`);
});

test('high jump velocities cannot tunnel through a one-tile ceiling', () => {
  const lvl = flat();
  for (let x = 0; x < 40; x++) setTile(lvl, x, 6, SOLID);
  const rocket: Feel = { ...DEFAULT_FEEL, jumpHeight: 8, timeToApex: 0.15 };
  const b = settle(bodyAtTile(5, 10), lvl, rocket);
  for (let i = 0; i < 30; i++) stepBody(b, { x: 0, jump: true, down: false }, rocket, lvl);
  assert.ok(b.y >= 7, `body escaped to y=${b.y}`);
});

test('coyote time allows a late jump, but not after it expires', () => {
  const lvl = rowsToLevel([
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '##########......................',
  ]);
  const tryJumpAfter = (lateFrames: number): boolean => {
    const b = settle(bodyAtTile(8, 8), lvl);
    let left = -1;
    for (let f = 0; f < 200; f++) {
      const jump = left >= 0 && f >= left + lateFrames;
      const ev = stepBody(b, { x: 1, jump, down: false }, DEFAULT_FEEL, lvl);
      if (ev & EV_JUMP) return true;
      if (left < 0 && !b.onGround) left = f;
      if (ev & EV_DIE) return false;
    }
    return false;
  };
  assert.equal(tryJumpAfter(2), true);
  assert.equal(tryJumpAfter(Math.ceil(DEFAULT_FEEL.coyoteTime * 60) + 2), false);
});

test('a jump pressed just before landing is buffered', () => {
  const lvl = flat();
  const b = bodyAtTile(5, 5);
  let pressedAt = -1;
  let jumpedAt = -1;
  for (let f = 0; f < 200 && jumpedAt < 0; f++) {
    const nearFloor = b.y + PH > 10.2 && b.vy > 0;
    if (pressedAt < 0 && nearFloor) pressedAt = f;
    const ev = stepBody(b, { x: 0, jump: pressedAt >= 0 && f - pressedAt < 2, down: false }, DEFAULT_FEEL, lvl);
    if (ev & EV_JUMP) jumpedAt = f;
  }
  assert.ok(pressedAt >= 0 && jumpedAt > pressedAt, 'buffered jump fired after landing');
});

test('one-way platforms: pass up through, land on top, drop down through', () => {
  const lvl = flat();
  for (let x = 3; x < 9; x++) lvl.tiles[8 * 40 + x] = 2;
  const b = settle(bodyAtTile(5, 10), lvl);
  let landedOnPlatform = false;
  for (let f = 0; f < 90; f++) {
    const ev = stepBody(b, { x: 0, jump: f < 40, down: false }, DEFAULT_FEEL, lvl);
    if (ev & EV_LAND && Math.abs(b.y + PH - 8) < 1e-9) landedOnPlatform = true;
  }
  assert.ok(landedOnPlatform && b.onOneWay);
  for (let f = 0; f < 60; f++) stepBody(b, { x: 0, jump: false, down: f < 3 }, DEFAULT_FEEL, lvl);
  assert.ok(Math.abs(b.y + PH - 11) < 1e-9, 'dropped back to the floor');
});

test('spikes and pits kill, landing reports an event', () => {
  const lvl = flat();
  lvl.tiles[10 * 40 + 12] = 3;
  const b = settle(bodyAtTile(9, 10), lvl);
  let died = false;
  for (let f = 0; f < 60 && !died; f++) died = !!(stepBody(b, { x: 1, jump: false, down: false }, DEFAULT_FEEL, lvl) & EV_DIE);
  assert.ok(died, 'ran into a spike');

  const pit = createLevel(20, 10);
  const p = bodyAtTile(5, 2);
  let fell = false;
  for (let f = 0; f < 300 && !fell; f++) fell = !!(stepBody(p, idle, DEFAULT_FEEL, pit) & EV_DIE);
  assert.ok(fell, 'fell out of the world');

  const q = bodyAtTile(5, 2);
  let landed = false;
  for (let f = 0; f < 120; f++) landed ||= !!(stepBody(q, idle, DEFAULT_FEEL, flat()) & EV_LAND);
  assert.ok(landed);
});

test('physics is deterministic', () => {
  const run = () => {
    const lvl = flat();
    const b = bodyAtTile(3, 8);
    const trace: number[] = [];
    for (let f = 0; f < 240; f++) {
      stepBody(b, { x: f % 50 < 30 ? 1 : -1, jump: f % 37 < 12, down: false }, DEFAULT_FEEL, lvl);
      trace.push(b.x, b.y);
    }
    return trace;
  };
  assert.deepEqual(run(), run());
});
