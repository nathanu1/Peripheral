import { Aperture } from 'lucide-react';
import { useCamera } from '../store/camera';

/**
 * The only app pixels on an idle screen: a small green dot while the camera is on.
 * It is also the Pause control. When paused it becomes a shutter glyph, so the two
 * states differ by shape as well as color.
 */
export function PrivacyDot({ onToggle }: { onToggle: () => void }) {
  const status = useCamera((s) => s.status);
  if (status !== 'live' && status !== 'paused') return null;
  const paused = status === 'paused';
  return (
    <button
      type="button"
      data-testid="privacy-dot"
      onClick={onToggle}
      aria-label={paused ? 'Camera paused. Resume' : 'Camera on. Pause'}
      className="touch absolute top-[max(env(safe-area-inset-top),0.25rem)] left-1/2 z-30 grid -translate-x-1/2 place-items-center"
    >
      {paused ? (
        <Aperture aria-hidden className="text-ink size-5" strokeWidth={1.5} />
      ) : (
        <span data-testid="dot" className="bg-dot size-dot rounded-full" />
      )}
    </button>
  );
}
