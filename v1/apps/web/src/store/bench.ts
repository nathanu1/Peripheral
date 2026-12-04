/**
 * Timings from every module that touches pixels. A plain mutable object: it is written many
 * times a second and read by the diagnostics panel a few times a second, so it stays out of React.
 */
const WINDOW = 120;

class Series {
  private values: number[] = [];
  push(value: number) {
    this.values.push(value);
    if (this.values.length > WINDOW) this.values.shift();
  }
  percentile(p: number): number {
    if (!this.values.length) return 0;
    const sorted = [...this.values].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]!;
  }
  get count() {
    return this.values.length;
  }
  clear() {
    this.values = [];
  }
}

export const bench = {
  /** Model time per frame, measured in the worker. */
  inference: new Series(),
  /** Main-thread cost of grabbing and handing off a frame. */
  capture: new Series(),
  /** Gap between detection results. */
  detectionGap: new Series(),
  /** Gap between overlay frames. */
  overlayGap: new Series(),
  /** Frames sent to the worker since the page loaded. */
  framesSent: 0,
  results: 0,
  reset() {
    this.inference.clear();
    this.capture.clear();
    this.detectionGap.clear();
    this.overlayGap.clear();
  },
};

export const rate = (gapMs: number) => (gapMs > 0 ? 1000 / gapMs : 0);
