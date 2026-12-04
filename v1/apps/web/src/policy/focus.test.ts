import { describe, expect, it } from 'vitest';
import type { Track } from '../tracking/types';
import { selectFocus } from './focus';
import { displayName, labelText } from './labels';
import { addGoals, goalClass, matchGoal, parseGoals } from './match';

const CLASSES = ['person', 'bottle', 'cup', 'banana', 'cell phone', 'potted plant'];
let id = 0;
const track = (label: string, score = 0.9, confirmed = true): Track => ({
  id: ++id,
  label,
  score,
  confirmed,
  box: { x: 0, y: 0, w: 0.1, h: 0.1 },
  hits: 3,
  firstSeen: 0,
  lastSeen: 0,
});

describe('goal matching', () => {
  it('parses typed and spoken lists', () => {
    expect(parseGoals('Oat milk, eggs and  basil')).toEqual(['oat milk', 'eggs', 'basil']);
  });

  it('adds without duplicates and stops at eight', () => {
    expect(addGoals(['cup'], 'cup, bottle')).toEqual(['cup', 'bottle']);
    expect(addGoals([], 'a,b,c,d,e,f,g,h,i,j')).toHaveLength(8);
  });

  it('maps goals to detector classes through plurals and synonyms', () => {
    expect(goalClass('bottles', CLASSES)).toBe('bottle');
    expect(goalClass('mug', CLASSES)).toBe('cup');
    expect(goalClass('my phone', CLASSES)).toBe('cell phone');
    expect(goalClass('oat milk', CLASSES)).toBe('bottle');
    expect(goalClass('basil', CLASSES)).toBeNull();
  });

  it('never matches a person, whatever the list says', () => {
    expect(goalClass('person', CLASSES)).toBeNull();
    expect(matchGoal('person', ['person', 'people'], CLASSES)).toBeNull();
  });
});

describe('rule 2: at most 3 labels; extra matches are outline-only', () => {
  it('labels the three strongest and outlines the rest', () => {
    const tracks = [0.5, 0.9, 0.7, 0.8, 0.6].map((score) => track('bottle', score));
    const { labelled, outlined, keep } = selectFocus(tracks, ['bottle'], CLASSES);
    expect(labelled).toHaveLength(3);
    expect(labelled).toEqual([tracks[1]!.id, tracks[3]!.id, tracks[2]!.id]);
    expect(outlined).toHaveLength(2);
    expect(keep).toHaveLength(5);
  });

  it('keeps labels where they are when scores change', () => {
    const tracks = [0.9, 0.8, 0.7, 0.6].map((score) => track('bottle', score));
    const first = selectFocus(tracks, ['bottle'], CLASSES);
    tracks[3]!.score = 0.99;
    const second = selectFocus(tracks, ['bottle'], CLASSES, first.labelled);
    expect(second.labelled).toEqual(first.labelled);
  });

  it('ignores unconfirmed tracks and objects that are not on the list', () => {
    const tracks = [track('bottle', 0.9, false), track('cup'), track('banana')];
    const { labelled, keep } = selectFocus(tracks, ['banana'], CLASSES);
    expect(labelled).toEqual([tracks[2]!.id]);
    expect(keep).toEqual([tracks[2]!.id]);
  });
});

describe('rule 8: people are never matched and never dimmed', () => {
  it('keeps every person out of the dim, without a label or outline', () => {
    const person = track('person');
    const cup = track('cup');
    const { labelled, outlined, keep, goalOf } = selectFocus(
      [person, cup],
      ['person', 'cup'],
      CLASSES,
    );
    expect(keep).toContain(person.id);
    expect(labelled).toEqual([cup.id]);
    expect(outlined).toEqual([]);
    expect(goalOf[person.id]).toBeUndefined();
  });
});

describe('label text', () => {
  it('uses one calm name in sentence case', () => {
    expect(labelText('cup', 0.9)).toEqual({ text: 'Cup', unsure: false });
    expect(labelText('cell phone', 0.9).text).toBe('Phone');
    expect(labelText('tv', 0.9).text).toBe('TV');
  });

  it('says "Possibly" below the confidence threshold', () => {
    expect(labelText('potted plant', 0.4)).toEqual({ text: 'Possibly plant', unsure: true });
  });

  it('never exceeds 24 characters or cuts a word', () => {
    expect(displayName('a very long detector class name indeed')).toBe('a very long detector');
  });
});
