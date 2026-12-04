import {
  CameraOff,
  CloudOff,
  Lock,
  SunDim,
  TriangleAlert,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { ERROR_COPY, type ErrorKind } from '../camera/errors';
import { dismiss } from '../design/motion';
import { useRevealPreset } from '../design/useMotionPreset';

const GLYPH: Record<ErrorKind, LucideIcon> = {
  noCamera: CameraOff,
  denied: Lock,
  busy: TriangleAlert,
  tooDark: SunDim,
  modelFailed: CloudOff,
  offline: WifiOff,
};

/**
 * One plain sentence with a fix. The hazard color sits on the glyph only, and the glyph's
 * shape says what kind of problem it is, so color never carries the meaning alone.
 */
export function ErrorNotice({ kind, onAction }: { kind: ErrorKind; onAction?: () => void }) {
  const preset = useRevealPreset();
  const { message, action, blocking } = ERROR_COPY[kind];
  const Glyph = GLYPH[kind];
  return (
    <div
      className={`pointer-events-none absolute inset-x-4 z-20 grid place-items-center ${
        blocking ? 'inset-y-0' : 'bottom-[calc(env(safe-area-inset-bottom)+5.5rem)]'
      }`}
    >
      <motion.div
        role="alert"
        data-testid="error-notice"
        data-kind={kind}
        initial={preset.initial}
        animate={preset.animate}
        exit={dismiss.exit}
        transition={preset.transition}
        className="bg-plate rounded-card pointer-events-auto flex max-w-80 flex-col items-center gap-3 p-4 text-center"
      >
        <Glyph aria-hidden className="text-hazard size-6" strokeWidth={1.5} />
        <p className="text-card">{message}</p>
        {action && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="touch text-label bg-fill rounded-control px-5"
          >
            {action}
          </button>
        )}
      </motion.div>
    </div>
  );
}
