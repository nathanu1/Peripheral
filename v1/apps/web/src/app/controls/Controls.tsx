import { Bookmark, Glasses, Settings } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from '../../design/primitives/Link';
import { fade } from '../../design/motion';
import { ModeSwitch, type ModeSwitchProps } from './ModeSwitch';

/**
 * The floating controls: glasses view at bottom left, the mode switch in the centre, and
 * Moments and settings at bottom right.
 */
export function Controls({
  visible,
  onChoose,
  glasses,
  onGlasses,
}: {
  visible: boolean;
  /** Glasses view is on. */
  glasses: boolean;
  onGlasses: (next: boolean) => void;
} & ModeSwitchProps) {
  return (
    <motion.div
      data-controls
      data-no-glance
      data-visible={visible}
      initial={false}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={fade.transition}
      // Hidden controls ignore touches, so the first tap on a quiet screen only brings them back.
      className={`absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1rem)] z-30 grid grid-cols-[1fr_auto_1fr] items-center px-4 ${
        visible ? '' : 'pointer-events-none'
      }`}
    >
      <button
        type="button"
        aria-label="Glasses view"
        aria-pressed={glasses}
        onClick={() => onGlasses(!glasses)}
        className={`touch grid place-items-center justify-self-start rounded-full ${glasses ? 'bg-ink text-scrim' : 'glass'}`}
      >
        <Glasses aria-hidden className="size-5" strokeWidth={1.5} />
      </button>
      <ModeSwitch onChoose={onChoose} />
      <div className="flex gap-2 justify-self-end">
        <Link
          href="/moments"
          aria-label="Moments"
          className="glass touch grid place-items-center rounded-full"
        >
          <Bookmark aria-hidden className="size-5" strokeWidth={1.5} />
        </Link>
        <Link
          href="/settings"
          aria-label="Settings"
          className="glass touch grid place-items-center rounded-full"
        >
          <Settings aria-hidden className="size-5" strokeWidth={1.5} />
        </Link>
      </div>
    </motion.div>
  );
}
