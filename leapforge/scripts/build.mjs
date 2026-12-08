// Builds dist/index.html: one self-contained file holding the editor, with the game runtime
// embedded as a string so the editor can export standalone games.
//   node scripts/build.mjs           build once
//   node scripts/build.mjs --serve   rebuild on change and serve on http://localhost:5173
import * as esbuild from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { watch } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = (p) => join(root, p);
const common = { bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none', logLevel: 'error' };
const escapeScript = (js) => js.replace(/<\/script/gi, '<\\/script');

async function build() {
  const t0 = performance.now();
  const runtime = await esbuild.build({ ...common, entryPoints: [at('src/game/standalone.ts')] });
  const runtimeJs = runtime.outputFiles[0].text;
  const app = await esbuild.build({ ...common, entryPoints: [at('src/app/main.ts')], define: { __RUNTIME__: JSON.stringify(runtimeJs) } });
  const appJs = app.outputFiles[0].text;
  const css = await readFile(at('src/app/style.css'), 'utf8');
  const html = (await readFile(at('src/app/index.html'), 'utf8'))
    .replace('<!--CSS-->', () => `<style>\n${css}</style>`)
    .replace('<!--JS-->', () => `<script>${escapeScript(appJs)}</script>`);
  await mkdir(at('dist'), { recursive: true });
  await writeFile(at('dist/index.html'), html);
  const kb = (s) => `${(Buffer.byteLength(s) / 1024).toFixed(1)} KB`;
  console.log(`dist/index.html ${kb(html)} (game runtime ${kb(runtimeJs)}) in ${Math.round(performance.now() - t0)} ms`);
}

await build();

if (process.argv.includes('--serve')) {
  let timer;
  watch(at('src'), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => build().catch((e) => console.error(e.message)), 80);
  });
  createServer(async (req, res) => {
    try {
      const body = await readFile(at('dist/index.html'));
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(500).end('Build failed');
    }
  }).listen(5173, () => console.log('Serving on http://localhost:5173'));
}
