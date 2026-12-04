import { describe, expect, it } from 'vitest';
import { IouTracker } from './iou-tracker';
import { iou, type Detection } from './types';

const det = (x: number, y: number, label = 'cup', score = 0.9, w = 0.2, h = 0.2): Detection => ({
  box: { x, y, w, h },
  classId: 0,
  label,
  score,
});

describe('iou', () => {
  it('is 1 for the same box, 0 for boxes apart, and a third for a half overlap', () => {
    expect(iou({ x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1, h: 1 })).toBe(1);
    expect(iou({ x: 0, y: 0, w: 0.1, h: 0.1 }, { x: 0.5, y: 0.5, w: 0.1, h: 0.1 })).toBe(0);
    expect(iou({ x: 0, y: 0, w: 0.2, h: 0.2 }, { x: 0.1, y: 0, w: 0.2, h: 0.2 })).toBeCloseTo(
      1 / 3,
    );
  });
});

describe('IouTracker', () => {
  it('keeps one id for an object that drifts across the frame', () => {
    const tracker = new IouTracker();
    const ids = new Set<number>();
    for (let i = 0; i < 30; i++) {
      const tracks = tracker.update([det(0.1 + i * 0.015, 0.3)], i * 100);
      expect(tracks).toHaveLength(1);
      ids.add(tracks[0]!.id);
    }
    expect(ids.size).toBe(1);
  });

  it('confirms an object only after it is seen twice', () => {
    const tracker = new IouTracker();
    expect(tracker.update([det(0.1, 0.1)], 0)[0]!.confirmed).toBe(false);
    expect(tracker.update([det(0.1, 0.1)], 100)[0]!.confirmed).toBe(true);
  });

  it('gives two objects two ids and does not swap them', () => {
    const tracker = new IouTracker();
    let first = tracker.update([det(0.1, 0.1, 'cup'), det(0.6, 0.6, 'bottle')], 0);
    const cup = first.find((t) => t.label === 'cup')!.id;
    const bottle = first.find((t) => t.label === 'bottle')!.id;
    expect(cup).not.toBe(bottle);
    for (let i = 1; i < 10; i++) {
      // Detections arrive in the opposite order; ids must follow position, not order.
      first = tracker.update([det(0.6, 0.6, 'bottle'), det(0.1 + i * 0.005, 0.1, 'cup')], i * 100);
    }
    expect(first.find((t) => t.label === 'cup')!.id).toBe(cup);
    expect(first.find((t) => t.label === 'bottle')!.id).toBe(bottle);
  });

  it('keeps the id through a missed frame, then drops the object when it stays gone', () => {
    const tracker = new IouTracker();
    tracker.update([det(0.3, 0.3)], 0);
    const id = tracker.update([det(0.3, 0.3)], 100)[0]!.id;
    expect(tracker.update([], 200)).toHaveLength(1);
    expect(tracker.update([det(0.31, 0.3)], 300)[0]!.id).toBe(id);
    expect(tracker.update([], 2000)).toHaveLength(0);
    expect(tracker.update([det(0.3, 0.3)], 2100)[0]!.id).not.toBe(id);
  });

  it('holds identities longer when the detector is slow', () => {
    const tracker = new IouTracker();
    for (let i = 0; i < 4; i++) tracker.update([det(0.3, 0.3)], i * 600);
    // 1.5 s without the object is under three periods of a 600 ms detector.
    expect(tracker.update([], 1800 + 1500)).toHaveLength(1);
  });

  it('does not rename an object because of one odd frame', () => {
    const tracker = new IouTracker();
    for (let i = 0; i < 5; i++) tracker.update([det(0.3, 0.3, 'cup')], i * 100);
    const tracks = tracker.update([det(0.3, 0.3, 'bowl', 0.5)], 500);
    expect(tracks).toHaveLength(1);
    expect(tracks[0]!.label).toBe('cup');
  });

  it('smooths jitter: the filtered box moves less than the raw detections do', () => {
    const jitter = [0.004, -0.006, 0.005, -0.003, 0.006, -0.005, 0.002, -0.004];
    const spread = (smooth: boolean) => {
      const tracker = new IouTracker({ smooth });
      const xs: number[] = [];
      for (let i = 0; i < 80; i++) {
        const tracks = tracker.update([det(0.4 + jitter[i % jitter.length]!, 0.4)], i * 100);
        if (i >= 20) xs.push(tracks[0]!.box.x);
      }
      const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
      return xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length;
    };
    expect(spread(true)).toBeLessThan(spread(false) * 0.35);
  });
});
