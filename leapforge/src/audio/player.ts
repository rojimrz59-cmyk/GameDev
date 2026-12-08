/** Plays synthesised sounds through Web Audio, caching rendered buffers by their parameters. */
import type { SfxParams } from './sfx.ts';
import { SAMPLE_RATE, renderSfx } from './sfx.ts';

export class SfxPlayer {
  private ctx: AudioContext | null = null;
  private cache = new Map<string, AudioBuffer>();
  muted = false;
  master = 0.8;

  /** Must first run inside a user gesture (click or key) for browsers to allow sound. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    } catch {
      this.ctx = null;
    }
  }

  play(p: SfxParams): void {
    if (this.muted) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const key = JSON.stringify(p);
    let buf = this.cache.get(key);
    if (!buf) {
      const samples = renderSfx(p, SAMPLE_RATE);
      buf = ctx.createBuffer(1, samples.length, SAMPLE_RATE);
      buf.getChannelData(0).set(samples);
      if (this.cache.size > 80) this.cache.clear();
      this.cache.set(key, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = this.master;
    src.connect(gain).connect(ctx.destination);
    src.start();
  }
}
