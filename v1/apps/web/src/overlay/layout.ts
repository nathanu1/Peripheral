/**
 * Where a label sits (policy rules 3 to 5).
 * A label goes beside its object, clear of it by `gap`, joined by a leader line. It never
 * covers another object. Once placed, it keeps its side until that side stops working and
 * a better one has held for half a second.
 */
import { clamp, contains, intersects, overlapArea, type Rect, type Size } from './geometry';

export type Side = 'right' | 'left' | 'below' | 'above';
const SIDES: Side[] = ['right', 'left', 'below', 'above'];
/** Multiples of the gap to try. Beyond the first, the label is "outside" on a longer leader. */
const REACH = [1, 2.5, 5];

export interface PlacementKey {
  side: Side;
  reach: number;
}

export interface Placement extends PlacementKey {
  /** The label's rectangle. */
  rect: Rect;
  /** Leader end on the object's edge (the dot). */
  anchor: { x: number; y: number };
  /** Leader end on the label's edge. */
  attach: { x: number; y: number };
  /** False when no clean position exists and this is the least bad one. */
  clean: boolean;
}

export interface PlaceInput {
  object: Rect;
  size: Size;
  /** Other objects and already-placed labels. */
  obstacles: readonly Rect[];
  /** Where labels may go: the view, less safe areas and controls. */
  bounds: Rect;
  /** Clearance from the object's edge. 24 px on a phone; set per display. */
  gap: number;
}

function candidate(
  { object, size, bounds, gap }: PlaceInput,
  { side, reach }: PlacementKey,
): Omit<Placement, 'clean'> {
  const distance = gap * reach;
  const cx = object.x + object.w / 2;
  const cy = object.y + object.h / 2;
  let x: number;
  let y: number;
  if (side === 'right' || side === 'left') {
    x = side === 'right' ? object.x + object.w + distance : object.x - distance - size.w;
    // Slide along the edge to stay in bounds; the leader still meets the object.
    y = clamp(cy - size.h / 2, bounds.y, bounds.y + bounds.h - size.h);
  } else {
    y = side === 'below' ? object.y + object.h + distance : object.y - distance - size.h;
    x = clamp(cx - size.w / 2, bounds.x, bounds.x + bounds.w - size.w);
  }
  const rect = { x, y, w: size.w, h: size.h };
  const lx = x + size.w / 2;
  const ly = y + size.h / 2;
  const anchor =
    side === 'right'
      ? { x: object.x + object.w, y: clamp(ly, object.y, object.y + object.h) }
      : side === 'left'
        ? { x: object.x, y: clamp(ly, object.y, object.y + object.h) }
        : side === 'below'
          ? { x: clamp(lx, object.x, object.x + object.w), y: object.y + object.h }
          : { x: clamp(lx, object.x, object.x + object.w), y: object.y };
  const attach =
    side === 'right'
      ? { x, y: clamp(anchor.y, y, y + size.h) }
      : side === 'left'
        ? { x: x + size.w, y: clamp(anchor.y, y, y + size.h) }
        : side === 'below'
          ? { x: clamp(anchor.x, x, x + size.w), y }
          : { x: clamp(anchor.x, x, x + size.w), y: y + size.h };
  return { side, reach, rect, anchor, attach };
}

function isClean(input: PlaceInput, rect: Rect): boolean {
  return contains(input.bounds, rect) && !input.obstacles.some((o) => intersects(o, rect));
}

/** Evaluate one specific position for the current geometry. */
export function placeAt(input: PlaceInput, key: PlacementKey): Placement {
  const c = candidate(input, key);
  return { ...c, clean: isClean(input, c.rect) };
}

/** The best position right now, ignoring history. */
export function placeLabel(input: PlaceInput): Placement {
  let fallback: Placement | null = null;
  let fallbackCost = Infinity;
  for (const reach of REACH) {
    for (const side of SIDES) {
      const placement = placeAt(input, { side, reach });
      if (placement.clean) return placement;
      // No clean spot yet: remember the one that covers the least, pulled back into view.
      const rect = {
        ...placement.rect,
        x: clamp(placement.rect.x, input.bounds.x, input.bounds.x + input.bounds.w - input.size.w),
        y: clamp(placement.rect.y, input.bounds.y, input.bounds.y + input.bounds.h - input.size.h),
      };
      const cost =
        input.obstacles.reduce((sum, o) => sum + overlapArea(o, rect), 0) * 4 +
        overlapArea(input.object, rect) +
        reach;
      if (cost < fallbackCost) {
        fallbackCost = cost;
        fallback = { ...placement, rect, clean: false };
      }
    }
  }
  return fallback!;
}

export const HYSTERESIS_MS = 500;

/** Remembers where one label sits and applies the half-second rule before moving it. */
export class LabelPlacer {
  private key: PlacementKey | null = null;
  private pending: PlacementKey | null = null;
  private pendingSince = 0;

  /** Returns the placement to draw, and whether the label just changed position. */
  update(input: PlaceInput, now: number): { placement: Placement; moved: boolean } {
    if (!this.key) {
      const placement = placeLabel(input);
      this.key = { side: placement.side, reach: placement.reach };
      return { placement, moved: false };
    }
    const current = placeAt(input, this.key);
    if (current.clean) {
      this.pending = null;
      return { placement: current, moved: false };
    }
    const ideal = placeLabel(input);
    const same = ideal.side === this.key.side && ideal.reach === this.key.reach;
    if (same || !ideal.clean) {
      // Nothing better exists. Stay put rather than hop between two bad options.
      this.pending = null;
      return { placement: same ? ideal : fallbackInView(input, current), moved: false };
    }
    if (!this.pending || this.pending.side !== ideal.side || this.pending.reach !== ideal.reach) {
      this.pending = { side: ideal.side, reach: ideal.reach };
      this.pendingSince = now;
    } else if (now - this.pendingSince >= HYSTERESIS_MS) {
      this.key = this.pending;
      this.pending = null;
      return { placement: ideal, moved: true };
    }
    return { placement: fallbackInView(input, current), moved: false };
  }
}

function fallbackInView(input: PlaceInput, placement: Placement): Placement {
  const { bounds, size } = input;
  return {
    ...placement,
    rect: {
      ...placement.rect,
      x: clamp(placement.rect.x, bounds.x, bounds.x + bounds.w - size.w),
      y: clamp(placement.rect.y, bounds.y, bounds.y + bounds.h - size.h),
    },
  };
}
