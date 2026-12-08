/** Application state, change notifications, undo history and background solving. */
import type { Level } from '../core/level.ts';
import { cloneLevel } from '../core/level.ts';
import type { Project, SoundEvent } from '../core/project.ts';
import type { SolveResult, Solver } from '../core/solver.ts';
import { createSolver, tracePath } from '../core/solver.ts';

export type Tool = 'solid' | 'oneway' | 'spike' | 'coin' | 'enemy' | 'spawn' | 'goal' | 'erase';
export type Tab = 'level' | 'feel' | 'sound' | 'share';
export type Topic = 'level' | 'feel' | 'sounds' | 'solve' | 'mode' | 'tool' | 'project' | 'history' | 'overlay';

export class Store {
  project: Project;
  tool: Tool = 'solid';
  mode: 'edit' | 'play' = 'edit';
  tab: Tab = 'level';
  sound: SoundEvent = 'jump';
  overlay = { route: true, unreachable: true, grid: true };
  solve: SolveResult | null = null;
  trace: number[][] = [];
  solving = false;
  solveProgress = 0;
  private listeners = new Map<Topic, Set<() => void>>();
  private undoStack: Level[] = [];
  private redoStack: Level[] = [];
  private solver: Solver | null = null;
  private solveTimer = 0;
  private solveRaf = 0;

  constructor(project: Project) {
    this.project = project;
  }

  on(topic: Topic, fn: () => void): void {
    if (!this.listeners.has(topic)) this.listeners.set(topic, new Set());
    this.listeners.get(topic)!.add(fn);
  }

  emit(...topics: Topic[]): void {
    for (const t of topics) this.listeners.get(t)?.forEach((fn) => fn());
  }

  /** Records the level as it was before a change (default: now) so the change can be undone. */
  checkpoint(before?: Level): void {
    this.undoStack.push(before ?? cloneLevel(this.project.level));
    if (this.undoStack.length > 200) this.undoStack.shift();
    this.redoStack.length = 0;
    this.emit('history');
  }

  get canUndo(): boolean { return this.undoStack.length > 0; }
  get canRedo(): boolean { return this.redoStack.length > 0; }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(cloneLevel(this.project.level));
    this.project.level = prev;
    this.levelChanged();
    this.emit('history');
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(cloneLevel(this.project.level));
    this.project.level = next;
    this.levelChanged();
    this.emit('history');
  }

  levelChanged(): void {
    this.emit('level');
    this.scheduleSolve();
  }

  feelChanged(): void {
    this.emit('feel');
    this.scheduleSolve();
  }

  replaceProject(p: Project): void {
    this.project = p;
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.emit('project', 'level', 'feel', 'sounds', 'history');
    this.scheduleSolve(0);
  }

  /** Re-runs the solver in time slices so editing stays smooth on big levels. */
  scheduleSolve(delay = 220): void {
    clearTimeout(this.solveTimer);
    cancelAnimationFrame(this.solveRaf);
    this.solving = true;
    this.solveProgress = 0;
    this.emit('solve');
    this.solveTimer = window.setTimeout(() => {
      const level = cloneLevel(this.project.level);
      const feel = { ...this.project.feel };
      this.solver = createSolver(level, feel);
      const slice = (): void => {
        const s = this.solver;
        if (!s) return;
        if (s.advance(10)) {
          this.solve = s.result();
          this.trace = this.solve.goalReachable ? tracePath(level, feel, this.solve) : [];
          this.solving = false;
          this.solver = null;
          this.emit('solve');
          return;
        }
        this.solveProgress = s.progress();
        this.emit('solve');
        this.solveRaf = requestAnimationFrame(slice);
      };
      slice();
    }, delay);
  }
}
