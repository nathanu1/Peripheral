import { create } from 'zustand';
import type { ErrorKind } from '../camera/errors';

/** `off` covers both "not started yet" and "released because the page is hidden". */
export type CameraStatus = 'off' | 'starting' | 'live' | 'paused' | 'error';

export interface CameraState {
  status: CameraStatus;
  /** Set when status is `error`: there is no picture to show. */
  error: ErrorKind | null;
  /** A non-blocking problem shown over the live picture, raised by a user action. */
  notice: ErrorKind | null;
  stream: MediaStream | null;
}

export const useCamera = create<CameraState>(() => ({
  status: 'off',
  error: null,
  notice: null,
  stream: null,
}));
