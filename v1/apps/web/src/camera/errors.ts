/**
 * Every error Peripheral can show: one plain sentence with a fix (brief, section 5).
 * Blocking errors replace the camera view. The rest appear as a notice over it.
 */
export const ERROR_KINDS = [
  'noCamera',
  'denied',
  'busy',
  'tooDark',
  'modelFailed',
  'offline',
] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];

export interface ErrorCopy {
  /** One plain sentence: what is wrong, then the fix. */
  message: string;
  /** Label of the retry button, when retrying can help. */
  action?: string;
  /** Blocking errors mean there is no camera picture to show. */
  blocking: boolean;
}

export const ERROR_COPY: Record<ErrorKind, ErrorCopy> = {
  noCamera: {
    message: 'No camera found. Connect one and try again.',
    action: 'Try again',
    blocking: true,
  },
  denied: {
    message: 'Camera access is off. Allow it in your browser settings, then try again.',
    action: 'Try again',
    blocking: true,
  },
  busy: {
    message: 'Another app is using the camera. Close it and try again.',
    action: 'Try again',
    blocking: true,
  },
  tooDark: { message: 'Too dark. Try more light.', blocking: false },
  modelFailed: {
    message: 'Recognition didn’t load. Check your connection and try again.',
    blocking: false,
  },
  offline: { message: 'You’re offline. Reconnect to ask about this.', blocking: false },
};

export function isErrorKind(value: unknown): value is ErrorKind {
  return typeof value === 'string' && (ERROR_KINDS as readonly string[]).includes(value);
}

/** Maps a getUserMedia rejection to the error we show. */
export function classifyCameraError(error: unknown): ErrorKind {
  const name = error instanceof Error ? error.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied';
    case 'NotReadableError':
    case 'AbortError':
      return 'busy';
    default:
      // NotFoundError, OverconstrainedError, a missing mediaDevices API, and anything unknown.
      return 'noCamera';
  }
}
