import { motion, useReducedMotion } from 'motion/react';
import { armed } from '../design/motion';

const SIZE = 72;
const RADIUS = 32;

/**
 * The armed ring: a progress ring that fills around the finger over 400 ms. It is drawn
 * wider than a fingertip so it stays visible. Linear, because it shows time passing.
 */
export function ArmedRing({ x, y }: { x: number; y: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.svg
      data-testid="armed-ring"
      aria-hidden
      width={SIZE}
      height={SIZE}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="pointer-events-none absolute top-0 left-0 z-10"
      style={{ x: x - SIZE / 2, y: y - SIZE / 2 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1 }}
    >
      <motion.circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={RADIUS}
        fill="none"
        className="stroke-relevant"
        strokeWidth={3}
        strokeLinecap="round"
        transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        initial={{ pathLength: reduce ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={armed.transition}
      />
    </motion.svg>
  );
}
