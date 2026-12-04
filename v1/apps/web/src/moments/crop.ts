/**
 * Cutting one object out of the current camera frame, for a Moment.
 * The geometry is pure; `captureCrop` is the only part that touches the picture.
 */
import { isPerson } from '../policy/labels';
import type { Box, Track } from '../tracking/types';

const PAD = 0.08;
const MAX_SIDE = 256;

/** The object's box with a little margin, kept inside the frame. Normalized 0 to 1. */
export function cropRegion(box: Box): Box {
  const x = Math.max(0, box.x - box.w * PAD);
  const y = Math.max(0, box.y - box.h * PAD);
  const right = Math.min(1, box.x + box.w * (1 + PAD));
  const bottom = Math.min(1, box.y + box.h * (1 + PAD));
  return { x, y, w: right - x, h: bottom - y };
}

/** True when any person overlaps the region. Then no picture is kept at all. */
export function personInShot(region: Box, tracks: readonly Pick<Track, 'label' | 'box'>[]) {
  return tracks.some(
    ({ label, box }) =>
      isPerson(label) &&
      box.x < region.x + region.w &&
      region.x < box.x + box.w &&
      box.y < region.y + region.h &&
      region.y < box.y + box.h,
  );
}

/** Output size in pixels: the region scaled so its longer side is at most 256. */
export function cropSize(region: Box, frame: { w: number; h: number }) {
  const w = region.w * frame.w;
  const h = region.h * frame.h;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h, 1));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/** A small JPEG of one region of the live picture, or null if it cannot be made. */
export async function captureCrop(video: HTMLVideoElement, region: Box): Promise<Blob | null> {
  const frame = { w: video.videoWidth, h: video.videoHeight };
  if (!frame.w || !frame.h) return null;
  const size = cropSize(region, frame);
  const canvas = document.createElement('canvas');
  canvas.width = size.w;
  canvas.height = size.h;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(
    video,
    region.x * frame.w,
    region.y * frame.h,
    region.w * frame.w,
    region.h * frame.h,
    0,
    0,
    size.w,
    size.h,
  );
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
}
