import { useEffect, useState } from 'react';
import { CONTROLS_IDLE_MS } from '../../design/motion';

/**
 * True while the user is interacting. After a quiet spell it turns false, the floating
 * controls fade out, and the idle screen is left with only the PrivacyDot. Keyboard focus
 * inside the controls keeps them awake, so they are never hidden from someone using them.
 */
export function useAwake(): boolean {
  const [awake, setAwake] = useState(true);

  useEffect(() => {
    let timer = 0;
    const sleep = () => {
      // Only keyboard focus counts. A control that was merely tapped must not hold them open.
      const active = document.activeElement;
      const focused = active?.matches(':focus-visible') && active.closest('[data-controls]');
      if (focused) timer = window.setTimeout(sleep, CONTROLS_IDLE_MS);
      else setAwake(false);
    };
    const wake = () => {
      setAwake(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(sleep, CONTROLS_IDLE_MS);
    };
    wake();
    const events = ['pointerdown', 'keydown', 'focusin'] as const;
    events.forEach((name) => window.addEventListener(name, wake, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, wake));
    };
  }, []);

  return awake;
}
