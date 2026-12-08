/** Leapforge editor: wires the store, the level canvas, the game runner and the panels. */
import { SfxPlayer } from '../audio/player.ts';
import { generateLevel } from '../core/generator.ts';
import type { GenOptions } from '../core/generator.ts';
import { cloneLevel, createLevel, resizeLevel } from '../core/level.ts';
import { PH, PW } from '../core/physics.ts';
import type { Project, ProjectFile } from '../core/project.ts';
import { defaultProject, projectFromFile, projectFromJSON, projectToFile, projectToJSON } from '../core/project.ts';
import { Controls, isTyping, touchPad } from '../game/input.ts';
import type { Sprites, View } from '../game/render.ts';
import { buildSprites, drawEnemy, drawGoal, drawPlayer } from '../game/render.ts';
import { GameRunner } from '../game/runner.ts';
import { h, toast } from './dom.ts';
import { LevelEditor, TOOL_INFO } from './editor.ts';
import type { Panel } from './panels.ts';
import { feelPanel, levelPanel, sharePanel, soundPanel } from './panels.ts';
import type { Tab, Tool } from './store.ts';
import { Store } from './store.ts';

interface Hot {
  snapshot?: (fn: () => unknown) => void;
  ready?: (fn: (data: unknown) => void) => void;
  data?: unknown;
}

const STORAGE_KEY = 'leapforge.project.v1';

function loadLocal(): Project | null {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    return text ? projectFromJSON(text) : null;
  } catch {
    return null;
  }
}

function saveLocal(p: Project): void {
  try {
    localStorage.setItem(STORAGE_KEY, projectToJSON(p));
  } catch {
    /* storage unavailable: the project still lives in the page and in share codes */
  }
}

function toolThumb(tool: Tool, sp: Sprites): HTMLElement {
  if (tool === 'erase') {
    return h('span', { class: 'thumb', html: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M4 16l8-8 7 7-5 5H8z" fill="#f1ece4"/><path d="M4 16l4-4 7 7-1 1H8z" fill="#ff5a3c"/><path d="M8 20h12" stroke="#f1ece4" stroke-width="2" stroke-linecap="round"/></svg>' });
  }
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const v: View = { x: 0, y: 0, scale: 32, w: 32, h: 32 };
  if (tool === 'solid') ctx.drawImage(sp.solid[0], 0, 0, 32, 32);
  else if (tool === 'oneway') ctx.drawImage(sp.oneway[0], 0, 8, 32, 32);
  else if (tool === 'spike') ctx.drawImage(sp.spikeUp, 0, 0, 32, 32);
  else if (tool === 'coin') ctx.drawImage(sp.coin[0], 0, 0, 32, 32);
  else if (tool === 'enemy') drawEnemy(ctx, v, 0.1, 0.2, -1, 0, -1);
  else if (tool === 'spawn') drawPlayer(ctx, { ...v, x: -0.05 }, 0.5 - PW / 2, 1 - PH, 1, 0, 0, 0);
  else if (tool === 'goal') drawGoal(ctx, { ...v, scale: 16, x: -0.2, y: -1 }, 0, 0, 0);
  c.className = 'thumb';
  return c;
}

function start(saved: unknown): void {
  let project: Project;
  try {
    const hasSaved = saved && typeof saved === 'object' && (saved as Partial<ProjectFile>).format === 'leapforge';
    project = hasSaved ? projectFromFile(saved) : loadLocal() ?? defaultProject();
  } catch {
    project = defaultProject();
  }
  const store = new Store(project);
  const sprites = buildSprites();
  const sfx = new SfxPlayer();
  const controls = new Controls();
  const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
  const canvas = $<HTMLCanvasElement>('stage');
  const editor = new LevelEditor(store, canvas, $<HTMLCanvasElement>('minimap'), sprites);
  const runner = new GameRunner(canvas, sprites, controls, sfx);
  runner.onFrame = () => editor.resize();
  controls.attach(() => store.mode === 'play');
  const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;
  hot?.snapshot?.(() => projectToFile(store.project));

  /* Tools */
  const toolsNav = $('tools');
  const toolBtns = new Map<Tool, HTMLButtonElement>();
  for (const t of TOOL_INFO) {
    const b = h('button', { class: 'tool', title: `${t.label} (${t.key})`, attrs: { type: 'button', 'aria-label': t.label, 'aria-pressed': 'false' } },
      toolThumb(t.tool, sprites), h('span', { class: 'tool-label', text: t.label }), h('kbd', { text: t.key }));
    b.addEventListener('click', () => { store.tool = t.tool; store.emit('tool'); canvas.focus(); });
    toolBtns.set(t.tool, b);
    toolsNav.append(b);
  }
  const refreshTools = (): void => {
    for (const [t, b] of toolBtns) {
      b.classList.toggle('on', t === store.tool);
      b.setAttribute('aria-pressed', String(t === store.tool));
    }
    refreshStatus();
  };
  store.on('tool', refreshTools);

  /* Status line and verdict pill */
  const status = $('status');
  const refreshStatus = (): void => {
    const hv = editor.hover;
    const tool = TOOL_INFO.find((t) => t.tool === store.tool)!;
    const pos = hv ? `${hv.x}, ${hv.y}` : '–';
    status.replaceChildren(
      h('span', { class: 'st-pos', text: pos }),
      h('span', { text: `${tool.label} · ${Math.round((editor.scale / (window.devicePixelRatio || 1)) * 100 / 32)}%` }),
      h('span', { class: 'st-hint', text: 'Right-drag erases · Shift-drag fills a box · Alt-click picks · Space-drag pans' }),
    );
  };
  editor.onHover = refreshStatus;
  const pill = $('pill');
  pill.addEventListener('click', () => selectTab('level'));
  const refreshPill = (): void => {
    const r = store.solve;
    pill.className = 'pill';
    if (store.solving || !r) {
      pill.classList.add('busy');
      pill.textContent = 'Checking route…';
    } else if (r.goalReachable) {
      pill.classList.add('ok');
      pill.textContent = `Finishable · ${r.pathEdges.length} moves · ${r.coinsReachable}/${r.coinsTotal} coins`;
    } else {
      pill.classList.add('bad');
      pill.textContent = r.status === 'no-spawn' ? 'Place a start point' : r.status === 'no-goal' ? 'Place a goal' : r.status === 'spawn-dies' ? 'Start is over a pit' : 'No route to the goal';
    }
  };
  store.on('solve', refreshPill);

  /* Header */
  const title = $<HTMLInputElement>('title');
  title.value = store.project.title;
  title.addEventListener('input', () => { store.project.title = title.value.trim().slice(0, 60) || 'Untitled run'; scheduleSave(); });
  const undoBtn = $<HTMLButtonElement>('undo');
  const redoBtn = $<HTMLButtonElement>('redo');
  undoBtn.addEventListener('click', () => store.undo());
  redoBtn.addEventListener('click', () => store.redo());
  store.on('history', () => { undoBtn.disabled = !store.canUndo; redoBtn.disabled = !store.canRedo; });
  store.emit('history');
  const playBtn = $<HTMLButtonElement>('play');
  playBtn.addEventListener('click', () => (store.mode === 'play' ? stopPlay() : play(false)));
  $('stop').addEventListener('click', () => stopPlay());
  $('restart').addEventListener('click', () => { runner.restart(); canvas.focus(); });
  const help = $('help');
  const openHelp = (open: boolean): void => { help.hidden = !open; if (open) $('help-close').focus(); };
  $('help-btn').addEventListener('click', () => openHelp(true));
  $('help-close').addEventListener('click', () => openHelp(false));
  help.addEventListener('click', (e) => { if (e.target === help) openHelp(false); });

  /* Play mode */
  let touch: HTMLElement | null = null;
  const play = (fromCursor: boolean): void => {
    if (store.mode === 'play') return;
    sfx.unlock();
    const hv = editor.hover;
    const at = fromCursor && hv && hv.x >= 0 && hv.y >= 0 && hv.x < store.project.level.width && hv.y < store.project.level.height ? { x: hv.x, y: hv.y } : undefined;
    store.mode = 'play';
    document.body.classList.add('playing');
    $('playbar').hidden = false;
    playBtn.querySelector('span')!.textContent = 'Stop';
    if (window.matchMedia('(pointer: coarse)').matches) {
      touch = touchPad(controls);
      $('stage-view').append(touch);
    }
    runner.start(cloneLevel(store.project.level), store.project.feel, store.project.sounds, at);
    canvas.focus();
    store.emit('mode');
  };
  const stopPlay = (): void => {
    if (store.mode !== 'play') return;
    runner.stop();
    store.mode = 'edit';
    document.body.classList.remove('playing');
    $('playbar').hidden = true;
    playBtn.querySelector('span')!.textContent = 'Play';
    touch?.remove();
    touch = null;
    store.emit('mode');
    canvas.focus();
  };

  /* Panels and tabs */
  const loadProject = (p: Project): void => {
    stopPlay();
    store.replaceProject(p);
    title.value = p.title;
    editor.fit();
  };
  const generate = (o: GenOptions): void => {
    const t0 = performance.now();
    const res = generateLevel(o, store.project.feel);
    store.checkpoint();
    store.project.level = res.level;
    store.levelChanged();
    editor.fit();
    const ms = Math.round(performance.now() - t0);
    if (res.solve.goalReachable) toast(`Course generated and verified in ${ms} ms${res.attempts > 1 ? ` (${res.attempts} tries)` : ''}`, 'ok');
    else toast('This jump is too weak for a verified course. Raise the jump height in Feel.', 'bad');
  };
  const panels: Record<Tab, Panel> = {
    level: levelPanel(store, {
      generate,
      resize: (w, hh) => { store.checkpoint(); store.project.level = resizeLevel(store.project.level, w, hh); store.levelChanged(); editor.fit(); },
      clear: () => {
        store.checkpoint();
        const l = store.project.level;
        const blank = createLevel(l.width, l.height);
        for (let x = 0; x < l.width; x++) blank.tiles[(l.height - 1) * l.width + x] = 1;
        blank.entities.push({ type: 'spawn', x: 2, y: l.height - 2 }, { type: 'goal', x: l.width - 3, y: l.height - 2 });
        store.project.level = blank;
        store.levelChanged();
        toast('Cleared. Undo brings it back.', 'info');
      },
    }),
    feel: feelPanel(store, () => { runner.setFeel(store.project.feel); store.feelChanged(); scheduleSave(); }),
    sound: soundPanel(store, sfx),
    share: sharePanel(store, loadProject),
  };
  const panelHost = $('panel');
  const tabBtns = [...document.querySelectorAll<HTMLButtonElement>('[data-tab]')];
  const selectTab = (tab: Tab): void => {
    store.tab = tab;
    for (const b of tabBtns) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    }
    panelHost.replaceChildren(panels[tab].el);
    panelHost.scrollTop = 0;
    panels[tab].refresh();
  };
  tabBtns.forEach((b, i) => {
    b.addEventListener('click', () => selectTab(b.dataset.tab as Tab));
    b.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      const next = tabBtns[(i + d + tabBtns.length) % tabBtns.length];
      next.focus();
      selectTab(next.dataset.tab as Tab);
    });
  });

  /* Keyboard */
  window.addEventListener('keydown', (e) => {
    if (!help.hidden) { if (e.key === 'Escape') openHelp(false); return; }
    if (isTyping(e.target)) return;
    const mod = e.ctrlKey || e.metaKey;
    if (store.mode === 'play') {
      if (e.key === 'Escape') { e.preventDefault(); stopPlay(); }
      else if (e.code === 'KeyR') runner.restart();
      return;
    }
    if (mod && e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) store.redo(); else store.undo(); return; }
    if (mod && e.code === 'KeyY') { e.preventDefault(); store.redo(); return; }
    if (mod) return;
    const tool = TOOL_INFO.find((t) => t.key.toLowerCase() === e.key.toLowerCase());
    if (tool && !e.altKey) { store.tool = tool.tool; store.emit('tool'); return; }
    if (e.code === 'KeyP' || (e.key === 'Enter' && e.target === canvas)) { e.preventDefault(); play(e.shiftKey); return; }
    if (e.code === 'KeyG') { store.overlay.grid = !store.overlay.grid; store.emit('overlay'); panels.level.refresh(); return; }
    if (e.code === 'KeyF') { editor.fit(); return; }
    if (e.key === '+' || e.key === '=') { editor.zoomAt(1.25, canvas.width / 2, canvas.height / 2); refreshStatus(); return; }
    if (e.key === '-') { editor.zoomAt(0.8, canvas.width / 2, canvas.height / 2); refreshStatus(); return; }
    if (e.key === '?') { openHelp(true); return; }
    if (e.code === 'Space' && e.target === canvas) { e.preventDefault(); editor.spaceDown = true; canvas.classList.add('panning'); return; }
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const a = arrows[e.key];
    if (a && e.target === canvas) { e.preventDefault(); editor.pan(a[0] * editor.scale * 3, a[1] * editor.scale * 3); }
  });
  window.addEventListener('keyup', (e) => { if (e.code === 'Space') { editor.spaceDown = false; canvas.classList.remove('panning'); } });
  canvas.addEventListener('wheel', () => refreshStatus(), { passive: true });

  /* Saving */
  let saveTimer = 0;
  const scheduleSave = (): void => {
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => saveLocal(store.project), 700);
  };
  for (const t of ['level', 'feel', 'sounds', 'project'] as const) store.on(t, scheduleSave);

  /* Render loop for the editor (the runner draws while playing) */
  const frame = (t: number): void => {
    requestAnimationFrame(frame);
    if (store.mode === 'edit') editor.render(t / 1000);
  };

  selectTab('level');
  refreshTools();
  editor.fit();
  window.addEventListener('resize', () => { if (store.mode === 'edit') editor.resize(); });
  requestAnimationFrame(frame);
  store.scheduleSolve(0);
  document.body.classList.add('ready');
}

const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
