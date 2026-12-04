import { Bookmark, Check } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { dismiss } from '../design/motion';
import { useRevealPreset } from '../design/useMotionPreset';
import { policy } from '../store/policy';
import { rememberTrack } from '../store/moments';
import type { Moment } from './types';

/** Phone view: while a Glance label is up, one button saves that object as a Moment. */
export function RememberChip({ trackId }: { trackId: number }) {
  const preset = useRevealPreset();
  const [saved, setSaved] = useState<Moment | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setSaved(null), [trackId]);

  const save = () => {
    if (busy || saved) return;
    setBusy(true);
    policy.send({ type: 'INTERACT' }); // keep the label up while this happens
    void rememberTrack(trackId)
      .then(setSaved)
      .finally(() => setBusy(false));
  };

  return (
    <motion.div
      data-no-glance
      initial={preset.initial}
      animate={preset.animate}
      exit={dismiss.exit}
      transition={preset.transition}
      className="absolute bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] left-1/2 z-30 -translate-x-1/2"
    >
      <button
        type="button"
        onClick={save}
        disabled={busy}
        aria-live="polite"
        data-testid="remember"
        className="bg-plate text-label rounded-control flex h-(--size-touch) items-center gap-2 px-4 whitespace-nowrap"
      >
        {saved ? (
          <Check aria-hidden className="size-5" strokeWidth={1.5} />
        ) : (
          <Bookmark aria-hidden className="size-5" strokeWidth={1.5} />
        )}
        {saved ? `Saved${saved.place ? ` · ${saved.place}` : ''}` : 'Remember this'}
      </button>
    </motion.div>
  );
}
