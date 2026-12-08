/** Metadata for a tunable number: drives UI sliders, import clamping and mutation. */
export interface ParamSpec<K extends string = string> {
  key: K;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
  group?: string;
  help?: string;
  /** Slider moves along a logarithmic scale (frequencies, cutoffs). */
  log?: boolean;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function clampToSpec(v: unknown, spec: ParamSpec, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  return clamp(n, spec.min, spec.max);
}

/** Builds a fully valid object from untrusted input: every spec'd key present, finite and in range. */
export function sanitize<T extends object>(input: unknown, specs: readonly ParamSpec[], defaults: T): T {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const out = { ...defaults } as Record<string, unknown>;
  for (const s of specs) out[s.key] = clampToSpec(src[s.key], s, (defaults as Record<string, number>)[s.key]);
  return out as T;
}

/** Slider position (0..1) for a value, honouring log scales. */
export function toUnit(spec: ParamSpec, v: number): number {
  if (spec.log && spec.min > 0) return Math.log(v / spec.min) / Math.log(spec.max / spec.min);
  return (v - spec.min) / (spec.max - spec.min);
}

export function fromUnit(spec: ParamSpec, u: number): number {
  u = clamp(u, 0, 1);
  const raw = spec.log && spec.min > 0 ? spec.min * Math.pow(spec.max / spec.min, u) : spec.min + u * (spec.max - spec.min);
  return roundTo(raw, spec.step);
}

export function roundTo(v: number, step: number): number {
  if (step <= 0) return v;
  const r = Math.round(v / step) * step;
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return Number(r.toFixed(decimals));
}

export function formatValue(spec: ParamSpec, v: number): string {
  const decimals = Math.max(0, -Math.floor(Math.log10(spec.step) + 1e-9));
  return v.toFixed(decimals) + (spec.unit ? ` ${spec.unit}` : '');
}
