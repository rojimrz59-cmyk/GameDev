import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GEN, generateLevel } from '../src/core/generator.ts';
import { findEntity, levelToRows } from '../src/core/level.ts';
import { DEFAULT_FEEL, FEEL_PRESETS } from '../src/core/physics.ts';

test('generated levels are verified reachable across seeds, difficulties and feels', () => {
  let attempts = 0;
  let runs = 0;
  for (const [name, feel] of Object.entries(FEEL_PRESETS)) {
    for (const difficulty of [0, 0.5, 1]) {
      for (const seed of [1, 99]) {
        const r = generateLevel({ ...DEFAULT_GEN, seed, difficulty, width: 100 }, feel);
        assert.equal(r.solve.goalReachable, true, `${name} d=${difficulty} seed=${seed}`);
        assert.ok(findEntity(r.level, 'spawn') && findEntity(r.level, 'goal'));
        attempts += r.attempts;
        runs++;
      }
    }
  }
  assert.ok(attempts / runs < 2, `average attempts ${attempts / runs} shows the margins are tuned`);
});

test('generation is deterministic for a seed and varies across seeds', () => {
  const a = levelToRows(generateLevel({ ...DEFAULT_GEN, seed: 42 }, DEFAULT_FEEL).level).join('\n');
  const b = levelToRows(generateLevel({ ...DEFAULT_GEN, seed: 42 }, DEFAULT_FEEL).level).join('\n');
  const c = levelToRows(generateLevel({ ...DEFAULT_GEN, seed: 43 }, DEFAULT_FEEL).level).join('\n');
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test('respects size and the coin and enemy switches', () => {
  const r = generateLevel({ ...DEFAULT_GEN, width: 60, height: 16, coins: false, enemies: false }, DEFAULT_FEEL);
  assert.equal(r.level.width, 60);
  assert.equal(r.level.height, 16);
  assert.equal(r.level.entities.filter((e) => e.type === 'coin' || e.type === 'enemy').length, 0);
});
