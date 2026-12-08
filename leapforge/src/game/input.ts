/** Keyboard (by physical key, so WASD is ZQSD on AZERTY), gamepad and touch input merged into one Input. */
import type { Input } from '../core/physics.ts';

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const JUMP = new Set(['Space', 'ArrowUp', 'KeyW', 'KeyZ', 'KeyK', 'KeyJ']);
export const GAME_KEYS = new Set([...LEFT, ...RIGHT, ...DOWN, ...JUMP]);

export class Controls {
  private keys = new Set<string>();
  touch = { left: false, right: false, jump: false, down: false };
  private attached = false;

  /** `active` decides whether game keys are captured (and kept away from page controls). */
  attach(active: () => boolean): void {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener('keydown', (e) => {
      if (!active() || isTyping(e.target)) return;
      if (GAME_KEYS.has(e.code)) {
        e.preventDefault();
        e.stopPropagation();
        this.keys.add(e.code);
      }
    }, true);
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), true);
    window.addEventListener('blur', () => this.keys.clear());
  }

  clear(): void {
    this.keys.clear();
    this.touch = { left: false, right: false, jump: false, down: false };
  }

  read(): Input {
    let x = 0;
    let jump = false;
    let down = false;
    for (const k of this.keys) {
      if (LEFT.has(k)) x -= 1;
      if (RIGHT.has(k)) x += 1;
      if (DOWN.has(k)) down = true;
      if (JUMP.has(k)) jump = true;
    }
    if (this.touch.left) x -= 1;
    if (this.touch.right) x += 1;
    jump ||= this.touch.jump;
    down ||= this.touch.down;
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const ax = p.axes[0] ?? 0;
      if (ax < -0.4 || p.buttons[14]?.pressed) x -= 1;
      if (ax > 0.4 || p.buttons[15]?.pressed) x += 1;
      if ((p.axes[1] ?? 0) > 0.6 || p.buttons[13]?.pressed) down = true;
      if (p.buttons[0]?.pressed || p.buttons[1]?.pressed) jump = true;
    }
    return { x: Math.max(-1, Math.min(1, x)), jump, down };
  }
}

export function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  if (el.tagName === 'INPUT') {
    const type = (el as HTMLInputElement).type;
    return type !== 'range' && type !== 'checkbox' && type !== 'button' && type !== 'radio';
  }
  return false;
}

/** On-screen buttons for touch screens. Returns the container to place over the game canvas. */
export function touchPad(controls: Controls): HTMLElement {
  const pad = document.createElement('div');
  pad.className = 'touchpad';
  const make = (label: string, key: keyof Controls['touch'], cls: string): void => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tp ${cls}`;
    b.setAttribute('aria-label', label);
    b.innerHTML = cls === 'tp-jump' ? '<span>Jump</span>' : `<svg viewBox="0 0 24 24" width="28" height="28"><path d="${cls === 'tp-left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const on = (e: Event): void => { e.preventDefault(); controls.touch[key] = true; };
    const off = (e: Event): void => { e.preventDefault(); controls.touch[key] = false; };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('pointerleave', off);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    pad.appendChild(b);
  };
  make('Left', 'left', 'tp-left');
  make('Right', 'right', 'tp-right');
  make('Jump', 'jump', 'tp-jump');
  return pad;
}
