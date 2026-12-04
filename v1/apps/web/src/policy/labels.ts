/** Scores below this are shown as "Possibly …", never as a bare claim (policy rule 7). */
export const LOW_CONFIDENCE = 0.55;
export const MAX_LABEL_CHARS = 24;

/** People are never labelled, matched or sent (policy rule 8). */
export function isPerson(label: string): boolean {
  return label === 'person';
}

const FRIENDLY: Record<string, string> = {
  'cell phone': 'phone',
  tv: 'TV',
  'potted plant': 'plant',
  'dining table': 'table',
  couch: 'sofa',
  'hair drier': 'hair dryer',
  'sports ball': 'ball',
  'wine glass': 'wine glass',
};

function sentenceCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The words shown for a detector class: plain, sentence case, at most 24 characters. */
export function displayName(label: string): string {
  const name = FRIENDLY[label] ?? label;
  return name.length <= MAX_LABEL_CHARS
    ? name
    : name.slice(0, name.lastIndexOf(' ', MAX_LABEL_CHARS));
}

/** The name a saved thing starts with: the plain class name, capitalized ("Cell phone" → "Phone"). */
export function thingName(label: string): string {
  return sentenceCase(displayName(label));
}

export interface LabelText {
  text: string;
  unsure: boolean;
}

export function labelText(label: string, score: number): LabelText {
  const unsure = score < LOW_CONFIDENCE;
  const name = displayName(label);
  return { text: unsure ? `Possibly ${name}` : sentenceCase(name), unsure };
}
