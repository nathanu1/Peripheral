import { ChevronDown, ChevronUp, Undo2 } from 'lucide-react';
import { useEffect } from 'react';

export type BandInput = 'TAP' | 'UP' | 'DOWN' | 'BACK';

const KEYS: Record<string, BandInput> = {
  Enter: 'TAP',
  ' ': 'TAP',
  ArrowUp: 'UP',
  ArrowDown: 'DOWN',
  ArrowLeft: 'BACK',
  Escape: 'BACK',
};

/**
 * Stands in for the wrist band: one tap and a D-pad. On a keyboard: Enter or Space taps,
 * the arrow keys move, Escape goes back.
 */
export function Dpad({
  onInput,
  enabled,
}: {
  onInput: (input: BandInput) => void;
  enabled: boolean;
}) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      const input = KEYS[event.key];
      if (!input || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      // Keys typed into a field belong to it, and so do the keys a focused control uses itself:
      // Enter and Space press a button, and the arrows move the mode switch.
      const target = event.target as Element;
      if (target.closest('input, textarea, select, [role="radio"]')) return;
      if (input === 'TAP' && target.closest('button, a')) return;
      event.preventDefault();
      onInput(input);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled, onInput]);

  const small = 'touch grid place-items-center rounded-full';
  return (
    <div
      role="group"
      aria-label="Band controls"
      data-no-glance
      data-testid="dpad"
      className="glass rounded-control absolute bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 p-1"
    >
      <button type="button" aria-label="Back" className={small} onClick={() => onInput('BACK')}>
        <Undo2 aria-hidden className="size-5" strokeWidth={1.5} />
      </button>
      <button type="button" aria-label="Up" className={small} onClick={() => onInput('UP')}>
        <ChevronUp aria-hidden className="size-5" strokeWidth={1.5} />
      </button>
      <button
        type="button"
        onClick={() => onInput('TAP')}
        className="text-label bg-fill rounded-control h-(--size-touch) min-w-20 px-5"
      >
        Tap
      </button>
      <button type="button" aria-label="Down" className={small} onClick={() => onInput('DOWN')}>
        <ChevronDown aria-hidden className="size-5" strokeWidth={1.5} />
      </button>
    </div>
  );
}
