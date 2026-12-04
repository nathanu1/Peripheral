import type { Backend, Detector } from './detector';
import { MODELS, type DetectorId } from './models';
import { createOrtDetector } from './ort-detector';

/** YOLO26n (Ultralytics, AGPL-3.0). End-to-end head: no anchor decoding needed. */
export function createYolo26n(baseUrl: string, backend?: Backend): Detector {
  return createOrtDetector(MODELS.yolo26n, baseUrl, backend);
}

/** D-FINE nano (Apache-2.0), the permissively licensed alternative. */
export function createDfineNano(baseUrl: string, backend?: Backend): Detector {
  return createOrtDetector(MODELS['dfine-n'], baseUrl, backend);
}

export function createDetector(id: DetectorId, baseUrl: string, backend?: Backend): Detector {
  return id === 'dfine-n' ? createDfineNano(baseUrl, backend) : createYolo26n(baseUrl, backend);
}
