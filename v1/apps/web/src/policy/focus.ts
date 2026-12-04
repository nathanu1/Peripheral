import type { Track } from '../tracking/types';
import { isPerson } from './labels';
import { matchGoal } from './match';

export const MAX_LABELS = 3;

export interface FocusSelection {
  /** Matches that get an outline and a label. Never more than three. */
  labelled: number[];
  /** Further matches: outlined, no label. */
  outlined: number[];
  /** Everything the dim must spare: all matches, and every person, for safety. */
  keep: number[];
  /** The goal each matched track satisfies. */
  goalOf: Record<number, string>;
}

/**
 * Decides what Focus mode shows. Labels are sticky: a track that already has one keeps it
 * while it still matches, so labels do not hop between objects as scores wobble.
 */
export function selectFocus(
  tracks: readonly Track[],
  goals: readonly string[],
  classes: readonly string[],
  previous: readonly number[] = [],
): FocusSelection {
  const goalOf: Record<number, string> = {};
  const matches: Track[] = [];
  const keep: number[] = [];
  for (const track of tracks) {
    if (!track.confirmed) continue;
    if (isPerson(track.label)) {
      keep.push(track.id);
      continue;
    }
    const goal = matchGoal(track.label, goals, classes);
    if (goal) {
      goalOf[track.id] = goal;
      matches.push(track);
      keep.push(track.id);
    }
  }
  const kept = matches.filter((t) => previous.includes(t.id));
  const fresh = matches.filter((t) => !previous.includes(t.id)).sort((a, b) => b.score - a.score);
  const ordered = [...kept, ...fresh];
  return {
    labelled: ordered.slice(0, MAX_LABELS).map((t) => t.id),
    outlined: ordered.slice(MAX_LABELS).map((t) => t.id),
    keep,
    goalOf,
  };
}
