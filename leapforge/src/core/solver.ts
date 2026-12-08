/**
 * Reachability solver.
 *
 * Answers "can the player get from the spawn to the goal?" by running the real game physics
 * (stepBody) from every standing spot it discovers, with a fixed library of input programs:
 * standing hops, run-up jumps of several lengths and heights, air control in either direction,
 * single-tile steps and drop-throughs. Breadth-first, so the path it reports uses the fewest moves.
 *
 * Guarantees and limits:
 *  - Every path it reports is a trajectory the game itself produces, so it is playable.
 *  - A level it rejects may still be beatable with frame-perfect inputs outside its library.
 *  - Enemies are ignored (they can be stomped or dodged); spikes and pits are not.
 */
import type { Level } from './level.ts';
import { ONEWAY, SOLID, SPIKE, findEntity, getTile, isSolidAt } from './level.ts';
import type { Body, Feel, Input } from './physics.ts';
import { EV_DIE, PH, PW, bodyAtTile, resetBody, stepBody } from './physics.ts';

interface Program {
  run: number; // frames of run-up before the jump phase
  dir0: number; // run-up direction
  jump: number; // frames the jump button is held (0 = no jump)
  dir1: number; // horizontal input during the jump phase
  step?: boolean; // walk until the next tile column, then stop
  drop?: boolean; // hold down to fall through a one-way platform
}

const MAX_FRAMES = 240;

export const PROGRAMS: readonly Program[] = /* @__PURE__ */ (() => {
  const out: Program[] = [];
  for (const dir1 of [-1, 0, 1]) for (const jump of [4, 10, 60]) out.push({ run: 0, dir0: 0, jump, dir1 });
  for (const dir0 of [-1, 1]) {
    out.push({ run: 0, dir0, jump: 0, dir1: dir0, step: true });
    for (const run of [6, 12, 24]) {
      for (const jump of [0, 4, 10, 60]) {
        for (const dir1 of [dir0, 0, -dir0]) out.push({ run, dir0, jump, dir1 });
      }
    }
  }
  for (const dir1 of [-1, 0, 1]) out.push({ run: 0, dir0: 0, jump: 0, dir1, drop: true });
  return out;
})();

export interface Edge {
  from: number; // node key, -1 for the spawn fall
  program: number; // index into PROGRAMS, -1 for the spawn fall
  frames: number; // frames simulated until landing or reaching the goal
}

export interface SolveResult {
  status: 'ok' | 'no-spawn' | 'no-goal' | 'spawn-dies';
  goalReachable: boolean;
  /** Node keys (y * width + x of the supporting tile) from spawn to goal. */
  path: number[];
  /** Edges leading to each path node, plus the final edge that touches the goal. */
  pathEdges: Edge[];
  visited: Set<number>;
  standable: number;
  unreachable: number[];
  coinsTotal: number;
  coinsReachable: number;
  coinReached: Set<number>;
  steps: number;
  ms: number;
}

interface NodeRec {
  edge: Edge;
}

export interface Solver {
  /** Runs for at most `budgetMs` milliseconds; returns true when finished. */
  advance(budgetMs: number): boolean;
  result(): SolveResult;
  progress(): number;
}

function isSupport(level: Level, x: number, y: number): boolean {
  if (x < 0 || x >= level.width) return false;
  const t = getTile(level, x, y);
  return t === SOLID || t === ONEWAY;
}

/** Tiles a player can stand on: solid or platform top with headroom and no spike above. */
export function isStandable(level: Level, x: number, y: number): boolean {
  if (!isSupport(level, x, y) || y === 0) return false;
  return !isSolidAt(level, x, y - 1) && getTile(level, x, y - 1) !== SPIKE;
}

export function createSolver(level: Level, feel: Feel): Solver {
  const t0 = now();
  const W = level.width;
  const spawn = findEntity(level, 'spawn');
  const goal = findEntity(level, 'goal');
  const coinIndex = new Int32Array(level.width * level.height).fill(-1);
  const coins = level.entities.filter((e) => e.type === 'coin');
  coins.forEach((c, i) => (coinIndex[c.y * W + c.x] = i));
  const coinReached = new Set<number>();
  const nodes = new Map<number, NodeRec>();
  const queue: number[] = [];
  let head = 0;
  let steps = 0;
  let goalEdge: Edge | null = null;
  let status: SolveResult['status'] = 'ok';
  let done = false;
  let standable = 0;
  for (let y = 0; y < level.height; y++) for (let x = 0; x < W; x++) if (isStandable(level, x, y)) standable++;

  const body: Body = bodyAtTile(0, 0);
  const input: Input = { x: 0, jump: false, down: false };
  const gx0 = goal ? goal.x + 0.15 : 0;
  const gx1 = goal ? goal.x + 0.85 : 0;
  const gy0 = goal ? goal.y - 1 : 0;
  const gy1 = goal ? goal.y + 1 : 0;

  const touchesGoal = (): boolean => !!goal && body.x < gx1 && body.x + PW > gx0 && body.y < gy1 && body.y + PH > gy0;

  const collectCoins = (): void => {
    if (coins.length === 0) return;
    const c0 = Math.floor(body.x), c1 = Math.floor(body.x + PW);
    const r0 = Math.floor(body.y), r1 = Math.floor(body.y + PH);
    for (let r = r0; r <= r1; r++) {
      if (r < 0 || r >= level.height) continue;
      for (let c = c0; c <= c1; c++) {
        if (c < 0 || c >= W) continue;
        const i = coinIndex[r * W + c];
        if (i < 0 || coinReached.has(i)) continue;
        if (body.x < c + 0.8 && body.x + PW > c + 0.2 && body.y < r + 0.8 && body.y + PH > r + 0.2) coinReached.add(i);
      }
    }
  };

  /** Supporting tile under a grounded body, preferring the one under its centre. */
  const supportKey = (): number => {
    const row = Math.round(body.y + PH);
    const center = Math.floor(body.x + PW / 2);
    const c0 = Math.floor(body.x + 1e-6), c1 = Math.floor(body.x + PW - 1e-6);
    let best = -1;
    let bestDist = Infinity;
    for (let c = c0; c <= c1; c++) {
      if (!isSupport(level, c, row)) continue;
      const d = Math.abs(c - center);
      if (d < bestDist) { bestDist = d; best = c; }
    }
    return best < 0 ? -1 : row * W + best;
  };

  const visit = (key: number, edge: Edge): void => {
    if (key < 0 || nodes.has(key)) return;
    nodes.set(key, { edge });
    queue.push(key);
  };

  /** Simulates one program from a node; returns the landing node key or -1. Records goal and coins. */
  const runProgram = (key: number, pi: number): void => {
    const p = PROGRAMS[pi];
    const tx = key % W;
    const ty = Math.floor(key / W);
    if (p.drop && getTile(level, tx, ty) !== ONEWAY) return;
    resetBody(body, tx + 0.5 - PW / 2, ty - PH);
    body.onGround = true;
    body.onOneWay = getTile(level, tx, ty) === ONEWAY;
    body.coyote = feel.coyoteTime;
    let airborne = false;
    for (let f = 0; f < MAX_FRAMES; f++) {
      if (p.step) {
        input.x = Math.floor(body.x + PW / 2) === tx ? p.dir0 : 0;
        input.jump = false;
        input.down = false;
      } else if (p.drop) {
        input.x = f < 2 ? 0 : p.dir1;
        input.jump = false;
        input.down = f < 2;
      } else if (f < p.run) {
        input.x = p.dir0;
        input.jump = false;
        input.down = false;
      } else {
        input.x = p.dir1;
        input.jump = p.jump > 0 && f - p.run < p.jump;
        input.down = false;
      }
      const ev = stepBody(body, input, feel, level);
      steps++;
      if (ev & EV_DIE) return;
      collectCoins();
      if (!goalEdge && touchesGoal()) goalEdge = { from: key, program: pi, frames: f + 1 };
      if (!body.onGround) {
        airborne = true;
        continue;
      }
      if (airborne) {
        visit(supportKey(), { from: key, program: pi, frames: f + 1 });
        return;
      }
      const walkedDone = p.step ? Math.floor(body.x + PW / 2) !== tx : !p.drop && p.jump === 0 && f + 1 >= p.run;
      if (walkedDone || (p.step && f > 90)) {
        visit(supportKey(), { from: key, program: pi, frames: f + 1 });
        return;
      }
    }
  };

  // Initial fall from the spawn point.
  if (!spawn) { status = 'no-spawn'; done = true; }
  else if (!goal) status = 'no-goal';
  if (spawn) {
    const b = bodyAtTile(spawn.x, spawn.y);
    Object.assign(body, b);
    let landed = false;
    for (let f = 0; f < MAX_FRAMES * 2; f++) {
      const ev = stepBody(body, input, feel, level);
      steps++;
      if (ev & EV_DIE) break;
      collectCoins();
      if (!goalEdge && touchesGoal()) goalEdge = { from: -1, program: -1, frames: f + 1 };
      if (body.onGround) {
        visit(supportKey(), { from: -1, program: -1, frames: f + 1 });
        landed = true;
        break;
      }
    }
    if (!landed) { status = 'spawn-dies'; done = true; }
  }

  let programCursor = 0;

  const advance = (budgetMs: number): boolean => {
    if (done) return true;
    const deadline = now() + budgetMs;
    let checks = 0;
    while (head < queue.length) {
      const key = queue[head];
      runProgram(key, programCursor);
      programCursor++;
      if (programCursor >= PROGRAMS.length) { programCursor = 0; head++; }
      if (++checks % 16 === 0 && now() > deadline) return false;
    }
    done = true;
    return true;
  };

  const result = (): SolveResult => {
    const path: number[] = [];
    const pathEdges: Edge[] = [];
    if (goalEdge) {
      let k = goalEdge.from;
      const chain: number[] = [];
      while (k >= 0) {
        chain.push(k);
        k = nodes.get(k)!.edge.from;
      }
      chain.reverse();
      for (const n of chain) {
        path.push(n);
        pathEdges.push(nodes.get(n)!.edge);
      }
      pathEdges.push(goalEdge);
    }
    const unreachable: number[] = [];
    for (let y = 0; y < level.height; y++) {
      for (let x = 0; x < W; x++) if (isStandable(level, x, y) && !nodes.has(y * W + x)) unreachable.push(y * W + x);
    }
    return {
      status,
      goalReachable: !!goalEdge,
      path,
      pathEdges,
      visited: new Set(nodes.keys()),
      standable,
      unreachable,
      coinsTotal: coins.length,
      coinsReachable: coinReached.size,
      coinReached: new Set(coinReached),
      steps,
      ms: now() - t0,
    };
  };

  const progress = (): number => (done ? 1 : queue.length === 0 ? 0 : Math.min(0.99, head / Math.max(queue.length, standable * 0.6)));

  return { advance, result, progress };
}

/** Runs the solver to completion. */
export function solveLevel(level: Level, feel: Feel): SolveResult {
  const s = createSolver(level, feel);
  s.advance(Infinity);
  return s.result();
}

/**
 * Re-simulates the edges of a solved path and returns polylines of body centres, one per edge,
 * for drawing. Coordinates are in tiles.
 */
export function tracePath(level: Level, feel: Feel, res: SolveResult): number[][] {
  const spawn = findEntity(level, 'spawn');
  if (!spawn || !res.goalReachable) return [];
  const W = level.width;
  const lines: number[][] = [];
  const body = bodyAtTile(spawn.x, spawn.y);
  const input: Input = { x: 0, jump: false, down: false };
  for (const edge of res.pathEdges) {
    const pts: number[] = [];
    if (edge.from < 0) {
      Object.assign(body, bodyAtTile(spawn.x, spawn.y));
    } else {
      const tx = edge.from % W;
      const ty = Math.floor(edge.from / W);
      resetBody(body, tx + 0.5 - PW / 2, ty - PH);
      body.onGround = true;
      body.onOneWay = getTile(level, tx, ty) === ONEWAY;
      body.coyote = feel.coyoteTime;
    }
    pts.push(body.x + PW / 2, body.y + PH / 2);
    const p = edge.program >= 0 ? PROGRAMS[edge.program] : null;
    const tx = edge.from >= 0 ? edge.from % W : 0;
    for (let f = 0; f < edge.frames; f++) {
      if (!p) { input.x = 0; input.jump = false; input.down = false; }
      else if (p.step) { input.x = Math.floor(body.x + PW / 2) === tx ? p.dir0 : 0; input.jump = false; input.down = false; }
      else if (p.drop) { input.x = f < 2 ? 0 : p.dir1; input.jump = false; input.down = f < 2; }
      else if (f < p.run) { input.x = p.dir0; input.jump = false; input.down = false; }
      else { input.x = p.dir1; input.jump = p.jump > 0 && f - p.run < p.jump; input.down = false; }
      stepBody(body, input, feel, level);
      pts.push(body.x + PW / 2, body.y + PH / 2);
    }
    lines.push(pts);
  }
  return lines;
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}
