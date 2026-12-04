/**
 * The detectors Peripheral can run. Weights are fetched from an exact revision and checked
 * against a pinned SHA-256 before use, then kept in Cache Storage for offline use.
 */
export type DetectorId = 'yolo26n' | 'dfine-n';

export interface ModelSpec {
  id: DetectorId;
  name: string;
  license: string;
  /** File name under `models/` when the site hosts the weights itself. */
  file: string;
  /** Pinned upstream location, used when the site does not host the weights. */
  url: string;
  sha256: string;
  bytes: number;
  /** Square input edge in pixels. */
  inputSize: number;
  /** Minimum score for a detection to be reported at all. */
  threshold: number;
}

export const MODELS: Record<DetectorId, ModelSpec> = {
  yolo26n: {
    id: 'yolo26n',
    name: 'YOLO26n',
    license: 'AGPL-3.0',
    file: 'yolo26n.onnx',
    url: 'https://huggingface.co/onnx-community/yolo26n-ONNX/resolve/a8dc7e14743e1cea8ccd493bd99b4c2827de1acf/onnx/model.onnx',
    sha256: 'cda08d9440217e243e075ee839f40383c59b3f973e493f9f6c7452922a69436e',
    bytes: 9890454,
    inputSize: 640, // the export has a fixed 640 x 640 input
    threshold: 0.35,
  },
  'dfine-n': {
    id: 'dfine-n',
    name: 'D-FINE nano',
    license: 'Apache-2.0',
    file: 'dfine_n.onnx',
    url: 'https://huggingface.co/onnx-community/dfine_n_coco-ONNX/resolve/380d2839c327efaf65dd0fe0c2c10ab7fadd5473/onnx/model.onnx',
    sha256: '0f684f409618ee8a822410e754a29caa817d1aa16283ce89cad936d0a48e2f35',
    bytes: 15258358,
    inputSize: 640,
    threshold: 0.4,
  },
};
