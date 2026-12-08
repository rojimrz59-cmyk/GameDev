/** Seeded, deterministic pseudo-random numbers (mulberry32). Same seed, same sequence, on every machine. */
export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uniform float in [lo, hi). */
export const range = (r: Rng, lo: number, hi: number): number => lo + (hi - lo) * r();

/** Uniform integer in [lo, hi], both inclusive. */
export const int = (r: Rng, lo: number, hi: number): number => lo + Math.floor((hi - lo + 1) * r());

export const pick = <T>(r: Rng, items: readonly T[]): T => items[Math.floor(r() * items.length)];

export const chance = (r: Rng, p: number): boolean => r() < p;

/** Picks a key with probability proportional to its weight. Zero or negative weights are never picked. */
export function weighted<K extends string>(r: Rng, weights: Record<K, number>): K {
  const entries = Object.entries(weights) as [K, number][];
  let total = 0;
  for (const [, w] of entries) total += Math.max(0, w);
  let roll = r() * total;
  for (const [k, w] of entries) {
    roll -= Math.max(0, w);
    if (roll < 0) return k;
  }
  return entries[entries.length - 1][0];
}

/** Cheap integer hash of two coordinates, used for stable per-tile visual variation. */
export function hash2(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
