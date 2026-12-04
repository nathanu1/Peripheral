import { useReducedMotion } from 'motion/react';
import { reduced, reveal } from './motion';

/** The reveal preset, or a 150 ms cross-fade when the user asks for reduced motion. */
export function useRevealPreset() {
  return useReducedMotion() ? reduced : reveal;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
