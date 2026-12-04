/**
 * The frame pump. For each new camera frame, if the worker is free, hand it a downscaled
 * copy; otherwise drop the frame. Pixels are resized by the browser and transferred, not
 * copied through JavaScript. Nothing is kept.
 */
import { detect, detectionStopped, detectorReady } from '../perception/client';
import { bench } from '../store/bench';
import { pruneTracks, resetTracks, useTracks } from '../store/tracks';

const INPUT = 640;

type FrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

export function startPump(video: HTMLVideoElement): () => void {
  const source = video as FrameVideo;
  let running = true;
  let handle = 0;
  const usesVideoFrames = typeof source.requestVideoFrameCallback === 'function';

  const schedule = () => {
    if (!running) return;
    handle = usesVideoFrames
      ? source.requestVideoFrameCallback!(tick)
      : requestAnimationFrame(tick);
  };

  const tick = () => {
    if (!running) return;
    schedule();
    const now = performance.now();
    pruneTracks(now);
    if (!video.videoWidth || video.paused || document.hidden || !detectorReady()) return;
    const { frame } = useTracks.getState();
    if (frame.w !== video.videoWidth || frame.h !== video.videoHeight) {
      useTracks.setState({ frame: { w: video.videoWidth, h: video.videoHeight } });
    }
    const started = performance.now();
    createImageBitmap(video, { resizeWidth: INPUT, resizeHeight: INPUT, resizeQuality: 'low' })
      .then((bitmap) => {
        bench.capture.push(performance.now() - started);
        if (!running) return bitmap.close();
        return detect(bitmap, now);
      })
      .catch(() => undefined); // a frame that cannot be grabbed is simply skipped
  };

  schedule();
  return () => {
    running = false;
    if (usesVideoFrames) source.cancelVideoFrameCallback?.(handle);
    else cancelAnimationFrame(handle);
    detectionStopped();
    resetTracks();
  };
}
