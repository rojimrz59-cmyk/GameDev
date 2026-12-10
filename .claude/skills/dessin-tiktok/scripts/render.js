#!/usr/bin/env node
/* render.js : rend une scène (fichier .js qui appelle scene({...})) en MP4, PNG, planche ou galerie de styles.
   Usage : node render.js scene.js [options]       (node render.js --help pour la liste) */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const { spawn, spawnSync, execFileSync } = require('child_process');

const HELP = `
node render.js <scene.js> [options]

Sorties
  (rien)                 vidéo MP4 H.264 1080x1920 30 i/s  -> <scene>.mp4 + planche de contrôle <scene>_sheet.jpg
  -o, --out <fichier>    chemin de sortie (.mp4 .mov .webm .gif .png)
  --still <t[,t2...]>    image(s) PNG aux instants donnés (secondes)
  --sheet [n]            planche de n images réparties sur la durée (aperçu rapide, défaut 12)
  --gallery [ids|all]    la même image dans plusieurs styles (ex: --gallery cartoon,manga,pixel) ; --still choisit l'instant
  --gif                  exporte aussi un GIF (stickers, boucles)

Réglages
  --style <id>           force un style (voir --styles)
  --styles               liste les styles disponibles
  --check                vérifie l'installation (Node, Playwright/Chromium, ffmpeg, polices)
  --audio <fichier>      voix off/musique : synchro des bouches (h.voice / talk:true) + ajoutée au MP4
  --fps <n>              images par seconde (défaut 30)
  --size <WxH|vertical|square|landscape>
  --from <s> --to <s>    ne rend qu'un extrait
  --scale <k>            résolution réduite pour un aperçu (ex: 0.5)
  --workers <n>          navigateurs en parallèle (défaut : min(4, coeurs))
  --transparent          fond transparent (PNG, ou .mov ProRes 4444 / .webm VP9 pour la vidéo)
  --greenscreen          fond vert #00ff00 pour incrustation (CapCut : Incrustation > Clé chroma)
  --guides               affiche les zones masquées par l'interface TikTok (aperçus)
  --crf <n>              qualité x264 (défaut 18 ; plus bas = meilleur)
  --data <json|fichier>  données accessibles dans la scène via h.data
  --keep                 garde les images intermédiaires
  --no-sheet             pas de planche de contrôle après la vidéo
`;

// ---------------------------------------------------------------- arguments
function parseArgs(argv) {
  const o = { _: [] }; const flags = new Set(['check', 'gif', 'styles', 'transparent', 'greenscreen', 'guides', 'keep', 'no-sheet', 'help', 'quiet']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-o') { o.out = argv[++i]; continue; }
    if (a === '-h') { o.help = true; continue; }
    if (a.startsWith('--')) {
      const k = a.slice(2);
      if (flags.has(k)) { o[k] = true; continue; }
      const nxt = argv[i + 1];
      if (k === 'sheet' || k === 'gallery') { if (nxt && !nxt.startsWith('-') && !/\.js$/.test(nxt)) { o[k] = nxt; i++; } else o[k] = true; continue; } // valeur facultative : jamais une autre option
      if (k === 'out') { o.out = nxt; i++; continue; }
      if (!VALUED.has(k)) { const hint = { frame: '--still <t>', time: '--still <t>', at: '--still <t>', png: '--still <t>', image: '--still <t>', start: '--from <s>', end: '--to <s>', output: '-o <fichier>', voice: '--audio <fichier>', music: '--audio <fichier>', theme: '--style <id>', res: '--size <WxH>', resolution: '--size <WxH>', alpha: '--transparent', green: '--greenscreen' }[k];
        console.error(`Option inconnue : --${k}${hint ? `. Voulu : ${hint} ?` : ''}  (liste : node render.js --help)`); process.exit(1); }
      if (nxt == null || (nxt.startsWith('--') && !/^--?\d/.test(nxt))) { console.error(`L'option --${k} attend une valeur.`); process.exit(1); }
      o[k] = nxt; i++; continue;
    }
    if (a.startsWith('-') && a.length > 1 && !/^-\d/.test(a)) { console.error(`Option inconnue : ${a}  (liste : node render.js --help)`); process.exit(1); }
    o._.push(a);
  }
  return o;
}
const VALUED = new Set(['out', 'still', 'style', 'audio', 'fps', 'size', 'from', 'to', 'scale', 'workers', 'crf', 'data']);
const args = parseArgs(process.argv.slice(2));
if (args._.length > 1) { console.error(`Un seul fichier de scène est attendu ; reçu : ${args._.join(', ')}`); process.exit(1); }
if (args.help) { console.log(HELP); process.exit(0); }

const LIB = path.join(__dirname, 'lib');
const FONTS = path.join(__dirname, '..', 'assets', 'fonts');
const LIB_FILES = ['core.js', 'styles.js', 'chars.js', 'props.js', 'text.js'].map((f) => path.join(LIB, f)).filter((f) => fs.existsSync(f));

function loadPlaywright() {
  try { return require('playwright'); } catch (e) { /* suite */ }
  try { const root = execFileSync('npm', ['root', '-g'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); return require(path.join(root, 'playwright')); } catch (e) { /* suite */ }
  try { return require('playwright-core'); } catch (e) { /* suite */ }
  console.error('Playwright est introuvable. Installer :  npm i -g playwright && npx playwright install chromium'); process.exit(2);
}
async function launch(chromium) { // Chromium de Playwright, sinon un Chrome/Chromium du système (CHROME_PATH ou chemins usuels)
  try { return await chromium.launch(); } catch (e) {
    const cands = [process.env.CHROME_PATH, '/opt/pw-browsers/chromium', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean);
    for (const c of cands) {
      let exe = c;
      try { if (fs.existsSync(c) && fs.statSync(c).isDirectory()) { const f = findExe(c); if (!f) continue; exe = f; } } catch (_) { continue; }
      if (!fs.existsSync(exe)) continue;
      try { return await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] }); } catch (_) { /* suivant */ }
    }
    console.error('Impossible de lancer Chromium : ' + e.message.split('\n')[0] + '\nInstaller :  npx playwright install chromium   (ou définir CHROME_PATH=/chemin/vers/chrome)');
    process.exit(2);
  }
}
function findExe(dir, depth = 0) { // cherche un binaire chrome/chromium dans un dossier
  if (depth > 4) return null;
  for (const n of fs.readdirSync(dir)) { const p = path.join(dir, n); let st; try { st = fs.statSync(p); } catch (_) { continue; }
    if (st.isFile() && /^(chrome|chromium|headless_shell)(\.exe)?$/.test(n)) return p;
    if (st.isDirectory()) { const r = findExe(p, depth + 1); if (r) return r; } }
  return null;
}
function hasFfmpeg() { return spawnSync('ffmpeg', ['-version']).status === 0; }

const FONT_FACES = [
  ['Luckiest Guy', 'LuckiestGuy.woff2', 400], ['Fredoka', 'Fredoka-500.woff2', 500], ['Fredoka', 'Fredoka-700.woff2', 700],
  ['Bangers', 'Bangers.woff2', 400], ['Patrick Hand', 'PatrickHand.woff2', 400], ['Press Start 2P', 'PressStart2P.woff2', 400],
  ['Comic Neue', 'ComicNeue-700.woff2', 700], ['Tilt Neon', 'TiltNeon.woff2', 400],
];

function pageHtml() {
  const faces = FONT_FACES.filter(([, f]) => fs.existsSync(path.join(FONTS, f)))
    .map(([fam, f, w]) => `@font-face{font-family:"${fam}";src:url("file://${path.join(FONTS, f)}") format("woff2");font-weight:${w === 700 ? '600 900' : w === 500 ? '400 550' : '100 900'};font-display:block}`).join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${faces}
html,body{margin:0;padding:0;background:transparent;overflow:hidden}#stage{position:absolute;left:0;top:0;line-height:0}svg{display:block}</style></head><body><div id="stage"></div></body></html>`;
}

// ---------------------------------------------------------------- audio -> enveloppe par image
function audioEnvelope(file, fps) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) { console.error('Audio illisible : ' + file + '\n' + r.stderr); process.exit(3); }
  const buf = r.stdout, n = buf.length / 4, sr = 16000; const data = new Float32Array(buf.buffer, buf.byteOffset, n);
  const dur = n / sr, frames = Math.ceil(dur * fps), win = Math.floor((sr / fps) * 1.5), env = new Array(frames).fill(0);
  for (let f = 0; f < frames; f++) {
    const c = Math.floor((f / fps) * sr); let s = 0, k = 0;
    for (let i = Math.max(0, c - win / 2); i < Math.min(n, c + win / 2); i++) { s += data[i] * data[i]; k++; }
    env[f] = k ? Math.sqrt(s / k) : 0;
  }
  const sorted = env.filter((v) => v > 1e-4).sort((a, b) => a - b); const ref = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : 1;
  let prev = 0; const out = env.map((v) => { let x = Math.min(1, v / (ref || 1)); x = x < 0.1 ? 0 : Math.pow((x - 0.1) / 0.9, 0.75); prev = x > prev ? x : prev * 0.55 + x * 0.45; return Math.round(prev * 1000) / 1000; });
  return { fps, dur, env: out };
}

// ---------------------------------------------------------------- préparation d'une page
async function setupPage(browser, ctx) {
  const page = await browser.newPage({ viewport: { width: ctx.W, height: ctx.H }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => { if (!ctx.quiet) console.error('[page] ' + e.message); });
  page.on('console', (m) => { const t = m.text(); if ((m.type() === 'warning' || m.type() === 'error') && !ctx.seen.has(t)) { ctx.seen.add(t); console.error('[scène] ' + t); } });
  await page.goto('file://' + ctx.htmlPath);
  await page.evaluate((d) => { window.__DATA = d.data; window.__AUDIO = d.audio; }, { data: ctx.data, audio: ctx.audio });
  for (const f of LIB_FILES) await page.addScriptTag({ path: f });
  await page.evaluate((o) => { h.data = window.__DATA || {}; h.audio = window.__AUDIO || null; Object.assign(h.opts, o.opts); h.fps = o.fps; h.initTextures(); }, { opts: ctx.opts, fps: ctx.fps });
  try { await page.addScriptTag({ path: ctx.scenePath }); } catch (e) { console.error('Erreur de chargement de la scène : ' + e.message); process.exit(4); }
  const err = await page.evaluate(() => (window.h && h._scene ? null : 'Le fichier de scène doit appeler scene({...}).'));
  if (err) { console.error(err); process.exit(4); }
  await page.evaluate((sz) => { const sc = h._scene; const s = sz || sc.size; if (s) { h.W = s[0]; h.H = s[1]; } }, ctx.size);
  await page.evaluate(async (fams) => { await Promise.all(fams.map(([f, w]) => document.fonts.load(`${w} 40px "${f}"`).catch(() => null))); await document.fonts.ready; }, FONT_FACES.map(([f, , w]) => [f, w]));
  const cdp = await page.context().newCDPSession(page);
  if (ctx.opts.transparent) await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  return { page, cdp };
}

async function frameShot(P, t, ctx, fmt) {
  try { await P.page.evaluate((t) => window.__frame(t), t); }
  catch (e) { console.error(`\nErreur dans la scène à t=${t.toFixed(3)} s :\n${e.message.split('\n').slice(0, 6).join('\n')}`); process.exit(5); }
  const cw = Math.round(ctx.W * ctx.cap), ch = Math.round(ctx.H * ctx.cap);
  const r = await P.cdp.send('Page.captureScreenshot', { format: fmt, quality: fmt === 'jpeg' ? 92 : undefined, clip: { x: 0, y: 0, width: cw, height: ch, scale: 1 }, optimizeForSpeed: fmt === 'jpeg' });
  return Buffer.from(r.data, 'base64');
}

function upscale(file, W, H) { // pour le pixel art : agrandissement sans lissage
  const tmp = file + '.up.png'; const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', `scale=${W}:${H}:flags=neighbor`, tmp]);
  if (r.status === 0) fs.renameSync(tmp, file);
}

async function grid(browser, items, out, cols, cellW, title) { // planche : [{buf, label, mime}]
  const page = await browser.newPage({ viewport: { width: cols * (cellW + 12) + 12, height: 400 }, deviceScaleFactor: 1 });
  const cells = items.map((it) => `<div class="c"><img src="data:${it.mime || 'image/png'};base64,${it.buf.toString('base64')}"><div class="l">${it.label}</div></div>`).join('');
  await page.setContent(`<html><head><style>body{margin:0;background:#16151c;font-family:"DejaVu Sans",sans-serif;color:#eee}.t{padding:10px 14px;font-size:22px;font-weight:bold}.g{display:grid;grid-template-columns:repeat(${cols},${cellW}px);gap:12px;padding:0 12px 12px}.c img{width:${cellW}px;display:block;border-radius:6px}.l{font-size:${Math.max(14, Math.round(cellW / 14))}px;padding:4px 2px;white-space:nowrap;overflow:hidden}</style></head><body>${title ? `<div class="t">${title}</div>` : ''}<div class="g">${cells}</div></body></html>`);
  await page.waitForTimeout(50);
  await page.screenshot({ path: out, fullPage: true, type: out.endsWith('.png') ? 'png' : 'jpeg', quality: out.endsWith('.png') ? undefined : 88 });
  await page.close();
}

// ---------------------------------------------------------------- programme principal
(async () => {
  if (args.check) { // diagnostic de l'installation
    const ok = (c, m) => console.log((c ? 'OK   ' : 'MANQUE ') + m);
    ok(Number(process.versions.node.split('.')[0]) >= 16, 'Node ' + process.versions.node + ' (16 ou plus)');
    ok(hasFfmpeg(), 'ffmpeg (vidéo, audio, GIF)' + (hasFfmpeg() ? '' : ' -> apt install ffmpeg | brew install ffmpeg | winget install ffmpeg'));
    const missing = FONT_FACES.filter(([, f]) => !fs.existsSync(path.join(FONTS, f))).map(([n]) => n); ok(!missing.length, 'polices embarquées' + (missing.length ? ' : manquent ' + missing.join(', ') : ''));
    const { chromium } = loadPlaywright(); ok(true, 'Playwright');
    const b = await launch(chromium); ok(true, 'Chromium ' + b.version()); await b.close();
    console.log('Prêt.'); return;
  }
  const { chromium } = loadPlaywright();
  if (args.styles) {
    const b = await launch(chromium); const p = await b.newPage(); await p.setContent('<div id="stage"></div>');
    for (const f of LIB_FILES) await p.addScriptTag({ path: f });
    const list = await p.evaluate(() => h.STYLE_IDS.map((id) => [id, h.STYLES[id].label, h.STYLES[id].desc]));
    list.forEach(([id, l, d]) => console.log(`${id.padEnd(13)} ${l} : ${d}`)); await b.close(); return;
  }
  const scenePath = args._[0] && path.resolve(args._[0]);
  if (!scenePath || !fs.existsSync(scenePath)) { console.error('Fichier de scène introuvable.' + HELP); process.exit(1); }
  const base = scenePath.replace(/\.js$/, '');
  const fps = Number(args.fps) || 30;
  let size = null;
  if (args.size) { const m = { vertical: [1080, 1920], story: [1080, 1920], square: [1080, 1080], landscape: [1920, 1080], youtube: [1920, 1080] }[args.size]; size = m || args.size.split('x').map(Number); }
  const audio = args.audio ? audioEnvelope(path.resolve(args.audio), fps) : null;
  const data = args.data ? JSON.parse(/^\s*[\[{]/.test(args.data) ? args.data : fs.readFileSync(path.resolve(args.data), 'utf8')) : {};
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dcc-'));
  const htmlPath = path.join(tmpDir, 'page.html'); fs.writeFileSync(htmlPath, pageHtml());
  const ctx = { scenePath, htmlPath, fps, size, audio, data, seen: new Set(), quiet: !!args.quiet, opts: { transparent: !!args.transparent, greenscreen: !!args.greenscreen, guides: !!args.guides, style: args.style || null, scale: 1 } };

  const browser = await launch(chromium);
  // première page : informations sur la scène + validation
  let W = 1080, H = 1920;
  { const tmp = await browser.newPage(); await tmp.setContent('<div id="stage"></div>'); for (const f of LIB_FILES) await tmp.addScriptTag({ path: f }); await tmp.evaluate((d) => { window.__AUDIO = d; h.audio = d; }, audio); try { await tmp.addScriptTag({ path: scenePath }); } catch (e) { console.error('Erreur de chargement de la scène : ' + e.message); process.exit(4); } const info = await tmp.evaluate(() => ({ size: h._scene && h._scene.size })); if (size) [W, H] = size; else if (info.size) [W, H] = info.size; await tmp.close(); }
  ctx.W = W; ctx.H = H;
  const P0 = await setupPage(browser, ctx);
  const meta = await P0.page.evaluate((st) => { const S = h.setStyle(st || h._scene.style || 'cartoon'); return { dur: h.duration(), pixel: S.pixel || 0, style: S.id || 'custom' }; }, ctx.opts.style);
  const dur = meta.dur, pixel = meta.pixel, scale = Number(args.scale) || 1;
  ctx.cap = scale / (pixel || 1);
  await P0.page.evaluate((c) => { h.opts.scale = c; }, ctx.cap);
  ctx.opts.scale = ctx.cap;
  const outW = Math.round(W * scale) & ~1, outH = Math.round(H * scale) & ~1;

  // validation de la première image (SVG bien formé, NaN, undefined)
  const t0 = Number(args.from) || 0;
  const val = await P0.page.evaluate((t) => { let svg; try { svg = window.__svg(t); } catch (e) { return { err: e.message + '\n' + (e.stack || '').split('\n').slice(1, 4).join('\n') }; } const doc = new DOMParser().parseFromString(svg, 'image/svg+xml'); const pe = doc.getElementsByTagName('parsererror'); const warn = []; for (const bad of ['NaN', 'undefined', '[object Object]']) { const i = svg.indexOf(bad); if (i >= 0) warn.push(bad + ' près de : …' + svg.slice(Math.max(0, i - 90), i + 30) + '…'); } return { parse: pe.length ? pe[0].textContent.slice(0, 300) : null, warn, len: svg.length }; }, t0);
  if (val.err) { console.error('Erreur dans draw() à t=' + t0 + ' :\n' + val.err); process.exit(5); }
  if (val.parse) console.error('Attention, SVG mal formé : ' + val.parse);
  val.warn && val.warn.forEach((w) => console.error('Attention : ' + w));

  const log = (...a) => { if (!args.quiet) console.log(...a); };
  log(`Scène : ${path.basename(scenePath)} | style ${meta.style} | ${dur.toFixed(2)} s | ${W}x${H}${pixel ? ' | pixel x' + pixel : ''}`);

  // ------------------------------------------------ images fixes
  if (args.still && !args.gallery) {
    const times = String(args.still).split(',').map(Number);
    const fmt = 'png'; const outs = [];
    for (const t of times) {
      const buf = await frameShot(P0, t, ctx, fmt);
      const tag = `${String(t).replace('.', 'p')}s`;
      let out = args.out ? (times.length === 1 ? path.resolve(args.out) : path.resolve(args.out).replace(/(\.png)?$/i, `_${tag}.png`)) : `${base}_${tag}.png`;
      fs.writeFileSync(out, buf); if (pixel) upscale(out, outW, outH); outs.push(out);
    }
    log('Image(s) : ' + outs.join(', ')); await browser.close(); return;
  }

  // ------------------------------------------------ planche d'aperçu
  if (args.sheet) {
    const n = typeof args.sheet === 'string' && Number(args.sheet) > 0 ? Math.round(Number(args.sheet)) : 12, cols = n <= 4 ? n : n <= 9 ? 3 : 4; // --sheet seul : 12 images
    const prev = ctx.cap; ctx.cap = Math.min(prev, 0.4 / (pixel ? 1 : 1)); if (pixel) ctx.cap = prev; await P0.page.evaluate((c) => { h.opts.scale = c; }, ctx.cap);
    const from = Number(args.from) || 0, to = Number(args.to) || dur; const items = [];
    for (let i = 0; i < n; i++) { const t = from + ((i + 0.5) * (to - from)) / n; items.push({ buf: await frameShot(P0, t, ctx, 'jpeg'), mime: 'image/jpeg', label: `${t.toFixed(2)} s` }); }
    const out = args.out ? path.resolve(args.out) : `${base}_sheet.jpg`;
    await grid(browser, items, out, cols, 260, `${path.basename(scenePath)} | ${meta.style} | ${dur.toFixed(1)} s`);
    log('Planche : ' + out); await browser.close(); return;
  }

  // ------------------------------------------------ galerie de styles
  if (args.gallery) {
    const ids = args.gallery === true || args.gallery === 'all' ? await P0.page.evaluate(() => h.STYLE_IDS) : String(args.gallery).split(',');
    const t = args.still ? Number(args.still) : dur / 2; const items = [];
    for (const id of ids) {
      const S = await P0.page.evaluate((id) => { h.opts.style = id; const S = h.setStyle(id); return { pixel: S.pixel || 0, label: S.label }; }, id);
      ctx.cap = S.pixel ? 1 / S.pixel : 0.4; await P0.page.evaluate((c) => { h.opts.scale = c; }, ctx.cap);
      let buf = await frameShot(P0, t, ctx, 'png');
      if (S.pixel) { const f = path.join(tmpDir, 'px.png'); fs.writeFileSync(f, buf); upscale(f, Math.round(W * 0.4), Math.round(H * 0.4)); buf = fs.readFileSync(f); }
      items.push({ buf, label: `${id} · ${S.label}` });
    }
    const out = args.out ? path.resolve(args.out) : `${base}_gallery.jpg`;
    await grid(browser, items, out, Math.min(6, ids.length), 300, `${path.basename(scenePath)} à t=${t.toFixed(2)} s : ${ids.length} styles`);
    log('Galerie : ' + out); await browser.close(); return;
  }

  // ------------------------------------------------ vidéo
  if (!hasFfmpeg()) { console.error('ffmpeg est requis pour la vidéo (apt-get install ffmpeg).'); process.exit(2); }
  const from = Number(args.from) || 0, to = Math.min(Number(args.to) || dur, dur);
  const N = Math.max(1, Math.round((to - from) * fps));
  let out = args.out ? path.resolve(args.out) : base + (args.transparent ? '.mov' : '.mp4');
  const ext = path.extname(out).toLowerCase();
  const alpha = !!args.transparent || ext === '.mov' && args.transparent;
  const fmt = alpha ? 'png' : 'jpeg', fext = alpha ? 'png' : 'jpg';
  const frameDir = args.keep ? base + '_frames' : path.join(tmpDir, 'frames'); fs.mkdirSync(frameDir, { recursive: true });
  const nW = Math.max(1, Math.min(Number(args.workers) || Math.min(4, os.cpus().length), N));
  const tStart = Date.now(); let done = 0, next = 0, lastPct = -1;
  const pages = [P0]; for (let i = 1; i < nW; i++) { const b = await launch(chromium); const Pi = await setupPage(b, ctx); await Pi.page.evaluate((c) => { h.opts.scale = c; }, ctx.cap); Pi.browser = b; pages.push(Pi); }
  log(`Rendu de ${N} images avec ${nW} navigateur(s)…`);
  await Promise.all(pages.map(async (Pw) => {
    while (true) {
      const i = next++; if (i >= N) break;
      const buf = await frameShot(Pw, from + i / fps, ctx, fmt);
      fs.writeFileSync(path.join(frameDir, `f${String(i).padStart(6, '0')}.${fext}`), buf);
      done++; const pct = Math.floor((done / N) * 10); if (pct !== lastPct) { lastPct = pct; log(`  ${done}/${N} images (${((Date.now() - tStart) / 1000).toFixed(1)} s)`); }
    }
  }));
  const tRender = (Date.now() - tStart) / 1000;
  const vf = [`scale=${outW}:${outH}:flags=${pixel ? 'neighbor' : 'lanczos'}`];
  const inArgs = ['-v', 'error', '-y', '-framerate', String(fps), '-i', path.join(frameDir, `f%06d.${fext}`)];
  if (audio) inArgs.push('-ss', String(from), '-i', path.resolve(args.audio));
  let enc;
  if (ext === '.webm') enc = ['-c:v', 'libvpx-vp9', '-pix_fmt', alpha ? 'yuva420p' : 'yuv420p', '-b:v', '0', '-crf', '30', '-row-mt', '1'];
  else if (ext === '.mov') enc = alpha ? ['-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le'] : ['-c:v', 'libx264', '-crf', String(args.crf || 18), '-pix_fmt', 'yuv420p'];
  else if (ext === '.gif') enc = null;
  else enc = ['-c:v', 'libx264', '-preset', 'medium', '-crf', String(args.crf || 18), '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart'];
  if (enc) {
    const aArgs = audio ? (ext === '.webm' ? ['-c:a', 'libopus', '-b:a', '160k'] : ['-c:a', 'aac', '-b:a', '192k']).concat(['-map', '0:v', '-map', '1:a', '-shortest']) : [];
    const r = spawnSync('ffmpeg', [...inArgs, '-vf', vf.join(','), ...enc, ...aArgs, out], { stdio: ['ignore', 'inherit', 'inherit'] });
    if (r.status !== 0) { console.error('Échec ffmpeg.'); process.exit(6); }
  }
  if (args.gif || ext === '.gif') {
    const gout = ext === '.gif' ? out : out.replace(/\.[^.]+$/, '.gif');
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', path.join(frameDir, `f%06d.${fext}`), '-vf', `fps=15,scale=${Math.round(outW / 2)}:-1:flags=${pixel ? 'neighbor' : 'lanczos'},split[a][b];[a]palettegen=reserve_transparent=1[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, gout], { stdio: 'inherit' });
    log('GIF : ' + gout);
  }
  // planche de contrôle à partir des images rendues
  if (!args['no-sheet'] && ext !== '.gif') {
    const n = Math.min(12, N), items = [];
    for (let k = 0; k < n; k++) { const i = Math.min(N - 1, Math.floor(((k + 0.5) * N) / n)); items.push({ buf: fs.readFileSync(path.join(frameDir, `f${String(i).padStart(6, '0')}.${fext}`)), mime: alpha ? 'image/png' : 'image/jpeg', label: `${(from + i / fps).toFixed(2)} s` }); }
    const sheet = out.replace(/\.[^.]+$/, '_sheet.jpg'); await grid(browser, items, sheet, n <= 4 ? n : 4, 230, `${path.basename(out)} | ${meta.style} | ${(N / fps).toFixed(1)} s`); log('Planche de contrôle : ' + sheet);
  }
  for (const Pw of pages.slice(1)) await Pw.browser.close();
  await browser.close();
  if (!args.keep) fs.rmSync(tmpDir, { recursive: true, force: true });
  log(`Vidéo : ${out}  (${N} images, rendu ${tRender.toFixed(1)} s, total ${((Date.now() - tStart) / 1000).toFixed(1)} s)`);
})().catch((e) => { console.error(e); process.exit(1); });
