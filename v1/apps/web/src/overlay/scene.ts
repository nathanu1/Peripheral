/**
 * Per-frame overlay state that lives outside React: where each tracked object is on screen
 * right now, and the DOM nodes the frame loop positions. One requestAnimationFrame loop
 * (in Overlay.tsx) reads and writes all of it.
 */
import type { Rect } from './geometry';
import { LabelPlacer } from './layout';

export interface LabelHandle {
  el: HTMLElement;
  placer: LabelPlacer;
  /** Last drawn position, and the leftover offset of a move that is still settling. */
  last: { x: number; y: number } | null;
  residual: { x: number; y: number; since: number } | null;
}

export const scene = {
  /** Smoothed on-screen rectangle of every confirmed track. */
  rects: new Map<number, Rect>(),
  labels: new Map<number, LabelHandle>(),
  leaders: new Map<number, SVGGElement>(),
  outlines: new Map<number, HTMLElement>(),
  /** Animated by GSAP; read by the shader each frame. */
  dim: { amount: 0, sweep: 0 },
};

export function registerLabel(id: number, el: HTMLElement | null) {
  if (!el) scene.labels.delete(id);
  else if (scene.labels.get(id)?.el !== el) {
    scene.labels.set(id, { el, placer: new LabelPlacer(), last: null, residual: null });
  }
}

export function registerLeader(id: number, el: SVGGElement | null) {
  if (el) scene.leaders.set(id, el);
  else scene.leaders.delete(id);
}

export function registerOutline(id: number, el: HTMLElement | null) {
  if (el) scene.outlines.set(id, el);
  else scene.outlines.delete(id);
}
