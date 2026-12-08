// Browser smoke test of the built editor (dist/index.html) and of an exported game.
// Needs the `playwright` package and a Chromium it can launch:  npm run build && npm run smoke
const assert = require('node:assert/strict');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { chromium } = require('playwright');

const editorUrl = 'file://' + resolve(__dirname, '..', 'dist', 'index.html');

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(editorUrl);
  const verdict = async () => {
    await page.waitForFunction(() => !document.querySelector('#pill').classList.contains('busy'), null, { timeout: 20000 });
    return page.textContent('#pill');
  };
  const step = (name) => console.log(`ok - ${name}`);

  assert.match(await verdict(), /^Finishable/);
  step('default course is verified finishable');

  // A wall across the course makes it unfinishable; undo restores it.
  const box = await page.locator('#stage').boundingBox();
  await page.keyboard.press('1');
  await page.mouse.move(box.x + box.width * 0.33, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.33, box.y + box.height - 20, { steps: 30 });
  await page.mouse.up();
  assert.equal(await verdict(), 'No route to the goal');
  await page.keyboard.press('Control+z');
  assert.match(await verdict(), /^Finishable/);
  step('painting a wall blocks the route, undo restores it');

  // A weak jump makes the same course unfinishable.
  await page.click('[data-tab=feel]');
  const jump = page.locator('input[aria-label="Jump height value"]');
  await jump.fill('1.2');
  await jump.press('Enter');
  assert.equal(await verdict(), 'No route to the goal');
  await page.click('.chip:has-text("Tight")');
  assert.match(await verdict(), /^Finishable/);
  step('feel changes re-run the solver');

  await page.click('#play');
  assert.ok(await page.evaluate(() => document.body.classList.contains('playing')));
  await page.keyboard.down('ArrowRight');
  await page.keyboard.press('Space');
  await page.waitForTimeout(600);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('Escape');
  assert.ok(!(await page.evaluate(() => document.body.classList.contains('playing'))));
  step('play mode starts and stops');

  await page.click('[data-tab=level]');
  await page.fill('#gen-seed', '77');
  await page.locator('#gen-seed').press('Tab');
  await page.click('button:has-text("Generate course")');
  assert.match(await verdict(), /^Finishable/);
  step('generated course is finishable');

  await page.click('[data-tab=share]');
  await page.waitForFunction(() => document.querySelector('#share-code').value.startsWith('LF1.'));
  const code = await page.inputValue('#share-code');
  await page.fill('#import-box', code);
  await page.click('button:text-is("Load")');
  await page.waitForFunction(() => document.querySelector('#toast').textContent === 'Project loaded');
  step('share code round-trips through import');

  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Download game")')]);
  const gamePath = join(mkdtempSync(join(tmpdir(), 'leapforge-')), 'game.html');
  await dl.saveAs(gamePath);
  const game = await ctx.newPage();
  const gameErrors = [];
  game.on('pageerror', (e) => gameErrors.push(e.message));
  await game.goto('file://' + gamePath);
  await game.keyboard.press('Space');
  await game.keyboard.down('ArrowRight');
  await game.waitForTimeout(500);
  await game.keyboard.up('ArrowRight');
  assert.deepEqual(gameErrors, []);
  step('exported game runs on its own');

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await phone.newPage();
  await p.goto(editorUrl);
  await p.waitForTimeout(800);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
  step('phone layout has no sideways scroll');

  assert.deepEqual(errors, []);
  await browser.close();
  console.log('smoke test passed');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
