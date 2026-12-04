import { useSyncExternalStore } from 'react';
import { createActor, type SnapshotFrom } from 'xstate';
import {
  revealMachine,
  type InteractionState,
  type Point,
  type Resolution,
} from '../policy/reveal-machine';

let resolver: (point: Point) => Resolution = () => ({ kind: 'miss' });

/** The overlay supplies the answer to "what is under this point?". */
export function setResolver(next: (point: Point) => Resolution) {
  resolver = next;
}

export const policy = createActor(revealMachine, {
  input: { resolve: (point) => resolver(point) },
}).start();

export type PolicySnapshot = SnapshotFrom<typeof revealMachine>;

export const interactionOf = (snapshot: PolicySnapshot) =>
  (snapshot.value as { interaction: InteractionState }).interaction;
export const focusOn = (snapshot: PolicySnapshot) =>
  (snapshot.value as { focus: string }).focus === 'focusOn';

const subscribe = (onChange: () => void) => {
  const subscription = policy.subscribe(onChange);
  return () => subscription.unsubscribe();
};

/** Read one value from the policy. The selector must return a primitive or a stable object. */
export function usePolicy<T>(select: (snapshot: PolicySnapshot) => T): T {
  return useSyncExternalStore(subscribe, () => select(policy.getSnapshot()));
}
