import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { dismiss } from '../design/motion';
import { useRevealPreset } from '../design/useMotionPreset';
import { latestThings, whereWhen } from '../moments/recall';
import { Thumb } from '../moments/Thumb';
import { hitTest } from '../overlay/geometry';
import { scene } from '../overlay/scene';
import { isPerson, labelText, LOW_CONFIDENCE } from '../policy/labels';
import { rememberTrack, seek, useMoments } from '../store/moments';
import { useRecognition } from '../store/recognition';
import { useTracks } from '../store/tracks';
import { cue } from '../voice/feedback';
import { Boxes } from './Boxes';
import { Dpad, type BandInput } from './Dpad';
import { HUD_TIMEOUT, stepHud, type HudEvent, type HudState, type TapTarget } from './hud-state';

const ACTION_COPY = { remember: 'Remember this', find: 'Find something…' } as const;

/** The square a right-eye display would cover, centred in the view. */
function hudRegion(view: { w: number; h: number }) {
  const side = Math.max(0, Math.min(view.w - 48, view.h * 0.46, 420));
  return { x: (view.w - side) / 2, y: (view.h - side) / 2, w: side, h: side };
}

/** What is at the centre of the display right now. People are never a target. */
function targetAt(point: { x: number; y: number }): TapTarget {
  if (useRecognition.getState().phase !== 'ready') return { kind: 'notReady' };
  const tracks = useTracks.getState().tracks;
  const candidates = tracks
    .filter((t) => t.confirmed && !isPerson(t.label) && scene.rects.has(t.id))
    .map((t) => ({ id: t.id, label: t.label, rect: scene.rects.get(t.id)! }));
  const hit = hitTest(point, candidates, 24);
  if (!hit) return { kind: 'miss' };
  const track = tracks.find((t) => t.id === hit.id)!;
  return {
    kind: 'hit',
    trackId: track.id,
    label: track.label,
    unsure: track.score < LOW_CONFIDENCE,
  };
}

/**
 * Glasses view: the phone screen stands in for what you see, and a small square stands in
 * for the right-eye display. It stays empty until the band is tapped.
 */
export function Hud({ enabled }: { enabled: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ w: 0, h: 0 });
  // Arriving from the Moments page with something to find opens straight onto its card.
  const [state, setState] = useState<HudState>(() => {
    const { seeking } = useMoments.getState();
    return seeking ? { kind: 'recall', moment: seeking } : { kind: 'idle' };
  });
  const [inView, setInView] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const current = useRef(state);
  current.current = state;
  const region = hudRegion(view);
  const preset = useRevealPreset();

  useEffect(() => {
    const node = root.current!;
    const observer = new ResizeObserver(() =>
      setView({ w: node.clientWidth, h: node.clientHeight }),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const dispatch = useCallback((event: HudEvent) => {
    const before = current.current;
    const { state: next, effect } = stepHud(before, event);
    if (next === before) return;
    current.current = next;
    setState(next);
    setNow(Date.now());
    if (next.kind !== 'idle' && before.kind === 'idle') cue('reveal');
    if (next.kind === 'idle') cue('dismiss');
    if (effect?.type === 'save') {
      void rememberTrack(effect.trackId).then(
        (moment) => dispatch(moment ? { type: 'SAVED', moment } : { type: 'SAVE_FAILED' }),
        () => dispatch({ type: 'SAVE_FAILED' }),
      );
    }
  }, []);

  const onInput = useCallback(
    (input: BandInput) => {
      if (input !== 'TAP') return dispatch({ type: input });
      const node = root.current!;
      const target = targetAt({ x: node.clientWidth / 2, y: node.clientHeight / 2 });
      const { moments } = useMoments.getState();
      const known =
        target.kind === 'hit'
          ? (latestThings(moments, Infinity).find((m) => m.label === target.label) ?? null)
          : null;
      dispatch({ type: 'TAP', target, things: latestThings(moments), known });
    },
    [dispatch],
  );

  // Every card leaves by itself.
  useEffect(() => {
    const ms = HUD_TIMEOUT[state.kind];
    if (!ms) return;
    const timer = window.setTimeout(() => dispatch({ type: 'TIMEOUT' }), ms);
    return () => window.clearTimeout(timer);
  }, [state, dispatch]);

  // A card about an object closes when the object leaves.
  const tracks = useTracks((s) => s.tracks);
  useEffect(() => {
    if (state.kind === 'target' && !tracks.some((t) => t.id === state.trackId)) {
      dispatch({ type: 'TRACK_LOST', trackId: state.trackId });
    }
  }, [tracks, state, dispatch]);

  // Recall keeps looking for the thing until its card closes.
  const recalled = state.kind === 'recall' ? state.moment : null;
  useEffect(() => {
    seek(recalled);
    return () => seek(null);
  }, [recalled]);

  const pick = useCallback(() => {
    const s = current.current;
    if (s.kind === 'target' || s.kind === 'saving' || s.kind === 'saved') return [s.trackId];
    if (s.kind !== 'recall') return [];
    return useTracks
      .getState()
      .tracks.filter((t) => t.confirmed && t.label === s.moment.label)
      .map((t) => t.id);
  }, []);

  const title = state.kind === 'target' ? labelText(state.label, state.unsure ? 0 : 1) : null;

  return (
    <div ref={root} data-testid="hud" className="pointer-events-none absolute inset-0 z-20">
      <div
        data-testid="hud-display"
        className="absolute overflow-hidden"
        style={{ left: region.x, top: region.y, width: region.w, height: region.h }}
      >
        {/* Simulator chrome: the corners of the display and where its centre is. */}
        <div
          aria-hidden
          className="border-ink-2 absolute inset-0 rounded-2xl border border-dashed opacity-40"
        />
        <div
          aria-hidden
          className="bg-ink-2 absolute top-1/2 left-1/2 size-1 -translate-1/2 rounded-full"
        />
        <Boxes pick={pick} origin={region} onCount={setInView} />

        <div className="absolute inset-x-2 bottom-2">
          <AnimatePresence mode="wait">
            {state.kind !== 'idle' && (
              <motion.div
                key={state.kind}
                role="status"
                aria-live="polite"
                data-testid="hud-card"
                data-state={state.kind}
                initial={preset.initial}
                animate={preset.animate}
                exit={dismiss.exit}
                transition={preset.transition}
                className="bg-plate rounded-card p-3"
              >
                {state.kind === 'target' && title && (
                  <>
                    <p className="text-label flex items-center gap-2">
                      {title.unsure && (
                        <span aria-hidden className="text-unsure">
                          ~
                        </span>
                      )}
                      {title.text}
                    </p>
                    {state.known && (
                      <p className="text-fact text-ink-2">Saved {whereWhen(state.known, now)}</p>
                    )}
                    <ul className="mt-2 space-y-1">
                      {state.actions.map((action, index) => (
                        <li
                          key={action}
                          aria-current={index === state.index}
                          className={`text-card rounded-plate px-3 py-2 ${index === state.index ? 'bg-fill' : 'text-ink-2'}`}
                        >
                          {ACTION_COPY[action]}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {state.kind === 'saving' && <p className="text-card">Saving…</p>}
                {state.kind === 'saved' && (
                  <div className="flex items-center gap-3">
                    <Thumb moment={state.moment} className="size-12" />
                    <div className="min-w-0">
                      <p className="text-label">Saved</p>
                      <p className="text-fact text-ink-2 truncate">
                        {state.moment.name}
                        {state.moment.place ? ` · ${state.moment.place}` : ''}
                      </p>
                    </div>
                  </div>
                )}
                {state.kind === 'list' && (
                  <>
                    <p className="text-fact text-ink-2">Find</p>
                    <ul className="mt-1 space-y-1">
                      {state.items.map((moment, index) => (
                        <li
                          key={moment.id}
                          aria-current={index === state.index}
                          className={`rounded-plate flex items-baseline justify-between gap-3 px-3 py-2 ${index === state.index ? 'bg-fill' : ''}`}
                        >
                          <span className="text-card truncate">{moment.name}</span>
                          <span className="text-fact text-ink-2 shrink-0">
                            {whereWhen(moment, now)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {state.kind === 'recall' && (
                  <div className="flex items-center gap-3">
                    <Thumb moment={state.moment} />
                    <div className="min-w-0">
                      <p className="text-label truncate">{state.moment.name}</p>
                      <p className="text-fact text-ink-2 truncate">
                        {whereWhen(state.moment, now)}
                      </p>
                      <p className="text-fact flex items-center gap-2" data-testid="in-view">
                        {inView > 0 && (
                          <span aria-hidden className="bg-relevant size-2 rounded-full" />
                        )}
                        {inView > 0 ? 'In view now' : 'Not in view'}
                      </p>
                    </div>
                  </div>
                )}
                {state.kind === 'note' && <p className="text-card">{state.text}</p>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <div className="pointer-events-auto">
        <Dpad onInput={onInput} enabled={enabled} />
      </div>
    </div>
  );
}
