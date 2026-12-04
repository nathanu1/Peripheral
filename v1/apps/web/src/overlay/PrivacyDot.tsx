import { Aperture } from 'lucide-react';
import { useRef } from 'react';
import { useCamera } from '../store/camera';

const LONG_PRESS_MS = 700;

/**
 * The only app pixels on an idle screen: a small green dot while the camera is on.
 * It is also the Pause control. When paused it becomes a shutter glyph, so the two
 * states differ by shape as well as color. A long press toggles the diagnostics panel.
 */
export function PrivacyDot({
  onToggle,
  onLongPress,
}: {
  onToggle: () => void;
  onLongPress?: () => void;
}) {
  const status = useCamera((s) => s.status);
  const timer = useRef(0);
  const held = useRef(false);
  if (status !== 'live' && status !== 'paused') return null;
  const paused = status === 'paused';
  const cancel = () => window.clearTimeout(timer.current);
  return (
    <button
      type="button"
      data-testid="privacy-dot"
      data-no-glance
      onPointerDown={() => {
        held.current = false;
        timer.current = window.setTimeout(() => {
          held.current = true;
          onLongPress?.();
        }, LONG_PRESS_MS);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(event) => event.preventDefault()}
      onClick={() => {
        if (!held.current) onToggle();
      }}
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
