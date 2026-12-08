/** Tiny DOM helpers and reusable controls. */
import type { ParamSpec } from '../core/params.ts';
import { formatValue, fromUnit, roundTo, toUnit } from '../core/params.ts';

type Child = Node | string | number | null | undefined | false;

export interface Props {
  class?: string;
  text?: string;
  html?: string;
  title?: string;
  id?: string;
  attrs?: Record<string, string>;
  on?: Partial<Record<keyof HTMLElementEventMap, (e: Event) => void>>;
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props.class) el.className = props.class;
  if (props.id) el.id = props.id;
  if (props.title) el.title = props.title;
  if (props.text !== undefined) el.textContent = props.text;
  if (props.html !== undefined) el.innerHTML = props.html;
  if (props.attrs) for (const [k, v] of Object.entries(props.attrs)) el.setAttribute(k, v);
  if (props.on) for (const [k, fn] of Object.entries(props.on)) el.addEventListener(k, fn as EventListener);
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'number' ? String(c) : c);
  }
  return el;
}

export function button(label: string, onClick: () => void, cls = 'btn', title?: string): HTMLButtonElement {
  return h('button', { class: cls, text: label, title, attrs: { type: 'button' }, on: { click: () => onClick() } });
}

let uid = 0;

/**
 * Slider + number box for one parameter. `set(value, final)` fires live while dragging
 * (final = false) and once more when the gesture ends (final = true).
 */
export function paramControl(spec: ParamSpec, get: () => number, set: (v: number, final: boolean) => void): { el: HTMLElement; update: () => void } {
  const id = `p${++uid}-${spec.key}`;
  const range = h('input', { id, attrs: { type: 'range', min: '0', max: '1000', step: '1', 'aria-label': spec.label } });
  const num = h('input', { class: 'num', attrs: { type: 'number', step: String(spec.step), min: String(spec.min), max: String(spec.max), 'aria-label': `${spec.label} value` } });
  const unit = h('span', { class: 'unit', text: spec.unit ?? '' });
  const label = h('label', { text: spec.label, attrs: { for: id } });
  if (spec.help) label.title = spec.help;
  const el = h('div', { class: 'param' }, h('div', { class: 'param-head' }, label, h('span', { class: 'param-val' }, num, unit)), range);
  if (spec.help) el.append(h('p', { class: 'help', text: spec.help }));
  const update = (): void => {
    const v = get();
    range.value = String(Math.round(toUnit(spec, v) * 1000));
    if (document.activeElement !== num) num.value = String(v);
    el.title = formatValue(spec, v);
  };
  range.addEventListener('input', () => { set(fromUnit(spec, Number(range.value) / 1000), false); update(); });
  range.addEventListener('change', () => set(get(), true));
  num.addEventListener('change', () => {
    const n = Number(num.value);
    if (Number.isFinite(n)) set(roundTo(Math.max(spec.min, Math.min(spec.max, n)), spec.step), true);
    update();
  });
  update();
  return { el, update };
}

export function toggle(label: string, get: () => boolean, set: (v: boolean) => void): { el: HTMLElement; update: () => void } {
  const id = `t${++uid}`;
  const input = h('input', { id, attrs: { type: 'checkbox' } });
  input.addEventListener('change', () => set(input.checked));
  const el = h('label', { class: 'check', attrs: { for: id } }, input, h('span', { text: label }));
  const update = (): void => { input.checked = get(); };
  update();
  return { el, update };
}

/** Copies text, falling back to selecting a textarea when the clipboard is refused. */
export async function copyText(text: string, fallback?: HTMLTextAreaElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (fallback) {
      fallback.value = text;
      fallback.focus();
      fallback.select();
      try { return document.execCommand('copy'); } catch { return false; }
    }
    return false;
  }
}

/** Offers a file download. Some embedded viewers block downloads, so callers also offer Copy. */
export function download(name: string, data: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = h('a', { attrs: { href: url, download: name } });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

let toastTimer = 0;
export function toast(msg: string, kind: 'ok' | 'bad' | 'info' = 'info'): void {
  let t = document.getElementById('toast');
  if (!t) {
    t = h('div', { id: 'toast', attrs: { role: 'status', 'aria-live': 'polite' } });
    document.body.append(t);
  }
  t.textContent = msg;
  t.className = `show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t!.classList.remove('show'), 2600);
}

export function fileSlug(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'leapforge';
}
