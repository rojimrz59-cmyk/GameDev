import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultProject, importProject, projectFromJSON, projectToCode, projectToJSON } from '../src/core/project.ts';
import { levelToRows } from '../src/core/level.ts';

test('JSON round-trip preserves the whole project', () => {
  const p = defaultProject();
  const back = projectFromJSON(projectToJSON(p));
  assert.deepEqual(levelToRows(back.level), levelToRows(p.level));
  assert.deepEqual(back.feel, p.feel);
  assert.deepEqual(back.sounds, p.sounds);
  assert.deepEqual(back.gen, p.gen);
});

test('share codes round-trip and are much smaller than the JSON', async () => {
  const p = defaultProject();
  const code = await projectToCode(p);
  assert.match(code, /^LF1\.[A-Za-z0-9_-]+$/);
  assert.ok(code.length < projectToJSON(p).length / 3, `code ${code.length} vs json ${projectToJSON(p).length}`);
  const back = await importProject(code);
  assert.deepEqual(levelToRows(back.level), levelToRows(p.level));
});

test('imports reject garbage with readable errors and clamp bad numbers', async () => {
  assert.throws(() => projectFromJSON('{'), /not valid JSON/);
  assert.throws(() => projectFromJSON('{"format":"other"}'), /Not a Leapforge/);
  await assert.rejects(importProject('LF1.@@@@'), /damaged/);
  const p = defaultProject();
  const raw = JSON.parse(projectToJSON(p));
  raw.feel.jumpHeight = 999;
  raw.feel.runSpeed = 'fast';
  raw.sounds.coin = { wave: 'saw', freq: -5 };
  const back = projectFromJSON(JSON.stringify(raw));
  assert.equal(back.feel.jumpHeight, 8);
  assert.equal(back.feel.runSpeed, p.feel.runSpeed);
  assert.equal(back.sounds.coin.wave, 'saw');
  assert.equal(back.sounds.coin.freq, 20);
});
