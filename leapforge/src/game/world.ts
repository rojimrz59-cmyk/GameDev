/** The running game: player, enemies, coins, goal, particles and camera, advanced at a fixed step. */
import type { Entity, Level } from '../core/level.ts';
import { findEntity, getTile, isSolidAt, ONEWAY } from '../core/level.ts';
import type { Body, Feel, Input } from '../core/physics.ts';
import { DT, EV_DIE, EV_JUMP, EV_LAND, LAND_ONEWAY, LAND_SOLID, PH, PW, bodyAtTile, bounce, moveX, moveY, stepBody, touchesSpike } from '../core/physics.ts';
import type { SoundEvent } from '../core/project.ts';
import type { Rng } from '../core/rng.ts';
import { mulberry32, range } from '../core/rng.ts';

export const EW = 0.8;
export const EH = 0.7;
const ENEMY_SPEED = 2.2;
const ENEMY_GRAVITY = 45;

export interface Enemy {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  alive: boolean;
  deadT: number;
  home: Entity;
}

export interface Coin {
  x: number;
  y: number;
  taken: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  gravity: number;
}

export type GameState = 'play' | 'dead' | 'won';

export const COLORS = {
  player: '#ff5a3c',
  playerDark: '#c2361f',
  enemy: '#7b4fd6',
  coin: '#ffd23f',
  dust: '#f4efe6',
  confetti: ['#ff5a3c', '#ffd23f', '#4fb4f0', '#57c459', '#ffffff', '#7b4fd6'],
};

export class World {
  level: Level;
  feel: Feel;
  body: Body;
  start: { x: number; y: number };
  enemies: Enemy[] = [];
  coins: Coin[] = [];
  particles: Particle[] = [];
  goal: Entity | undefined;
  state: GameState = 'play';
  stateT = 0;
  time = 0;
  deaths = 0;
  coinsTaken = 0;
  frame = 0;
  cam = { x: 0, y: 0 };
  look = 0;
  shake = 0;
  squash = 0;
  events: SoundEvent[] = [];
  private rng: Rng = mulberry32(12345);
  private camReady = false;

  constructor(level: Level, feel: Feel, start?: { x: number; y: number }) {
    this.level = level;
    this.feel = feel;
    const spawn = findEntity(level, 'spawn');
    this.start = start ?? (spawn ? { x: spawn.x, y: spawn.y } : { x: 1, y: 1 });
    this.goal = findEntity(level, 'goal');
    this.coins = level.entities.filter((e) => e.type === 'coin').map((e) => ({ x: e.x, y: e.y, taken: false }));
    this.body = bodyAtTile(this.start.x, this.start.y);
    this.resetEnemies();
  }

  private resetEnemies(): void {
    this.enemies = this.level.entities
      .filter((e) => e.type === 'enemy')
      .map((e) => ({ x: e.x + 0.5 - EW / 2, y: e.y + 1 - EH, vx: 0, vy: 0, dir: -1, alive: true, deadT: 0, home: e }));
  }

  respawn(): void {
    this.body = bodyAtTile(this.start.x, this.start.y);
    this.state = 'play';
    this.stateT = 0;
    this.squash = 0;
    this.resetEnemies();
  }

  restart(): void {
    this.respawn();
    this.coins.forEach((c) => (c.taken = false));
    this.coinsTaken = 0;
    this.time = 0;
    this.deaths = 0;
    this.particles = [];
  }

  private emit(x: number, y: number, n: number, color: string | string[], speed: number, life: number, gravity: number, size = 0.12, up = 0): void {
    for (let i = 0; i < n; i++) {
      const a = range(this.rng, 0, Math.PI * 2);
      const s = range(this.rng, speed * 0.3, speed);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - up,
        life: range(this.rng, life * 0.6, life),
        max: life,
        color: Array.isArray(color) ? color[Math.floor(this.rng() * color.length)] : color,
        size: size * range(this.rng, 0.7, 1.3),
        gravity,
      });
    }
    if (this.particles.length > 600) this.particles.splice(0, this.particles.length - 600);
  }

  private die(): void {
    if (this.state !== 'play') return;
    this.state = 'dead';
    this.stateT = 0;
    this.deaths++;
    this.shake = 0.35;
    this.events.push('hurt');
    const b = this.body;
    this.emit(b.x + PW / 2, b.y + PH / 2, 26, [COLORS.player, COLORS.playerDark, '#ffffff'], 9, 0.9, 25, 0.16, 4);
  }

  private win(): void {
    this.state = 'won';
    this.stateT = 0;
    this.events.push('win');
    const g = this.goal!;
    this.emit(g.x + 0.5, g.y - 0.5, 70, COLORS.confetti, 12, 1.8, 14, 0.14, 6);
  }

  /** One fixed 1/60 s step. */
  update(input: Input): void {
    this.frame++;
    this.updateParticles();
    this.shake = Math.max(0, this.shake - DT);
    this.squash *= 0.82;
    if (this.state !== 'play') {
      this.stateT += DT;
      if (this.state === 'dead' && this.stateT > 0.85) this.respawn();
      if (this.state === 'won' && this.frame % 20 === 0 && this.stateT < 3 && this.goal) {
        this.emit(this.goal.x + 0.5, this.goal.y - 1, 12, COLORS.confetti, 8, 1.4, 12, 0.12, 5);
      }
      return;
    }
    this.time += DT;
    const b = this.body;
    const prevBottom = b.y + PH;
    const ev = stepBody(b, input, this.feel, this.level);
    if (ev & EV_JUMP) {
      this.events.push('jump');
      this.emit(b.x + PW / 2, b.y + PH, 6, COLORS.dust, 3, 0.35, 2, 0.12, 0.5);
      this.squash = -0.35;
    }
    if (ev & EV_LAND) {
      const hard = Math.min(1, b.impact / 22);
      if (hard > 0.3) this.events.push('land');
      this.squash = Math.max(this.squash, 0.15 + hard * 0.45);
      this.emit(b.x + PW / 2, b.y + PH, Math.round(3 + hard * 8), COLORS.dust, 2 + hard * 4, 0.4, 3, 0.12, 1);
    }
    if (b.onGround && Math.abs(b.vx) > this.feel.runSpeed * 0.85 && this.frame % 9 === 0) {
      this.emit(b.x + PW / 2 - b.facing * 0.3, b.y + PH, 1, COLORS.dust, 1.2, 0.3, 1, 0.1, 0.6);
    }
    if (ev & EV_DIE) {
      this.die();
      return;
    }

    for (const c of this.coins) {
      if (c.taken) continue;
      if (b.x < c.x + 0.8 && b.x + PW > c.x + 0.2 && b.y < c.y + 0.8 && b.y + PH > c.y + 0.2) {
        c.taken = true;
        this.coinsTaken++;
        this.events.push('coin');
        this.emit(c.x + 0.5, c.y + 0.5, 10, [COLORS.coin, '#fff3a8', '#ffffff'], 5, 0.45, 0, 0.1);
      }
    }

    for (const e of this.enemies) {
      if (!e.alive) {
        e.deadT += DT;
        continue;
      }
      this.updateEnemy(e);
      if (b.x < e.x + EW && b.x + PW > e.x && b.y < e.y + EH && b.y + PH > e.y) {
        if (b.vy > 0 && prevBottom <= e.y + 0.4) {
          e.alive = false;
          e.deadT = 0;
          bounce(b, this.feel, 0.72);
          this.events.push('stomp');
          this.emit(e.x + EW / 2, e.y + EH / 2, 14, [COLORS.enemy, '#a283f0', '#ffffff'], 7, 0.5, 18, 0.14, 3);
          this.shake = Math.max(this.shake, 0.12);
        } else {
          this.die();
          return;
        }
      }
    }

    const g = this.goal;
    if (g && b.x < g.x + 0.85 && b.x + PW > g.x + 0.15 && b.y < g.y + 1 && b.y + PH > g.y - 1) this.win();
  }

  private updateEnemy(e: Enemy): void {
    e.vy = Math.min(e.vy + ENEMY_GRAVITY * DT, 20);
    e.vx = e.dir * ENEMY_SPEED;
    if (moveX(e, EW, EH, this.level, e.vx * DT)) e.dir = -e.dir;
    const res = moveY(e, EW, EH, this.level, e.vy * DT, false);
    const grounded = res === LAND_SOLID || res === LAND_ONEWAY;
    if (grounded) {
      const fx = e.dir > 0 ? Math.floor(e.x + EW + 0.05) : Math.floor(e.x - 0.05);
      const fy = Math.floor(e.y + EH + 0.05);
      if (!isSolidAt(this.level, fx, fy) && getTile(this.level, fx, fy) !== ONEWAY) e.dir = -e.dir;
    }
    if (touchesSpike(e.x, e.y, EW, EH, this.level) || e.y > this.level.height + 2) {
      e.alive = false;
      e.deadT = 0;
    }
  }

  private updateParticles(): void {
    const ps = this.particles;
    let w = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.life -= DT;
      if (p.life <= 0) continue;
      p.vy += p.gravity * DT;
      p.vx *= 0.98;
      p.x += p.vx * DT;
      p.y += p.vy * DT;
      ps[w++] = p;
    }
    ps.length = w;
  }

  /** Smoothly follows the player; call once per step with the view size in tiles. */
  updateCamera(viewW: number, viewH: number): void {
    const b = this.body;
    this.look += ((b.facing * Math.min(1, Math.abs(b.vx) / this.feel.runSpeed)) * 2.2 - this.look) * 0.04;
    let tx = b.x + PW / 2 - viewW / 2 + this.look;
    let ty = b.y + PH / 2 - viewH * 0.58;
    const maxX = this.level.width - viewW;
    const maxY = this.level.height - viewH;
    tx = maxX < 0 ? maxX / 2 : Math.max(0, Math.min(maxX, tx));
    ty = maxY < 0 ? maxY : Math.max(Math.min(0, maxY), Math.min(maxY, ty));
    if (!this.camReady) {
      this.cam.x = tx;
      this.cam.y = ty;
      this.camReady = true;
    }
    this.cam.x += (tx - this.cam.x) * 0.14;
    this.cam.y += (ty - this.cam.y) * 0.09;
  }
}
