/** A box in normalized frame coordinates: 0 to 1, origin at the top left of the camera frame. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One detector result for one frame. */
export interface Detection {
  box: Box;
  classId: number;
  /** Lower-case class name from the detector, e.g. "potted plant". */
  label: string;
  score: number;
}

/** An object followed across frames, with a stable id and a smoothed box. */
export interface Track {
  id: number;
  label: string;
  /** Smoothed confidence, 0 to 1. */
  score: number;
  /** Smoothed box. */
  box: Box;
  /** Seen in enough frames to be shown. */
  confirmed: boolean;
  hits: number;
  firstSeen: number;
  lastSeen: number;
}

export function iou(a: Box, b: Box): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = a.w * a.h + b.w * b.h - inter;
  return union > 0 ? inter / union : 0;
}
