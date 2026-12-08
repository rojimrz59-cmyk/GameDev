/**
 * Procedural pixel art. Every sprite is painted by code at 16×16 texels per tile, so the game ships
 * with no image files and an exported game stays a single small HTML file.
 */
import type { Level } from '../core/level.ts';
import { EMPTY, ONEWAY, SOLID, SPIKE, getTile, neighbourMask, spikePointsDown } from '../core/level.ts';
import { PH, PW } from '../core/physics.ts';
import { hash2, mulberry32 } from '../core/rng.ts';
import { drawText } from './font.ts';
import type { World } from './world.ts';
import { EH, EW } from './world.ts';

export const TS = 16;

export const PAL = {
  skyTop: '#3ea7ea',
  skyBottom: '#bfe8ff',
  hillFar: '#93cfe6',
  hillMid: '#79c7a0',
  hillNear: '#58b47e',
  cloud: '#ffffff',
  dirt: '#9a6142',
  dirtDark: '#734430',
  dirtDeep: '#5c3524',
  dirtLight: '#b77b55',
  grass: '#57c459',
  grassDark: '#3a9a48',
  grassLight: '#9be77f',
  wood: '#c98a4b',
  woodDark: '#8c562b',
  woodLight: '#efb877',
  spike: '#eef1f6',
  spikeShade: '#a3acbc',
  spikeDark: '#5b6475',
  coin: '#ffd23f',
  coinShade: '#e8961a',
  coinLight: '#fff6b8',
  enemy: '#7b4fd6',
  enemyDark: '#56339f',
  enemyLight: '#a487f2',
  player: '#ff5a3c',
  playerDark: '#c2361f',
  playerLight: '#ffa184',
  ink: '#1b1a20',
  white: '#ffffff',
  pole: '#eceff4',
};

export interface Sprites {
  solid: HTMLCanvasElement[];
  oneway: HTMLCanvasElement[];
  spikeUp: HTMLCanvasElement;
  spikeDown: HTMLCanvasElement;
  coin: HTMLCanvasElement[];
}

export interface View {
  x: number; // camera, in tiles
  y: number;
  scale: number; // pixels per tile
  w: number; // canvas size, in pixels
  h: number;
}

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function paint(draw: (px: (x: number, y: number, c: string) => void, ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = canvas(TS, TS);
  const ctx = c.getContext('2d')!;
  draw((x, y, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }, ctx);
  return c;
}

function solidSprite(mask: number, variant: number): HTMLCanvasElement {
  return paint((px, ctx) => {
    const r = mulberry32(variant * 977 + 13);
    ctx.fillStyle = PAL.dirt;
    ctx.fillRect(0, 0, TS, TS);
    for (let i = 0; i < 7; i++) {
      const x = 1 + Math.floor(r() * 13);
      const y = 3 + Math.floor(r() * 11);
      const c = r() < 0.55 ? PAL.dirtDark : PAL.dirtLight;
      px(x, y, c);
      if (r() < 0.5) px(x + 1, y, c);
    }
    const up = mask & 1, right = mask & 2, down = mask & 4, left = mask & 8;
    if (!left) for (let y = 0; y < TS; y++) px(0, y, PAL.dirtDark);
    if (!right) for (let y = 0; y < TS; y++) px(15, y, PAL.dirtDeep);
    if (!down) for (let x = 0; x < TS; x++) { px(x, 15, PAL.dirtDeep); px(x, 14, PAL.dirtDark); }
    if (!up) {
      ctx.fillStyle = PAL.grass;
      ctx.fillRect(0, 0, TS, 4);
      for (let x = 0; x < TS; x++) {
        px(x, 0, PAL.grassLight);
        const drip = (x * 7 + variant * 3) % 5;
        px(x, 4, drip < 3 ? PAL.grassDark : PAL.dirtDark);
        if (drip === 0) px(x, 5, PAL.grassDark);
        if ((x + variant) % 4 === 1) px(x, 2, PAL.grassDark);
      }
      if (!left) { ctx.clearRect(0, 0, 1, 1); for (let y = 1; y < 5; y++) px(0, y, PAL.grassDark); }
      if (!right) { ctx.clearRect(15, 0, 1, 1); for (let y = 1; y < 5; y++) px(15, y, PAL.grassDark); }
    }
    if (!left && !down) ctx.clearRect(0, 15, 1, 1);
    if (!right && !down) ctx.clearRect(15, 15, 1, 1);
  });
}

function onewaySprite(left: boolean, right: boolean): HTMLCanvasElement {
  return paint((px, ctx) => {
    ctx.fillStyle = PAL.wood;
    ctx.fillRect(0, 0, TS, 6);
    for (let x = 0; x < TS; x++) { px(x, 0, PAL.woodLight); px(x, 5, PAL.woodDark); }
    for (const [x, y] of [[2, 2], [3, 2], [4, 2], [9, 3], [10, 3], [13, 2]]) px(x, y, PAL.woodDark);
    if (!left) {
      ctx.clearRect(0, 0, 1, 1); ctx.clearRect(0, 5, 1, 1);
      for (let y = 1; y < 5; y++) px(0, y, PAL.woodDark);
      for (let i = 0; i < 3; i++) { px(2 + i, 6 + i, PAL.woodDark); px(2, 6 + i, PAL.woodDark); }
    }
    if (!right) {
      ctx.clearRect(15, 0, 1, 1); ctx.clearRect(15, 5, 1, 1);
      for (let y = 1; y < 5; y++) px(15, y, PAL.woodDark);
      for (let i = 0; i < 3; i++) { px(13 - i, 6 + i, PAL.woodDark); px(13, 6 + i, PAL.woodDark); }
    }
    if (left && right) { px(7, 1, PAL.woodDark); px(8, 1, PAL.woodDark); }
  });
}

function spikeSprite(down: boolean): HTMLCanvasElement {
  const c = paint((px) => {
    for (let s = 0; s < 2; s++) {
      const cx = s * 8 + 3.5;
      for (let y = 7; y < 16; y++) {
        const hw = (y - 7) * 0.47;
        for (let x = Math.ceil(cx - hw - 0.01); x <= Math.floor(cx + hw + 0.51); x++) {
          px(x, y, x <= cx ? PAL.spike : PAL.spikeShade);
        }
      }
    }
    for (let x = 0; x < TS; x++) px(x, 15, PAL.spikeDark);
  });
  if (!down) return c;
  const f = canvas(TS, TS);
  const ctx = f.getContext('2d')!;
  ctx.translate(0, TS);
  ctx.scale(1, -1);
  ctx.drawImage(c, 0, 0);
  return f;
}

function coinSprite(frame: number): HTMLCanvasElement {
  return paint((px) => {
    const wf = Math.max(0.18, Math.abs(Math.cos((frame / 8) * Math.PI)));
    const rx = 5 * wf;
    const ry = 5.5;
    for (let y = 0; y < TS; y++) {
      for (let x = 0; x < TS; x++) {
        const dx = (x + 0.5 - 8) / rx;
        const dy = (y + 0.5 - 8) / ry;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        const inner = (x + 0.5 - 8) / Math.max(0.6, rx - 1.6);
        const innerD = inner * inner + ((y + 0.5 - 8) / (ry - 1.6)) ** 2;
        let col = innerD <= 1 ? PAL.coin : PAL.coinShade;
        if (innerD <= 1 && x + 0.5 < 8 && y < 7 && wf > 0.4) col = PAL.coinLight;
        px(x, y, col);
      }
    }
  });
}

export function buildSprites(): Sprites {
  const solid: HTMLCanvasElement[] = [];
  for (let v = 0; v < 4; v++) for (let m = 0; m < 16; m++) solid.push(solidSprite(m, v));
  const oneway = [0, 1, 2, 3].map((i) => onewaySprite(!!(i & 1), !!(i & 2)));
  const coin = Array.from({ length: 8 }, (_, i) => coinSprite(i));
  return { solid, oneway, spikeUp: spikeSprite(false), spikeDown: spikeSprite(true), coin };
}

const sx = (v: View, tx: number): number => Math.round((tx - v.x) * v.scale);
const sy = (v: View, ty: number): number => Math.round((ty - v.y) * v.scale);

export function drawBackground(ctx: CanvasRenderingContext2D, v: View, time: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, v.h);
  g.addColorStop(0, PAL.skyTop);
  g.addColorStop(1, PAL.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, v.w, v.h);
  const unit = v.scale;
  // Clouds drift slowly, far behind.
  ctx.fillStyle = PAL.cloud;
  ctx.globalAlpha = 0.85;
  const span = v.w + unit * 12;
  for (let i = 0; i < 7; i++) {
    const r = mulberry32(i * 71 + 5);
    const base = r() * span - (v.x * unit * 0.12 + time * unit * 0.35 * (0.5 + r()));
    const cx = ((base % span) + span) % span - unit * 6;
    const cy = (0.08 + r() * 0.3) * v.h - v.y * unit * 0.05;
    const s = unit * (0.6 + r() * 0.6);
    ctx.fillRect(Math.round(cx), Math.round(cy), Math.round(s * 4), Math.round(s));
    ctx.fillRect(Math.round(cx + s), Math.round(cy - s * 0.7), Math.round(s * 2), Math.round(s * 0.8));
    ctx.fillRect(Math.round(cx + s * 2.2), Math.round(cy - s * 0.4), Math.round(s * 1.4), Math.round(s * 0.6));
  }
  ctx.globalAlpha = 1;
  const hills = (color: string, parallax: number, baseFrac: number, amp: number, freq: number, seed: number): void => {
    ctx.fillStyle = color;
    ctx.beginPath();
    const base = v.h * baseFrac - v.y * unit * parallax * 0.4;
    ctx.moveTo(0, v.h);
    const step = 4;
    for (let x = 0; x <= v.w + step; x += step) {
      const wx = (x + v.x * unit * parallax) / unit;
      const y = base - amp * unit * (0.55 * Math.sin(wx * freq + seed) + 0.3 * Math.sin(wx * freq * 2.3 + seed * 2) + 0.15 * Math.sin(wx * freq * 5.1));
      ctx.lineTo(x, Math.round(y / 2) * 2);
    }
    ctx.lineTo(v.w, v.h);
    ctx.closePath();
    ctx.fill();
  };
  hills(PAL.hillFar, 0.15, 0.62, 2.2, 0.09, 1);
  hills(PAL.hillMid, 0.3, 0.76, 1.6, 0.14, 4);
  hills(PAL.hillNear, 0.5, 0.9, 1.2, 0.21, 9);
}

export function visibleRange(level: Level, v: View): [number, number, number, number] {
  const x0 = Math.max(0, Math.floor(v.x));
  const y0 = Math.max(0, Math.floor(v.y));
  const x1 = Math.min(level.width - 1, Math.ceil(v.x + v.w / v.scale));
  const y1 = Math.min(level.height - 1, Math.ceil(v.y + v.h / v.scale));
  return [x0, y0, x1, y1];
}

export function drawTiles(ctx: CanvasRenderingContext2D, level: Level, sp: Sprites, v: View): void {
  ctx.imageSmoothingEnabled = false;
  const [x0, y0, x1, y1] = visibleRange(level, v);
  for (let y = y0; y <= y1; y++) {
    const py = sy(v, y);
    const ph = sy(v, y + 1) - py;
    for (let x = x0; x <= x1; x++) {
      const t = level.tiles[y * level.width + x];
      if (t === EMPTY) continue;
      const px = sx(v, x);
      const pw = sx(v, x + 1) - px;
      let img: HTMLCanvasElement;
      if (t === SOLID) img = sp.solid[(hash2(x, y) & 3) * 16 + neighbourMask(level, x, y, SOLID)];
      else if (t === ONEWAY) img = sp.oneway[(getTile(level, x - 1, y) === ONEWAY ? 1 : 0) | (getTile(level, x + 1, y) === ONEWAY ? 2 : 0)];
      else if (t === SPIKE) img = spikePointsDown(level, x, y) ? sp.spikeDown : sp.spikeUp;
      else continue;
      ctx.drawImage(img, px, py, pw, ph);
    }
  }
}

/** Runs `draw` in texel space with the origin at a world position. */
function inTexels(ctx: CanvasRenderingContext2D, v: View, tx: number, ty: number, draw: () => void, flip = false): void {
  ctx.save();
  ctx.translate((tx - v.x) * v.scale, (ty - v.y) * v.scale);
  const k = v.scale / TS;
  ctx.scale(flip ? -k : k, k);
  draw();
  ctx.restore();
}

export function drawCoin(ctx: CanvasRenderingContext2D, sp: Sprites, v: View, x: number, y: number, time: number): void {
  const frame = Math.floor(time * 10 + x * 0.7) % sp.coin.length;
  const bob = Math.round(Math.sin(time * 3 + x) * 1) / TS;
  ctx.drawImage(sp.coin[frame], sx(v, x), sy(v, y + bob), sx(v, x + 1) - sx(v, x), sy(v, y + 1) - sy(v, y));
}

export function drawGoal(ctx: CanvasRenderingContext2D, v: View, gx: number, gy: number, time: number): void {
  inTexels(ctx, v, gx, gy + 1, () => {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(3, -2, 10, 2);
    ctx.fillStyle = PAL.pole;
    ctx.fillRect(7, -30, 2, 30);
    ctx.fillStyle = PAL.spikeShade;
    ctx.fillRect(8, -30, 1, 30);
    ctx.fillStyle = PAL.coin;
    ctx.fillRect(6, -33, 4, 3);
    for (let c = 0; c < 11; c++) {
      const off = Math.round(Math.sin(time * 6 - c * 0.7) * 1.2 * (c / 10));
      const h = 8 - Math.floor(c / 3);
      ctx.fillStyle = PAL.player;
      ctx.fillRect(9 + c, -29 + off + Math.floor(c / 6), 1, h);
      ctx.fillStyle = PAL.white;
      if (c > 2 && c < 8) ctx.fillRect(9 + c, -26 + off + Math.floor(c / 6), 1, 2);
    }
  });
}

export function drawEnemy(ctx: CanvasRenderingContext2D, v: View, x: number, y: number, dir: number, time: number, dead: number): void {
  const flat = dead >= 0 ? Math.min(1, dead * 6) : 0;
  if (dead > 0.6) return;
  ctx.globalAlpha = dead >= 0 ? Math.max(0, 1 - dead * 1.6) : 1;
  inTexels(ctx, v, x + EW / 2, y + EH, () => {
    const h = Math.round(11 - flat * 7);
    const w = 13 + Math.round(flat * 3);
    const l = -Math.floor(w / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(l, 0, w, 1);
    ctx.fillStyle = PAL.enemyDark;
    ctx.fillRect(l, -h, w, h - 1);
    ctx.fillStyle = PAL.enemy;
    ctx.fillRect(l + 1, -h, w - 2, h - 2);
    ctx.fillStyle = PAL.enemyLight;
    ctx.fillRect(l + 2, -h + 1, 4, 1);
    ctx.clearRect(l, -h, 1, 1);
    ctx.clearRect(l + w - 1, -h, 1, 1);
    const step = Math.floor(time * 8) % 2;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(l + 1 + step, -1, 3, 1);
    ctx.fillRect(l + w - 4 - step, -1, 3, 1);
    if (flat < 0.5) {
      ctx.fillStyle = PAL.white;
      ctx.fillRect(-4, -h + 3, 3, 3);
      ctx.fillRect(1, -h + 3, 3, 3);
      ctx.fillStyle = PAL.ink;
      ctx.fillRect(-3 + (dir > 0 ? 1 : 0), -h + 4, 1, 2);
      ctx.fillRect(2 + (dir > 0 ? 1 : 0), -h + 4, 1, 2);
      ctx.fillRect(-5, -h + 2, 3, 1);
      ctx.fillRect(2, -h + 2, 3, 1);
    }
  }, dir > 0);
  ctx.globalAlpha = 1;
}

export function drawPlayer(ctx: CanvasRenderingContext2D, v: View, x: number, y: number, facing: number, squash: number, vy: number, runPhase: number, ghost = false): void {
  const stretch = Math.max(-0.25, Math.min(0.2, -vy / 90));
  const s = squash - stretch;
  const w = Math.round(11 * (1 + s * 0.35));
  const h = Math.round(14 * (1 - s * 0.3));
  if (ghost) ctx.globalAlpha = 0.45;
  inTexels(ctx, v, x + PW / 2, y + PH, () => {
    const l = -Math.floor(w / 2);
    if (!ghost) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(l + 1, 0, w - 2, 1);
    }
    // Scarf tail streaming behind.
    const wave = Math.round(Math.sin(runPhase * 1.7) * 1);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(l - 3, -h + 5 + wave, 4, 2);
    ctx.fillRect(l - 5, -h + 6 + wave, 2, 2);
    ctx.fillStyle = PAL.playerDark;
    ctx.fillRect(l, -h, w, h);
    ctx.fillStyle = PAL.player;
    ctx.fillRect(l, -h, w - 1, h - 2);
    ctx.fillStyle = PAL.playerLight;
    ctx.fillRect(l + 1, -h + 1, 3, 1);
    ctx.fillRect(l + 1, -h + 2, 1, 2);
    ctx.clearRect(l, -h, 1, 1);
    ctx.clearRect(l + w - 1, -h, 1, 1);
    ctx.fillStyle = PAL.white;
    ctx.fillRect(l, -h + 4, w, 2);
    // Eyes look where the player is going.
    const ex = 0;
    ctx.fillStyle = PAL.white;
    ctx.fillRect(ex - 1, -h + 6 + 1, 3, 4);
    ctx.fillRect(ex + 3, -h + 6 + 1, 3, 4);
    ctx.fillStyle = PAL.ink;
    const look = vy < -2 ? -1 : vy > 4 ? 1 : 0;
    ctx.fillRect(ex + 1, -h + 8 + look, 1, 2);
    ctx.fillRect(ex + 5, -h + 8 + look, 1, 2);
    // Feet.
    const step = Math.sin(runPhase) > 0 ? 1 : 0;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(l + 1 + step, -1, 3, 1);
    ctx.fillRect(l + w - 4 - (1 - step), -1, 3, 1);
  }, facing < 0);
  ctx.globalAlpha = 1;
}

export function drawParticles(ctx: CanvasRenderingContext2D, v: View, w: World): void {
  for (const p of w.particles) {
    ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.6);
    ctx.fillStyle = p.color;
    const s = Math.max(2, Math.round(p.size * v.scale));
    ctx.fillRect(Math.round((p.x - v.x) * v.scale - s / 2), Math.round((p.y - v.y) * v.scale - s / 2), s, s);
  }
  ctx.globalAlpha = 1;
}

export function formatTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

/** Full game frame: background, level, entities, player, particles and HUD. */
export function drawWorld(ctx: CanvasRenderingContext2D, w: World, sp: Sprites, width: number, height: number, scale: number, realTime: number): View {
  const shake = w.shake > 0 ? w.shake * 0.6 : 0;
  const v: View = {
    x: w.cam.x + (shake ? (Math.random() - 0.5) * shake : 0),
    y: w.cam.y + (shake ? (Math.random() - 0.5) * shake : 0),
    scale,
    w: width,
    h: height,
  };
  drawBackground(ctx, v, realTime);
  drawTiles(ctx, w.level, sp, v);
  if (w.goal) drawGoal(ctx, v, w.goal.x, w.goal.y, realTime);
  for (const c of w.coins) if (!c.taken) drawCoin(ctx, sp, v, c.x, c.y, realTime);
  for (const e of w.enemies) drawEnemy(ctx, v, e.x, e.y, e.dir, realTime, e.alive ? -1 : e.deadT);
  const b = w.body;
  if (w.state !== 'dead') drawPlayer(ctx, v, b.x, b.y, b.facing, w.squash, b.vy, b.onGround ? b.x * 2.2 : 0.8);
  drawParticles(ctx, v, w);
  drawHud(ctx, w, width, height);
  return v;
}

export function hudScale(width: number, height: number): number {
  return Math.max(2, Math.min(5, Math.floor(Math.min(width / 220, height / 140))));
}

export function drawHud(ctx: CanvasRenderingContext2D, w: World, width: number, height: number): void {
  const k = hudScale(width, height);
  const pad = k * 4;
  const shadow = 'rgba(27,26,32,0.55)';
  // Coin counter with a 5×5 pixel coin.
  const icon = ['01110', '12221', '12231', '12331', '01110'];
  const colors = ['', PAL.coinShade, PAL.coin, PAL.coinLight];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      const c = Number(icon[y][x]);
      if (!c) continue;
      ctx.fillStyle = colors[c];
      ctx.fillRect(pad + x * k, pad + y * k, k, k);
    }
  }
  drawText(ctx, `${w.coinsTaken}/${w.coins.length}`, pad + k * 7, pad, k, PAL.white, 'left', shadow);
  drawText(ctx, formatTime(w.time), width - pad, pad, k, PAL.white, 'right', shadow);
  if (w.deaths > 0) drawText(ctx, `× ${w.deaths}`, width - pad, pad + k * 8, k, PAL.white, 'right', shadow);
  if (w.state === 'won') {
    const big = k * 2;
    ctx.fillStyle = 'rgba(27,26,32,0.55)';
    ctx.fillRect(0, height / 2 - big * 9, width, big * 17);
    drawText(ctx, 'Course clear!', width / 2, height / 2 - big * 6, big, PAL.coin, 'center', PAL.ink);
    drawText(ctx, `${formatTime(w.time)}   ${w.coinsTaken}/${w.coins.length} coins   ${w.deaths} falls`, width / 2, height / 2 + big, k, PAL.white, 'center');
    if (w.stateT > 0.8) drawText(ctx, 'Press jump to play again', width / 2, height / 2 + big * 4.5, k, PAL.white, 'center');
  }
}
