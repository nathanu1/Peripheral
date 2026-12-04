import { AnimatePresence } from 'motion/react';
import { useEffect } from 'react';
import { CameraView } from '../camera/CameraView';
import { handleVisibility, pauseCamera, startCamera, stopCamera } from '../camera/controller';
import { ERROR_COPY, isErrorKind } from '../camera/errors';
import { IDLE_DISMISS_MS } from '../design/motion';
import { ErrorNotice } from '../overlay/ErrorNotice';
import { PausedNotice } from '../overlay/PausedNotice';
import { PrivacyDot } from '../overlay/PrivacyDot';
import { useCamera } from '../store/camera';
import { useSettings } from '../store/settings';
import { Controls } from './controls/Controls';
import { useAwake } from './controls/useIdle';
import { FirstRun } from './FirstRun';

/**
 * `?error=<kind>` shows that error state without needing to cause it. It exists so every
 * state can be seen and tested; it changes nothing else.
 */
function forcedError() {
  const kind = new URLSearchParams(window.location.search).get('error');
  return isErrorKind(kind) ? kind : null;
}

function begin() {
  const forced = forcedError();
  if (forced && ERROR_COPY[forced].blocking) {
    useCamera.setState({ status: 'error', error: forced, stream: null });
    return;
  }
  void startCamera().then(() => {
    if (forced) useCamera.setState({ notice: forced });
  });
}

export default function CameraRoute() {
  const introSeen = useSettings((s) => s.introSeen);
  const set = useSettings((s) => s.set);
  const status = useCamera((s) => s.status);
  const error = useCamera((s) => s.error);
  const notice = useCamera((s) => s.notice);
  const awake = useAwake();

  useEffect(() => {
    if (!introSeen) return;
    begin();
    const onVisibility = () => handleVisibility(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stopCamera();
    };
  }, [introSeen]);

  // A notice leaves on a tap anywhere, or after 8 s with no interaction (policy rule 6).
  useEffect(() => {
    if (!notice) return;
    const clear = () => useCamera.setState({ notice: null });
    const timer = window.setTimeout(clear, IDLE_DISMISS_MS);
    window.addEventListener('pointerdown', clear, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', clear);
    };
  }, [notice]);

  return (
    <main className="bg-scrim relative h-full touch-none overflow-hidden select-none">
      <h1 className="sr-only">Peripheral</h1>
      {!introSeen ? (
        <FirstRun onAllow={() => set({ introSeen: true })} />
      ) : (
        <>
          {status === 'live' && <CameraView />}
          <PrivacyDot onToggle={() => (status === 'paused' ? void startCamera() : pauseCamera())} />
          {status === 'paused' && <PausedNotice onResume={() => void startCamera()} />}
          <AnimatePresence>
            {status === 'error' && error && (
              <ErrorNotice key={error} kind={error} onAction={() => void startCamera()} />
            )}
            {status === 'live' && notice && <ErrorNotice key={notice} kind={notice} />}
          </AnimatePresence>
          <Controls visible={awake} />
        </>
      )}
    </main>
  );
}
