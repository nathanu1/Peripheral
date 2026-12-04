import { motion } from 'motion/react';
import { dismiss, fade } from '../design/motion';
import { useRevealPreset } from '../design/useMotionPreset';
import { registerLabel, registerLeader, registerOutline } from './scene';

const OFFSCREEN = { transform: 'translate3d(-200vw, -200vh, 0)' };

/**
 * One calm label. The outer node is moved by the frame loop; the inner plate only ever
 * animates in and out, in place, so the text never moves relative to its plate.
 */
export function Label({
  id,
  text,
  unsure,
  relevant,
  onInteract,
}: {
  id: number;
  text: string;
  unsure: boolean;
  relevant: boolean;
  onInteract?: () => void;
}) {
  const preset = useRevealPreset();
  return (
    <div
      ref={(el) => registerLabel(id, el)}
      data-no-glance
      className="absolute top-0 left-0 z-10 will-change-transform"
      style={OFFSCREEN}
      onPointerDown={onInteract}
    >
      <motion.div
        data-testid="label"
        data-track={id}
        initial={preset.initial}
        animate={preset.animate}
        exit={dismiss.exit}
        transition={preset.transition}
        className="bg-plate rounded-plate text-label flex max-w-56 items-center gap-2 px-3 py-2 whitespace-nowrap"
      >
        {unsure && (
          <span aria-hidden className="text-unsure" data-testid="unsure-glyph">
            ~
          </span>
        )}
        {relevant && !unsure && (
          <span aria-hidden className="bg-relevant size-2 shrink-0 rounded-full" />
        )}
        <span>{text}</span>
      </motion.div>
    </div>
  );
}

/** The leader line: 1 px, with a 4 px dot at the object end. Drawn in the shared SVG layer. */
export function Leader({ id }: { id: number }) {
  return (
    <motion.g
      ref={(el: SVGGElement | null) => registerLeader(id, el)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={fade.transition}
    >
      <line className="stroke-ink-2" strokeWidth={1} />
      <circle className="fill-ink" r={2} />
    </motion.g>
  );
}

/** A soft outline around an object. Blue for a Focus match; white and brief for a Glance. */
export function Outline({ id, tone }: { id: number; tone: 'relevant' | 'brief' }) {
  return (
    <div
      ref={(el) => registerOutline(id, el)}
      className="absolute top-0 left-0 will-change-transform"
      style={OFFSCREEN}
    >
      <motion.div
        data-testid="outline"
        data-tone={tone}
        initial={{ opacity: 0 }}
        animate={{ opacity: tone === 'brief' ? [0, 0.9, 0.9, 0] : 1 }}
        exit={{ opacity: 0 }}
        transition={
          tone === 'brief'
            ? { duration: 1.4, times: [0, 0.15, 0.7, 1], ease: 'linear' }
            : fade.transition
        }
        className={`size-full rounded-2xl border-2 ${tone === 'relevant' ? 'border-relevant' : 'border-ink'}`}
      />
    </div>
  );
}
