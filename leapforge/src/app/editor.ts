/** The level canvas: painting tools, camera, minimap and the solver overlay. */
import type { Level, TileId } from '../core/level.ts';
import { EMPTY, ONEWAY, SOLID, SPIKE, cloneLevel, entityAt, eraseAt, getTile, inBounds, placeEntity, setTile } from '../core/level.ts';
import { PH, PW } from '../core/physics.ts';
import type { Sprites, View } from '../game/render.ts';
import { PAL, drawBackground, drawCoin, drawEnemy, drawGoal, drawPlayer, drawTiles } from '../game/render.ts';
import type { Store, Tool } from './store.ts';

const TILE_TOOLS: Partial<Record<Tool, TileId>> = { solid: SOLID, oneway: ONEWAY, spike: SPIKE };

export const TOOL_INFO: { tool: Tool; label: string; key: string }[] = [
  { tool: 'solid', label: 'Ground', key: '1' },
  { tool: 'oneway', label: 'Platform', key: '2' },
  { tool: 'spike', label: 'Spikes', key: '3' },
  { tool: 'coin', label: 'Coin', key: '4' },
  { tool: 'enemy', label: 'Walker', key: '5' },
  { tool: 'spawn', label: 'Start', key: '6' },
  { tool: 'goal', label: 'Goal', key: '7' },
  { tool: 'erase', label: 'Eraser', key: 'E' },
];

type Gesture = { kind: 'paint' | 'erase' | 'rect' | 'pan'; last: { x: number; y: number } | null; start: { x: number; y: number }; before: Level; changed: boolean; px: number; py: number };

export class LevelEditor {
  cam = { x: 0, y: 0 };
  scale = 40;
  hover: { x: number; y: number } | null = null;
  spaceDown = false;
  onHover?: () => void;
  private store: Store;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private mini: HTMLCanvasElement;
  private miniCtx: CanvasRenderingContext2D;
  private sprites: Sprites;
  private gesture: Gesture | null = null;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch: { dist: number; cx: number; cy: number } | null = null;
  private dpr = 1;

  constructor(store: Store, canvas: HTMLCanvasElement, mini: HTMLCanvasElement, sprites: Sprites) {
    this.store = store;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.mini = mini;
    this.miniCtx = mini.getContext('2d')!;
    this.sprites = sprites;
    this.bind();
  }

  get level(): Level {
    return this.store.project.level;
  }

  resize(): void {
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    for (const c of [this.canvas, this.mini]) {
      const r = c.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width * this.dpr));
      const hgt = Math.max(1, Math.round(r.height * this.dpr));
      if (c.width !== w || c.height !== hgt) { c.width = w; c.height = hgt; }
    }
  }

  /** Frames the whole level height, starting at the spawn. */
  fit(): void {
    this.resize();
    const lvl = this.level;
    const s = Math.floor(Math.min(this.canvas.height / (lvl.height + 1), this.canvas.width / 12));
    this.scale = Math.max(8 * this.dpr, Math.min(64 * this.dpr, s));
    const spawn = lvl.entities.find((e) => e.type === 'spawn');
    const viewW = this.canvas.width / this.scale;
    this.cam.x = Math.max(-1, Math.min(lvl.width - viewW + 1, (spawn?.x ?? 0) - 3));
    this.cam.y = lvl.height - this.canvas.height / this.scale + 0.5;
  }

  /** Camera clamp: the level may scroll slightly past its edges, never away from view. */
  private clampCam(): void {
    const lvl = this.level;
    const viewW = this.canvas.width / this.scale;
    const viewH = this.canvas.height / this.scale;
    this.cam.x = Math.max(-viewW * 0.5, Math.min(lvl.width - viewW * 0.5, this.cam.x));
    this.cam.y = Math.max(-viewH * 0.5, Math.min(lvl.height - viewH * 0.5, this.cam.y));
  }

  zoomAt(factor: number, cx: number, cy: number): void {
    const before = { x: this.cam.x + cx / this.scale, y: this.cam.y + cy / this.scale };
    this.scale = Math.max(6 * this.dpr, Math.min(96 * this.dpr, this.scale * factor));
    this.cam.x = before.x - cx / this.scale;
    this.cam.y = before.y - cy / this.scale;
    this.clampCam();
  }

  pan(dx: number, dy: number): void {
    this.cam.x += dx / this.scale;
    this.cam.y += dy / this.scale;
    this.clampCam();
  }

  private toCanvas(e: PointerEvent | WheelEvent | MouseEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * this.dpr, y: (e.clientY - r.top) * this.dpr };
  }

  private toTile(p: { x: number; y: number }): { x: number; y: number } {
    return { x: Math.floor(this.cam.x + p.x / this.scale), y: Math.floor(this.cam.y + p.y / this.scale) };
  }

  /** Applies a tool to one cell; returns true when the level changed. */
  apply(tool: Tool, x: number, y: number): boolean {
    const lvl = this.level;
    if (!inBounds(lvl, x, y)) return false;
    const t = TILE_TOOLS[tool];
    if (t !== undefined) return setTile(lvl, x, y, t);
    if (tool === 'erase') return eraseAt(lvl, x, y);
    return placeEntity(lvl, tool as 'coin' | 'enemy' | 'spawn' | 'goal', x, y);
  }

  /** The tool that would recreate this cell (for the Alt-click picker). */
  pick(x: number, y: number): Tool | null {
    const e = entityAt(this.level, x, y);
    if (e) return e.type;
    const t = getTile(this.level, x, y);
    return t === SOLID ? 'solid' : t === ONEWAY ? 'oneway' : t === SPIKE ? 'spike' : null;
  }

  private line(a: { x: number; y: number }, b: { x: number; y: number }, fn: (x: number, y: number) => void): void {
    let x0 = a.x, y0 = a.y;
    const dx = Math.abs(b.x - x0), dy = -Math.abs(b.y - y0);
    const sx = x0 < b.x ? 1 : -1, sy = y0 < b.y ? 1 : -1;
    let err = dx + dy;
    for (let guard = 0; guard < 4000; guard++) {
      fn(x0, y0);
      if (x0 === b.x && y0 === b.y) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  private stroke(to: { x: number; y: number }): void {
    const g = this.gesture;
    if (!g || (g.kind !== 'paint' && g.kind !== 'erase')) return;
    const tool: Tool = g.kind === 'erase' ? 'erase' : this.store.tool;
    const single = tool === 'spawn' || tool === 'goal';
    const from = single ? to : g.last ?? to;
    let changed = false;
    this.line(from, to, (x, y) => { if (this.apply(tool, x, y)) changed = true; });
    g.last = to;
    if (changed) this.commitChange(g);
  }

  private commitChange(g: Gesture): void {
    if (!g.changed) {
      this.store.checkpoint(g.before);
      g.changed = true;
    }
    this.store.levelChanged();
  }

  private bind(): void {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      if (this.store.mode !== 'edit') return;
      c.setPointerCapture(e.pointerId);
      const p = this.toCanvas(e);
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size === 2) {
        // Second finger: switch to pinch, undoing any half-finished stroke.
        const g = this.gesture;
        if (g?.changed) { this.store.project.level = g.before; this.store.levelChanged(); }
        this.gesture = null;
        this.pinch = this.pinchState();
        return;
      }
      const tile = this.toTile(p);
      if (e.altKey && e.button === 0) {
        const t = this.pick(tile.x, tile.y);
        if (t) { this.store.tool = t; this.store.emit('tool'); }
        return;
      }
      const kind: Gesture['kind'] = e.button === 1 || this.spaceDown ? 'pan' : e.button === 2 ? 'erase' : e.shiftKey ? 'rect' : 'paint';
      this.gesture = { kind, last: null, start: tile, before: cloneLevel(this.level), changed: false, px: p.x, py: p.y };
      if (kind === 'paint' || kind === 'erase') this.stroke(tile);
    });
    c.addEventListener('pointermove', (e) => {
      const p = this.toCanvas(e);
      if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, p);
      if (this.pinch && this.pointers.size === 2) {
        const now = this.pinchState();
        this.pan(this.pinch.cx - now.cx, this.pinch.cy - now.cy);
        if (this.pinch.dist > 0) this.zoomAt(now.dist / this.pinch.dist, now.cx, now.cy);
        this.pinch = now;
        return;
      }
      this.hover = this.toTile(p);
      this.onHover?.();
      const g = this.gesture;
      if (!g) return;
      if (g.kind === 'pan') {
        this.pan(g.px - p.x, g.py - p.y);
        g.px = p.x;
        g.py = p.y;
      } else if (g.kind !== 'rect') this.stroke(this.hover);
    });
    const end = (e: PointerEvent): void => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinch = null;
      const g = this.gesture;
      if (!g) return;
      this.gesture = null;
      if (g.kind === 'rect' && this.hover) {
        const x0 = Math.min(g.start.x, this.hover.x), x1 = Math.max(g.start.x, this.hover.x);
        const y0 = Math.min(g.start.y, this.hover.y), y1 = Math.max(g.start.y, this.hover.y);
        const tool = e.button === 2 ? 'erase' : this.store.tool;
        let changed = false;
        if (tool === 'spawn' || tool === 'goal') changed = this.apply(tool, this.hover.x, this.hover.y);
        else for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.apply(tool, x, y)) changed = true;
        if (changed) this.commitChange(g);
      }
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', () => { if (!this.gesture) { this.hover = null; this.onHover?.(); } });
    c.addEventListener('wheel', (e) => {
      if (this.store.mode !== 'edit') return;
      e.preventDefault();
      const p = this.toCanvas(e);
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      if (e.ctrlKey || e.metaKey) this.zoomAt(Math.exp(-e.deltaY * unit * 0.0025), p.x, p.y);
      else if (e.shiftKey && !e.deltaX) this.pan(e.deltaY * unit * this.dpr, 0);
      else this.pan(e.deltaX * unit * this.dpr, e.deltaY * unit * this.dpr);
    }, { passive: false });

    const miniMove = (e: PointerEvent): void => {
      const r = this.mini.getBoundingClientRect();
      const f = this.miniFrame();
      const tx = ((e.clientX - r.left) * this.dpr) / f.kx;
      const ty = ((e.clientY - r.top) * this.dpr) / f.ky;
      this.cam.x = tx - this.canvas.width / this.scale / 2;
      this.cam.y = ty - this.canvas.height / this.scale / 2;
      this.clampCam();
    };
    this.mini.addEventListener('pointerdown', (e) => { this.mini.setPointerCapture(e.pointerId); miniMove(e); });
    this.mini.addEventListener('pointermove', (e) => { if (e.buttons) miniMove(e); });
  }

  private pinchState(): { dist: number; cx: number; cy: number } {
    const [a, b] = [...this.pointers.values()];
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  }

  /** Minimap scale: the level stretched to the strip's full width and height. */
  private miniFrame(): { kx: number; ky: number } {
    return { kx: this.mini.width / this.level.width, ky: this.mini.height / this.level.height };
  }

  view(): View {
    return { x: this.cam.x, y: this.cam.y, scale: this.scale, w: this.canvas.width, h: this.canvas.height };
  }

  render(time: number): void {
    this.resize();
    const ctx = this.ctx;
    const lvl = this.level;
    const v = this.view();
    const s = this.scale;
    const X = (tx: number): number => Math.round((tx - v.x) * s);
    const Y = (ty: number): number => Math.round((ty - v.y) * s);

    drawBackground(ctx, v, time * 0.4);
    // Shade everything outside the level.
    ctx.fillStyle = 'rgba(22,21,27,0.62)';
    const lx0 = X(0), lx1 = X(lvl.width), ly1 = Y(lvl.height);
    if (lx0 > 0) ctx.fillRect(0, 0, lx0, v.h);
    if (lx1 < v.w) ctx.fillRect(lx1, 0, v.w - lx1, v.h);
    if (ly1 < v.h) ctx.fillRect(Math.max(0, lx0), ly1, Math.min(v.w, lx1) - Math.max(0, lx0), v.h - ly1);

    drawTiles(ctx, lvl, this.sprites, v);

    if (this.store.overlay.grid && s >= 14) {
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      const [gx0, gx1] = [Math.max(0, Math.floor(v.x)), Math.min(lvl.width, Math.ceil(v.x + v.w / s))];
      const [gy0, gy1] = [Math.max(0, Math.floor(v.y)), Math.min(lvl.height, Math.ceil(v.y + v.h / s))];
      for (let x = gx0; x <= gx1; x++) ctx.fillRect(X(x), Y(gy0), x % 10 === 0 ? 2 : 1, Y(gy1) - Y(gy0));
      for (let y = gy0; y <= gy1; y++) ctx.fillRect(X(gx0), Y(y), X(gx1) - X(gx0), 1);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(lx0 + 0.5, Y(0) + 0.5, lx1 - lx0 - 1, ly1 - Y(0) - 1);
    ctx.setLineDash([]);

    for (const e of lvl.entities) {
      if (e.type === 'coin') drawCoin(ctx, this.sprites, v, e.x, e.y, time);
      else if (e.type === 'enemy') drawEnemy(ctx, v, e.x + 0.5 - 0.4, e.y + 0.3, -1, time, -1);
      else if (e.type === 'goal') drawGoal(ctx, v, e.x, e.y, time);
      else drawPlayer(ctx, v, e.x + 0.5 - PW / 2, e.y + 1 - PH, 1, 0, 0, 0);
    }

    this.drawSolverOverlay(ctx, v);

    // Hover cursor and rectangle preview.
    const g = this.gesture;
    if (this.hover && this.store.mode === 'edit') {
      let x0 = this.hover.x, x1 = this.hover.x, y0 = this.hover.y, y1 = this.hover.y;
      if (g?.kind === 'rect') {
        x0 = Math.min(g.start.x, this.hover.x); x1 = Math.max(g.start.x, this.hover.x);
        y0 = Math.min(g.start.y, this.hover.y); y1 = Math.max(g.start.y, this.hover.y);
        ctx.fillStyle = 'rgba(255,210,63,0.18)';
        ctx.fillRect(X(x0), Y(y0), X(x1 + 1) - X(x0), Y(y1 + 1) - Y(y0));
      }
      ctx.lineWidth = Math.max(2, this.dpr * 1.5);
      ctx.strokeStyle = this.store.tool === 'erase' ? PAL.player : PAL.coin;
      ctx.strokeRect(X(x0) + 1, Y(y0) + 1, X(x1 + 1) - X(x0) - 2, Y(y1 + 1) - Y(y0) - 2);
      ctx.lineWidth = 1;
    }
    this.renderMini();
  }

  private drawSolverOverlay(ctx: CanvasRenderingContext2D, v: View): void {
    const res = this.store.solve;
    if (!res) return;
    const s = v.scale;
    const lvl = this.level;
    const X = (tx: number): number => (tx - v.x) * s;
    const Y = (ty: number): number => (ty - v.y) * s;
    if (this.store.overlay.unreachable && res.unreachable.length && res.standable) {
      ctx.fillStyle = 'rgba(255,90,60,0.9)';
      const bar = Math.max(3, s * 0.14);
      for (const k of res.unreachable) {
        const x = k % lvl.width;
        const y = Math.floor(k / lvl.width);
        if (x < v.x - 1 || x > v.x + v.w / s + 1) continue;
        ctx.fillRect(Math.round(X(x)), Math.round(Y(y) - bar), Math.round(s), Math.round(bar));
      }
    }
    if (this.store.overlay.route && this.store.trace.length && !this.store.solving) {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (const pass of [0, 1]) {
        ctx.strokeStyle = pass ? '#ffffff' : 'rgba(27,26,32,0.55)';
        ctx.lineWidth = Math.max(2, s * (pass ? 0.07 : 0.16));
        ctx.setLineDash(pass ? [Math.max(4, s * 0.25), Math.max(3, s * 0.18)] : []);
        for (const line of this.store.trace) {
          ctx.beginPath();
          for (let i = 0; i < line.length; i += 2) {
            const px = X(line[i]), py = Y(line[i + 1]);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      for (const line of this.store.trace) {
        if (line.length < 2) continue;
        ctx.beginPath();
        ctx.arc(X(line[0]), Y(line[1]), Math.max(2.5, s * 0.09), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private renderMini(): void {
    const ctx = this.miniCtx;
    const lvl = this.level;
    const { kx, ky } = this.miniFrame();
    ctx.fillStyle = '#2a5f86';
    ctx.fillRect(0, 0, this.mini.width, this.mini.height);
    const colors = ['', PAL.dirt, PAL.wood, PAL.spike];
    for (let y = 0; y < lvl.height; y++) {
      for (let x = 0; x < lvl.width; x++) {
        const t = lvl.tiles[y * lvl.width + x];
        if (t === EMPTY) continue;
        ctx.fillStyle = t === SOLID && (y === 0 || lvl.tiles[(y - 1) * lvl.width + x] !== SOLID) ? PAL.grass : colors[t];
        ctx.fillRect(Math.floor(x * kx), Math.floor(y * ky), Math.ceil(kx), Math.ceil(ky));
      }
    }
    for (const e of lvl.entities) {
      ctx.fillStyle = e.type === 'coin' ? PAL.coin : e.type === 'enemy' ? PAL.enemyLight : e.type === 'goal' ? '#ffffff' : PAL.player;
      const r = e.type === 'coin' ? 1 : 2;
      ctx.fillRect((e.x + 0.5) * kx - r * this.dpr, (e.y + 0.5) * ky - r * this.dpr, r * 2 * this.dpr, r * 2 * this.dpr);
    }
    const vw = this.canvas.width / this.scale;
    const vh = this.canvas.height / this.scale;
    ctx.strokeStyle = PAL.coin;
    ctx.lineWidth = Math.max(1, this.dpr * 1.5);
    ctx.strokeRect(this.cam.x * kx, this.cam.y * ky, vw * kx, vh * ky);
  }
}
