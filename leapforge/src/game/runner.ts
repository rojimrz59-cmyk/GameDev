/** Drives a World in real time: fixed-step updates, input, sounds, scaling and drawing. */
import type { SfxPlayer } from '../audio/player.ts';
import type { SfxParams } from '../audio/sfx.ts';
import type { Level } from '../core/level.ts';
import type { Feel } from '../core/physics.ts';
import { DT } from '../core/physics.ts';
import type { SoundEvent } from '../core/project.ts';
import { drawText } from './font.ts';
import type { Controls } from './input.ts';
import type { Sprites } from './render.ts';
import { PAL, drawWorld, hudScale } from './render.ts';
import { World } from './world.ts';

export interface RunnerOptions {
  title?: string;
  /** Show a title card and wait for a key before starting (needed to unlock audio in a fresh page). */
  titleCard?: boolean;
}

export class GameRunner {
  world: World | null = null;
  sounds: Record<SoundEvent, SfxParams> | null = null;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sprites: Sprites;
  private controls: Controls;
  private sfx: SfxPlayer;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private prevJump = true;
  private waiting = false;
  private opts: RunnerOptions = {};
  onFrame?: () => void;

  constructor(canvas: HTMLCanvasElement, sprites: Sprites, controls: Controls, sfx: SfxPlayer) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.sprites = sprites;
    this.controls = controls;
    this.sfx = sfx;
  }

  get running(): boolean {
    return this.raf !== 0;
  }

  start(level: Level, feel: Feel, sounds: Record<SoundEvent, SfxParams>, start?: { x: number; y: number }, opts: RunnerOptions = {}): void {
    this.stop();
    this.world = new World(level, feel, start);
    this.sounds = sounds;
    this.opts = opts;
    this.waiting = !!opts.titleCard;
    this.acc = 0;
    this.prevJump = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  stop(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.controls.clear();
  }

  /** Leaves the title card (for a tap or click). */
  begin(): void {
    if (!this.waiting) return;
    this.waiting = false;
    this.prevJump = true;
    this.sfx.unlock();
  }

  setFeel(feel: Feel): void {
    if (this.world) this.world.feel = feel;
  }

  restart(): void {
    this.world?.restart();
  }

  /** Pixels per tile: whole multiples of the 16-texel art, sized to show about 14 × 18 tiles. */
  scale(): number {
    const k = Math.min(this.canvas.height / (14 * 16), this.canvas.width / (18 * 16));
    return k >= 1 ? Math.max(1, Math.floor(k + 0.25)) * 16 : Math.max(8, k * 16);
  }

  private tick = (t: number): void => {
    this.raf = requestAnimationFrame(this.tick);
    const w = this.world;
    if (!w) return;
    const dt = Math.min(0.1, (t - this.last) / 1000);
    this.last = t;
    const scale = this.scale();
    const viewW = this.canvas.width / scale;
    const viewH = this.canvas.height / scale;
    const input = this.controls.read();
    const jumpEdge = input.jump && !this.prevJump;
    this.prevJump = input.jump;

    if (this.waiting) {
      w.updateCamera(viewW, viewH);
      if (jumpEdge || input.x !== 0) {
        this.waiting = false;
        this.sfx.unlock();
      }
    } else {
      this.acc += dt;
      while (this.acc >= DT) {
        w.update(input);
        w.updateCamera(viewW, viewH);
        this.acc -= DT;
      }
      if (this.sounds) for (const ev of w.events) this.sfx.play(this.sounds[ev]);
      w.events.length = 0;
      if (w.state === 'won' && w.stateT > 0.8 && jumpEdge) w.restart();
    }

    drawWorld(this.ctx, w, this.sprites, this.canvas.width, this.canvas.height, scale, t / 1000);
    if (this.waiting) this.drawTitle();
    this.onFrame?.();
  };

  private drawTitle(): void {
    const { width, height } = this.canvas;
    const ctx = this.ctx;
    const k = hudScale(width, height);
    ctx.fillStyle = 'rgba(27,26,32,0.6)';
    ctx.fillRect(0, 0, width, height);
    const title = (this.opts.title || 'Leapforge').slice(0, 28);
    const big = Math.max(k, Math.min(k * 3, Math.floor((width * 0.9) / Math.max(1, title.length * 4))));
    drawText(ctx, title, width / 2, height / 2 - big * 7, big, PAL.coin, 'center', PAL.ink);
    drawText(ctx, 'Press jump to start', width / 2, height / 2 + k * 2, k, PAL.white, 'center');
    drawText(ctx, 'Arrows or WASD move, space jumps, down drops', width / 2, height / 2 + k * 9, Math.max(1, k - 1), '#d8d4cc', 'center');
  }
}
