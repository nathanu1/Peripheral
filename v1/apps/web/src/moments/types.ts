/**
 * A Moment is the one thing Peripheral stores: something the user chose to remember.
 * It is created only by an explicit Remember action, kept only on this device, and can be
 * deleted at any time. Nothing else from the camera is ever saved.
 */
export interface Moment {
  id: string;
  /** Detector class at the time, e.g. "cup". Never "person". */
  label: string;
  /** What the user calls it. Starts as the class name; they can rename it ("my inhaler"). */
  name: string;
  /** Where the user said they were, e.g. "Kitchen". May be empty. */
  place: string;
  savedAt: number;
  /** A small picture of the object. Left out when a person was in the shot. */
  image: Blob | null;
}

export const MAX_MOMENTS = 200;
