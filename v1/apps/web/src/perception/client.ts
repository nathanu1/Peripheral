/**
 * Main-thread handle on the perception worker. Keeps at most one inference in flight:
 * if the worker is busy the frame is dropped, never queued.
 */
import * as Comlink from 'comlink';
import { bench } from '../store/bench';
import { useRecognition } from '../store/recognition';
import { ingestDetections, resetTracks } from '../store/tracks';
import type { Backend } from './detector';
import { MODELS, type DetectorId } from './models';
import type { PerceptionApi } from './worker';

let worker: Worker | null = null;
let api: Comlink.Remote<PerceptionApi> | null = null;
let loaded: DetectorId | null = null;
let busy = false;
let lastResult = 0;
let generation = 0;

/** `?backend=wasm` or `?backend=webgpu` forces a backend, for benchmarking. */
function forcedBackend(): Backend | undefined {
  const value = new URLSearchParams(window.location.search).get('backend');
  return value === 'wasm' || value === 'webgpu' ? value : undefined;
}

export async function loadDetector(id: DetectorId): Promise<void> {
  if (loaded === id && useRecognition.getState().phase !== 'failed') return;
  const mine = ++generation;
  loaded = id;
  useRecognition.setState({ phase: 'loading', progress: 0, model: MODELS[id].name, backend: '' });
  resetTracks();
  try {
    if (!worker) {
      worker = new Worker(new URL('./worker.ts', import.meta.url), {
        type: 'module',
        name: 'perception',
      });
      api = Comlink.wrap<PerceptionApi>(worker);
    }
    const info = await api!.load(
      id,
      new URL(import.meta.env.BASE_URL, window.location.href).href,
      Comlink.proxy((progress: number) => {
        if (mine === generation) useRecognition.setState({ progress });
      }),
      forcedBackend(),
    );
    if (mine !== generation) return;
    useRecognition.setState({
      phase: 'ready',
      progress: 1,
      backend: info.backend,
      loadMs: info.loadMs,
    });
  } catch (error) {
    if (mine !== generation) return;
    console.error('Detector failed to load', error);
    loaded = null;
    useRecognition.setState({ phase: 'failed' });
  }
}

export function detectorReady(): boolean {
  return useRecognition.getState().phase === 'ready' && !busy;
}

/** Hands one frame to the worker. Resolves when its detections have been tracked. */
export async function detect(frame: ImageBitmap, timeMs: number): Promise<void> {
  if (!api || busy) {
    frame.close();
    return;
  }
  busy = true;
  const mine = generation;
  bench.framesSent += 1;
  try {
    const { detections, ms } = await api.detect(Comlink.transfer(frame, [frame]));
    if (mine !== generation) return;
    bench.inference.push(ms);
    bench.results += 1;
    const now = performance.now();
    if (lastResult) bench.detectionGap.push(now - lastResult);
    lastResult = now;
    ingestDetections(detections, timeMs);
  } catch (error) {
    console.error('Detection failed', error);
  } finally {
    busy = false;
  }
}

/** Forget pacing when detection stops, so a pause does not show up as one slow frame. */
export function detectionStopped() {
  lastResult = 0;
}
