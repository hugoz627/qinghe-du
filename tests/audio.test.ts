import { describe, it, expect } from 'vitest';
import { renderBgm, renderSfx, toWav, SAMPLE_RATE } from '../src/audio/synth';

describe('程序合成音频', () => {
  it('音效非空、无 NaN、峰值在范围内', () => {
    for (const id of ['tap', 'coin', 'harvest', 'plant', 'water', 'build', 'event', 'good', 'bad', 'festival', 'level', 'page'] as const) {
      const b = renderSfx(id);
      expect(b.length).toBeGreaterThan(100);
      let peak = 0;
      for (const v of b) { expect(Number.isFinite(v)).toBe(true); peak = Math.max(peak, Math.abs(v)); }
      expect(peak).toBeGreaterThan(0.1);
      expect(peak).toBeLessThanOrEqual(1);
    }
  });
  it('背景乐可循环：首尾样本接近', () => {
    const b = renderBgm('festival');
    expect(b.length / SAMPLE_RATE).toBeGreaterThan(10);
    expect(Math.abs(b[0] - b[b.length - 1])).toBeLessThan(0.5);
  });
  it('WAV 头正确', () => {
    const w = toWav(renderSfx('tap'));
    expect(String.fromCharCode(...w.slice(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...w.slice(8, 12))).toBe('WAVE');
  });
});
