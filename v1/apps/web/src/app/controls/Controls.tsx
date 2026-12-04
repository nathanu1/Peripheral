import { Settings } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from '../../design/primitives/Link';
import { fade } from '../../design/motion';
import { ModeSwitch, type ModeSwitchProps } from './ModeSwitch';

/** The floating controls: the mode switch at bottom center and settings at bottom right. */
export function Controls({ visible, onChoose }: { visible: boolean } & ModeSwitchProps) {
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
      <span />
      <ModeSwitch onChoose={onChoose} />
      <Link
        href="/settings"
        aria-label="Settings"
        className="glass touch grid place-items-center justify-self-end rounded-full"
      >
        <Settings aria-hidden className="size-5" strokeWidth={1.5} />
      </Link>
    </motion.div>
  );
}
