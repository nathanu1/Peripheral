import { AnimatePresence } from 'motion/react';
import { useCallback, useEffect } from 'react';
import { CameraView } from '../camera/CameraView';
import { handleVisibility, pauseCamera, startCamera, stopCamera } from '../camera/controller';
import { ERROR_COPY, isErrorKind } from '../camera/errors';
import { IDLE_DISMISS_MS } from '../design/motion';
import { Hud } from '../hud/Hud';
import { RememberChip } from '../moments/RememberChip';
import { SeekBanner } from '../moments/SeekBanner';
import { Diagnostics } from '../overlay/Diagnostics';
import { ErrorNotice } from '../overlay/ErrorNotice';
import { Overlay } from '../overlay/Overlay';
import { PausedNotice } from '../overlay/PausedNotice';
import { PrivacyDot } from '../overlay/PrivacyDot';
import { StatusPill } from '../overlay/StatusPill';
import { loadDetector } from '../perception/client';
import { COCO_LABELS } from '../perception/coco';
import { scene } from '../overlay/scene';
import { bench } from '../store/bench';
import { useCamera } from '../store/camera';
import { useTracks } from '../store/tracks';
import { useRecognition } from '../store/recognition';
import { loadMoments, useMoments } from '../store/moments';
import { interactionOf, policy, usePolicy } from '../store/policy';
import { useSettings, type Mode } from '../store/settings';
import { useUi } from '../store/ui';
import { Controls } from './controls/Controls';
import { useAwake } from './controls/useIdle';
import { FirstRun } from './FirstRun';
import { FocusSheet } from './FocusSheet';

// A handle for the browser tests and for poking around in the console during development.
if (import.meta.env.DEV) {
  (window as unknown as { __peripheral: unknown }).__peripheral = {
    tracks: () => useTracks.getState().tracks,
    rects: () => Object.fromEntries(scene.rects),
    dim: () => ({ ...scene.dim }),
    state: () => policy.getSnapshot().value,
    moments: () =>
      useMoments.getState().moments.map(({ image, ...rest }) => ({ ...rest, hasImage: !!image })),
    bench,
  };
}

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
  const detector = useSettings((s) => s.detector);
  const diagnostics = useSettings((s) => s.diagnostics);
  const goals = useSettings((s) => s.goals);
  const set = useSettings((s) => s.set);
  const status = useCamera((s) => s.status);
  const error = useCamera((s) => s.error);
  const notice = useCamera((s) => s.notice);
  const phase = useRecognition((s) => s.phase);
  const sheetOpen = useUi((s) => s.sheetOpen);
  const awake = useAwake();
  const glasses = useSettings((s) => s.glassesPreview);
  const seeking = useMoments((s) => s.seeking);
  // In phone view, a Glance label that is up can be saved as a Moment.
  const shownId = usePolicy((s) =>
    ['focused', 'lowConfidence'].includes(interactionOf(s)) ? s.context.trackId : null,
  );

  useEffect(() => {
    void loadMoments();
  }, []);
  // Switching to glasses view puts away anything the phone view was showing.
  useEffect(() => {
    if (glasses) policy.send({ type: 'TAP_OUTSIDE' });
  }, [glasses]);

  useEffect(() => {
    if (!introSeen) return;
    begin();
    const onVisibility = () => handleVisibility(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stopCamera();
      useUi.setState({ sheetOpen: false });
    };
  }, [introSeen]);

  // Recognition loads once the camera is live, and again if the detector choice changes.
  useEffect(() => {
    if (status === 'live') void loadDetector(detector);
  }, [status, detector]);

  useEffect(() => {
    if (phase === 'failed' && status === 'live') useCamera.setState({ notice: 'modelFailed' });
  }, [phase, status]);

  // The policy mirrors Pause, and restores Focus mode after a reload.
  useEffect(() => {
    policy.send({ type: status === 'paused' ? 'PAUSE' : 'RESUME' });
  }, [status]);
  useEffect(() => {
    const { mode, goals: saved } = useSettings.getState();
    if (mode === 'focus' && saved.length) policy.send({ type: 'FOCUS_START', goals: saved });
    return () => policy.send({ type: 'FOCUS_STOP' });
  }, []);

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

  const chooseMode = (mode: Mode) => {
    if (mode === 'focus') {
      useUi.setState({ sheetOpen: true });
    } else {
      set({ mode: 'glance' });
      policy.send({ type: 'FOCUS_STOP' });
    }
  };
  const closeSheet = useCallback(() => useUi.setState({ sheetOpen: false }), []);
  const startFocus = (next: string[]) => {
    set({ mode: 'focus', goals: next });
    policy.send({ type: 'FOCUS_START', goals: next });
    closeSheet();
  };

  return (
    <main className="bg-scrim relative h-full touch-none overflow-hidden select-none [-webkit-touch-callout:none]">
      <h1 className="sr-only">Peripheral</h1>
      {!introSeen ? (
        <FirstRun onAllow={() => set({ introSeen: true })} />
      ) : (
        <>
          {status === 'live' && <CameraView />}
          {status === 'live' && <Overlay classes={COCO_LABELS} inert={glasses} />}
          {status === 'live' && glasses && <Hud enabled={!sheetOpen} />}
          {status === 'live' && !glasses && seeking && <SeekBanner moment={seeking} />}
          <AnimatePresence>
            {status === 'live' && !glasses && shownId !== null && (
              <RememberChip key={shownId} trackId={shownId} />
            )}
          </AnimatePresence>
          <PrivacyDot
            onToggle={() => (status === 'paused' ? void startCamera() : pauseCamera())}
            onLongPress={() => set({ diagnostics: !diagnostics })}
          />
          {status === 'live' && <StatusPill />}
          {status === 'live' && diagnostics && <Diagnostics />}
          {status === 'paused' && <PausedNotice onResume={() => void startCamera()} />}
          <AnimatePresence>
            {status === 'error' && error && (
              <ErrorNotice key={error} kind={error} onAction={() => void startCamera()} />
            )}
            {status === 'live' && notice && <ErrorNotice key={notice} kind={notice} />}
          </AnimatePresence>
          <Controls
            visible={awake && !sheetOpen}
            onChoose={chooseMode}
            glasses={glasses}
            onGlasses={(glassesPreview) => set({ glassesPreview })}
          />
          <AnimatePresence>
            {sheetOpen && (
              <FocusSheet
                initial={goals}
                classes={COCO_LABELS}
                onStart={startFocus}
                onClose={closeSheet}
              />
            )}
          </AnimatePresence>
        </>
      )}
    </main>
  );
}
