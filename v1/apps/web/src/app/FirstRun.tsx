import gsap from 'gsap';
import { useLayoutEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../design/useMotionPreset';

const CARDS = [
  'Peripheral stays out of your way.',
  'Press and hold to see what something is.',
  'Give it a list, and it dims everything else.',
];
export const PURPOSE =
  'Peripheral uses the camera to recognize objects on your phone. Nothing is recorded.';

/**
 * First run: three short cards, then the camera permission step. The user sets the pace
 * and can skip at any point. GSAP owns every animation here; Motion never touches these nodes.
 */
export function FirstRun({ onAllow }: { onAllow: () => void }) {
  const [step, setStep] = useState(0);
  const card = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);
  const last = step === CARDS.length;

  useLayoutEffect(() => {
    const node = card.current;
    if (!node) return;
    leaving.current = false;
    const tween = prefersReducedMotion()
      ? gsap.fromTo(node, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15, ease: 'none' })
      : gsap.fromTo(
          node,
          { autoAlpha: 0, scale: 0.96, filter: 'blur(6px)' },
          { autoAlpha: 1, scale: 1, filter: 'blur(0px)', duration: 0.35, ease: 'power2.out' },
        );
    node.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
    return () => {
      tween.kill();
    };
  }, [step]);

  const go = (next: number) => {
    const node = card.current;
    if (!node || leaving.current) return;
    leaving.current = true;
    gsap.to(node, {
      autoAlpha: 0,
      duration: prefersReducedMotion() ? 0.15 : 0.2,
      ease: 'power1.out',
      overwrite: true,
      onComplete: () => setStep(next),
    });
  };

  return (
    <section aria-label="Welcome" className="absolute inset-0 z-40 grid place-items-center p-6">
      <div
        ref={card}
        key={step}
        data-testid="intro-card"
        className="invisible flex max-w-80 flex-col items-center gap-6 text-center"
      >
        {last ? (
          <>
            <h2 data-autofocus tabIndex={-1} className="text-label outline-none">
              Camera access
            </h2>
            <p className="text-card">{PURPOSE}</p>
            <button
              type="button"
              onClick={onAllow}
              className="touch text-label bg-ink text-scrim rounded-control px-6"
            >
              Allow camera
            </button>
          </>
        ) : (
          <>
            <p className="text-fact text-ink-2" aria-hidden>
              {step + 1} of {CARDS.length}
            </p>
            <h2 data-autofocus tabIndex={-1} className="text-label text-balance outline-none">
              {CARDS[step]}
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => go(CARDS.length)}
                className="touch text-label text-ink-2 px-5 font-medium"
              >
                Skip
              </button>
              <button
                type="button"
                onClick={() => go(step + 1)}
                className="touch text-label bg-fill rounded-control px-6"
              >
                Continue
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
