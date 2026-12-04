import { motion } from 'motion/react';
import { ERROR_COPY } from '../camera/errors';
import { dismiss } from '../design/motion';
import { useRevealPreset } from '../design/useMotionPreset';
import type { MissReason } from '../policy/reveal-machine';
import { clamp } from './geometry';

const COPY: Record<MissReason, string> = {
  nothing: 'Nothing I recognize here.',
  notReady: 'Still getting ready. Try again in a moment.',
  failed: ERROR_COPY.modelFailed.message,
};

/** A deliberate press that found nothing gets a brief, honest answer near the finger. */
export function MissNote({
  reason,
  x,
  y,
  view,
}: {
  reason: MissReason;
  x: number;
  y: number;
  view: { w: number; h: number };
}) {
  const preset = useRevealPreset();
  const width = Math.min(272, view.w - 32);
  return (
    <div
      className="pointer-events-none absolute top-0 left-0 z-10"
      style={{
        width,
        transform: `translate3d(${clamp(x - width / 2, 16, view.w - width - 16)}px, ${clamp(y - 96, 64, view.h - 200)}px, 0)`,
      }}
    >
      <motion.p
        role="status"
        data-testid="miss-note"
        initial={preset.initial}
        animate={preset.animate}
        exit={dismiss.exit}
        transition={preset.transition}
        className="bg-plate rounded-plate text-fact mx-auto w-fit px-3 py-2 text-center"
      >
        {COPY[reason]}
      </motion.p>
    </div>
  );
}
