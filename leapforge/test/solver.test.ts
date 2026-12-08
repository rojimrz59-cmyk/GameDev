import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rowsToLevel } from '../src/core/level.ts';
import { DEFAULT_FEEL } from '../src/core/physics.ts';
import type { Feel } from '../src/core/physics.ts';
import { createSolver, solveLevel, tracePath } from '../src/core/solver.ts';

const pad = (rows: string[]) => {
  const w = Math.max(16, ...rows.map((r) => r.length));
  const out = rows.map((r) => r.padEnd(w, '.'));
  while (out.length < 10) out.unshift('.'.repeat(w));
  return out;
};

const level = (rows: string[]) => rowsToLevel(pad(rows));

test('flat walk to the goal is reachable, every surface visited', () => {
  const r = solveLevel(level([
    '..S...o.......G.',
    '################',
  ]), DEFAULT_FEEL);
  assert.equal(r.status, 'ok');
  assert.equal(r.goalReachable, true);
  assert.equal(r.unreachable.length, 0);
  assert.equal(r.coinsReachable, 1);
});

test('gap width threshold follows the jump distance', () => {
  // Default feel clears about 5.4 tiles centre to centre, i.e. a 4-tile gap comfortably.
  const gap = (n: number) =>
    solveLevel(level([
      '..S' + '.'.repeat(8 + n) + 'G...',
      '#'.repeat(9) + '.'.repeat(n) + '#'.repeat(6),
    ]), DEFAULT_FEEL).goalReachable;
  assert.equal(gap(3), true);
  assert.equal(gap(4), true);
  assert.equal(gap(8), false);
});

test('a wall taller than the jump blocks the goal; lowering the feel blocks a reachable step', () => {
  const wall = (h: number) => {
    const rows: string[] = [];
    for (let i = 0; i < h; i++) rows.push('........#.......');
    return level([...rows.slice(0, -1), '..S.....#....G..', '################']);
  };
  assert.equal(solveLevel(wall(2), DEFAULT_FEEL).goalReachable, true);
  assert.equal(solveLevel(wall(6), DEFAULT_FEEL).goalReachable, false);
  const low: Feel = { ...DEFAULT_FEEL, jumpHeight: 1.2 };
  assert.equal(solveLevel(wall(3), low).goalReachable, false);
});

test('one-way platforms make a climbable staircase', () => {
  const r = solveLevel(level([
    '.............G..',
    '..........#####.',
    '................',
    '................',
    '......===.......',
    '................',
    '..===...........',
    '................',
    'S...............',
    '################',
  ]), DEFAULT_FEEL);
  assert.equal(r.goalReachable, true);
  assert.ok(r.path.length >= 3);
});

test('spikes on the only route make the goal unreachable', () => {
  const r = solveLevel(level([
    '#...............',
    '#...............',
    '#...............',
    '#...............',
    '#...............',
    '#...............',
    '#...............',
    '#..............#',
    '#S..^^^^^^^^^^G#',
    '################',
  ]), DEFAULT_FEEL);
  assert.equal(r.goalReachable, false);
});

test('reports missing spawn and spawn over a pit', () => {
  assert.equal(solveLevel(level(['.............G..', '################']), DEFAULT_FEEL).status, 'no-spawn');
  assert.equal(solveLevel(level(['..S..........G..', '.....###########']), DEFAULT_FEEL).status, 'spawn-dies');
});

test('incremental solving matches one-shot solving', () => {
  const lvl = level([
    '..........o.....................',
    '.......====.........====........',
    '..S..............o..........G...',
    '#######....#######...###########',
  ]);
  const once = solveLevel(lvl, DEFAULT_FEEL);
  const s = createSolver(lvl, DEFAULT_FEEL);
  let slices = 0;
  while (!s.advance(0.05)) slices++;
  const inc = s.result();
  assert.ok(slices > 0, 'took more than one slice');
  assert.equal(inc.goalReachable, once.goalReachable);
  assert.equal(inc.visited.size, once.visited.size);
  assert.deepEqual(inc.path, once.path);
});

test('traced path is a real trajectory that ends at the goal', () => {
  const lvl = level([
    '..S.........G...',
    '######...#######',
  ]);
  const r = solveLevel(lvl, DEFAULT_FEEL);
  const lines = tracePath(lvl, DEFAULT_FEEL, r);
  assert.ok(lines.length >= 2);
  const last = lines[lines.length - 1];
  const gx = last[last.length - 2];
  assert.ok(Math.abs(gx - 12.5) < 1, `ended near the goal column, got ${gx}`);
});
