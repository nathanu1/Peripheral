import type { KeyboardEvent } from 'react';
import { useSettings, type Mode } from '../../store/settings';

/** Choosing Focus opens the list sheet; Focus only starts once there is a list. */
export interface ModeSwitchProps {
  onChoose: (mode: Mode) => void;
}

const MODES: { value: Mode; label: string }[] = [
  { value: 'glance', label: 'Glance' },
  { value: 'focus', label: 'Focus' },
];

/** Glance | Focus. A glass segmented control; the selected segment is heavier and filled. */
export function ModeSwitch({ onChoose }: ModeSwitchProps) {
  const mode = useSettings((s) => s.mode);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const next: Mode = mode === 'glance' ? 'focus' : 'glance';
    onChoose(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-mode="${next}"]`)?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label="Mode"
      onKeyDown={onKeyDown}
      className="glass rounded-control flex h-(--size-touch) items-stretch p-0.5"
    >
      {MODES.map(({ value, label }) => {
        const selected = mode === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            data-mode={value}
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChoose(value)}
            className={`rounded-control text-label min-w-20 px-4 ${selected ? 'bg-fill' : 'font-medium'}`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
