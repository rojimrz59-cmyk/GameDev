/**
 * Procedural level generator.
 *
 * Builds a left-to-right course out of segments (runs, gaps, steps, spike strips, platform chains,
 * pillars, stairs). Gap widths and step heights come from the measured jump of the current Feel,
 * so a floatier jump produces wider gaps. Every candidate is then checked by the solver; a level
 * is only returned once the solver has found a path, otherwise the generator retries with a
 * tighter safety margin.
 */
import type { Level, TileId } from './level.ts';
import { EMPTY, ONEWAY, SOLID, SPIKE, createLevel, getTile, placeEntity, setTile } from './level.ts';
import { measureJump, reachAt } from './measure.ts';
import type { ParamSpec } from './params.ts';
import { clamp } from './params.ts';
import type { Feel } from './physics.ts';
import { PW } from './physics.ts';
import type { Rng } from './rng.ts';
import { chance, int, mulberry32, pick, weighted } from './rng.ts';
import type { SolveResult } from './solver.ts';
import { solveLevel } from './solver.ts';

export interface GenOptions {
  seed: number;
  width: number;
  height: number;
  difficulty: number;
  coins: boolean;
  enemies: boolean;
}

export const DEFAULT_GEN: GenOptions = { seed: 2026, width: 150, height: 22, difficulty: 0.45, coins: true, enemies: true };

export const GEN_SPECS: readonly ParamSpec<'width' | 'height' | 'difficulty'>[] = [
  { key: 'width', label: 'Length', min: 40, max: 400, step: 10, unit: 'tiles' },
  { key: 'height', label: 'Height', min: 14, max: 40, step: 1, unit: 'tiles' },
  { key: 'difficulty', label: 'Difficulty', min: 0, max: 1, step: 0.05 },
];

export interface GenResult {
  level: Level;
  attempts: number;
  solve: SolveResult;
}

const MAX_ATTEMPTS = 10;

export function generateLevel(opts: GenOptions, feel: Feel): GenResult {
  let last: GenResult | null = null;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const level = buildCandidate(opts, feel, (opts.seed + attempt * 7919) >>> 0, attempt * 0.08);
    const solve = solveLevel(level, feel);
    last = { level, attempts: attempt + 1, solve };
    if (solve.goalReachable) return last;
  }
  return last!;
}

class Builder {
  level: Level;
  W: number;
  H: number;
  hMin: number;
  hMax: number;
  constructor(level: Level) {
    this.level = level;
    this.W = level.width;
    this.H = level.height;
    this.hMin = Math.max(4, this.H - 14);
    this.hMax = this.H - 2;
  }
  ground(x0: number, x1: number, top: number): void {
    for (let x = Math.max(0, x0); x < Math.min(this.W, x1); x++) for (let y = top; y < this.H; y++) setTile(this.level, x, y, SOLID);
  }
  put(x: number, y: number, t: TileId): void {
    if (x >= 0 && x < this.W && y >= 0 && y < this.H) setTile(this.level, x, y, t);
  }
  coin(x: number, y: number): void {
    if (x >= 0 && x < this.W && y >= 0 && y < this.H && getTile(this.level, x, y) === EMPTY) placeEntity(this.level, 'coin', x, y);
  }
  clampH(h: number): number {
    return clamp(h, this.hMin, this.hMax);
  }
}

function buildCandidate(opts: GenOptions, feel: Feel, seed: number, safety: number): Level {
  const rng: Rng = mulberry32(seed);
  const d = clamp(opts.difficulty, 0, 1);
  const W = Math.round(clamp(opts.width, 40, 1000));
  const H = Math.round(clamp(opts.height, 12, 80));
  const level = createLevel(W, H);
  const B = new Builder(level);
  const prof = measureJump(feel);

  const margin = clamp(0.5 + 0.35 * d - safety, 0.25, 0.9);
  const maxRise = Math.max(0, Math.floor((prof.height - 0.2) * clamp(0.72 + 0.25 * d - safety, 0.3, 0.97)));
  const gapFor = (rise: number): number => {
    const r = reachAt(prof, Math.max(0, rise) + 0.15);
    return r < 0 ? 0 : Math.min(8, Math.max(0, Math.floor(r * margin + PW * 0.5)));
  };
  const gapWidth = (rise: number): number => {
    const mx = gapFor(rise);
    if (mx < 1) return 0;
    const lo = Math.min(mx, 1 + Math.round(d * (mx - 1) * 0.5));
    return int(rng, lo, mx);
  };
  const riseChoice = (h: number): number => {
    const options: number[] = [0, 0, -1, -2];
    for (let r = 1; r <= maxRise; r++) options.push(r, r);
    let rise = pick(rng, options);
    if (h - rise < B.hMin) rise = -int(rng, 1, 2);
    if (h - rise > B.hMax) rise = Math.min(maxRise, int(rng, 1, 2));
    return h - B.clampH(h - rise);
  };
  const coinArc = (x0: number, h: number, rise: number, width: number): void => {
    // Coins along the real jump arc that crosses this gap, starting at the ledge.
    const placed = new Set<number>();
    for (let i = 0; i < prof.arc.length; i += 2) {
      const dx = prof.arc[i] - 0.3;
      const cx = Math.floor(x0 + dx);
      if (cx < x0 || cx >= x0 + width || placed.has(cx)) continue;
      const cy = Math.floor(h - prof.arc[i + 1] - 0.5);
      if (prof.arc[i + 1] < Math.max(0, rise) + 0.5 && cx > x0 + width / 2) continue;
      placed.add(cx);
      B.coin(cx, cy);
    }
  };

  let h = B.clampH(H - 4);
  B.ground(0, 7, h);
  placeEntity(level, 'spawn', 2, h - 1);
  let x = 7;
  // Segments add at most 13 columns (platform chains stop early), so the goal column stays on the last ground.
  const end = W - 17;

  while (x < end) {
    const kind = weighted(rng, {
      run: 3,
      gap: 2 + 2 * d,
      step: 2,
      spikes: 0.4 + 2 * d,
      platforms: 1 + d,
      pillar: 1,
      stairs: 0.8,
      patrol: opts.enemies ? 0.5 + 1.5 * d : 0,
    });
    if (kind === 'run') {
      const n = int(rng, 3, 7);
      B.ground(x, x + n, h);
      if (opts.coins && n >= 4 && chance(rng, 0.35)) for (let c = x + 1; c < x + n - 1; c++) B.coin(c, h - 2);
      x += n;
    } else if (kind === 'patrol') {
      const n = int(rng, 7, 11);
      B.ground(x, x + n, h);
      placeEntity(level, 'enemy', x + int(rng, 4, n - 2), h - 1);
      if (opts.coins && chance(rng, 0.4)) for (let c = x + 2; c < x + n - 2; c += 2) B.coin(c, h - 3);
      x += n;
    } else if (kind === 'gap') {
      const rise = riseChoice(h);
      const g = gapWidth(rise);
      if (opts.coins && g >= 2 && chance(rng, 0.6)) coinArc(x, h, rise, g);
      x += g;
      h -= rise;
      const n = int(rng, 2, 5);
      B.ground(x, x + n, h);
      x += n;
    } else if (kind === 'step') {
      let rise = riseChoice(h);
      if (rise === 0) rise = h - B.clampH(h + 1);
      h -= rise;
      const n = int(rng, 2, 5);
      B.ground(x, x + n, h);
      x += n;
    } else if (kind === 'spikes') {
      const w = Math.min(4, gapFor(1));
      if (w < 1) continue;
      const sw = int(rng, 1, w);
      const pit = h + 2 <= B.hMax && chance(rng, 0.5);
      for (let c = x; c < x + sw; c++) {
        if (pit) { B.ground(c, c + 1, h + 2); B.put(c, h + 1, SPIKE); }
        else { B.ground(c, c + 1, h); B.put(c, h - 1, SPIKE); }
      }
      x += sw;
      const n = int(rng, 2, 4);
      B.ground(x, x + n, h);
      x += n;
    } else if (kind === 'platforms') {
      const count = int(rng, 2, 4);
      let cx = x;
      let ch = h;
      const tile: TileId = chance(rng, 0.7) ? ONEWAY : SOLID;
      for (let i = 0; i < count && cx < W - 34; i++) {
        const target = clamp(ch - int(rng, -1, Math.max(0, maxRise)), B.hMin - 1, B.hMax - 1);
        const rise = ch - target;
        const g = Math.max(1, gapWidth(rise));
        const len = int(rng, 2, 4);
        for (let c = cx + g; c < cx + g + len; c++) B.put(c, target, tile);
        if (opts.coins && chance(rng, 0.5)) for (let c = cx + g; c < cx + g + len; c++) B.coin(c, target - 1);
        cx += g + len;
        ch = target;
      }
      const nh = B.clampH(ch - int(rng, -2, Math.max(0, maxRise)));
      const g = Math.max(1, gapWidth(ch - nh));
      cx += g;
      const n = int(rng, 3, 5);
      B.ground(cx, cx + n, nh);
      x = cx + n;
      h = nh;
    } else if (kind === 'pillar') {
      if (maxRise < 1) continue;
      const rise = int(rng, 1, maxRise);
      const top = B.clampH(h - rise);
      const wv = int(rng, 1, 2);
      B.ground(x, x + 2, h);
      B.ground(x + 2, x + 2 + wv, top);
      B.ground(x + 2 + wv, x + 5 + wv, h);
      if (opts.coins) B.coin(x + 2, top - 2);
      x += 5 + wv;
    } else {
      const steps = int(rng, 2, 4);
      const up = h - steps * Math.min(2, Math.max(1, maxRise)) >= B.hMin && maxRise >= 1 && chance(rng, 0.6);
      for (let i = 0; i < steps; i++) {
        const rise = up ? int(rng, 1, Math.min(2, maxRise)) : -int(rng, 1, 2);
        h = B.clampH(h - rise);
        const n = int(rng, 2, 3);
        B.ground(x, x + n, h);
        x += n;
      }
    }
  }

  B.ground(x, W, h);
  placeEntity(level, 'goal', W - 4, h - 1);
  return level;
}
