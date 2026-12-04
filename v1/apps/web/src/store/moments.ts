import { create } from 'zustand';
import { captureCrop, cropRegion, personInShot } from '../moments/crop';
import * as db from '../moments/db';
import { MAX_MOMENTS, type Moment } from '../moments/types';
import { isPerson, thingName } from '../policy/labels';
import { useSettings } from './settings';
import { useTracks } from './tracks';

interface MomentsState {
  moments: Moment[];
  loaded: boolean;
  /** The Moment being looked for with the camera, if any. Not stored. */
  seeking: Moment | null;
}

export const useMoments = create<MomentsState>(() => ({
  moments: [],
  loaded: false,
  seeking: null,
}));

let loading: Promise<void> | null = null;

export function loadMoments(): Promise<void> {
  loading ??= db
    .allMoments()
    .then((moments) => useMoments.setState({ moments, loaded: true }))
    .catch(() => useMoments.setState({ loaded: true })); // private mode: nothing saved, nothing lost
  return loading;
}

/**
 * Remember one tracked object: the only way anything from the camera is ever stored.
 * Called from an explicit Remember action, never on its own. A person is refused, and if a
 * person is anywhere in the shot the Moment is kept without a picture.
 */
export async function rememberTrack(trackId: number): Promise<Moment | null> {
  const { tracks } = useTracks.getState();
  const track = tracks.find((t) => t.id === trackId);
  if (!track || isPerson(track.label)) return null;

  const region = cropRegion(track.box);
  const video = document.querySelector<HTMLVideoElement>('video[data-testid="camera"]');
  const image = video && !personInShot(region, tracks) ? await captureCrop(video, region) : null;

  const moment: Moment = {
    id: crypto.randomUUID(),
    label: track.label,
    name: thingName(track.label),
    place: useSettings.getState().place.trim(),
    savedAt: Date.now(),
    image,
  };
  await loadMoments();
  await db.putMoment(moment);
  const moments = [...useMoments.getState().moments, moment];
  // Keep the newest 200; the oldest fall away so storage cannot grow without bound.
  const excess = moments
    .sort((a, b) => a.savedAt - b.savedAt)
    .splice(0, Math.max(0, moments.length - MAX_MOMENTS));
  await Promise.all(excess.map((old) => db.deleteMoment(old.id)));
  useMoments.setState({ moments });
  return moment;
}

export async function renameMoment(id: string, name: string) {
  const clean = name.trim().slice(0, 40);
  const current = useMoments.getState().moments.find((m) => m.id === id);
  if (!current || !clean || clean === current.name) return;
  const next = { ...current, name: clean };
  await db.putMoment(next);
  useMoments.setState((s) => ({ moments: s.moments.map((m) => (m.id === id ? next : m)) }));
}

export async function forgetMoment(id: string) {
  await db.deleteMoment(id);
  useMoments.setState((s) => ({
    moments: s.moments.filter((m) => m.id !== id),
    seeking: s.seeking?.id === id ? null : s.seeking,
  }));
}

export async function forgetEverything() {
  await db.clearMoments();
  useMoments.setState({ moments: [], seeking: null });
}

export const seek = (moment: Moment | null) => useMoments.setState({ seeking: moment });
