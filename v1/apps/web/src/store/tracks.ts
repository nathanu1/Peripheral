import { create } from 'zustand';
import { IouTracker } from '../tracking/iou-tracker';
import type { Detection, Track } from '../tracking/types';

interface TracksState {
  tracks: Track[];
  /** Camera frame size in pixels, for mapping boxes onto the picture. */
  frame: { w: number; h: number };
}

export const useTracks = create<TracksState>(() => ({ tracks: [], frame: { w: 0, h: 0 } }));

const tracker = new IouTracker();

export function ingestDetections(detections: readonly Detection[], timeMs: number) {
  useTracks.setState({ tracks: tracker.update(detections, timeMs) });
}

export function pruneTracks(timeMs: number) {
  const before = useTracks.getState().tracks.length;
  const tracks = tracker.prune(timeMs);
  if (tracks.length !== before) useTracks.setState({ tracks });
}

export function resetTracks() {
  tracker.reset();
  useTracks.setState({ tracks: [] });
}
