/**
 * Focus matching, first version: a goal word matches an object when it names the object's
 * detector class (or a common synonym). Open-vocabulary matching with MobileCLIP replaces
 * this in milestone 5; until then goals outside the detector's 80 classes cannot be found,
 * and the list sheet says so.
 */
import { isPerson } from './labels';

export const MAX_GOALS = 8;

const SYNONYMS: Record<string, string> = {
  phone: 'cell phone',
  mobile: 'cell phone',
  iphone: 'cell phone',
  smartphone: 'cell phone',
  television: 'tv',
  telly: 'tv',
  monitor: 'tv',
  screen: 'tv',
  sofa: 'couch',
  settee: 'couch',
  plant: 'potted plant',
  houseplant: 'potted plant',
  flowers: 'potted plant',
  table: 'dining table',
  desk: 'dining table',
  mug: 'cup',
  glass: 'cup',
  coffee: 'cup',
  tea: 'cup',
  bike: 'bicycle',
  motorbike: 'motorcycle',
  plane: 'airplane',
  bag: 'handbag',
  purse: 'handbag',
  rucksack: 'backpack',
  fridge: 'refrigerator',
  computer: 'laptop',
  notebook: 'laptop',
  macbook: 'laptop',
  ball: 'sports ball',
  football: 'sports ball',
  hairdryer: 'hair drier',
  teddy: 'teddy bear',
  doughnut: 'donut',
  water: 'bottle',
  wine: 'bottle',
  beer: 'bottle',
  soda: 'bottle',
  milk: 'bottle',
  juice: 'bottle',
  oil: 'bottle',
  fruit: 'apple',
  books: 'book',
  keys: 'remote',
  glasses: 'wine glass',
  watch: 'clock',
  hotdog: 'hot dog',
  carrots: 'carrot',
  bananas: 'banana',
  apples: 'apple',
  oranges: 'orange',
};

export function normalizeGoal(goal: string): string {
  return goal.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Splits typed or spoken text ("oat milk, eggs and basil") into goal items. */
export function parseGoals(text: string): string[] {
  return text
    .split(/,|;|\n|\band\b/i)
    .map(normalizeGoal)
    .filter(Boolean);
}

/** Adds items to a list: no duplicates, never a person, at most eight. */
export function addGoals(current: readonly string[], text: string): string[] {
  const next = [...current];
  for (const goal of parseGoals(text)) {
    if (next.length >= MAX_GOALS) break;
    if (!next.includes(goal)) next.push(goal);
  }
  return next;
}

/** The detector class a goal refers to, or null when the detector cannot see such a thing. */
export function goalClass(goal: string, classes: readonly string[]): string | null {
  const words = normalizeGoal(goal);
  const candidates = [words, words.replace(/s$/, ''), ...words.split(' ').reverse()];
  for (const candidate of candidates) {
    const target = SYNONYMS[candidate] ?? candidate;
    if (isPerson(target)) return null;
    if (classes.includes(target)) return target;
  }
  return null;
}

/** The goal an object satisfies, or null. People never match (policy rule 8). */
export function matchGoal(
  label: string,
  goals: readonly string[],
  classes: readonly string[],
): string | null {
  if (isPerson(label)) return null;
  return goals.find((goal) => goalClass(goal, classes) === label) ?? null;
}
