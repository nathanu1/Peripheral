import { X } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Boxes } from '../hud/Boxes';
import { seek } from '../store/moments';
import { useTracks } from '../store/tracks';
import { whereWhen } from './recall';
import type { Moment } from './types';

/** Phone view: looking for a remembered thing. A box appears on it when it is in view. */
export function SeekBanner({ moment }: { moment: Moment }) {
  const [inView, setInView] = useState(0);
  const pick = useCallback(
    () =>
      useTracks
        .getState()
        .tracks.filter((t) => t.confirmed && t.label === moment.label)
        .map((t) => t.id),
    [moment.label],
  );
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <Boxes pick={pick} onCount={setInView} />
      <div
        data-no-glance
        data-testid="seek-banner"
        role="status"
        className="bg-plate rounded-control pointer-events-auto absolute top-[calc(max(env(safe-area-inset-top),0.25rem)+3rem)] left-1/2 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 py-1 pr-1 pl-4"
      >
        <p className="text-fact min-w-0 truncate">
          <span className="text-ink font-semibold">{moment.name}</span>
          <span className="text-ink-2">
            {' · '}
            {inView > 0 ? 'in view now' : `last saved ${whereWhen(moment, Date.now())}`}
          </span>
        </p>
        <button
          type="button"
          aria-label="Stop looking"
          onClick={() => seek(null)}
          className="touch grid shrink-0 place-items-center rounded-full"
        >
          <X aria-hidden className="size-5" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
