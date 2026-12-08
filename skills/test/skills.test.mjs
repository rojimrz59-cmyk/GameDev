import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listSkills, packageSkill, validateSkill } from '../tools/package.mjs';
import { buildSprites } from '../pixel-sprites/scripts/sprites.mjs';
import { resolveSound } from '../sfx-forge/scripts/sfx.mjs';

const ROOT = new URL('..', import.meta.url).pathname;

test('the pack contains the three skills, each with valid front matter', () => {
  const skills = listSkills().sort();
  assert.deepEqual(skills, ['game-playtest', 'pixel-sprites', 'sfx-forge']);
  for (const s of skills) {
    const { body } = validateSkill(join(ROOT, s));
    // Every script the instructions mention exists.
    for (const m of body.matchAll(/scripts\/([a-z-]+\.mjs)/g)) assert.ok(existsSync(join(ROOT, s, 'scripts', m[1])), `${s}: scripts/${m[1]}`);
  }
});

const jsonBlocks = (md) => [...md.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => JSON.parse(m[1]));

test('the JSON examples in the instructions actually work', () => {
  const [spec] = jsonBlocks(readFileSync(join(ROOT, 'pixel-sprites/SKILL.md'), 'utf8'));
  const built = buildSprites(spec);
  assert.deepEqual(built.sprites.map((s) => s.name), ['hero', 'slime', 'slime_red']);
  const [sounds] = jsonBlocks(readFileSync(join(ROOT, 'sfx-forge/SKILL.md'), 'utf8'));
  for (const [name, def] of Object.entries(sounds)) resolveSound(name, def);
});

test('packaging writes a valid zip with the skill folder at its root', () => {
  const out = mkdtempSync(join(tmpdir(), 'pack-'));
  const { file } = packageSkill('pixel-sprites', out);
  const listing = execFileSync('python3', ['-c', `
import zipfile, sys
z = zipfile.ZipFile(sys.argv[1])
assert z.testzip() is None
print('\\n'.join(z.namelist()))
print(z.read('pixel-sprites/SKILL.md')[:3].decode())
`, file]).toString();
  assert.match(listing, /^pixel-sprites\/SKILL\.md$/m);
  assert.match(listing, /^pixel-sprites\/scripts\/sprites\.mjs$/m);
  assert.match(listing, /^---$/m);
});
