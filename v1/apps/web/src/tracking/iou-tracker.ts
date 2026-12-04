/**
 * Follows detections across frames by box overlap, gives each object a stable id, and
 * smooths its box with a 1€ filter. Pure: time comes in as an argument.
 */
import { DEFAULT_ONE_EURO, OneEuroFilter, type OneEuroOptions } from './one-euro';
import { iou, type Box, type Detection, type Track } from './types';

export interface TrackerOptions {
  /** Minimum overlap to treat a detection as the same object. */
  matchIou: number;
  /** A detection of a different class must overlap this much to be taken as the same object. */
  crossClassIou: number;
  /** Frames an object must be seen in before it is confirmed. */
  confirmHits: number;
  /** An unseen object is kept this long, so a missed frame does not drop it. */
  maxAgeMs: number;
  /** Set false to pass boxes through unsmoothed (used to measure what the filter buys). */
  smooth: boolean;
  filter: OneEuroOptions;
}

export const DEFAULT_TRACKER: TrackerOptions = {
  matchIou: 0.25,
  crossClassIou: 0.6,
  confirmHits: 2,
  maxAgeMs: 900,
  smooth: true,
  filter: DEFAULT_ONE_EURO,
};

interface Internal extends Track {
  raw: Box;
  filters: [OneEuroFilter, OneEuroFilter, OneEuroFilter, OneEuroFilter];
  votes: Map<string, number>;
}

export class IouTracker {
  private tracks: Internal[] = [];
  private nextId = 1;
  private lastUpdate = 0;
  private period = 0;
  private readonly options: TrackerOptions;

  constructor(options: Partial<TrackerOptions> = {}) {
    this.options = { ...DEFAULT_TRACKER, ...options };
  }

  /** Feed one frame of detections. Returns every live track, confirmed or not. */
  update(detections: readonly Detection[], timeMs: number): Track[] {
    const { matchIou, crossClassIou, confirmHits } = this.options;
    if (this.lastUpdate) {
      // A long silence (a paused page, a stalled worker) is not the detector's pace.
      const gap = Math.min(timeMs - this.lastUpdate, 1000);
      this.period = this.period ? this.period * 0.7 + gap * 0.3 : gap;
    }
    this.lastUpdate = timeMs;

    // Greedy matching, best overlap first.
    const pairs: { t: number; d: number; overlap: number }[] = [];
    this.tracks.forEach((track, t) => {
      detections.forEach((detection, d) => {
        const overlap = iou(track.raw, detection.box);
        const needed = detection.label === track.label ? matchIou : crossClassIou;
        if (overlap >= needed) pairs.push({ t, d, overlap });
      });
    });
    pairs.sort((a, b) => b.overlap - a.overlap);
    const usedTracks = new Set<number>();
    const usedDetections = new Set<number>();
    for (const { t, d } of pairs) {
      if (usedTracks.has(t) || usedDetections.has(d)) continue;
      usedTracks.add(t);
      usedDetections.add(d);
      this.absorb(this.tracks[t]!, detections[d]!, timeMs);
    }

    detections.forEach((detection, d) => {
      if (!usedDetections.has(d)) this.tracks.push(this.create(detection, timeMs));
    });

    // A slow detector gets a longer grace period, so identities survive between its frames.
    const maxAge = Math.max(this.options.maxAgeMs, this.period * 3);
    this.tracks = this.tracks.filter((track) => timeMs - track.lastSeen <= maxAge);
    for (const track of this.tracks) track.confirmed ||= track.hits >= confirmHits;
    return this.snapshot();
  }

  /** Drop tracks that have gone stale without a new frame arriving (e.g. detection stalled). */
  prune(timeMs: number): Track[] {
    const maxAge = Math.max(this.options.maxAgeMs, this.period * 3);
    this.tracks = this.tracks.filter((track) => timeMs - track.lastSeen <= maxAge);
    return this.snapshot();
  }

  reset() {
    this.tracks = [];
    this.lastUpdate = 0;
    this.period = 0;
  }

  snapshot(): Track[] {
    return this.tracks.map(({ id, label, score, box, confirmed, hits, firstSeen, lastSeen }) => ({
      id,
      label,
      score,
      box: { ...box },
      confirmed,
      hits,
      firstSeen,
      lastSeen,
    }));
  }

  private create(detection: Detection, timeMs: number): Internal {
    const make = () => new OneEuroFilter(this.options.filter);
    const track: Internal = {
      id: this.nextId++,
      label: detection.label,
      score: detection.score,
      box: { ...detection.box },
      raw: { ...detection.box },
      confirmed: this.options.confirmHits <= 1,
      hits: 0,
      firstSeen: timeMs,
      lastSeen: timeMs,
      filters: [make(), make(), make(), make()],
      votes: new Map(),
    };
    this.absorb(track, detection, timeMs);
    return track;
  }

  private absorb(track: Internal, detection: Detection, timeMs: number) {
    const { box } = detection;
    track.raw = { ...box };
    track.hits += 1;
    track.lastSeen = timeMs;
    track.score = track.hits === 1 ? detection.score : track.score * 0.7 + detection.score * 0.3;

    // The label is a vote over recent frames, so one odd frame cannot rename an object.
    track.votes.set(detection.label, (track.votes.get(detection.label) ?? 0) + detection.score);
    let best = track.label;
    let bestVotes = track.votes.get(best) ?? 0;
    for (const [label, votes] of track.votes) {
      if (votes > bestVotes) [best, bestVotes] = [label, votes];
    }
    track.label = best;

    if (!this.options.smooth) {
      track.box = { ...box };
      return;
    }
    // Filter the center and size separately: centers jitter less than edges do.
    const [fx, fy, fw, fh] = track.filters;
    const cx = fx.filter(box.x + box.w / 2, timeMs);
    const cy = fy.filter(box.y + box.h / 2, timeMs);
    const w = fw.filter(box.w, timeMs);
    const h = fh.filter(box.h, timeMs);
    track.box = { x: cx - w / 2, y: cy - h / 2, w, h };
  }
}
