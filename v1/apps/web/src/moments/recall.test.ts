import { describe, expect, it } from 'vitest';
import { findMoment, groupByPlace, latestThings, queryTerms, timeAgo, whereWhen } from './recall';
import type { Moment } from './types';

const CLASSES = ['bottle', 'cup', 'car', 'remote', 'cell phone', 'person'];
const moment = (patch: Partial<Moment>): Moment => ({
  id: String(patch.savedAt ?? 0),
  label: 'cup',
  name: 'cup',
  place: '',
  savedAt: 0,
  image: null,
  ...patch,
});

describe('queryTerms', () => {
  it('keeps only the words that could name a thing', () => {
    expect(queryTerms('Where are my keys?')).toEqual(['keys']);
    expect(queryTerms('where did I park the car')).toEqual(['car']);
    expect(queryTerms('  ')).toEqual([]);
  });
});

describe('findMoment', () => {
  const moments = [
    moment({ label: 'car', name: 'car', place: 'Level 3', savedAt: 100 }),
    moment({ label: 'car', name: 'car', place: 'Street', savedAt: 300 }),
    moment({ label: 'bottle', name: 'my inhaler', place: 'Desk', savedAt: 200 }),
    moment({ label: 'cell phone', name: 'phone', savedAt: 50 }),
  ];

  it('returns the most recent Moment of that kind of thing', () => {
    expect(findMoment('where did I park my car?', moments, CLASSES)?.place).toBe('Street');
  });

  it('understands everyday words for a class', () => {
    expect(findMoment('where is my mobile', moments, CLASSES)?.name).toBe('phone');
  });

  it('prefers the name the user gave over the detector class', () => {
    expect(findMoment('where is my inhaler', moments, CLASSES)?.place).toBe('Desk');
    // Asking for a bottle still finds it by class.
    expect(findMoment('bottle', moments, CLASSES)?.name).toBe('my inhaler');
  });

  it('returns null when nothing matches or nothing was asked', () => {
    expect(findMoment('where is my umbrella', moments, CLASSES)).toBeNull();
    expect(findMoment('where is it', moments, CLASSES)).toBeNull();
    expect(findMoment('car', [], CLASSES)).toBeNull();
  });

  it('never finds a person', () => {
    const withPerson = [...moments, moment({ label: 'person', name: 'person', savedAt: 999 })];
    expect(findMoment('person', withPerson, CLASSES)?.label).not.toBe('person');
  });
});

describe('grouping', () => {
  const moments = [
    moment({ name: 'cup', place: 'Kitchen', savedAt: 1 }),
    moment({ name: 'car', place: 'Street', savedAt: 5 }),
    moment({ name: 'Cup', place: 'Kitchen', savedAt: 9 }),
    moment({ name: 'remote', place: '', savedAt: 3 }),
  ];

  it('groups by place, newest first', () => {
    const groups = groupByPlace(moments);
    expect(groups.map((g) => g.place)).toEqual(['Kitchen', 'Street', '']);
    expect(groups[0]!.moments.map((m) => m.savedAt)).toEqual([9, 1]);
  });

  it('offers each thing once, newest sighting first', () => {
    expect(latestThings(moments).map((m) => [m.name, m.savedAt])).toEqual([
      ['Cup', 9],
      ['car', 5],
      ['remote', 3],
    ]);
    expect(latestThings(moments, 2)).toHaveLength(2);
  });
});

describe('timeAgo', () => {
  const MIN = 60_000;
  it('reads naturally at every scale', () => {
    expect(timeAgo(1000, 900)).toBe('just now');
    expect(timeAgo(5 * MIN, 0)).toBe('5 min ago');
    expect(timeAgo(3 * 60 * MIN, 0)).toBe('3 h ago');
    expect(timeAgo(30 * 60 * MIN, 0)).toBe('yesterday');
    expect(timeAgo(4 * 24 * 60 * MIN, 0)).toBe('4 days ago');
    expect(timeAgo(0, 500)).toBe('just now'); // a clock that went backwards
  });

  it('puts the place first when there is one', () => {
    expect(whereWhen(moment({ place: 'Kitchen', savedAt: 0 }), 5 * MIN)).toBe(
      'Kitchen · 5 min ago',
    );
    expect(whereWhen(moment({ savedAt: 0 }), 5 * MIN)).toBe('5 min ago');
  });
});
