import { ChevronLeft, Mic, ScanSearch, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link } from '../design/primitives/Link';
import { findMoment, groupByPlace, placesOf, whereWhen } from '../moments/recall';
import { Thumb } from '../moments/Thumb';
import type { Moment } from '../moments/types';
import { COCO_LABELS } from '../perception/coco';
import {
  forgetEverything,
  forgetMoment,
  loadMoments,
  renameMoment,
  seek,
  useMoments,
} from '../store/moments';
import { useSettings } from '../store/settings';
import { canListen, listen } from '../voice/listen';
import { navigate } from './navigate';

function findWithCamera(moment: Moment) {
  seek(moment);
  navigate('/');
}

function Row({ moment, now }: { moment: Moment; now: number }) {
  const id = useId();
  const [name, setName] = useState(moment.name);
  return (
    <li className="flex items-center gap-3 px-3 py-2" data-testid="moment">
      <Thumb moment={moment} />
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="sr-only">
          Name
        </label>
        <input
          id={id}
          value={name}
          maxLength={40}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => void renameMoment(moment.id, name)}
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          autoComplete="off"
          enterKeyHint="done"
          className="text-card w-full truncate bg-transparent"
        />
        <p className="text-fact text-ink-2">{whereWhen({ ...moment, place: '' }, now)}</p>
      </div>
      <button
        type="button"
        aria-label={`Find ${moment.name} with the camera`}
        onClick={() => findWithCamera(moment)}
        className="touch grid place-items-center"
      >
        <ScanSearch aria-hidden className="size-5" strokeWidth={1.5} />
      </button>
      <button
        type="button"
        aria-label={`Delete ${moment.name}`}
        onClick={() => void forgetMoment(moment.id)}
        className="touch grid place-items-center"
      >
        <Trash2 aria-hidden className="size-5" strokeWidth={1.5} />
      </button>
    </li>
  );
}

export default function MomentsRoute() {
  const moments = useMoments((s) => s.moments);
  const loaded = useMoments((s) => s.loaded);
  const place = useSettings((s) => s.place);
  const set = useSettings((s) => s.set);
  const [query, setQuery] = useState('');
  const [asked, setAsked] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const stop = useRef<() => void>(() => undefined);
  const placeId = useId();
  const queryId = useId();
  const now = Date.now();

  useEffect(() => {
    void loadMoments();
    return () => stop.current();
  }, []);

  const found = asked ? findMoment(asked, moments, COCO_LABELS) : null;
  const ask = (text: string) => {
    setQuery(text);
    setAsked(text.trim() || null);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask(query);
  };
  const toggleMic = () => {
    if (listening) return stop.current();
    setListening(true);
    stop.current = listen(ask, () => setListening(false));
  };

  const field =
    'text-card bg-fill rounded-plate placeholder:text-ink-2 h-(--size-touch) min-w-0 flex-1 px-3';
  return (
    <main className="mx-auto h-full max-w-xl overflow-y-auto px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-12">
      <header className="flex items-center gap-2">
        <Link href="/" aria-label="Back to the camera" className="touch grid place-items-center">
          <ChevronLeft aria-hidden className="size-6" strokeWidth={1.5} />
        </Link>
        <h1 className="text-label">Moments</h1>
      </header>
      <p className="text-fact text-ink-2 mt-1 px-4">
        Things you chose to remember. Stored only on this device; nothing is uploaded.
      </p>

      <form onSubmit={submit} className="mt-6 flex gap-2" role="search">
        <label htmlFor={queryId} className="sr-only">
          Find something
        </label>
        <input
          id={queryId}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Where is my…"
          autoComplete="off"
          enterKeyHint="search"
          className={field}
        />
        {canListen() && (
          <button
            type="button"
            onClick={toggleMic}
            aria-label={listening ? 'Stop listening' : 'Ask out loud'}
            aria-pressed={listening}
            className={`touch rounded-plate grid place-items-center ${listening ? 'bg-ink text-scrim' : 'bg-fill'}`}
          >
            <Mic aria-hidden className="size-5" strokeWidth={1.5} />
          </button>
        )}
        <button type="submit" className="touch text-label bg-fill rounded-plate px-4">
          Find
        </button>
      </form>
      <div role="status" data-testid="answer" className="mt-3 min-h-6">
        {asked && found && (
          <div className="bg-glass-solid rounded-card flex items-center gap-3 p-3">
            <Thumb moment={found} />
            <div className="min-w-0 flex-1">
              <p className="text-label truncate">{found.name}</p>
              <p className="text-fact text-ink-2">Last saved {whereWhen(found, now)}</p>
            </div>
            <button
              type="button"
              onClick={() => findWithCamera(found)}
              className="touch text-label bg-fill rounded-control px-4"
            >
              Look for it
            </button>
          </div>
        )}
        {asked && !found && (
          <p className="text-fact text-ink-2 px-4">Nothing saved matches “{asked}”.</p>
        )}
      </div>

      <section className="mt-6" aria-labelledby={`${placeId}-title`}>
        <h2 id={`${placeId}-title`} className="text-fact text-ink-2 px-4">
          Where you are now
        </h2>
        <div className="mt-2 flex gap-2">
          <label htmlFor={placeId} className="sr-only">
            Place name
          </label>
          <input
            id={placeId}
            value={place}
            maxLength={30}
            onChange={(event) => set({ place: event.target.value })}
            placeholder="Kitchen, car park level 3…"
            autoComplete="off"
            className={field}
          />
        </div>
        <p className="text-fact text-ink-2 mt-2 px-4">
          New Moments are tagged with this. You type it; the app never uses your location.
        </p>
        {placesOf(moments).length > 0 && (
          <ul aria-label="Places you have used" className="mt-2 flex flex-wrap gap-2">
            {placesOf(moments).map((name) => (
              <li key={name}>
                <button
                  type="button"
                  aria-pressed={name === place}
                  onClick={() => set({ place: name })}
                  className={`text-card rounded-control h-(--size-touch) px-4 ${name === place ? 'bg-ink text-scrim' : 'bg-fill'}`}
                >
                  {name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {loaded && moments.length === 0 && (
        <p className="text-card text-ink-2 mt-10 px-4 text-center" data-testid="empty">
          Nothing saved yet. Point the camera at something, press and hold it, then choose Remember
          this.
        </p>
      )}

      {groupByPlace(moments).map((group) => (
        <section key={group.place || '—'} className="mt-8" aria-label={group.place || 'No place'}>
          <h2 className="text-fact text-ink-2 px-4">{group.place || 'No place'}</h2>
          <ul className="bg-glass-solid rounded-card divide-fill mt-2 divide-y">
            {group.moments.map((moment) => (
              <Row key={moment.id} moment={moment} now={now} />
            ))}
          </ul>
        </section>
      ))}

      {moments.length > 0 && (
        <div className="mt-10 flex justify-center gap-2">
          {confirming ? (
            <>
              <button
                type="button"
                onClick={() => void forgetEverything().then(() => setConfirming(false))}
                className="touch text-label bg-hazard text-scrim rounded-control px-5"
              >
                Yes, delete all {moments.length}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="touch text-label bg-fill rounded-control px-5"
              >
                Keep them
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="touch text-label bg-fill rounded-control px-5"
            >
              Delete all Moments
            </button>
          )}
        </div>
      )}
    </main>
  );
}
