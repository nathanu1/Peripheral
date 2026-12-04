/**
 * The 1€ filter (Casiez, Roussel, Vogel, CHI 2012): a low-pass filter whose cutoff rises
 * with speed, so a still object is held steady and a moving one is followed without lag.
 */
export interface OneEuroOptions {
  /** Cutoff at rest, in Hz. Lower is steadier and laggier. */
  minCutoff: number;
  /** How quickly the cutoff rises with speed. Higher follows fast motion more closely. */
  beta: number;
  /** Cutoff for the speed estimate, in Hz. */
  dCutoff: number;
}

export const DEFAULT_ONE_EURO: OneEuroOptions = { minCutoff: 1.2, beta: 8, dCutoff: 1 };

function alpha(cutoff: number, dt: number): number {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

export class OneEuroFilter {
  private value: number | null = null;
  private speed = 0;
  private time = 0;

  constructor(private readonly options: OneEuroOptions = DEFAULT_ONE_EURO) {}

  /** `timeMs` must not go backwards. Returns the filtered value. */
  filter(sample: number, timeMs: number): number {
    if (this.value === null) {
      this.value = sample;
      this.time = timeMs;
      return sample;
    }
    const dt = Math.max((timeMs - this.time) / 1000, 1e-3);
    this.time = timeMs;
    const rawSpeed = (sample - this.value) / dt;
    this.speed += alpha(this.options.dCutoff, dt) * (rawSpeed - this.speed);
    const cutoff = this.options.minCutoff + this.options.beta * Math.abs(this.speed);
    this.value += alpha(cutoff, dt) * (sample - this.value);
    return this.value;
  }

  reset() {
    this.value = null;
    this.speed = 0;
  }
}
