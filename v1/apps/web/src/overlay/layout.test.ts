import { describe, expect, it } from 'vitest';
import { boxToRect, hitTest, intersects, type Rect } from './geometry';
import { HYSTERESIS_MS, LabelPlacer, placeLabel, type PlaceInput } from './layout';

const BOUNDS: Rect = { x: 0, y: 0, w: 400, h: 800 };
const SIZE = { w: 80, h: 40 };
const base = (over: Partial<PlaceInput> = {}): PlaceInput => ({
  object: { x: 100, y: 300, w: 100, h: 100 },
  size: SIZE,
  obstacles: [],
  bounds: BOUNDS,
  gap: 24,
  ...over,
});
const distance = (a: Rect, b: Rect) =>
  Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w), a.y - (b.y + b.h), b.y - (a.y + a.h));

describe('boxToRect', () => {
  it('maps a centered box through object-fit: cover', () => {
    // A 4:3 frame in a tall view is scaled to the view height and cropped at the sides.
    const rect = boxToRect(
      { x: 0.25, y: 0.25, w: 0.5, h: 0.5 },
      { w: 640, h: 480 },
      { w: 300, h: 600 },
    );
    expect(rect.y).toBeCloseTo(150);
    expect(rect.h).toBeCloseTo(300);
    expect(rect.w).toBeCloseTo(400);
    expect(rect.x + rect.w / 2).toBeCloseTo(150);
  });
});

describe('hitTest', () => {
  const candidates = [
    { id: 1, label: 'table', rect: { x: 0, y: 0, w: 300, h: 300 } },
    { id: 2, label: 'cup', rect: { x: 100, y: 100, w: 50, h: 50 } },
  ];
  it('picks the smallest object under the point', () => {
    expect(hitTest({ x: 120, y: 120 }, candidates)?.id).toBe(2);
    expect(hitTest({ x: 20, y: 20 }, candidates)?.id).toBe(1);
  });
  it('allows a little slop, and returns null in empty space', () => {
    expect(hitTest({ x: 155, y: 120 }, candidates)?.id).toBe(2);
    expect(hitTest({ x: 380, y: 380 }, candidates)).toBeNull();
  });
});

describe('rule 5: labels sit beside the object, at least 24 px clear, joined by a leader', () => {
  it('prefers the right side, 24 px from the edge', () => {
    const p = placeLabel(base());
    expect(p.side).toBe('right');
    expect(p.clean).toBe(true);
    expect(distance(p.rect, base().object)).toBeCloseTo(24);
    expect(intersects(p.rect, base().object)).toBe(false);
    // The leader runs from the object's edge to the label's edge.
    expect(p.anchor.x).toBe(200);
    expect(p.attach.x).toBe(p.rect.x);
  });

  it('uses the per-display offset it is given', () => {
    const p = placeLabel(base({ gap: 60 }));
    expect(distance(p.rect, base().object)).toBeCloseTo(60);
  });
});

describe('rule 4: labels never cover another object', () => {
  it('moves to another side when the first is taken', () => {
    const other = { x: 210, y: 280, w: 150, h: 140 };
    const p = placeLabel(base({ obstacles: [other] }));
    expect(p.side).toBe('below'); // the left side would leave the view
    expect(intersects(p.rect, other)).toBe(false);
  });

  it('stays inside the view at a screen edge', () => {
    const p = placeLabel(base({ object: { x: 300, y: 300, w: 90, h: 100 } }));
    expect(p.side).toBe('left');
    expect(p.rect.x).toBeGreaterThanOrEqual(0);
  });

  it('goes outside on a longer leader when there is no room beside the object', () => {
    const object = { x: 150, y: 350, w: 100, h: 100 };
    const ring = [
      { x: 255, y: 330, w: 60, h: 140 },
      { x: 85, y: 330, w: 60, h: 140 },
      { x: 130, y: 455, w: 140, h: 50 },
      { x: 130, y: 295, w: 140, h: 50 },
    ];
    const p = placeLabel(base({ object, obstacles: ring }));
    expect(p.clean).toBe(true);
    expect(p.reach).toBeGreaterThan(1);
    for (const o of ring) expect(intersects(p.rect, o)).toBe(false);
    expect(distance(p.rect, object)).toBeGreaterThan(24);
  });

  it('falls back to the least bad spot, still in view, when the scene is full', () => {
    const p = placeLabel(base({ object: { x: 0, y: 0, w: 400, h: 800 } }));
    expect(p.clean).toBe(false);
    expect(p.rect.x).toBeGreaterThanOrEqual(0);
    expect(p.rect.x + p.rect.w).toBeLessThanOrEqual(400);
    expect(p.rect.y + p.rect.h).toBeLessThanOrEqual(800);
  });
});

describe('rule 3: a label is laid out once, then moved only if a better position holds for 500 ms', () => {
  it('keeps its side while that side still works, even if another becomes free', () => {
    const placer = new LabelPlacer();
    const blocked = { x: 210, y: 280, w: 150, h: 140 };
    expect(placer.update(base({ obstacles: [blocked] }), 0).placement.side).toBe('below');
    // The right side frees up; the label must not hop back.
    for (let t = 16; t < 3000; t += 16) {
      const { placement, moved } = placer.update(base(), t);
      expect(placement.side).toBe('below');
      expect(moved).toBe(false);
    }
  });

  it('moves only after the better position has held for 500 ms', () => {
    const placer = new LabelPlacer();
    expect(placer.update(base(), 0).placement.side).toBe('right');
    const intruder = { x: 210, y: 280, w: 150, h: 140 };
    let movedAt = -1;
    for (let t = 16; t <= 1000; t += 16) {
      const { placement, moved } = placer.update(base({ obstacles: [intruder] }), t);
      if (moved) movedAt = t;
      if (movedAt < 0) expect(placement.side).toBe('right');
    }
    expect(movedAt).toBeGreaterThanOrEqual(16 + HYSTERESIS_MS);
    expect(movedAt).toBeLessThan(16 + HYSTERESIS_MS + 40);
  });

  it('does not move for an obstruction that passes in under 500 ms', () => {
    const placer = new LabelPlacer();
    placer.update(base(), 0);
    const intruder = { x: 210, y: 280, w: 150, h: 140 };
    for (let t = 16; t < 400; t += 16) placer.update(base({ obstacles: [intruder] }), t);
    for (let t = 400; t < 2000; t += 16) {
      const { placement, moved } = placer.update(base(), t);
      expect(moved).toBe(false);
      expect(placement.side).toBe('right');
    }
  });

  it('follows the object without changing side', () => {
    const placer = new LabelPlacer();
    placer.update(base(), 0);
    const moved = base({ object: { x: 140, y: 340, w: 100, h: 100 } });
    const { placement } = placer.update(moved, 16);
    expect(placement.side).toBe('right');
    expect(placement.rect.x).toBe(140 + 100 + 24);
  });
});
