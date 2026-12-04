/**
 * Shared ONNX Runtime plumbing for the two detector adapters. Runs only inside the worker.
 */
import * as ort from 'onnxruntime-web/webgpu';
import type { Detection } from '../tracking/types';
import { COCO_LABELS } from './coco';
import type { Backend, Detector, DetectorInfo } from './detector';
import { fetchModel } from './fetch-model';
import type { ModelSpec } from './models';
import { decode, suppress } from './postprocess';

async function webgpuAvailable(): Promise<boolean> {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    return !!gpu && !!(await gpu.requestAdapter());
  } catch {
    return false;
  }
}

export function createOrtDetector(spec: ModelSpec, baseUrl: string, forced?: Backend): Detector {
  let session: ort.InferenceSession | null = null;
  const size = spec.inputSize;
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const input = new Float32Array(3 * size * size);

  return {
    async load(onProgress): Promise<DetectorInfo> {
      const started = performance.now();
      // Threads need cross-origin isolation, which a plain static host does not provide.
      ort.env.wasm.numThreads = self.crossOriginIsolated
        ? Math.min(4, navigator.hardwareConcurrency || 1)
        : 1;
      const weights = await fetchModel(spec, baseUrl, onProgress);
      const order: Backend[] = forced
        ? [forced]
        : (await webgpuAvailable())
          ? ['webgpu', 'wasm']
          : ['wasm'];
      let lastError: unknown;
      for (const backend of order) {
        try {
          session = await ort.InferenceSession.create(weights.slice(0), {
            executionProviders: [backend],
            graphOptimizationLevel: 'all',
          });
          // One warm-up run, so the first real frame does not pay for shader or kernel setup.
          await session.run({ pixel_values: new ort.Tensor('float32', input, [1, 3, size, size]) });
          return {
            id: spec.id,
            name: spec.name,
            backend,
            inputSize: size,
            loadMs: performance.now() - started,
          };
        } catch (error) {
          lastError = error;
          session = null;
        }
      }
      throw lastError ?? new Error('No backend could run the model');
    },

    async detect(frame): Promise<Detection[]> {
      if (!session) {
        frame.close();
        throw new Error('Detector is not loaded');
      }
      // The whole frame is stretched to the square input; boxes come back normalized, so the
      // stretch cancels out.
      context.drawImage(frame, 0, 0, size, size);
      frame.close();
      const { data } = context.getImageData(0, 0, size, size);
      const plane = size * size;
      for (let i = 0, p = 0; i < plane; i++, p += 4) {
        input[i] = data[p]! / 255;
        input[plane + i] = data[p + 1]! / 255;
        input[2 * plane + i] = data[p + 2]! / 255;
      }
      const result = await session.run({
        pixel_values: new ort.Tensor('float32', input, [1, 3, size, size]),
      });
      const logits = result.logits!.data as Float32Array;
      const boxes = result.pred_boxes!.data as Float32Array;
      return suppress(decode(logits, boxes, COCO_LABELS.length, spec.threshold));
    },

    async dispose() {
      await session?.release();
      session = null;
    },
  };
}
