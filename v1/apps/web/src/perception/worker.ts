/// <reference lib="webworker" />
/**
 * The perception worker. All inference happens here, never on the main thread.
 * It receives frames, returns detections, and keeps nothing.
 */
import * as Comlink from 'comlink';
import type { Detection } from '../tracking/types';
import { createDetector } from './adapters';
import type { Backend, Detector, DetectorInfo } from './detector';
import type { DetectorId } from './models';

let detector: Detector | null = null;

const api = {
  async load(
    id: DetectorId,
    baseUrl: string,
    onProgress: (fraction: number) => void,
    backend?: Backend,
  ): Promise<DetectorInfo> {
    await detector?.dispose();
    detector = createDetector(id, baseUrl, backend);
    return detector.load(onProgress);
  },

  async detect(frame: ImageBitmap): Promise<{ detections: Detection[]; ms: number }> {
    if (!detector) {
      frame.close();
      throw new Error('Detector is not loaded');
    }
    const started = performance.now();
    const detections = await detector.detect(frame);
    return { detections, ms: performance.now() - started };
  },

  async dispose() {
    await detector?.dispose();
    detector = null;
  },
};

export type PerceptionApi = typeof api;
Comlink.expose(api);
