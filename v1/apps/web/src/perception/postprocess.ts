import { iou, type Detection } from '../tracking/types';
import { COCO_LABELS } from './coco';

/**
 * Turns the raw model output into detections.
 * Both detectors emit `logits` [1, queries, classes] and `pred_boxes` [1, queries, 4]
 * as center-x, center-y, width, height in 0 to 1 of the input image.
 */
export function decode(
  logits: ArrayLike<number>,
  boxes: ArrayLike<number>,
  classes: number,
  threshold: number,
): Detection[] {
  const queries = Math.floor(logits.length / classes);
  // sigmoid(x) >= threshold  <=>  x >= logit(threshold); compare logits and skip most sigmoids.
  const cut = Math.log(threshold / (1 - threshold));
  const out: Detection[] = [];
  for (let q = 0; q < queries; q++) {
    let best = -Infinity;
    let classId = 0;
    const base = q * classes;
    for (let c = 0; c < classes; c++) {
      const value = logits[base + c]!;
      if (value > best) {
        best = value;
        classId = c;
      }
    }
    if (best < cut) continue;
    const cx = boxes[q * 4]!;
    const cy = boxes[q * 4 + 1]!;
    const w = boxes[q * 4 + 2]!;
    const h = boxes[q * 4 + 3]!;
    const x = Math.max(0, cx - w / 2);
    const y = Math.max(0, cy - h / 2);
    out.push({
      box: { x, y, w: Math.min(1, cx + w / 2) - x, h: Math.min(1, cy + h / 2) - y },
      classId,
      label: COCO_LABELS[classId] ?? 'object',
      score: 1 / (1 + Math.exp(-best)),
    });
  }
  return out;
}

/** Keeps the strongest of any boxes that overlap heavily, whatever their class. */
export function suppress(detections: Detection[], overlap = 0.6, limit = 20): Detection[] {
  const sorted = [...detections].sort((a, b) => b.score - a.score);
  const kept: Detection[] = [];
  for (const candidate of sorted) {
    if (kept.every((k) => iou(k.box, candidate.box) < overlap)) kept.push(candidate);
    if (kept.length >= limit) break;
  }
  return kept;
}
