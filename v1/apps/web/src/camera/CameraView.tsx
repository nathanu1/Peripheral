import { useEffect, useRef } from 'react';
import { useCamera } from '../store/camera';
import { startPump } from './pump';

/** Full-bleed live picture. The compositor draws it; we never repaint frames on the main thread. */
export function CameraView() {
  const ref = useRef<HTMLVideoElement>(null);
  const stream = useCamera((s) => s.stream);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.srcObject = stream;
    if (stream) void video.play().catch(() => undefined); // autoplay can be refused; the next tap plays
    // Frames flow to the perception worker only while this picture is on screen.
    const stopPump = stream ? startPump(video) : undefined;
    return () => {
      stopPump?.();
      video.srcObject = null;
    };
  }, [stream]);

  return (
    <video
      ref={ref}
      data-testid="camera"
      aria-label="Live camera view"
      className="absolute inset-0 size-full object-cover"
      autoPlay
      playsInline
      muted
    />
  );
}
