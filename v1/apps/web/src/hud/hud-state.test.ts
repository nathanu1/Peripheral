import { describe, expect, it } from 'vitest';
import type { Moment } from '../moments/types';
import { HUD_COPY, stepHud, type HudEvent, type HudState, type TapTarget } from './hud-state';

const cup: Moment = {
  id: 'a',
  label: 'cup',
  name: 'cup',
  place: 'Kitchen',
  savedAt: 1,
  image: null,
};
const car: Moment = {
  id: 'b',
  label: 'car',
  name: 'car',
  place: 'Street',
  savedAt: 2,
  image: null,
};
const hit: TapTarget = { kind: 'hit', trackId: 7, label: 'cup', unsure: false };
const tap = (target: TapTarget, things: Moment[] = [], known: Moment | null = null): HudEvent => ({
  type: 'TAP',
  target,
  things,
  known,
});
const run = (events: HudEvent[], start: HudState = { kind: 'idle' }) =>
  events.reduce((state, event) => stepHud(state, event).state, start);

describe('the HUD is empty until a tap', () => {
  it('ignores everything except a tap while idle', () => {
    for (const type of ['UP', 'DOWN', 'BACK', 'TIMEOUT'] as const) {
      expect(stepHud({ kind: 'idle' }, { type })).toEqual({
        state: { kind: 'idle' },
        effect: null,
      });
    }
    expect(stepHud({ kind: 'idle' }, { type: 'TRACK_LOST', trackId: 7 }).state.kind).toBe('idle');
  });
});

describe('tap on a thing', () => {
  it('names it and offers Remember first', () => {
    const state = run([tap(hit)]);
    expect(state).toMatchObject({ kind: 'target', label: 'cup', actions: ['remember'], index: 0 });
  });

  it('offers Find as well once something has been remembered, and says when this was last saved', () => {
    const state = run([tap(hit, [cup, car], cup)]);
    expect(state).toMatchObject({ kind: 'target', actions: ['remember', 'find'], known: cup });
  });

  it('a second tap saves exactly once, then confirms', () => {
    const first = stepHud(run([tap(hit)]), tap(hit));
    expect(first.effect).toEqual({ type: 'save', trackId: 7, label: 'cup' });
    expect(first.state.kind).toBe('saving');
    // Taps while saving do nothing: no second save.
    expect(stepHud(first.state, tap(hit))).toEqual({ state: first.state, effect: null });
    const saved = stepHud(first.state, { type: 'SAVED', moment: cup });
    expect(saved.state).toEqual({ kind: 'saved', trackId: 7, moment: cup });
  });

  it('says so when saving fails', () => {
    const saving = stepHud(run([tap(hit)]), tap(hit)).state;
    expect(stepHud(saving, { type: 'SAVE_FAILED' }).state).toEqual({
      kind: 'note',
      text: HUD_COPY.failed,
    });
  });

  it('the D-pad moves between actions and wraps', () => {
    const target = run([tap(hit, [cup])]);
    expect(run([{ type: 'DOWN' }], target)).toMatchObject({ index: 1 });
    expect(run([{ type: 'DOWN' }, { type: 'DOWN' }], target)).toMatchObject({ index: 0 });
    expect(run([{ type: 'UP' }], target)).toMatchObject({ index: 1 });
  });

  it('choosing Find opens the list without saving', () => {
    const step = stepHud(run([tap(hit, [cup]), { type: 'DOWN' }]), tap(hit, [cup, car]));
    expect(step.effect).toBeNull();
    expect(step.state).toEqual({ kind: 'list', items: [cup, car], index: 0 });
  });

  it('closes with a note if the thing leaves view', () => {
    const state = run([tap(hit), { type: 'TRACK_LOST', trackId: 7 }]);
    expect(state).toEqual({ kind: 'note', text: HUD_COPY.lost });
    expect(run([tap(hit), { type: 'TRACK_LOST', trackId: 8 }]).kind).toBe('target');
  });
});

describe('tap on nothing', () => {
  it('says what to do when nothing has been remembered', () => {
    expect(run([tap({ kind: 'miss' })])).toEqual({ kind: 'note', text: HUD_COPY.empty });
  });

  it('offers remembered things to find, and a tap recalls the chosen one', () => {
    const list = run([tap({ kind: 'miss' }, [cup, car])]);
    expect(list).toEqual({ kind: 'list', items: [cup, car], index: 0 });
    expect(run([{ type: 'DOWN' }, tap({ kind: 'miss' })], list)).toEqual({
      kind: 'recall',
      moment: car,
    });
  });

  it('says when recognition is not ready', () => {
    expect(run([tap({ kind: 'notReady' }, [cup])])).toEqual({
      kind: 'note',
      text: HUD_COPY.notReady,
    });
  });
});

describe('leaving', () => {
  const states: HudState[] = [
    run([tap(hit)]),
    run([tap({ kind: 'miss' }, [cup])]),
    { kind: 'recall', moment: cup },
    { kind: 'note', text: 'x' },
    { kind: 'saved', trackId: 7, moment: cup },
  ];
  it('Back and a timeout always return to an empty HUD', () => {
    for (const state of states) {
      expect(stepHud(state, { type: 'BACK' }).state).toEqual({ kind: 'idle' });
      expect(stepHud(state, { type: 'TIMEOUT' }).state).toEqual({ kind: 'idle' });
    }
  });
  it('a tap closes a recall card', () => {
    expect(run([tap({ kind: 'miss' })], { kind: 'recall', moment: cup })).toEqual({ kind: 'idle' });
  });
  it('a tap right after saving starts the next request', () => {
    expect(run([tap(hit)], { kind: 'saved', trackId: 7, moment: cup }).kind).toBe('target');
  });
});
