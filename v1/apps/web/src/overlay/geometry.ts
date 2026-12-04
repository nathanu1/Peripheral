import type { Box } from '../tracking/types';

/** A rectangle in CSS pixels, relative to the overlay's top-left corner. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Size {
  w: number;
  h: number;
}

/**
 * Maps a normalized frame box to overlay pixels, for a picture drawn with `object-fit: cover`.
 * The overlay is whatever container it is given: a phone screen or a glasses field of view.
 */
export function boxToRect(box: Box, frame: Size, view: Size): Rect {
  const scale = Math.max(view.w / frame.w, view.h / frame.h);
  const drawnW = frame.w * scale;
  const drawnH = frame.h * scale;
  const left = (view.w - drawnW) / 2;
  const top = (view.h - drawnH) / 2;
  return {
    x: left + box.x * drawnW,
    y: top + box.y * drawnH,
    w: box.w * drawnW,
    h: box.h * drawnH,
  };
}

export function intersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

export function contains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

export function inflate(rect: Rect, by: number): Rect {
  return { x: rect.x - by, y: rect.y - by, w: rect.w + by * 2, h: rect.h + by * 2 };
}

export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max));

export interface Candidate {
  id: number;
  label: string;
  rect: Rect;
}

/**
 * The object under a point: the smallest box that contains it, with a little slop for
 * fingers. Returns null when nothing is there.
 */
export function hitTest(
  point: { x: number; y: number },
  candidates: readonly Candidate[],
  slop = 12,
): Candidate | null {
  let best: Candidate | null = null;
  for (const candidate of candidates) {
    const r = inflate(candidate.rect, slop);
    if (point.x < r.x || point.y < r.y || point.x > r.x + r.w || point.y > r.y + r.h) continue;
    if (!best || candidate.rect.w * candidate.rect.h < best.rect.w * best.rect.h) best = candidate;
  }
  return best;
}
