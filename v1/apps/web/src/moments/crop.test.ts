import { describe, expect, it } from 'vitest';
import { cropRegion, cropSize, personInShot } from './crop';

describe('cropRegion', () => {
  it('adds a small margin around the object', () => {
    const region = cropRegion({ x: 0.4, y: 0.4, w: 0.2, h: 0.2 });
    expect(region.x).toBeCloseTo(0.384);
    expect(region.w).toBeCloseTo(0.232);
    expect(region.h).toBeCloseTo(0.232);
  });

  it('never leaves the frame', () => {
    const region = cropRegion({ x: 0, y: 0.9, w: 1, h: 0.1 });
    expect(region.x).toBe(0);
    expect(region.x + region.w).toBeLessThanOrEqual(1);
    expect(region.y + region.h).toBeLessThanOrEqual(1);
  });
});

describe('personInShot', () => {
  const region = { x: 0.4, y: 0.4, w: 0.2, h: 0.2 };
  it('is true when a person overlaps the picture at all', () => {
    expect(
      personInShot(region, [{ label: 'person', box: { x: 0.55, y: 0.5, w: 0.3, h: 0.4 } }]),
    ).toBe(true);
  });
  it('is false for a person elsewhere, and for other objects', () => {
    expect(
      personInShot(region, [{ label: 'person', box: { x: 0.7, y: 0.4, w: 0.2, h: 0.5 } }]),
    ).toBe(false);
    expect(
      personInShot(region, [{ label: 'cat', box: { x: 0.45, y: 0.45, w: 0.1, h: 0.1 } }]),
    ).toBe(false);
  });
});

describe('cropSize', () => {
  it('caps the longer side at 256 px and keeps the shape', () => {
    expect(cropSize({ x: 0, y: 0, w: 0.5, h: 0.25 }, { w: 1920, h: 1080 })).toEqual({
      w: 256,
      h: 72,
    });
  });
  it('never enlarges a small object', () => {
    expect(cropSize({ x: 0, y: 0, w: 0.1, h: 0.1 }, { w: 640, h: 480 })).toEqual({ w: 64, h: 48 });
  });
});
