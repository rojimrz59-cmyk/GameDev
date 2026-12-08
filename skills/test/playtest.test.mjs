import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { detectKeys, parseScript, planMonkey, playtest } from '../game-playtest/scripts/playtest.mjs';

const GAMES = new URL('./fixtures/games/', import.meta.url).pathname;

test('keys are detected from code, key values and key codes', () => {
  assert.deepEqual(detectKeys(`if (e.code === 'ArrowLeft' || keys["KeyZ"]) {}`).sort(), ['ArrowLeft', 'KeyZ']);
  assert.deepEqual(detectKeys(`switch (e.key) { case 'w': case ' ': }`).sort(), ['KeyW', 'Space']);
  assert.deepEqual(detectKeys(`if (e.keyCode === 39 || e.which == 32) {}`).sort(), ['ArrowRight', 'Space']);
  assert.deepEqual(detectKeys(`const label = 'a';`), []);
});

test('scripts parse into steps and reject typos', () => {
  const steps = parseScript('wait:200 press:space hold:ArrowRight:900 down:x up:x click:0.25,0.75 shot:top type:hi');
  assert.deepEqual(steps.map((s) => s.type), ['wait', 'hold', 'hold', 'down', 'up', 'click', 'shot', 'type']);
  assert.equal(steps[1].key, 'Space');
  assert.equal(steps[2].ms, 900);
  assert.equal(steps[3].key, 'KeyX');
  assert.deepEqual([steps[5].x, steps[5].y], [0.25, 0.75]);
  assert.throws(() => parseScript('jump:200'), /unknown command/);
  assert.throws(() => parseScript('hold:ArrowRight'), /hold:KEY:MS/);
  assert.throws(() => parseScript('click:2,2'), /relative/);
});

test('random play is reproducible and only uses the given keys', () => {
  const keys = ['ArrowLeft', 'ArrowRight', 'Space'];
  const a = planMonkey(keys, 5000, 7, false), b = planMonkey(keys, 5000, 7, false);
  assert.deepEqual(a, b);
  assert.ok(a.every((x) => x.type === 'hold' && keys.includes(x.key)));
  assert.ok(a.some((x) => x.key === 'ArrowRight') && a.some((x) => x.key === 'Space'));
  const clicks = planMonkey([], 3000, 1, true);
  assert.ok(clicks.length > 3 && clicks.every((x) => x.type === 'click'));
});

function hasPlaywright() {
  for (const root of [process.cwd(), ...(process.env.NODE_PATH ?? '').split(':').filter(Boolean), '/opt/node-tools/node_modules']) {
    try { createRequire(join(root, 'x.js'))('playwright'); return true; } catch { /* next */ }
  }
  return false;
}

const browser = hasPlaywright();
const run = (game, extra = {}) => playtest(join(GAMES, game), { duration: 1.6, shots: 2, boot: 500, mobile: false, out: mkdtempSync(join(tmpdir(), 'pt-')), ...extra });

test('a working game passes, with probes and a contact sheet', { skip: !browser && 'Playwright not installed' }, async () => {
  const r = await run('ok.html', { probe: 'game.p.x', mobile: true });
  assert.equal(r.verdict, 'PASS', JSON.stringify([r.failures, r.warnings]));
  assert.equal(r.facts.audio, 'running');
  assert.ok(r.facts.frames.fps >= 30);
  assert.ok(existsSync(join(r.out, 'contact.png')) && existsSync(join(r.out, 'report.md')));
  const xs = r.shots.filter((s) => s.probes['game.p.x'] !== undefined).map((s) => Number(s.probes['game.p.x']));
  assert.ok(new Set(xs).size > 1, 'the player moved');
});

test('each broken game fails for its own reason', { skip: !browser && 'Playwright not installed' }, async () => {
  const cases = {
    'crash.html': /uncaught exception.*reading 'x'/,
    'blank.html': /single flat colour/,
    'frozen.html': /did not change/,
    'missing-asset.html': /failed to load: \/assets\/hero\.png \(404\)/,
    'sloppy.html': /scroll the page/,
  };
  for (const [game, why] of Object.entries(cases)) {
    const r = await run(game);
    assert.equal(r.verdict, 'FAIL', game);
    assert.match(r.failures.join('\n'), why, game);
  }
});

test('sloppy habits are flagged as warnings', { skip: !browser && 'Playwright not installed' }, async () => {
  const r = await run('sloppy.html', { mobile: true });
  const w = r.warnings.join('\n');
  assert.match(w, /AudioContext is still "suspended"/);
  assert.match(w, /larger than the 960x640 viewport/);
  assert.match(w, /no <meta name="viewport">/);
  assert.match(w, /keyboard controls only/);
});

test('the demo built from the pack passes, and a scripted run collects coins', { skip: !browser && 'Playwright not installed' }, async () => {
  const { buildDemo } = await import('../tools/build-demo.mjs');
  const { out } = buildDemo();
  const r = await playtest(out, {
    mobile: true, boot: 500, out: mkdtempSync(join(tmpdir(), 'pt-')),
    script: 'press:Enter down:ArrowRight wait:380 hold:Space:320 wait:700 up:ArrowRight wait:300 shot:platform',
    probe: 'game.coins.filter((c) => c.taken).length;;game.deaths',
  });
  assert.equal(r.verdict, 'PASS', JSON.stringify([r.failures, r.warnings]));
  const last = r.shots.find((s) => s.label === 'platform');
  assert.ok(Number(last.probes['game.coins.filter((c) => c.taken).length']) >= 1, 'collected a coin');
  assert.equal(last.probes['game.deaths'], '0');
});
