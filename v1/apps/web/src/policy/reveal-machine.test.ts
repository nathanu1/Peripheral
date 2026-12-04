import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActor } from 'xstate';
import { revealMachine, TIMING, type Resolution } from './reveal-machine';

const POINT = { x: 100, y: 100 };
const hit = (label = 'cup', score = 0.9, trackId = 1): Resolution => ({
  kind: 'hit',
  trackId,
  label,
  score,
});

function start(resolve: () => Resolution = () => hit()) {
  const actor = createActor(revealMachine, { input: { resolve } }).start();
  const state = () =>
    (actor.getSnapshot().value as { interaction: string; focus: string }).interaction;
  const focus = () => (actor.getSnapshot().value as { interaction: string; focus: string }).focus;
  const context = () => actor.getSnapshot().context;
  return { actor, state, focus, context };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('rule 1: gaze or hover alone never reveals', () => {
  it('ignores hover and gaze, however long they last', () => {
    const { actor, state, context } = start();
    actor.send({ type: 'HOVER', point: POINT });
    actor.send({ type: 'GAZE', point: POINT });
    vi.advanceTimersByTime(60_000);
    expect(state()).toBe('idle');
    expect(context().trackId).toBeNull();
  });

  it('reveals on a tap (press then release)', () => {
    const { actor, state, context } = start();
    actor.send({ type: 'PRESS', point: POINT });
    expect(state()).toBe('armed');
    actor.send({ type: 'RELEASE' });
    expect(state()).toBe('revealing');
    expect(context().trackId).toBe(1);
  });

  it('reveals after a 400 ms hold without waiting for release', () => {
    const { actor, state } = start();
    actor.send({ type: 'PRESS', point: POINT });
    vi.advanceTimersByTime(TIMING.hold - 1);
    expect(state()).toBe('armed');
    vi.advanceTimersByTime(1);
    expect(state()).toBe('revealing');
    vi.advanceTimersByTime(TIMING.reveal);
    expect(state()).toBe('focused');
  });

  it('a press that turns into a drag reveals nothing', () => {
    const { actor, state } = start();
    actor.send({ type: 'PRESS', point: POINT });
    actor.send({ type: 'CANCEL' });
    vi.advanceTimersByTime(1000);
    expect(state()).toBe('idle');
  });
});

describe('rule 6: dismissal', () => {
  const shown = () => {
    const machine = start();
    machine.actor.send({ type: 'PRESS', point: POINT });
    machine.actor.send({ type: 'RELEASE' });
    vi.advanceTimersByTime(TIMING.reveal);
    expect(machine.state()).toBe('focused');
    return machine;
  };

  it.each(['TAP_OUTSIDE', 'SWIPE_DOWN', 'TRACK_LOST'] as const)('%s dismisses in 0.2 s', (type) => {
    const { actor, state, context } = shown();
    actor.send({ type });
    expect(state()).toBe('dismissing');
    vi.advanceTimersByTime(TIMING.dismiss);
    expect(state()).toBe('idle');
    expect(context().trackId).toBeNull();
  });

  it('dismisses after 8 s with no interaction', () => {
    const { state } = shown();
    vi.advanceTimersByTime(TIMING.idle - 1);
    expect(state()).toBe('focused');
    vi.advanceTimersByTime(1);
    expect(state()).toBe('dismissing');
  });

  it('an interaction restarts the 8 s', () => {
    const { actor, state } = shown();
    vi.advanceTimersByTime(TIMING.idle - 100);
    actor.send({ type: 'INTERACT' });
    vi.advanceTimersByTime(TIMING.idle - 100);
    expect(state()).toBe('focused');
    vi.advanceTimersByTime(100);
    expect(state()).toBe('dismissing');
  });

  it('pressing another object replaces the label; pressing empty space just dismisses', () => {
    let answer: Resolution = hit('cup', 0.9, 1);
    const { actor, state, context } = start(() => answer);
    actor.send({ type: 'PRESS', point: POINT });
    actor.send({ type: 'RELEASE' });
    answer = hit('bottle', 0.9, 2);
    actor.send({ type: 'PRESS', point: POINT });
    expect(context().trackId).toBeNull(); // the old label goes as soon as the new press starts
    actor.send({ type: 'RELEASE' });
    expect(context().trackId).toBe(2);
    answer = { kind: 'miss' };
    actor.send({ type: 'PRESS', point: POINT });
    actor.send({ type: 'RELEASE' });
    expect(state()).toBe('idle'); // no "nothing here" message for a tap that was a dismissal
  });
});

describe('rule 7: low confidence never shows a bare assertion', () => {
  it('settles in lowConfidence below the threshold', () => {
    const { actor, state, context } = start(() => hit('cup', 0.4));
    actor.send({ type: 'PRESS', point: POINT });
    actor.send({ type: 'RELEASE' });
    expect(context().lowConfidence).toBe(true);
    vi.advanceTimersByTime(TIMING.reveal);
    expect(state()).toBe('lowConfidence');
    vi.advanceTimersByTime(TIMING.idle);
    expect(state()).toBe('dismissing');
  });
});

describe('rule 8: people are never labelled', () => {
  it('treats a person under the finger as nothing to reveal', () => {
    const { actor, state, context } = start(() => hit('person', 0.99));
    actor.send({ type: 'PRESS', point: POINT });
    actor.send({ type: 'RELEASE' });
    expect(state()).toBe('missed');
    expect(context().trackId).toBeNull();
    expect(context().label).toBeNull();
  });
});

describe('honest states', () => {
  it('says so when a deliberate press finds nothing, then clears', () => {
    const { actor, state, context } = start(() => ({ kind: 'miss' }));
    actor.send({ type: 'PRESS', point: POINT });
    actor.send({ type: 'RELEASE' });
    expect(state()).toBe('missed');
    expect(context().missReason).toBe('nothing');
    vi.advanceTimersByTime(TIMING.miss);
    expect(state()).toBe('idle');
  });

  it('distinguishes "still loading" and "failed to load" from "nothing here"', () => {
    for (const kind of ['notReady', 'failed'] as const) {
      const { actor, context } = start(() => ({ kind }));
      actor.send({ type: 'PRESS', point: POINT });
      actor.send({ type: 'RELEASE' });
      expect(context().missReason).toBe(kind);
    }
  });
});

describe('paused', () => {
  it('stops everything from any state, and ignores presses until resumed', () => {
    const { actor, state, context } = start();
    actor.send({ type: 'PRESS', point: POINT });
    actor.send({ type: 'RELEASE' });
    actor.send({ type: 'PAUSE' });
    expect(state()).toBe('paused');
    expect(context().trackId).toBeNull();
    actor.send({ type: 'PRESS', point: POINT });
    vi.advanceTimersByTime(5000);
    expect(state()).toBe('paused');
    actor.send({ type: 'RESUME' });
    expect(state()).toBe('idle');
  });
});

describe('focus region', () => {
  it('turns on with a goal list and off again, independently of Glance', () => {
    const { actor, state, focus, context } = start();
    expect(focus()).toBe('focusOff');
    actor.send({ type: 'FOCUS_START', goals: [' Oat Milk ', 'eggs', 'eggs', ''] });
    expect(focus()).toBe('focusOn');
    expect(context().goals).toEqual(['oat milk', 'eggs']);
    actor.send({ type: 'PRESS', point: POINT });
    actor.send({ type: 'RELEASE' });
    expect(state()).toBe('revealing');
    expect(focus()).toBe('focusOn');
    actor.send({ type: 'FOCUS_STOP' });
    expect(focus()).toBe('focusOff');
    expect(context().goals).toEqual([]);
  });

  it('refuses an empty list and caps the list at eight', () => {
    const { actor, focus, context } = start();
    actor.send({ type: 'FOCUS_START', goals: ['', '  '] });
    expect(focus()).toBe('focusOff');
    actor.send({ type: 'FOCUS_START', goals: Array.from({ length: 12 }, (_, i) => `item ${i}`) });
    expect(context().goals).toHaveLength(8);
  });
});
