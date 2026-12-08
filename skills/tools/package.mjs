#!/usr/bin/env node
// Packs each skill folder into dist/<skill>.zip, ready to upload to claude.ai (the zip holds the
// skill folder at its root, SKILL.md inside). Validates the SKILL.md front matter first.
//
//   node tools/package.mjs [skill...]
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { crc32 } from '../pixel-sprites/scripts/raster.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const NOT_SKILLS = new Set(['tools', 'test', 'dist', 'node_modules', 'examples']);

export function listSkills(root = ROOT) {
  return readdirSync(root).filter((d) => !NOT_SKILLS.has(d) && !d.startsWith('.') && statSync(join(root, d)).isDirectory() && safeExists(join(root, d, 'SKILL.md')));
}

function safeExists(p) {
  try { statSync(p); return true; } catch { return false; }
}

/** Checks the front matter rules: name matches the folder, kebab-case, description ≤ 1024 chars. */
export function validateSkill(dir) {
  const name = dir.split(/[\\/]/).pop();
  const text = readFileSync(join(dir, 'SKILL.md'), 'utf8');
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!m) throw new Error(`${name}/SKILL.md: missing --- front matter ---`);
  const fields = Object.fromEntries(m[1].split('\n').filter(Boolean).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  const problems = [];
  if (fields.name !== name) problems.push(`name "${fields.name}" must equal the folder name "${name}"`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fields.name ?? '') || fields.name.length > 64) problems.push('name must be kebab-case, at most 64 characters');
  if (!fields.description) problems.push('description is missing');
  else if (fields.description.length > 1024) problems.push(`description is ${fields.description.length} characters (max 1024)`);
  if (/[<>]/.test(fields.description ?? '')) problems.push('description must not contain < or >');
  if (m[2].trim().length < 200) problems.push('the body is nearly empty');
  if (problems.length) throw new Error(`${name}/SKILL.md: ${problems.join('; ')}`);
  return { name, description: fields.description, body: m[2] };
}

function walk(dir, base = dir, out = []) {
  for (const entry of readdirSync(dir).sort()) {
    if (entry.startsWith('.') || entry === 'node_modules') continue;
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, base, out);
    else out.push(relative(base, p).split('\\').join('/'));
  }
  return out;
}

function dosDateTime(d) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

/** Minimal ZIP writer (deflate, UTF-8 names, Unix permissions). */
export function zip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data, mtime = new Date(), mode = 0o644 } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const deflated = deflateRawSync(data, { level: 9 });
    const stored = deflated.length >= data.length;
    const body = stored ? data : deflated;
    const crc = crc32(data);
    const { time, date } = dosDateTime(mtime);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(stored ? 0 : 8, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4); // made by Unix, spec 2.0
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(stored ? 0 : 8, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(((0o100000 | mode) << 16) >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuf, body);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + body.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

export function packageSkill(name, outDir = join(ROOT, 'dist')) {
  const dir = join(ROOT, name);
  validateSkill(dir);
  const files = walk(dir);
  const entries = files.map((f) => {
    const p = join(dir, f);
    const st = statSync(p);
    return { name: `${name}/${f}`, data: readFileSync(p), mtime: st.mtime, mode: f.endsWith('.mjs') ? 0o755 : 0o644 };
  });
  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, `${name}.zip`);
  writeFileSync(file, zip(entries));
  return { file, files: files.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const wanted = process.argv.slice(2);
  const skills = wanted.length ? wanted : listSkills();
  for (const s of skills) {
    const { file, files } = packageSkill(s);
    console.log(`${relative(process.cwd(), file)}  (${files} files, ${(statSync(file).size / 1024).toFixed(1)} KB)`);
  }
}
