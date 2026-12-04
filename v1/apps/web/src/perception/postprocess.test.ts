import { describe, expect, it } from 'vitest';
import { decode, suppress } from './postprocess';

const CLASSES = 80;
function output(rows: { classId: number; logit: number; box: [number, number, number, number] }[]) {
  const logits = new Float32Array(rows.length * CLASSES).fill(-10);
  const boxes = new Float32Array(rows.length * 4);
  rows.forEach((row, q) => {
    logits[q * CLASSES + row.classId] = row.logit;
    boxes.set(row.box, q * 4);
  });
  return { logits, boxes };
}

describe('decode', () => {
  it('keeps queries at or above the threshold and names their class', () => {
    const { logits, boxes } = output([
      { classId: 41, logit: 2, box: [0.5, 0.5, 0.2, 0.4] }, // cup, 0.88
      { classId: 39, logit: -2, box: [0.2, 0.2, 0.1, 0.1] }, // bottle, 0.12
    ]);
    const detections = decode(logits, boxes, CLASSES, 0.35);
    expect(detections).toHaveLength(1);
    expect(detections[0]!.label).toBe('cup');
    expect(detections[0]!.score).toBeCloseTo(0.881, 2);
    expect(detections[0]!.box.x).toBeCloseTo(0.4);
    expect(detections[0]!.box.y).toBeCloseTo(0.3);
    expect(detections[0]!.box.w).toBeCloseTo(0.2);
    expect(detections[0]!.box.h).toBeCloseTo(0.4);
  });

  it('clips boxes to the frame', () => {
    const { logits, boxes } = output([{ classId: 0, logit: 3, box: [0.95, 0.05, 0.3, 0.3] }]);
    const { box } = decode(logits, boxes, CLASSES, 0.35)[0]!;
    expect(box.x + box.w).toBeLessThanOrEqual(1);
    expect(box.y).toBe(0);
  });
});

describe('suppress', () => {
  it('drops the weaker of two boxes on the same object and keeps separate objects', () => {
    const { logits, boxes } = output([
      { classId: 16, logit: 0.2, box: [0.5, 0.5, 0.4, 0.4] },
      { classId: 16, logit: 1.5, box: [0.51, 0.5, 0.4, 0.4] },
      { classId: 2, logit: 1, box: [0.1, 0.1, 0.1, 0.1] },
    ]);
    const kept = suppress(decode(logits, boxes, CLASSES, 0.35));
    expect(kept.map((d) => d.label)).toEqual(['dog', 'car']);
    expect(kept[0]!.score).toBeCloseTo(0.818, 2);
  });
});
