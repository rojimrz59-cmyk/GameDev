/** Side panels: Level (solver + generator), Feel (controller tuning), Sound (synth) and Share (export). */
import type { SfxParams, Wave } from '../audio/sfx.ts';
import { PRESETS, SAMPLE_RATE, SFX_SPECS, WAVES, mutateSfx, presetSfx, randomSfx, renderSfx, sfxDuration } from '../audio/sfx.ts';
import { encodeWav } from '../audio/wav.ts';
import type { SfxPlayer } from '../audio/player.ts';
import { GEN_SPECS } from '../core/generator.ts';
import type { GenOptions } from '../core/generator.ts';
import { MAX_H, MAX_W, MIN_H, MIN_W, countEntities } from '../core/level.ts';
import { measureJump } from '../core/measure.ts';
import type { ParamSpec } from '../core/params.ts';
import type { Feel } from '../core/physics.ts';
import { FEEL_PRESETS, FEEL_SPECS, PH, PW, gravityOf, jumpVelocityOf } from '../core/physics.ts';
import type { SoundEvent } from '../core/project.ts';
import { SOUND_EVENTS, SOUND_LABELS, importProject, projectToCode, projectToJSON } from '../core/project.ts';
import type { Project } from '../core/project.ts';
import { PAL } from '../game/render.ts';
import { button, copyText, download, fileSlug, h, paramControl, toast, toggle } from './dom.ts';
import { exportGameHtml } from './exporter.ts';
import type { Store } from './store.ts';

export interface Panel {
  el: HTMLElement;
  refresh: () => void;
}

const fmt = (n: number, d = 1): string => n.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });

function card(title: string, ...children: (Node | null | false)[]): HTMLElement {
  return h('section', { class: 'card' }, h('h3', { text: title }), ...children);
}

function groups<K extends string>(specs: readonly ParamSpec<K>[]): Map<string, ParamSpec<K>[]> {
  const m = new Map<string, ParamSpec<K>[]>();
  for (const s of specs) {
    const g = s.group ?? '';
    if (!m.has(g)) m.set(g, []);
    m.get(g)!.push(s);
  }
  return m;
}

/* ───────────────────────────── Level ───────────────────────────── */

export function levelPanel(store: Store, actions: { generate: (o: GenOptions) => void; resize: (w: number, h: number) => void; clear: () => void }): Panel {
  const status = h('h3', { class: 'verdict-title' });
  const blurb = h('p', { class: 'verdict-blurb' });
  const meter = h('div', { class: 'meter' }, h('span'));
  const stats = h('dl', { class: 'stats' });
  const overlay = store.overlay;
  const toggles = [
    toggle('Show the route', () => overlay.route, (v) => { overlay.route = v; store.emit('overlay'); }),
    toggle('Mark ground nobody can reach', () => overlay.unreachable, (v) => { overlay.unreachable = v; store.emit('overlay'); }),
    toggle('Grid', () => overlay.grid, (v) => { overlay.grid = v; store.emit('overlay'); }),
  ];
  const verdict = h('section', { class: 'card verdict' }, status, blurb, meter, stats, h('div', { class: 'checks' }, ...toggles.map((t) => t.el)),
    h('p', { class: 'fine', text: 'The solver plays your level with the real game physics. Walkers are not counted as walls, since they can be stomped.' }));

  const gen = store.project.gen;
  const seed = h('input', { class: 'seed', id: 'gen-seed', attrs: { type: 'number', min: '0', step: '1', 'aria-label': 'Seed' } });
  seed.addEventListener('change', () => { gen.seed = Math.max(0, Math.floor(Number(seed.value) || 0)); });
  const genControls = GEN_SPECS.map((s) => paramControl(s, () => store.project.gen[s.key], (v) => { store.project.gen[s.key] = v; }));
  const coinT = toggle('Coins', () => store.project.gen.coins, (v) => { store.project.gen.coins = v; });
  const enemyT = toggle('Walkers', () => store.project.gen.enemies, (v) => { store.project.gen.enemies = v; });
  const run = (): void => actions.generate(store.project.gen);
  const genCard = card('Generate a course',
    h('p', { class: 'fine', text: 'Gap widths and step heights are measured from your jump settings, and the solver checks every course before you see it.' }),
    h('div', { class: 'seed-row' },
      h('label', { text: 'Seed', attrs: { for: 'gen-seed' } }), seed,
      button('New seed', () => { store.project.gen.seed = Math.floor(Math.random() * 1e6); seed.value = String(store.project.gen.seed); run(); }, 'btn ghost')),
    ...genControls.map((c) => c.el),
    h('div', { class: 'checks' }, coinT.el, enemyT.el),
    button('Generate course', run, 'btn primary wide'));

  const wIn = h('input', { id: 'lvl-w', attrs: { type: 'number', min: String(MIN_W), max: String(MAX_W) } });
  const hIn = h('input', { id: 'lvl-h', attrs: { type: 'number', min: String(MIN_H), max: String(MAX_H) } });
  const sizeCard = card('Canvas size',
    h('div', { class: 'size-row' },
      h('label', { attrs: { for: 'lvl-w' } }, 'Width', wIn),
      h('label', { attrs: { for: 'lvl-h' } }, 'Height', hIn),
      button('Apply', () => actions.resize(Number(wIn.value), Number(hIn.value)), 'btn')),
    h('p', { class: 'fine', text: 'Resizing keeps the bottom-left corner fixed.' }),
    button('Clear everything', actions.clear, 'btn danger'));

  const refresh = (): void => {
    const p = store.project;
    const res = store.solve;
    verdict.classList.toggle('ok', !!res && res.goalReachable && !store.solving);
    verdict.classList.toggle('bad', !!res && !res.goalReachable && !store.solving);
    verdict.classList.toggle('busy', store.solving);
    (meter.firstChild as HTMLElement).style.width = `${Math.round((store.solving ? store.solveProgress : 1) * 100)}%`;
    meter.hidden = !store.solving;
    if (!res || store.solving) {
      status.textContent = 'Checking the course…';
      blurb.textContent = 'Simulating every jump from every ledge.';
    } else if (res.status === 'no-spawn') {
      status.textContent = 'Place a start point';
      blurb.textContent = 'Pick the Start tool and click where the player appears.';
    } else if (res.status === 'no-goal') {
      status.textContent = 'Place a goal';
      blurb.textContent = 'Pick the Goal tool and plant the flag at the end of the course.';
    } else if (res.status === 'spawn-dies') {
      status.textContent = 'The start is over a pit';
      blurb.textContent = 'The player falls out of the world before touching ground. Put ground under the start point.';
    } else if (res.goalReachable) {
      status.textContent = 'Finishable';
      blurb.textContent = `A route to the flag exists in ${res.pathEdges.length} moves.`;
    } else {
      status.textContent = 'No route to the goal';
      blurb.textContent = 'Red marks show ground the player can never stand on. Narrow a gap, lower a step, or raise the jump in Feel.';
    }
    stats.replaceChildren();
    if (res && !store.solving && res.status !== 'no-spawn') {
      const row = (k: string, v: string): void => { stats.append(h('dt', { text: k }), h('dd', { text: v })); };
      row('Coins in reach', `${res.coinsReachable} of ${res.coinsTotal}`);
      row('Unreachable ground', `${res.unreachable.length} of ${res.standable} tiles`);
      row('Walkers', String(countEntities(p.level, 'enemy')));
      row('Simulated', `${res.steps.toLocaleString('en-US')} steps in ${Math.max(1, Math.round(res.ms))} ms`);
    }
    toggles.forEach((t) => t.update());
    seed.value = String(p.gen.seed);
    genControls.forEach((c) => c.update());
    coinT.update();
    enemyT.update();
    if (document.activeElement !== wIn) wIn.value = String(p.level.width);
    if (document.activeElement !== hIn) hIn.value = String(p.level.height);
  };
  store.on('solve', refresh);
  store.on('level', refresh);
  store.on('project', refresh);
  refresh();
  return { el: h('div', { class: 'panel-body' }, verdict, genCard, sizeCard), refresh };
}

/* ───────────────────────────── Feel ───────────────────────────── */

function drawArc(c: HTMLCanvasElement, feel: Feel): void {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const r = c.getBoundingClientRect();
  c.width = Math.max(1, Math.round(r.width * dpr));
  c.height = Math.max(1, Math.round(r.height * dpr));
  const ctx = c.getContext('2d')!;
  const prof = measureJump(feel);
  const W = c.width, H = c.height;
  const spanX = Math.max(8, prof.distance + 3);
  const spanY = Math.max(5, prof.height + 2.2);
  const k = Math.min(W / spanX, H / spanY);
  const ox = (W - (spanX - 1) * k) / 2 + 0.5 * k;
  const oy = H - k * 1.1;
  const X = (x: number): number => ox + x * k;
  const Y = (y: number): number => oy - y * k;
  ctx.fillStyle = '#13212e';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let x = Math.floor(-ox / k) - 1; x < spanX + 2; x++) { ctx.beginPath(); ctx.moveTo(X(x - 0.5) + 0.5, 0); ctx.lineTo(X(x - 0.5) + 0.5, H); ctx.stroke(); }
  for (let y = 0; y < spanY + 2; y++) { ctx.beginPath(); ctx.moveTo(0, Y(y) + 0.5); ctx.lineTo(W, Y(y) + 0.5); ctx.stroke(); }
  ctx.fillStyle = PAL.dirt;
  ctx.fillRect(0, oy, W, H - oy);
  ctx.fillStyle = PAL.grass;
  ctx.fillRect(0, oy, W, Math.max(3, k * 0.22));
  const path = (arc: number[], color: string, width: number, dash: number[]): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < arc.length; i += 2) {
      const x = X(arc[i]), y = Y(arc[i + 1] + PH / 2);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  };
  path(prof.hopArc, 'rgba(255,255,255,0.75)', Math.max(1.5, dpr * 1.5), [5 * dpr, 4 * dpr]);
  path(prof.arc, PAL.coin, Math.max(3, dpr * 3), []);
  // Player at take-off.
  ctx.fillStyle = PAL.player;
  ctx.fillRect(X(-PW / 2), Y(PH), PW * k, PH * k);
  // Apex and landing labels.
  let apexI = 0;
  for (let i = 0; i < prof.arc.length; i += 2) if (prof.arc[i + 1] > prof.arc[apexI + 1]) apexI = i;
  ctx.font = `${Math.round(13 * dpr)}px Figtree, system-ui, sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(`${fmt(prof.height)} tiles high`, X(prof.arc[apexI]), Y(prof.height + PH / 2) - 9 * dpr);
  ctx.fillText(`${fmt(prof.distance)} tiles far`, X(prof.distance), oy + Math.min(k * 0.9, 18 * dpr));
}

export function feelPanel(store: Store, onChange: () => void): Panel {
  const arc = h('canvas', { class: 'arc', attrs: { role: 'img', 'aria-label': 'Jump arc preview' } });
  const derived = h('dl', { class: 'stats tight' });
  const presetRow = h('div', { class: 'chips' });
  for (const name of Object.keys(FEEL_PRESETS)) {
    presetRow.append(button(name, () => { store.project.feel = { ...FEEL_PRESETS[name] }; onChange(); refresh(); }, 'chip'));
  }
  const controls: { el: HTMLElement; update: () => void }[] = [];
  const sections: HTMLElement[] = [];
  for (const [group, specs] of groups(FEEL_SPECS)) {
    const box = card(group);
    for (const s of specs) {
      const c = paramControl(s, () => store.project.feel[s.key], (v) => { store.project.feel[s.key] = v; onChange(); drawDerived(); });
      controls.push(c);
      box.append(c.el);
    }
    sections.push(box);
  }
  const copyArea = h('textarea', { class: 'sr-only', attrs: { 'aria-hidden': 'true', tabindex: '-1' } });
  const drawDerived = (): void => {
    const f = store.project.feel;
    const prof = measureJump(f);
    derived.replaceChildren(
      h('dt', { text: 'Gravity' }), h('dd', { text: `${fmt(gravityOf(f))} tiles/s²` }),
      h('dt', { text: 'Take-off speed' }), h('dd', { text: `${fmt(jumpVelocityOf(f))} tiles/s` }),
      h('dt', { text: 'Shortest hop' }), h('dd', { text: `${fmt(prof.hopHeight)} tiles` }),
      h('dt', { text: 'Air time' }), h('dd', { text: `${fmt(prof.airtime, 2)} s` }),
    );
    if (arc.isConnected) drawArc(arc, f);
  };
  const refresh = (): void => {
    controls.forEach((c) => c.update());
    drawDerived();
  };
  const ro = new ResizeObserver(() => { if (arc.isConnected) drawArc(arc, store.project.feel); });
  ro.observe(arc);
  store.on('feel', refresh);
  store.on('project', refresh);
  const el = h('div', { class: 'panel-body' },
    h('section', { class: 'card' },
      h('h3', { text: 'Jump arc' }),
      arc,
      h('p', { class: 'legend' }, h('i', { class: 'sw full' }), 'Full jump at top speed', h('i', { class: 'sw hop' }), 'Tap jump'),
      derived,
      h('p', { class: 'fine', text: 'Changes apply live, even while you play. The solver re-checks the level with every change.' })),
    card('Presets', presetRow),
    ...sections,
    h('div', { class: 'row' }, button('Copy feel as JSON', async () => {
      const ok = await copyText(JSON.stringify(store.project.feel, null, 2), copyArea);
      toast(ok ? 'Feel settings copied' : 'Copy was blocked by the browser', ok ? 'ok' : 'bad');
    }, 'btn'), copyArea));
  refresh();
  return { el, refresh };
}

/* ───────────────────────────── Sound ───────────────────────────── */

function drawWave(c: HTMLCanvasElement, p: SfxParams): void {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const r = c.getBoundingClientRect();
  c.width = Math.max(1, Math.round(r.width * dpr));
  c.height = Math.max(1, Math.round(r.height * dpr));
  const ctx = c.getContext('2d')!;
  const W = c.width, H = c.height;
  ctx.fillStyle = '#13212e';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, Math.round(H / 2), W, 1);
  const s = renderSfx(p, 22050);
  const per = s.length / W;
  ctx.fillStyle = PAL.coin;
  for (let x = 0; x < W; x++) {
    let lo = 0, hi = 0;
    const a = Math.floor(x * per), b = Math.min(s.length, Math.floor((x + 1) * per) + 1);
    for (let i = a; i < b; i++) { const v = s[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    const y0 = H / 2 - hi * H * 0.46, y1 = H / 2 - lo * H * 0.46;
    ctx.fillRect(x, y0, 1, Math.max(1, y1 - y0));
  }
}

const PRESET_LABELS: Record<(typeof PRESETS)[number], string> = {
  coin: 'Coin', jump: 'Jump', laser: 'Laser', explosion: 'Boom', powerup: 'Power-up', hit: 'Hit', blip: 'Blip', land: 'Thud',
};

export function soundPanel(store: Store, sfx: SfxPlayer): Panel {
  let seedCounter = Math.floor(Math.random() * 1000);
  const current = (): SfxParams => store.project.sounds[store.sound];
  const setCurrent = (p: SfxParams, play = true): void => {
    store.project.sounds[store.sound] = p;
    store.emit('sounds');
    refresh();
    if (play) sfx.play(p);
  };
  const list = h('div', { class: 'events', attrs: { role: 'listbox', 'aria-label': 'Game sounds' } });
  const eventRows = new Map<SoundEvent, HTMLElement>();
  for (const ev of SOUND_EVENTS) {
    const row = h('button', { class: 'event', attrs: { type: 'button', role: 'option' } },
      h('span', { class: 'event-name', text: SOUND_LABELS[ev] }),
      h('span', { class: 'event-play', attrs: { 'aria-hidden': 'true' }, html: '<svg viewBox="0 0 12 12" width="12" height="12"><path d="M3 2l7 4-7 4z" fill="currentColor"/></svg>' }));
    row.addEventListener('click', () => { store.sound = ev; sfx.play(store.project.sounds[ev]); refresh(); });
    eventRows.set(ev, row);
    list.append(row);
  }
  const wave = h('canvas', { class: 'wave', attrs: { role: 'img', 'aria-label': 'Waveform' } });
  const dur = h('span', { class: 'dur' });
  const presets = h('div', { class: 'chips' }, ...PRESETS.map((k) => button(PRESET_LABELS[k], () => setCurrent(presetSfx(k, ++seedCounter)), 'chip', `New ${PRESET_LABELS[k].toLowerCase()} sound`)));
  const waves = h('div', { class: 'seg', attrs: { role: 'radiogroup', 'aria-label': 'Waveform' } });
  const waveBtns = WAVES.map((w) => {
    const b = button(w, () => setCurrent({ ...current(), wave: w as Wave }), 'seg-btn');
    b.setAttribute('role', 'radio');
    waves.append(b);
    return b;
  });
  const controls: { el: HTMLElement; update: () => void }[] = [];
  const sections: HTMLElement[] = [];
  for (const [group, specs] of groups(SFX_SPECS)) {
    const box = h('details', { class: 'card fold' }, h('summary', { text: group }));
    if (group === 'Envelope' || group === 'Pitch') box.open = true;
    for (const s of specs) {
      const c = paramControl(s, () => current()[s.key], (v, final) => {
        store.project.sounds[store.sound] = { ...current(), [s.key]: v };
        store.emit('sounds');
        drawWave(wave, current());
        dur.textContent = `${fmt(sfxDuration(current()), 2)} s`;
        if (final) sfx.play(current());
      });
      controls.push(c);
      box.append(c.el);
    }
    sections.push(box);
  }
  const copyArea = h('textarea', { class: 'sr-only', attrs: { 'aria-hidden': 'true', tabindex: '-1' } });
  const refresh = (): void => {
    for (const [ev, row] of eventRows) {
      row.classList.toggle('on', ev === store.sound);
      row.setAttribute('aria-selected', String(ev === store.sound));
    }
    waveBtns.forEach((b, i) => { const on = WAVES[i] === current().wave; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    controls.forEach((c) => c.update());
    dur.textContent = `${fmt(sfxDuration(current()), 2)} s`;
    if (wave.isConnected) drawWave(wave, current());
  };
  const ro = new ResizeObserver(() => { if (wave.isConnected) drawWave(wave, current()); });
  ro.observe(wave);
  store.on('project', refresh);
  const el = h('div', { class: 'panel-body' },
    h('section', { class: 'card' }, h('h3', { text: 'Game sounds' }), list,
      h('p', { class: 'fine', text: 'Pick an event, then shape its sound. Every sound is a handful of numbers rendered live, so exported games carry no audio files.' })),
    h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h3', { text: 'Waveform' }), dur),
      wave,
      h('div', { class: 'row' },
        button('Play', () => sfx.play(current()), 'btn primary'),
        button('Mutate', () => setCurrent(mutateSfx(current(), ++seedCounter)), 'btn', 'Small random changes to every setting'),
        button('Random', () => setCurrent(randomSfx(++seedCounter)), 'btn'))),
    card('Start from', presets),
    card('Oscillator', waves),
    ...sections,
    h('div', { class: 'row' },
      button('Download WAV', () => download(`${store.sound}.wav`, encodeWav(renderSfx(current(), SAMPLE_RATE), SAMPLE_RATE) as BlobPart, 'audio/wav'), 'btn'),
      button('Copy settings', async () => {
        const ok = await copyText(JSON.stringify(current(), null, 2), copyArea);
        toast(ok ? 'Sound settings copied' : 'Copy was blocked by the browser', ok ? 'ok' : 'bad');
      }, 'btn'), copyArea));
  refresh();
  return { el, refresh };
}

/* ───────────────────────────── Share ───────────────────────────── */

export function sharePanel(store: Store, load: (p: Project) => void): Panel {
  const codeBox = h('textarea', { class: 'code', id: 'share-code', attrs: { readonly: '', rows: '4', 'aria-label': 'Share code' } });
  const size = h('span', { class: 'fine' });
  const scratch = h('textarea', { class: 'sr-only', attrs: { 'aria-hidden': 'true', tabindex: '-1' } });
  const importBox = h('textarea', { class: 'code', id: 'import-box', attrs: { rows: '4', placeholder: 'Paste a share code (LF1.…) or project JSON', 'aria-label': 'Import' } });
  const file = h('input', { id: 'import-file', attrs: { type: 'file', accept: '.json,.txt,application/json' } });
  const copyOut = async (text: string, what: string): Promise<void> => {
    const ok = await copyText(text, scratch);
    toast(ok ? `${what} copied` : 'Copy was blocked by the browser', ok ? 'ok' : 'bad');
  };
  const doImport = async (text: string): Promise<void> => {
    try {
      load(await importProject(text));
      toast('Project loaded', 'ok');
      importBox.value = '';
    } catch (err) {
      toast((err as Error).message, 'bad');
    }
  };
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (f) await doImport(await f.text());
    file.value = '';
  });
  let timer = 0;
  const refresh = (): void => {
    clearTimeout(timer);
    timer = window.setTimeout(async () => {
      try {
        const code = await projectToCode(store.project);
        codeBox.value = code;
        size.textContent = `${code.length.toLocaleString('en-US')} characters`;
      } catch {
        codeBox.value = 'Share codes need a browser with CompressionStream.';
      }
    }, 150);
  };
  for (const t of ['level', 'feel', 'sounds', 'project'] as const) store.on(t, () => { if (store.tab === 'share') refresh(); });
  const el = h('div', { class: 'panel-body' },
    card('Playable game',
      h('p', { text: 'One HTML file with your level, feel and sounds. It runs offline in any browser, on keyboard, gamepad or touch.' }),
      h('div', { class: 'row' },
        button('Download game', () => {
          const html = exportGameHtml(store.project);
          download(`${fileSlug(store.project.title)}.html`, html, 'text/html');
        }, 'btn primary'),
        button('Copy HTML', () => copyOut(exportGameHtml(store.project), 'Game HTML'), 'btn')),
      h('p', { class: 'fine', text: 'If the download does nothing (some embedded viewers block it), copy the HTML into a file ending in .html.' })),
    card('Share code',
      h('p', { text: 'The whole project, compressed into text you can paste in a chat.' }),
      codeBox,
      h('div', { class: 'row' }, button('Copy code', () => copyOut(codeBox.value, 'Share code'), 'btn'), size)),
    card('Project file',
      h('div', { class: 'row' },
        button('Download JSON', () => download(`${fileSlug(store.project.title)}.leapforge.json`, projectToJSON(store.project), 'application/json'), 'btn'),
        button('Copy JSON', () => copyOut(projectToJSON(store.project), 'Project JSON'), 'btn')),
      h('p', { class: 'fine', text: 'Levels are stored as readable rows: # ground, = platform, ^ spikes, o coin, e walker, S start, G goal.' })),
    card('Open a project',
      importBox,
      h('div', { class: 'row' }, button('Load', () => doImport(importBox.value), 'btn primary'), h('label', { class: 'btn file', attrs: { for: 'import-file' } }, 'Open file…', file))),
    scratch);
  return { el, refresh };
}
