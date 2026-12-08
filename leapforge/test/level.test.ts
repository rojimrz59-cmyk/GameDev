import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, ONEWAY, SOLID, createLevel, eraseAt, findEntity, getTile, levelToRows, neighbourMask, placeEntity, resizeLevel, rowsToLevel, setTile } from '../src/core/level.ts';

const ROWS = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '.....o....e.....',
  '..S.....===...G.',
  '##########..####',
  '##########..####',
  '##########^^####',
];

test('rows round-trip exactly', () => {
  const lvl = rowsToLevel(ROWS);
  assert.deepEqual(levelToRows(lvl), ROWS);
  assert.equal(getTile(lvl, 8, 6), ONEWAY);
  assert.equal(findEntity(lvl, 'goal')?.x, 14);
});

test('unknown characters become empty and duplicate spawns are dropped', () => {
  const rows = ROWS.slice();
  rows[0] = 'S..?............';
  const lvl = rowsToLevel(rows);
  assert.equal(lvl.entities.filter((e) => e.type === 'spawn').length, 1);
  assert.equal(findEntity(lvl, 'spawn')?.y, 0, 'first spawn in reading order wins');
});

test('rejects out-of-range sizes', () => {
  assert.throws(() => rowsToLevel(['###']), /outside/);
  assert.throws(() => rowsToLevel([]), /no rows/);
});

test('placing a unique entity moves it and clears the tile under it', () => {
  const lvl = rowsToLevel(ROWS);
  placeEntity(lvl, 'spawn', 0, 7);
  assert.equal(lvl.entities.filter((e) => e.type === 'spawn').length, 1);
  assert.equal(getTile(lvl, 0, 7), EMPTY);
  setTile(lvl, 0, 7, SOLID);
  assert.equal(findEntity(lvl, 'spawn'), undefined, 'painting a tile removes the entity');
  placeEntity(lvl, 'coin', 3, 3);
  assert.ok(eraseAt(lvl, 3, 3));
  assert.equal(lvl.entities.some((e) => e.x === 3 && e.y === 3), false);
});

test('resizing keeps the ground anchored at the bottom', () => {
  const lvl = rowsToLevel(ROWS);
  const big = resizeLevel(lvl, 20, 14);
  assert.equal(big.height, 14);
  assert.equal(getTile(big, 0, 13), SOLID);
  assert.equal(findEntity(big, 'spawn')?.y, 10);
  const small = resizeLevel(lvl, 16, 10);
  assert.deepEqual(levelToRows(small), ROWS);
});

test('auto-tile mask sees neighbours and treats side borders as solid', () => {
  const lvl = createLevel(16, 10);
  for (let x = 0; x < 16; x++) setTile(lvl, x, 9, SOLID);
  assert.equal(neighbourMask(lvl, 0, 9, SOLID), 2 | 4 | 8);
  setTile(lvl, 5, 8, SOLID);
  assert.equal(neighbourMask(lvl, 5, 9, SOLID), 1 | 2 | 4 | 8);
});
