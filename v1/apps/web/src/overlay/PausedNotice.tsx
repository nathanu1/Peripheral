import { motion } from 'motion/react';
import { useRevealPreset } from '../design/useMotionPreset';

export function PausedNotice({ onResume }: { onResume: () => void }) {
  const preset = useRevealPreset();
  return (
    <div className="absolute inset-0 z-20 grid place-items-center p-4">
      <motion.div
        data-testid="paused-notice"
        initial={preset.initial}
        animate={preset.animate}
        transition={preset.transition}
        className="bg-plate rounded-card flex max-w-80 flex-col items-center gap-3 p-4 text-center"
      >
        <p className="text-card" role="status">
          Paused. The camera is off and nothing is being processed.
        </p>
        <button
          type="button"
          onClick={onResume}
          className="touch text-label bg-fill rounded-control px-5"
        >
          Resume
        </button>
      </motion.div>
    </div>
  );
}
