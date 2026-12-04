/**
 * Owns the camera stream. Nothing here records, stores or sends a frame.
 * Pausing stops the tracks, so the device's own camera indicator goes off too.
 */
import { useCamera } from '../store/camera';
import { classifyCameraError } from './errors';

const CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: {
    facingMode: { ideal: 'environment' },
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 30 },
  },
};

// Each start, pause or release bumps this, so a slow getUserMedia can't land after the user moved on.
let generation = 0;
let suspended = false;

function release() {
  useCamera
    .getState()
    .stream?.getTracks()
    .forEach((track) => track.stop());
}

export async function startCamera(): Promise<void> {
  const mine = ++generation;
  suspended = false;
  release();
  useCamera.setState({ status: 'starting', error: null, stream: null });
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('No camera API');
    const stream = await navigator.mediaDevices.getUserMedia(CONSTRAINTS);
    if (mine !== generation) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    stream.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (mine === generation)
        useCamera.setState({ status: 'error', error: 'noCamera', stream: null });
    });
    useCamera.setState({ status: 'live', stream });
  } catch (error) {
    if (mine !== generation) return;
    useCamera.setState({ status: 'error', error: classifyCameraError(error), stream: null });
  }
}

/** The user's Pause: all processing stops until they resume. */
export function pauseCamera() {
  generation++;
  suspended = false;
  release();
  useCamera.setState({ status: 'paused', error: null, notice: null, stream: null });
}

/** Turn the camera off without it counting as a user pause (leaving the screen). */
export function stopCamera() {
  generation++;
  suspended = false;
  release();
  useCamera.setState({ status: 'off', error: null, notice: null, stream: null });
}

/** Release the camera while the page is hidden, and take it back when the page returns. */
export function handleVisibility(hidden: boolean) {
  const { status } = useCamera.getState();
  if (hidden && (status === 'live' || status === 'starting')) {
    stopCamera();
    suspended = true;
  } else if (!hidden && suspended) {
    void startCamera();
  }
}
