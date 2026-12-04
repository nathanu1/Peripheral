import type { Detection } from '../tracking/types';
import type { DetectorId } from './models';

export type Backend = 'webgpu' | 'wasm';

export interface DetectorInfo {
  id: DetectorId;
  name: string;
  backend: Backend;
  inputSize: number;
  loadMs: number;
}

/** Everything the app needs from an object detector. Adapters hide the model's details. */
export interface Detector {
  /** Downloads and compiles the model. `onProgress` gets the download fraction, 0 to 1. */
  load(onProgress: (fraction: number) => void): Promise<DetectorInfo>;
  /** Detects objects in one frame. Boxes are normalized to the frame. Closes the bitmap. */
  detect(frame: ImageBitmap): Promise<Detection[]>;
  dispose(): Promise<void>;
}
