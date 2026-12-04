import { describe, expect, it } from 'vitest';
import { OneEuroFilter } from './one-euro';

const variance = (values: number[]) => {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
};

// A small deterministic noise source, so the test never flakes.
function noise(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296 - 0.5;
  };
}

describe('OneEuroFilter', () => {
  it('returns the first sample unchanged', () => {
    expect(new OneEuroFilter().filter(0.42, 0)).toBe(0.42);
  });

  it('steadies a still but noisy signal', () => {
    const filter = new OneEuroFilter();
    const random = noise(7);
    const raw: number[] = [];
    const smooth: number[] = [];
    for (let i = 0; i < 120; i++) {
      const sample = 0.5 + random() * 0.02;
      raw.push(sample);
      smooth.push(filter.filter(sample, i * 100));
    }
    expect(variance(smooth.slice(20))).toBeLessThan(variance(raw.slice(20)) * 0.35);
  });

  it('follows a steady movement without falling far behind', () => {
    const filter = new OneEuroFilter();
    let out = 0;
    let sample = 0;
    for (let i = 0; i < 40; i++) {
      sample = 0.1 + i * 0.02; // 0.2 of the frame per second at 10 Hz
      out = filter.filter(sample, i * 100);
    }
    expect(sample - out).toBeGreaterThanOrEqual(0);
    expect(sample - out).toBeLessThan(0.03);
  });

  it('settles on a constant input', () => {
    const filter = new OneEuroFilter();
    filter.filter(0, 0);
    let out = 0;
    for (let i = 1; i < 60; i++) out = filter.filter(1, i * 33);
    expect(out).toBeCloseTo(1, 2);
  });
});
