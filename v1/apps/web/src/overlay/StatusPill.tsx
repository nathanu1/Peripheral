import { AnimatePresence, motion } from 'motion/react';
import { fade } from '../design/motion';
import { useRecognition } from '../store/recognition';

/** Shown only while recognition is downloading, the one time it has to. Then it goes away. */
export function StatusPill() {
  const phase = useRecognition((s) => s.phase);
  const progress = useRecognition((s) => s.progress);
  return (
    <AnimatePresence>
      {phase === 'loading' && (
        <motion.p
          role="status"
          data-testid="status-pill"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={fade.transition}
          className="bg-plate rounded-plate text-fact pointer-events-none absolute top-[calc(max(env(safe-area-inset-top),0.25rem)+3rem)] left-1/2 z-20 -translate-x-1/2 px-3 py-1 whitespace-nowrap tabular-nums"
        >
          {progress < 1 ? `Getting ready… ${Math.round(progress * 100)}%` : 'Getting ready…'}
        </motion.p>
      )}
    </AnimatePresence>
  );
}
