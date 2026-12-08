#!/usr/bin/env node
// game-playtest: loads a browser game in headless Chromium, plays it (random "monkey" input or a
// script), and reports what a human tester would notice first: crashes, a blank or frozen screen,
// input that does nothing, missing assets, low frame rate, audio that never starts, a page that
// scrolls under the arrow keys, and problems on a phone-sized screen.
//
//   node playtest.mjs <game.html | folder | http(s)://url> [options]
//
// Options:
//   --out DIR            report folder (default: ./playtest-report)
//   --duration S         seconds of play (default 8)
//   --script "STEPS"     scripted play instead of random input, e.g.
//                        "wait:500 press:Enter hold:ArrowRight:1200 press:Space shot:jump click:0.5,0.8"
//   --keys K1,K2         keys for random play (default: detected from the game's code)
//   --probe "EXPR"       JS expression evaluated at every screenshot, e.g. "game.player.x" (repeatable with ;;)
//   --shots N            screenshots during play (default 6)
//   --viewport WxH       desktop viewport (default 960x640)
//   --no-mobile          skip the phone check
//   --seed N             random input seed (default 1)
//   --fps-min N          frame-rate warning threshold (default 45)
//   --boot MS            wait after load before playing (default 800)
//   --json               print the JSON report instead of the summary
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export class PlaytestError extends Error {}

// ---------------------------------------------------------------------------------------------
// Playwright discovery: local install, NODE_PATH, common global locations.

function loadPlaywright() {
  const names = ['playwright', 'playwright-core', '@playwright/test'];
  const roots = [process.cwd(), ...(process.env.NODE_PATH ?? '').split(':').filter(Boolean), '/opt/node-tools/node_modules', '/usr/local/lib/node_modules', '/usr/lib/node_modules'];
  try { roots.push(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }).toString().trim()); } catch { /* npm missing */ }
  const req = createRequire(import.meta.url);
  for (const name of names) {
    try { return req(name); } catch { /* next */ }
    for (const root of roots) {
      try { return createRequire(join(root, 'noop.js'))(name); } catch { /* next */ }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Static file server, so games that use ES modules or fetch() work (file:// breaks both).

const MIME = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wasm': 'application/wasm', '.ttf': 'font/ttf',
  '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.map': 'application/json',
};

function serve(root) {
  return new Promise((ok) => {
    const server = createServer((req, res) => {
      let path;
      try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
      let file = resolve(root, '.' + path);
      if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
      if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
      if (!existsSync(file)) { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); return; }
      res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => ok(server));
  });
}

// ---------------------------------------------------------------------------------------------
// In-page instrumentation, installed before any game script runs.

function instrument() {
  const S = (window.__pt = {
    frameTimes: [], gameFrames: 0, rafCalls: 0, listeners: {}, audio: [], intervals: 0,
    contexts: { '2d': 0, webgl: 0, webgpu: 0 },
  });
  const nativeRaf = window.requestAnimationFrame.bind(window);
  let prev = 0;
  const clock = (t) => {
    if (prev) { S.frameTimes.push(t - prev); if (S.frameTimes.length > 30000) S.frameTimes.splice(0, 10000); }
    prev = t;
    nativeRaf(clock);
  };
  nativeRaf(clock);
  let lastGame = -1;
  window.requestAnimationFrame = function (cb) {
    S.rafCalls++;
    return nativeRaf(function (t) {
      if (t !== lastGame) { lastGame = t; S.gameFrames++; }
      return cb(t);
    });
  };
  const add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, opts) {
    const who = this === window ? 'window' : this === document ? 'document' : this && this.tagName ? this.tagName.toLowerCase() : 'other';
    (S.listeners[type] = S.listeners[type] || {})[who] = ((S.listeners[type] || {})[who] || 0) + 1;
    return add.call(this, type, fn, opts);
  };
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    const AC = window[name];
    if (!AC) continue;
    window[name] = new Proxy(AC, {
      construct(target, args, nt) { const c = Reflect.construct(target, args, nt); S.audio.push(c); return c; },
    });
  }
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const k = /webgl/.test(type) ? 'webgl' : type === 'webgpu' ? 'webgpu' : '2d';
    S.contexts[k]++;
    return getContext.call(this, type, ...rest);
  };
  const si = window.setInterval;
  window.setInterval = function (...a) { S.intervals++; return si.apply(this, a); };
}

// ---------------------------------------------------------------------------------------------
// Key detection: scan the game's code for key names, so random play presses keys the game reads.

const KEYCODE = { 13: 'Enter', 27: 'Escape', 32: 'Space', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown' };
for (let c = 65; c <= 90; c++) KEYCODE[c] = 'Key' + String.fromCharCode(c);
for (let c = 48; c <= 57; c++) KEYCODE[c] = 'Digit' + String.fromCharCode(c);
const DEFAULT_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter', 'KeyZ', 'KeyX', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
// Never pressed by random play: they usually pause, quit, mute, restart or reload.
const AVOID = new Set(['Escape', 'KeyP', 'KeyM', 'KeyR', 'Tab', 'F5', 'Backspace']);

export function detectKeys(code) {
  const found = new Set();
  const q = `['"\`]`;
  for (const m of code.matchAll(new RegExp(`${q}(Arrow(?:Left|Right|Up|Down)|Key[A-Z]|Digit[0-9]|Space|Enter|Escape|Shift(?:Left|Right)?|Control(?:Left|Right)?|Tab|Backspace)${q}`, 'g'))) {
    found.add(m[1] === 'Shift' ? 'ShiftLeft' : m[1] === 'Control' ? 'ControlLeft' : m[1]);
  }
  const usesKey = /\.key\b/.test(code);
  if (usesKey) {
    for (const m of code.matchAll(/(?:key\s*[!=]==?\s*|case\s+)['"`]([a-zA-Z ])['"`]/g)) found.add(m[1] === ' ' ? 'Space' : 'Key' + m[1].toUpperCase());
    for (const m of code.matchAll(/['"`](Spacebar|Up|Down|Left|Right)['"`]/g)) found.add(m[1] === 'Spacebar' ? 'Space' : 'Arrow' + m[1]);
    if (/['"`] ['"`]/.test(code)) found.add('Space');
  }
  if (/\b(keyCode|which)\b/.test(code)) {
    for (const m of code.matchAll(/(?:(?:keyCode|which)\s*[!=]==?\s*|case\s+)(\d{2,3})\b/g)) if (KEYCODE[m[1]]) found.add(KEYCODE[m[1]]);
  }
  return [...found];
}

// ---------------------------------------------------------------------------------------------
// Random play

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function classify(keys) {
  const has = (k) => keys.includes(k);
  const groups = {
    right: ['ArrowRight', 'KeyD'].filter(has),
    left: ['ArrowLeft', 'KeyA'].filter(has),
    up: ['ArrowUp', 'KeyW', 'Space', 'KeyZ', 'KeyK', 'KeyJ', 'KeyC'].filter(has),
    down: ['ArrowDown', 'KeyS'].filter(has),
  };
  const grouped = new Set(Object.values(groups).flat());
  groups.other = keys.filter((k) => !grouped.has(k));
  return groups;
}

/** Plans random actions for `ms` milliseconds: holds biased toward moving right and jumping. */
export function planMonkey(keys, ms, seed, pointer) {
  const r = mulberry32(seed);
  const g = classify(keys);
  const weights = [['right', 0.32], ['left', 0.14], ['up', 0.26], ['down', 0.08], ['other', 0.2]].filter(([k]) => g[k].length);
  const keyOnly = keys.length > 0;
  const pClick = !pointer ? 0 : keyOnly ? 0.15 : 0.85;
  const total = weights.reduce((s, [, w]) => s + w, 0);
  const pickGroup = () => {
    let x = r() * total;
    for (const [k, w] of weights) { if ((x -= w) <= 0) return k; }
    return weights[weights.length - 1][0];
  };
  const actions = [];
  let t = 0;
  while (t < ms) {
    if (r() < pClick || !keyOnly) {
      actions.push({ at: t, type: 'click', x: 0.1 + r() * 0.8, y: 0.1 + r() * 0.8 });
      t += 120 + r() * 380;
      continue;
    }
    const group = g[pickGroup()];
    const key = group[Math.floor(r() * group.length)];
    const hold = Math.round(60 + r() * 640);
    actions.push({ at: t, type: 'hold', key, ms: hold });
    // Often combine a direction with a jump, like a player would.
    if ((key === 'ArrowRight' || key === 'ArrowLeft' || key === 'KeyD' || key === 'KeyA') && g.up.length && r() < 0.35) {
      actions.push({ at: t + Math.round(r() * hold * 0.6), type: 'hold', key: g.up[Math.floor(r() * g.up.length)], ms: Math.round(80 + r() * 250) });
    }
    t += hold + Math.round(r() * 160);
  }
  return actions.sort((a, b) => a.at - b.at);
}

// ---------------------------------------------------------------------------------------------
// Scripted play: "wait:500 press:Enter hold:ArrowRight:1200 down:KeyX up:KeyX click:0.5,0.5 shot:label type:abc"

export function parseScript(text) {
  const steps = [];
  for (const tok of String(text).trim().split(/\s+/).filter(Boolean)) {
    const [cmd, ...rest] = tok.split(':');
    const arg = rest.join(':');
    switch (cmd) {
      case 'wait': steps.push({ type: 'wait', ms: num(arg, tok) }); break;
      case 'press': steps.push({ type: 'hold', key: keyName(arg, tok), ms: 80 }); break;
      case 'hold': {
        const i = arg.lastIndexOf(':');
        if (i < 0) throw new PlaytestError(`script step "${tok}": expected hold:KEY:MS`);
        steps.push({ type: 'hold', key: keyName(arg.slice(0, i), tok), ms: num(arg.slice(i + 1), tok) });
        break;
      }
      case 'down': steps.push({ type: 'down', key: keyName(arg, tok) }); break;
      case 'up': steps.push({ type: 'up', key: keyName(arg, tok) }); break;
      case 'click': {
        const [x, y] = arg ? arg.split(/[,;/]/).map(Number) : [0.5, 0.5];
        if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) throw new PlaytestError(`script step "${tok}": click takes coordinates relative to the canvas, e.g. click:0.5,0.8`);
        steps.push({ type: 'click', x, y });
        break;
      }
      case 'shot': steps.push({ type: 'shot', label: arg || 'shot' }); break;
      case 'type': steps.push({ type: 'type', text: arg }); break;
      default: throw new PlaytestError(`script step "${tok}": unknown command (use wait, press, hold, down, up, click, shot, type)`);
    }
  }
  return steps;
}

function num(v, tok) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new PlaytestError(`script step "${tok}": "${v}" is not a duration in ms`);
  return n;
}

function keyName(k, tok) {
  if (!k) throw new PlaytestError(`script step "${tok}": missing key`);
  if (/^[a-z]$/i.test(k)) return 'Key' + k.toUpperCase();
  if (/^[0-9]$/.test(k)) return 'Digit' + k;
  if (k === ' ' || k.toLowerCase() === 'space') return 'Space';
  return k;
}

// ---------------------------------------------------------------------------------------------
// Image analysis and contact sheet, done in a blank browser page (no PNG decoding in Node).

async function analyse(page, shots) {
  return page.evaluate(async (shots) => {
    const load = async (b64) => createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
    const bitmaps = await Promise.all(shots.map((s) => load(s.b64)));
    const stats = [];
    let prev = null, prevKey = null;
    for (let i = 0; i < bitmaps.length; i++) {
      const bmp = bitmaps[i];
      const W = Math.min(320, bmp.width), H = Math.max(1, Math.round((bmp.height * W) / bmp.width));
      const c = new OffscreenCanvas(W, H);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(bmp, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H).data;
      const counts = new Map();
      let luma = 0;
      for (let p = 0; p < d.length; p += 4) {
        const k = ((d[p] >> 3) << 10) | ((d[p + 1] >> 3) << 5) | (d[p + 2] >> 3);
        counts.set(k, (counts.get(k) || 0) + 1);
        luma += 0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2];
      }
      let dominant = 0;
      for (const v of counts.values()) if (v > dominant) dominant = v;
      const n = d.length / 4;
      let changed = null;
      const key = shots[i].group + ':' + W + 'x' + H;
      if (prev && prevKey === key) {
        let diff = 0;
        for (let p = 0; p < d.length; p += 4) {
          if (Math.abs(d[p] - prev[p]) + Math.abs(d[p + 1] - prev[p + 1]) + Math.abs(d[p + 2] - prev[p + 2]) > 48) diff++;
        }
        changed = diff / n;
      }
      stats.push({ dominant: dominant / n, colours: counts.size, luma: luma / n / 255, changed });
      prev = d;
      prevKey = key;
    }
    // Contact sheet: 3 columns of thumbnails with captions.
    const cols = Math.min(3, bitmaps.length), TW = 300, CAP = 34, GAP = 10;
    const th = bitmaps.map((b) => Math.round((b.height * TW) / b.width));
    const rows = Math.ceil(bitmaps.length / cols);
    const rowH = [];
    for (let r = 0; r < rows; r++) rowH.push(Math.max(...th.slice(r * cols, r * cols + cols)) + CAP);
    const sheet = new OffscreenCanvas(cols * (TW + GAP) + GAP, rowH.reduce((a, b) => a + b + GAP, GAP));
    const g = sheet.getContext('2d');
    g.fillStyle = '#16151b';
    g.fillRect(0, 0, sheet.width, sheet.height);
    let y = GAP;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (i >= bitmaps.length) break;
        const x = GAP + c * (TW + GAP);
        g.drawImage(bitmaps[i], x, y, TW, th[i]);
        g.strokeStyle = '#4a4956';
        g.strokeRect(x - 0.5, y - 0.5, TW + 1, th[i] + 1);
        const s = stats[i];
        const bad = s.dominant > 0.999;
        g.font = 'bold 12px monospace';
        g.fillStyle = bad ? '#ff5a3c' : '#f4f1e8';
        g.fillText(`${i}. ${shots[i].label}  t=${(shots[i].t / 1000).toFixed(1)}s`, x, y + th[i] + 14);
        g.font = '11px monospace';
        g.fillStyle = '#9a98a8';
        const ch = s.changed === null ? '' : `  Δ ${(s.changed * 100).toFixed(1)}%`;
        g.fillText(`${bad ? 'BLANK  ' : ''}${s.colours} colours${ch}`, x, y + th[i] + 28);
      }
      y += rowH[r] + GAP;
    }
    const blob = await sheet.convertToBlob({ type: 'image/png' });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return { stats, contact: btoa(bin) };
  }, shots.map((s) => ({ b64: s.buf.toString('base64'), label: s.label, t: s.t, group: s.group })));
}

// ---------------------------------------------------------------------------------------------
// The session

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const k = eq > 0 ? a.slice(2, eq) : a.slice(2);
      let v = eq > 0 ? a.slice(eq + 1) : undefined;
      if (v === undefined) v = i + 1 < argv.length && !argv[i + 1].startsWith('--') ? argv[++i] : true;
      args[k] = args[k] !== undefined && k === 'probe' ? `${args[k]};;${v}` : v;
    } else args._.push(a);
  }
  return args;
}

const pct = (v) => `${(v * 100).toFixed(1)}%`;
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const quantile = (a, q) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; };

export async function playtest(target, opts = {}) {
  const pw = loadPlaywright();
  if (!pw) {
    throw new PlaytestError('Playwright is not installed. In the project: npm i -D playwright && npx playwright install chromium (or set NODE_PATH to a global install).');
  }
  const duration = Math.round(Number(opts.duration ?? 8) * 1000);
  const shotsN = Math.max(1, Math.min(24, Number(opts.shots ?? 6)));
  const seed = Number(opts.seed ?? 1);
  const fpsMin = Number(opts['fps-min'] ?? 45);
  const boot = Number(opts.boot ?? 800);
  const [vw, vh] = String(opts.viewport ?? '960x640').split('x').map(Number);
  if (!(vw > 0 && vh > 0)) throw new PlaytestError('--viewport must look like 960x640');
  const probes = opts.probe ? String(opts.probe).split(';;').map((s) => s.trim()).filter(Boolean) : [];
  const script = opts.script ? parseScript(opts.script) : null;

  // Resolve the target.
  let url, server = null, root = null;
  if (/^https?:\/\//.test(target)) url = target;
  else {
    const p = resolve(target);
    if (!existsSync(p)) throw new PlaytestError(`not found: ${target}`);
    const isDir = statSync(p).isDirectory();
    root = isDir ? p : dirname(p);
    if (isDir && !existsSync(join(p, 'index.html'))) throw new PlaytestError(`${target} has no index.html`);
    server = await serve(root);
    url = `http://127.0.0.1:${server.address().port}/${isDir ? 'index.html' : encodeURIComponent(basename(p))}`;
  }
  const origin = new URL(url).origin;

  const browser = await pw.chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const report = {
    target, url, verdict: 'PASS', failures: [], warnings: [], facts: {}, shots: [], console: [], errors: [], requests: [], dialogs: [],
  };
  const consoleSeen = new Map();
  const watch = (page, phase) => {
    page.on('console', (msg) => {
      const type = msg.type();
      if (type !== 'error' && type !== 'warning') return;
      const text = msg.text();
      if (/^Failed to load resource/.test(text)) return; // reported with the request instead
      const key = type + text;
      if (consoleSeen.has(key)) { consoleSeen.get(key).count++; return; }
      const loc = msg.location();
      const entry = { phase, type, text: text.slice(0, 400), at: loc?.url ? `${loc.url.replace(origin, '')}:${loc.lineNumber}` : '', count: 1 };
      consoleSeen.set(key, entry);
      report.console.push(entry);
    });
    page.on('pageerror', (err) => {
      const top = String(err.stack ?? '').split('\n').slice(1, 3).map((s) => s.trim().replace(origin, '')).join(' | ');
      if (report.errors.some((e) => e.message === err.message)) { report.errors.find((e) => e.message === err.message).count++; return; }
      report.errors.push({ phase, message: String(err.message).slice(0, 400), where: top, count: 1 });
    });
    page.on('requestfailed', (req) => {
      if (/favicon\.ico$/.test(req.url())) return;
      report.requests.push({ phase, url: req.url().replace(origin, ''), status: req.failure()?.errorText ?? 'failed', sameOrigin: req.url().startsWith(origin) });
    });
    page.on('response', (res) => {
      if (res.status() < 400 || /favicon\.ico$/.test(res.url())) return;
      report.requests.push({ phase, url: res.url().replace(origin, ''), status: res.status(), sameOrigin: res.url().startsWith(origin) });
    });
    page.on('dialog', (d) => { report.dialogs.push({ phase, type: d.type(), message: d.message().slice(0, 200) }); d.dismiss().catch(() => {}); });
  };

  const shots = [];
  try {
    // ------------------------------------------------------------------- desktop session
    const context = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
    await context.addInitScript(instrument);
    const page = await context.newPage();
    watch(page, 'desktop');
    const scripts = [];
    page.on('response', async (res) => {
      if (res.request().resourceType() !== 'script' || res.status() >= 400) return;
      try { scripts.push(await res.text()); } catch { /* body unavailable */ }
    });
    const t0 = Date.now();
    try {
      await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    } catch (e) {
      throw new PlaytestError(`the page did not load: ${e.message.split('\n')[0]}`);
    }
    report.facts.loadMs = Date.now() - t0;
    await page.waitForTimeout(boot);

    const layout = await page.evaluate(() => {
      const canvases = [...document.querySelectorAll('canvas')].map((c) => {
        const r = c.getBoundingClientRect();
        const st = getComputedStyle(c);
        return { x: r.x, y: r.y, w: r.width, h: r.height, bw: c.width, bh: c.height, rendering: st.imageRendering, visible: st.display !== 'none' && st.visibility !== 'hidden' && r.width > 1 && r.height > 1 };
      });
      return { title: document.title, canvases, dpr: devicePixelRatio, vw: innerWidth, vh: innerHeight, inline: [...document.scripts].filter((s) => !s.src).map((s) => s.textContent).join('\n') };
    });
    report.facts.title = layout.title;
    const canvas = layout.canvases.filter((c) => c.visible).sort((a, b) => b.w * b.h - a.w * a.h)[0] ?? null;
    let clip;
    if (canvas) {
      const x = Math.max(0, canvas.x), y = Math.max(0, canvas.y);
      clip = { x, y, width: Math.max(1, Math.min(canvas.x + canvas.w, layout.vw) - x), height: Math.max(1, Math.min(canvas.y + canvas.h, layout.vh) - y) };
      report.facts.canvas = { css: `${Math.round(canvas.w)}x${Math.round(canvas.h)}`, backing: `${canvas.bw}x${canvas.bh}`, rendering: canvas.rendering, count: layout.canvases.length };
      if (canvas.w > layout.vw + 1 || canvas.h > layout.vh + 1) report.warnings.push(`the canvas (${Math.round(canvas.w)}x${Math.round(canvas.h)}) is larger than the ${layout.vw}x${layout.vh} viewport: part of the game is off screen`);
      const sharp = /pixelated|crisp-edges/.test(canvas.rendering);
      if (!sharp && canvas.bw < canvas.w * layout.dpr * 0.75) report.warnings.push(`the canvas is drawn at ${canvas.bw}x${canvas.bh} but displayed at ${Math.round(canvas.w)}x${Math.round(canvas.h)}: it will look blurry (set image-rendering: pixelated for pixel art, or size the backing store to CSS size × devicePixelRatio)`);
    } else {
      clip = { x: 0, y: 0, width: vw, height: vh };
      report.facts.canvas = null;
    }

    const shoot = async (label) => {
      const t = Date.now() - t0;
      let buf;
      try { buf = await page.screenshot({ clip, type: 'png', timeout: 10000 }); } catch { return; }
      const entry = { label, t, buf, group: 'desktop', probes: {} };
      for (const expr of probes) {
        try {
          const v = await page.evaluate(expr);
          entry.probes[expr] = v === undefined ? 'undefined' : JSON.stringify(v)?.slice(0, 120);
        } catch (e) { entry.probes[expr] = `error: ${e.message.split('\n')[0].slice(0, 100)}`; }
      }
      shots.push(entry);
    };

    await shoot('boot');
    await page.waitForTimeout(300);
    await shoot('idle');

    // Keys and listeners.
    const pt = await page.evaluate(() => ({ listeners: window.__pt.listeners, onkey: !!(window.onkeydown || document.onkeydown || document.body?.onkeydown) }));
    const has = (type) => !!pt.listeners[type];
    const keyListeners = has('keydown') || has('keyup') || has('keypress') || pt.onkey;
    const pointerListeners = ['pointerdown', 'mousedown', 'click', 'touchstart', 'pointerup', 'mouseup'].some(has);
    const detected = detectKeys(scripts.join('\n') + '\n' + layout.inline);
    let keys = opts.keys ? String(opts.keys).split(',').map((k) => keyName(k.trim(), k)) : detected.filter((k) => !AVOID.has(k));
    if (!opts.keys && keys.length === 0 && keyListeners) keys = DEFAULT_KEYS;
    if (!keyListeners && !opts.keys) keys = [];
    report.facts.input = {
      listeners: Object.fromEntries(Object.entries(pt.listeners).filter(([k]) => /key|pointer|mouse|touch|click|gamepad|wheel|blur|focus|visibility|resize/.test(k)).map(([k, v]) => [k, Object.keys(v).join('+')])),
      keysInCode: detected,
      keysPressed: keys,
    };
    if (!keyListeners && !pointerListeners && !has('gamepadconnected')) report.warnings.push('no keyboard, mouse, touch or gamepad listener was registered: the game may not be playable');

    // Start: click the middle (focus + audio unlock), then the usual start keys.
    const cx = clip.x + clip.width / 2, cy = clip.y + clip.height / 2;
    await page.mouse.click(cx, cy);
    for (const k of ['Enter', 'Space']) if (keyListeners) { await page.keyboard.press(k); await page.waitForTimeout(120); }
    await page.waitForTimeout(250);
    await shoot('after start');

    // Play.
    const playStart = Date.now();
    const held = new Set();
    const doAction = async (a) => {
      if (a.type === 'click') await page.mouse.click(clip.x + a.x * clip.width, clip.y + a.y * clip.height);
      else if (a.type === 'down') { held.add(a.key); await page.keyboard.down(a.key); }
      else if (a.type === 'up') { held.delete(a.key); await page.keyboard.up(a.key); }
      else if (a.type === 'type') await page.keyboard.type(a.text, { delay: 40 });
    };
    if (script) {
      report.facts.mode = `script (${script.length} steps)`;
      for (const s of script) {
        if (s.type === 'wait') await page.waitForTimeout(s.ms);
        else if (s.type === 'shot') await shoot(s.label);
        else if (s.type === 'hold') { await page.keyboard.down(s.key); await page.waitForTimeout(s.ms); await page.keyboard.up(s.key); }
        else await doAction(s);
      }
    } else {
      const plan = planMonkey(keys, duration, seed, pointerListeners);
      report.facts.mode = `random input for ${(duration / 1000).toFixed(1)} s (seed ${seed}, ${plan.length} actions)`;
      // Timeline of key downs/ups and clicks, with evenly spaced screenshots.
      const events = [];
      for (const a of plan) {
        if (a.type === 'hold') {
          events.push({ at: a.at, type: 'down', key: a.key });
          events.push({ at: a.at + a.ms, type: 'up', key: a.key });
        } else events.push(a);
      }
      for (let i = 1; i <= shotsN; i++) events.push({ at: Math.round((duration * i) / shotsN) - 1, type: 'shot', label: `play ${i}/${shotsN}` });
      events.sort((a, b) => a.at - b.at);
      const down = new Map();
      for (const e of events) {
        const wait = e.at - (Date.now() - playStart);
        if (wait > 0) await page.waitForTimeout(wait);
        if (e.type === 'shot') await shoot(e.label);
        else if (e.type === 'down') {
          down.set(e.key, (down.get(e.key) ?? 0) + 1);
          if (down.get(e.key) === 1) await doAction(e);
        } else if (e.type === 'up') {
          down.set(e.key, (down.get(e.key) ?? 1) - 1);
          if (down.get(e.key) === 0) await doAction(e);
        } else await doAction(e);
      }
    }
    for (const k of held) await page.keyboard.up(k).catch(() => {});
    if (script) await shoot('end');

    // Runtime facts.
    const rt = await page.evaluate(() => {
      const S = window.__pt;
      return {
        frameTimes: S.frameTimes.slice(-2000), gameFrames: S.gameFrames, rafCalls: S.rafCalls, intervals: S.intervals, contexts: S.contexts,
        audio: S.audio.map((c) => c.state), scroll: [window.scrollX, window.scrollY], pageH: document.documentElement.scrollHeight, vh: innerHeight,
      };
    });
    const ft = rt.frameTimes.filter((x) => x > 0);
    const fps = ft.length ? 1000 / median(ft) : 0;
    const long = ft.filter((x) => x > 50).length;
    report.facts.frames = { fps: Math.round(fps), p95ms: Number(quantile(ft, 0.95).toFixed(1)), longFrames: long, sampled: ft.length };
    const playSeconds = (Date.now() - t0) / 1000;
    report.facts.loop = rt.gameFrames > 0 ? `requestAnimationFrame (${Math.round(rt.gameFrames / playSeconds)} game frames/s)` : rt.intervals > 0 ? 'setInterval' : 'none detected';
    report.facts.rendering = Object.entries(rt.contexts).filter(([, n]) => n).map(([k]) => k).join(', ') || 'DOM only';
    report.facts.audio = rt.audio.length ? rt.audio.join(', ') : 'no AudioContext';
    if (fps && fps < fpsMin) report.warnings.push(`low frame rate: ${fps.toFixed(0)} fps (median), p95 frame ${quantile(ft, 0.95).toFixed(0)} ms; headless Chromium renders WebGL in software, so check on real hardware before optimising`);
    if (long > Math.max(3, ft.length * 0.02)) report.warnings.push(`${long} frame(s) took over 50 ms (hitches)`);
    if (rt.audio.length && rt.audio.every((s) => s === 'suspended')) report.warnings.push('the AudioContext is still "suspended" after clicks and key presses: sounds will never play; call audioContext.resume() inside a pointerdown/keydown handler');
    await context.close();

    // ------------------------------------------------------------------- phone session
    if (opts.mobile !== false) {
      const device = pw.devices['Pixel 7'] ?? { viewport: { width: 412, height: 839 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true };
      const mctx = await browser.newContext({ ...device, deviceScaleFactor: 1 });
      await mctx.addInitScript(instrument);
      const mpage = await mctx.newPage();
      watch(mpage, 'phone');
      try {
        await mpage.goto(url, { waitUntil: 'load', timeout: 30000 });
        await mpage.waitForTimeout(boot);
        const vp = mpage.viewportSize();
        await mpage.touchscreen.tap(vp.width / 2, vp.height / 2).catch(() => {});
        await mpage.waitForTimeout(400);
        const m = await mpage.evaluate(() => {
          const S = window.__pt;
          const c = [...document.querySelectorAll('canvas')].map((el) => el.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0];
          return {
            scrollW: document.documentElement.scrollWidth, vw: innerWidth, vh: innerHeight,
            canvas: c ? { x: c.x, y: c.y, w: c.width, h: c.height } : null,
            touch: ['touchstart', 'pointerdown', 'pointermove', 'touchmove'].some((t) => S.listeners[t]),
            keys: ['keydown', 'keyup'].some((t) => S.listeners[t]) || !!(window.onkeydown || document.onkeydown || document.body?.onkeydown),
            meta: !!document.querySelector('meta[name="viewport"]'),
          };
        });
        report.facts.phone = { viewport: `${m.vw}x${m.vh}`, canvas: m.canvas ? `${Math.round(m.canvas.w)}x${Math.round(m.canvas.h)}` : null, touch: m.touch };
        if (m.scrollW > m.vw + 2) report.warnings.push(`phone (${m.vw}px wide): the page is ${m.scrollW}px wide and scrolls sideways`);
        if (m.canvas && (m.canvas.x + m.canvas.w > m.vw + 2 || m.canvas.w > m.vw + 2)) report.warnings.push(`phone: the canvas (${Math.round(m.canvas.w)}px) is wider than the screen (${m.vw}px); scale it to fit`);
        if (!m.meta) report.warnings.push('no <meta name="viewport"> tag: phones render the page zoomed out');
        if (m.keys && !m.touch) report.warnings.push('keyboard controls only, no touch or pointer listener: the game cannot be played on a phone or tablet');
        const buf = await mpage.screenshot({ type: 'png' });
        shots.push({ label: 'phone', t: 0, buf, group: 'phone', probes: {} });
      } catch (e) {
        report.warnings.push(`phone check failed: ${e.message.split('\n')[0]}`);
      }
      await mctx.close();
    }

    // ------------------------------------------------------------------- analysis
    const apage = await browser.newPage();
    await apage.setContent('<!doctype html><title>analysis</title>');
    const { stats, contact } = await analyse(apage, shots);
    await apage.close();
    shots.forEach((s, i) => (s.stats = stats[i]));
    const play = shots.filter((s) => s.group === 'desktop' && s.label !== 'boot' && s.label !== 'idle');
    const desktop = shots.filter((s) => s.group === 'desktop');
    const scrolled = rt.scroll[0] !== 0 || rt.scroll[1] !== 0;
    const scrollFix = 'call event.preventDefault() in the keydown handler for game keys (arrows, Space), or give the page overflow: hidden';
    if (desktop.length && desktop.every((s) => s.stats.dominant > 0.999)) {
      report.failures.push(`the ${canvas ? 'canvas' : 'page'} stays a single flat colour in every screenshot: nothing is drawn`);
    } else if (scrolled && play.length && play.every((s) => s.stats.dominant > 0.999)) {
      report.failures.push(`the game keys scroll the page (to ${rt.scroll.join(', ')}) and the game leaves the screen: ${scrollFix}`);
    } else if (scrolled) {
      report.warnings.push(`the page scrolled to (${rt.scroll.join(', ')}) during play: ${scrollFix}`);
    }
    const changes = play.map((s) => s.stats.changed).filter((v) => v !== null);
    const maxChange = Math.max(0, ...changes);
    const idleChange = shots.find((s) => s.label === 'idle')?.stats.changed ?? 0;
    report.facts.screen = { idleChange: pct(idleChange), maxChangeDuringPlay: pct(maxChange), changedIntervals: `${changes.filter((v) => v > 0.002).length}/${changes.length}` };
    if (changes.length >= 2 && maxChange < 0.002 && !report.failures.length && !scrolled) {
      report.failures.push(`the screen did not change during ${(duration / 1000).toFixed(0)} s of input: frozen, stuck on a screen, or not reacting to ${keys.length ? keys.slice(0, 6).join('/') : 'clicks'}`);
    }

    // Errors and requests.
    if (report.errors.length) report.failures.unshift(`${report.errors.length} uncaught exception(s), first: ${report.errors[0].message}${report.errors[0].where ? ` (${report.errors[0].where})` : ''}`);
    const missing = [...new Set(report.requests.filter((r) => r.sameOrigin).map((r) => `${r.url} (${r.status})`))];
    if (missing.length) report.failures.push(`${missing.length} file(s) failed to load: ${missing.slice(0, 5).join(', ')}`);
    const external = [...new Set(report.requests.filter((r) => !r.sameOrigin).map((r) => r.url))];
    if (external.length) report.warnings.push(`${external.length} external request(s) failed (may be this sandbox's network): ${external.slice(0, 3).join(', ')}`);
    const consoleErrors = report.console.filter((c) => c.type === 'error');
    if (consoleErrors.length) report.warnings.push(`${consoleErrors.length} console error(s), first: ${consoleErrors[0].text.slice(0, 160)}`);
    if (report.dialogs.length) report.warnings.push(`${report.dialogs.length} alert/confirm/prompt dialog(s) opened; they block the game loop: "${report.dialogs[0].message}"`);

    report.verdict = report.failures.length ? 'FAIL' : report.warnings.length ? 'PASS with warnings' : 'PASS';

    // ------------------------------------------------------------------- files
    const out = resolve(opts.out ?? 'playtest-report');
    rmSync(join(out, 'shots'), { recursive: true, force: true });
    mkdirSync(join(out, 'shots'), { recursive: true });
    shots.forEach((s, i) => {
      s.file = join('shots', `${String(i).padStart(2, '0')}-${s.label.replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '')}.png`);
      writeFileSync(join(out, s.file), s.buf);
    });
    writeFileSync(join(out, 'contact.png'), Buffer.from(contact, 'base64'));
    report.shots = shots.map((s) => ({ label: s.label, t: s.t, file: s.file, probes: s.probes, ...s.stats }));
    report.out = out;
    writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    writeFileSync(join(out, 'report.md'), toMarkdown(report));
    return report;
  } finally {
    await browser.close();
    server?.close();
  }
}

function shortPath(p) {
  const rel = relative(process.cwd(), p);
  return rel === '' ? '.' : rel.startsWith('..') ? p : rel;
}

export function toMarkdown(r) {
  const L = [];
  L.push(`# Playtest: ${r.facts.title || basename(r.target)}`);
  L.push('');
  L.push(`**Verdict: ${r.verdict}** (${r.failures.length} failure(s), ${r.warnings.length} warning(s))`);
  L.push('');
  if (r.failures.length) { L.push('## Failures', '', ...r.failures.map((f) => `- ${f}`), ''); }
  if (r.warnings.length) { L.push('## Warnings', '', ...r.warnings.map((w) => `- ${w}`), ''); }
  const f = r.facts;
  L.push('## Facts', '');
  L.push(`- Target: ${r.target} (loaded in ${f.loadMs} ms)`);
  L.push(`- Canvas: ${f.canvas ? `${f.canvas.css} CSS px, backing ${f.canvas.backing}, image-rendering ${f.canvas.rendering}${f.canvas.count > 1 ? `, ${f.canvas.count} canvases` : ''}` : 'none (DOM game or nothing rendered)'}; rendering: ${f.rendering}`);
  if (f.frames) L.push(`- Frames: ${f.frames.fps} fps median, p95 ${f.frames.p95ms} ms, ${f.frames.longFrames} frame(s) over 50 ms; game loop: ${f.loop}`);
  L.push(`- Audio: ${f.audio}`);
  if (f.input) {
    const ls = Object.entries(f.input.listeners).map(([k, v]) => `${k}(${v})`).join(', ') || 'none';
    L.push(`- Input listeners: ${ls}`);
    L.push(`- Keys found in code: ${f.input.keysInCode.join(' ') || 'none'}; keys pressed: ${f.input.keysPressed.join(' ') || 'none (clicks only)'}`);
  }
  L.push(`- Play: ${f.mode}`);
  if (f.screen) L.push(`- Screen change: idle ${f.screen.idleChange}, up to ${f.screen.maxChangeDuringPlay} between play shots, changed in ${f.screen.changedIntervals} intervals`);
  if (f.phone) L.push(`- Phone: viewport ${f.phone.viewport}, canvas ${f.phone.canvas ?? 'none'}, touch input ${f.phone.touch ? 'yes' : 'no'}`);
  L.push('');
  L.push('## Screenshots', '', `Contact sheet: \`${shortPath(join(r.out, 'contact.png'))}\``, '');
  const probeKeys = [...new Set(r.shots.flatMap((s) => Object.keys(s.probes ?? {})))];
  L.push(`| # | moment | t | colours | flat | changed | ${probeKeys.map((k) => `\`${k}\``).join(' | ')}${probeKeys.length ? ' |' : ''}`);
  L.push(`|---|---|---|---|---|---|${probeKeys.map(() => '---|').join('')}`);
  r.shots.forEach((s, i) => {
    L.push(`| ${i} | ${s.label} | ${(s.t / 1000).toFixed(1)}s | ${s.colours} | ${pct(s.dominant)} | ${s.changed === null ? '-' : pct(s.changed)} | ${probeKeys.map((k) => s.probes?.[k] ?? '').join(' | ')}${probeKeys.length ? ' |' : ''}`);
  });
  L.push('');
  if (r.errors.length) {
    L.push('## Uncaught exceptions', '');
    for (const e of r.errors) L.push(`- [${e.phase}] ${e.message}${e.where ? ` at ${e.where}` : ''}${e.count > 1 ? ` (×${e.count})` : ''}`);
    L.push('');
  }
  if (r.console.length) {
    L.push('## Console', '');
    for (const c of r.console.slice(0, 20)) L.push(`- [${c.phase}] ${c.type}: ${c.text}${c.at ? ` (${c.at})` : ''}${c.count > 1 ? ` ×${c.count}` : ''}`);
    if (r.console.length > 20) L.push(`- … ${r.console.length - 20} more in report.json`);
    L.push('');
  }
  if (r.requests.length) {
    L.push('## Failed requests', '');
    for (const q of r.requests.slice(0, 20)) L.push(`- [${q.phase}] ${q.url}: ${q.status}`);
    L.push('');
  }
  return L.join('\n');
}

async function main(argv) {
  const args = parseArgs(argv);
  const target = args._[0];
  if (!target || args.help) {
    console.log('usage: node playtest.mjs <game.html | folder | url> [--out DIR] [--duration S] [--script "STEPS"] [--keys K1,K2] [--probe EXPR] [--shots N] [--viewport WxH] [--no-mobile] [--seed N] [--json]');
    return target ? 0 : 2;
  }
  const report = await playtest(target, { ...args, mobile: args['no-mobile'] ? false : true });
  if (args.json) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(toMarkdown(report).split('\n## Screenshots')[0].trim());
    console.log(`\nReport: ${shortPath(join(report.out, 'report.md'))}\nContact sheet (look at it): ${shortPath(join(report.out, 'contact.png'))}`);
  }
  return report.failures.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(
    (code) => { process.exitCode = code; },
    (e) => {
      if (e instanceof PlaytestError) { console.error(`error: ${e.message}`); process.exitCode = 2; }
      else { console.error(e); process.exitCode = 2; }
    },
  );
}
