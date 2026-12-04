/**
 * The reveal policy: what may be shown, and when. Framework-free.
 *
 * Two regions run side by side. `interaction` is the Glance flow for one press.
 * `focus` is whether a goal list is active. Nothing here knows about the DOM or the
 * detector: the outside world is reached only through `resolve`, which answers
 * "what is under this point?".
 */
import { assign, setup } from 'xstate';
import { isPerson, LOW_CONFIDENCE } from './labels';
import { MAX_GOALS, normalizeGoal } from './match';

export interface Point {
  x: number;
  y: number;
}

export type Resolution =
  | { kind: 'hit'; trackId: number; label: string; score: number }
  | { kind: 'miss' }
  | { kind: 'notReady' }
  | { kind: 'failed' };

export type MissReason = 'nothing' | 'notReady' | 'failed';

export const TIMING = {
  /** The armed ring fills over this long; then the label appears without waiting for release. */
  hold: 400,
  /** The reveal spring's visual duration. */
  reveal: 350,
  /** A label leaves after this long with no interaction (rule 6). */
  idle: 8000,
  dismiss: 200,
  /** How long "nothing here" stays up. */
  miss: 2000,
} as const;

export interface RevealContext {
  resolve: (point: Point) => Resolution;
  point: Point | null;
  trackId: number | null;
  label: string | null;
  lowConfidence: boolean;
  missReason: MissReason | null;
  /** This press began while a label was showing, so a miss just dismisses, silently. */
  replacing: boolean;
  resolution: Resolution | null;
  goals: string[];
}

export type RevealEvent =
  | { type: 'PRESS'; point: Point }
  | { type: 'RELEASE' }
  | { type: 'CANCEL' }
  | { type: 'TAP_OUTSIDE' }
  | { type: 'SWIPE_DOWN' }
  | { type: 'INTERACT' }
  | { type: 'TRACK_LOST' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  // Gaze and hover are accepted and deliberately ignored: they never reveal (rule 1).
  | { type: 'HOVER'; point: Point }
  | { type: 'GAZE'; point: Point }
  | { type: 'FOCUS_START'; goals: string[] }
  | { type: 'FOCUS_STOP' };

const cleared = {
  point: null,
  trackId: null,
  label: null,
  lowConfidence: false,
  missReason: null,
  replacing: false,
  resolution: null,
} as const;

export const revealMachine = setup({
  types: {
    context: {} as RevealContext,
    events: {} as RevealEvent,
    input: {} as { resolve: (point: Point) => Resolution; goals?: string[] },
  },
  delays: TIMING,
  guards: {
    hit: ({ context }) => context.resolution?.kind === 'hit' && !isPerson(context.resolution.label),
    sure: ({ context }) => !context.lowConfidence,
    replacing: ({ context }) => context.replacing,
    hasGoals: ({ event }) =>
      event.type === 'FOCUS_START' && event.goals.some((g) => normalizeGoal(g)),
  },
  actions: {
    arm: assign(({ event }) => ({
      ...cleared,
      point: event.type === 'PRESS' ? event.point : null,
    })),
    rearm: assign(({ event }) => ({
      ...cleared,
      point: event.type === 'PRESS' ? event.point : null,
      replacing: true,
    })),
    resolve: assign(({ context }) => {
      const resolution = context.point
        ? context.resolve(context.point)
        : ({ kind: 'miss' } as const);
      if (resolution.kind === 'hit' && !isPerson(resolution.label)) {
        return {
          resolution,
          trackId: resolution.trackId,
          label: resolution.label,
          lowConfidence: resolution.score < LOW_CONFIDENCE,
        };
      }
      const missReason: MissReason =
        resolution.kind === 'notReady'
          ? 'notReady'
          : resolution.kind === 'failed'
            ? 'failed'
            : 'nothing';
      return { resolution, trackId: null, label: null, missReason };
    }),
    clear: assign(() => cleared),
    setGoals: assign(({ event }) => ({
      goals:
        event.type === 'FOCUS_START'
          ? [...new Set(event.goals.map(normalizeGoal).filter(Boolean))].slice(0, MAX_GOALS)
          : [],
    })),
    clearGoals: assign(() => ({ goals: [] })),
  },
}).createMachine({
  id: 'reveal',
  type: 'parallel',
  context: ({ input }) => ({ ...cleared, resolve: input.resolve, goals: input.goals ?? [] }),
  states: {
    interaction: {
      initial: 'idle',
      on: { PAUSE: '.paused' },
      states: {
        /** Nothing is drawn except the PrivacyDot. */
        idle: {
          entry: 'clear',
          on: { PRESS: { target: 'armed', actions: 'arm' } },
        },
        /** The user is pressing; the ring is filling. */
        armed: {
          on: { RELEASE: 'resolving', CANCEL: 'idle' },
          after: { hold: 'resolving' },
        },
        /** Instant: ask what is under the finger, then go wherever the answer leads. */
        resolving: {
          entry: 'resolve',
          always: [
            { guard: 'hit', target: 'revealing' },
            { guard: 'replacing', target: 'idle' },
            { target: 'missed' },
          ],
        },
        /** The label is materializing. */
        revealing: {
          on: {
            PRESS: { target: 'armed', actions: 'rearm' },
            TAP_OUTSIDE: 'dismissing',
            SWIPE_DOWN: 'dismissing',
            TRACK_LOST: 'dismissing',
          },
          after: {
            reveal: [{ guard: 'sure', target: 'focused' }, { target: 'lowConfidence' }],
          },
        },
        /** The label is shown and steady. */
        focused: {
          on: {
            PRESS: { target: 'armed', actions: 'rearm' },
            INTERACT: { target: 'focused', reenter: true },
            TAP_OUTSIDE: 'dismissing',
            SWIPE_DOWN: 'dismissing',
            TRACK_LOST: 'dismissing',
          },
          after: { idle: 'dismissing' },
        },
        /** As `focused`, but the label reads "Possibly …" with the amber glyph. */
        lowConfidence: {
          on: {
            PRESS: { target: 'armed', actions: 'rearm' },
            INTERACT: { target: 'lowConfidence', reenter: true },
            TAP_OUTSIDE: 'dismissing',
            SWIPE_DOWN: 'dismissing',
            TRACK_LOST: 'dismissing',
          },
          after: { idle: 'dismissing' },
        },
        dismissing: {
          on: { PRESS: { target: 'armed', actions: 'arm' } },
          after: { dismiss: 'idle' },
        },
        /** A deliberate press found nothing: say so briefly, then get out of the way. */
        missed: {
          on: {
            PRESS: { target: 'armed', actions: 'arm' },
            TAP_OUTSIDE: 'idle',
          },
          after: { miss: 'idle' },
        },
        /** All processing is stopped. */
        paused: {
          entry: 'clear',
          on: { RESUME: 'idle', PAUSE: undefined },
        },
      },
    },
    focus: {
      initial: 'focusOff',
      states: {
        focusOff: {
          entry: 'clearGoals',
          on: { FOCUS_START: { guard: 'hasGoals', target: 'focusOn', actions: 'setGoals' } },
        },
        focusOn: {
          on: {
            FOCUS_START: [
              { guard: 'hasGoals', target: 'focusOn', actions: 'setGoals' },
              { target: 'focusOff' },
            ],
            FOCUS_STOP: 'focusOff',
          },
        },
      },
    },
  },
});

export type InteractionState =
  | 'idle'
  | 'armed'
  | 'resolving'
  | 'revealing'
  | 'focused'
  | 'lowConfidence'
  | 'dismissing'
  | 'missed'
  | 'paused';
