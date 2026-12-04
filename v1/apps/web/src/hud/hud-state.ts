/**
 * The glasses HUD as a pure state machine. Input is what an EMG band gives: one tap and a
 * D-pad. Nothing here happens without a tap; the HUD is empty until then.
 *
 *   idle ──tap on a thing──▶ target ──tap "Remember"──▶ saved ──▶ idle
 *     │                        └────tap "Find…"─────┐
 *     └──tap on nothing──────────────────────────▶ list ──tap──▶ recall ──tap/back──▶ idle
 */
import type { Moment } from '../moments/types';

export type TapTarget =
  | { kind: 'hit'; trackId: number; label: string; unsure: boolean }
  | { kind: 'miss' }
  | { kind: 'notReady' };

export type TargetAction = 'remember' | 'find';

export type HudState =
  | { kind: 'idle' }
  | {
      kind: 'target';
      trackId: number;
      label: string;
      unsure: boolean;
      /** The last time this kind of thing was remembered, if ever. */
      known: Moment | null;
      actions: TargetAction[];
      index: number;
    }
  | { kind: 'saving'; trackId: number; label: string }
  | { kind: 'saved'; trackId: number; moment: Moment }
  | { kind: 'list'; items: Moment[]; index: number }
  | { kind: 'recall'; moment: Moment }
  | { kind: 'note'; text: string };

export type HudEvent =
  | { type: 'TAP'; target: TapTarget; things: Moment[]; known: Moment | null }
  | { type: 'UP' }
  | { type: 'DOWN' }
  | { type: 'BACK' }
  | { type: 'SAVED'; moment: Moment }
  | { type: 'SAVE_FAILED' }
  | { type: 'TRACK_LOST'; trackId: number }
  | { type: 'TIMEOUT' };

export type HudEffect = { type: 'save'; trackId: number; label: string } | null;

export const HUD_COPY = {
  empty: 'Look at something, then tap.',
  notReady: 'Still getting ready.',
  failed: 'Couldn’t save that. Try again.',
  lost: 'Lost sight of it.',
} as const;

/** How long each state stays up with no input, in ms. Idle never times out. */
export const HUD_TIMEOUT: Record<HudState['kind'], number> = {
  idle: 0,
  target: 8000,
  saving: 4000,
  saved: 2500,
  list: 8000,
  recall: 30_000,
  note: 2500,
};

const IDLE: HudState = { kind: 'idle' };
const wrap = (index: number, length: number) => (index + length) % length;

export function stepHud(state: HudState, event: HudEvent): { state: HudState; effect: HudEffect } {
  const to = (next: HudState, effect: HudEffect = null) => ({ state: next, effect });

  if (event.type === 'BACK' || event.type === 'TIMEOUT') return to(IDLE);

  switch (state.kind) {
    case 'idle':
    case 'note':
    case 'saved': {
      if (event.type !== 'TAP') return to(state);
      const { target, things, known } = event;
      if (target.kind === 'notReady') return to({ kind: 'note', text: HUD_COPY.notReady });
      if (target.kind === 'hit') {
        return to({
          kind: 'target',
          trackId: target.trackId,
          label: target.label,
          unsure: target.unsure,
          known,
          actions: things.length ? ['remember', 'find'] : ['remember'],
          index: 0,
        });
      }
      return things.length
        ? to({ kind: 'list', items: things, index: 0 })
        : to({ kind: 'note', text: HUD_COPY.empty });
    }
    case 'target': {
      if (event.type === 'UP' || event.type === 'DOWN') {
        const step = event.type === 'UP' ? -1 : 1;
        return to({ ...state, index: wrap(state.index + step, state.actions.length) });
      }
      if (event.type === 'TRACK_LOST' && event.trackId === state.trackId) {
        return to({ kind: 'note', text: HUD_COPY.lost });
      }
      if (event.type !== 'TAP') return to(state);
      if (state.actions[state.index] === 'find') {
        return to({ kind: 'list', items: event.things, index: 0 });
      }
      return to(
        { kind: 'saving', trackId: state.trackId, label: state.label },
        { type: 'save', trackId: state.trackId, label: state.label },
      );
    }
    case 'saving': {
      if (event.type === 'SAVED') {
        return to({ kind: 'saved', trackId: state.trackId, moment: event.moment });
      }
      if (event.type === 'SAVE_FAILED') return to({ kind: 'note', text: HUD_COPY.failed });
      return to(state);
    }
    case 'list': {
      if (!state.items.length) return to(IDLE);
      if (event.type === 'UP' || event.type === 'DOWN') {
        const step = event.type === 'UP' ? -1 : 1;
        return to({ ...state, index: wrap(state.index + step, state.items.length) });
      }
      if (event.type === 'TAP') return to({ kind: 'recall', moment: state.items[state.index]! });
      return to(state);
    }
    case 'recall':
      return event.type === 'TAP' ? to(IDLE) : to(state);
  }
}
