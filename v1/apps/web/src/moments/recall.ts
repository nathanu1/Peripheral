/**
 * Finding a Moment again from a few words: "where are my keys?", "car", "the red mug".
 * Pure functions; the store and the screens call these.
 */
import { isPerson } from '../policy/labels';
import { goalClass, normalizeGoal } from '../policy/match';
import type { Moment } from './types';

const FILLER = new Set([
  'where',
  'wheres',
  'is',
  'are',
  'was',
  'were',
  'did',
  'do',
  'i',
  'my',
  'the',
  'a',
  'an',
  'put',
  'leave',
  'left',
  'park',
  'parked',
  'find',
  'show',
  'me',
  'last',
  'see',
  'seen',
  'saw',
  'it',
  'that',
  'this',
  'please',
  'have',
  'you',
  'of',
  'to',
]);

/** The words of a question that could name a thing. */
export function queryTerms(query: string): string[] {
  return normalizeGoal(query)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((word) => word && !FILLER.has(word));
}

const singular = (word: string) => (word.length > 3 ? word.replace(/s$/, '') : word);

/**
 * The most recent Moment a question refers to, or null. A name the user gave wins over a
 * class match, so "my inhaler" finds the thing they called an inhaler even though the
 * detector saw a bottle.
 */
export function findMoment(
  query: string,
  moments: readonly Moment[],
  classes: readonly string[],
): Moment | null {
  const terms = queryTerms(query);
  if (!terms.length) return null;
  // A person is never saved; if a record of one ever existed it must still never be found.
  const newest = moments.filter((m) => !isPerson(m.label)).sort((a, b) => b.savedAt - a.savedAt);

  const byName = newest.find((moment) => {
    const words = queryTerms(moment.name).map(singular);
    return words.length > 0 && words.every((word) => terms.map(singular).includes(word));
  });
  if (byName) return byName;

  const wanted = goalClass(terms.join(' '), classes);
  return (wanted && newest.find((moment) => moment.label === wanted)) || null;
}

export interface MomentGroup {
  place: string;
  moments: Moment[];
}

/** Moments grouped by place, newest place first, newest Moment first inside each. */
export function groupByPlace(moments: readonly Moment[]): MomentGroup[] {
  const groups = new Map<string, Moment[]>();
  for (const moment of [...moments].sort((a, b) => b.savedAt - a.savedAt)) {
    const list = groups.get(moment.place) ?? [];
    list.push(moment);
    groups.set(moment.place, list);
  }
  return [...groups].map(([place, list]) => ({ place, moments: list }));
}

/** One entry per distinct thing, newest first: what the glasses list offers to find. */
export function latestThings(moments: readonly Moment[], limit = 6): Moment[] {
  const seen = new Set<string>();
  const things: Moment[] = [];
  for (const moment of [...moments].sort((a, b) => b.savedAt - a.savedAt)) {
    const key = moment.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    things.push(moment);
    if (things.length >= limit) break;
  }
  return things;
}

export function placesOf(moments: readonly Moment[]): string[] {
  return [...new Set(groupByPlace(moments).map((group) => group.place))].filter(Boolean);
}

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago". */
export function timeAgo(now: number, then: number): string {
  const minutes = Math.floor(Math.max(0, now - then) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** One line for a card: "Kitchen · 5 min ago", or just the time when no place was given. */
export function whereWhen(moment: Moment, now: number): string {
  const when = timeAgo(now, moment.savedAt);
  return moment.place ? `${moment.place} · ${when}` : when;
}
