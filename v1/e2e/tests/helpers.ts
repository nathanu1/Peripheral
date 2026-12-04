import type { Page } from '@playwright/test';

/** Start as a returning user: the first-run intro has already been seen. */
export async function skipIntro(page: Page, settings: Record<string, unknown> = {}) {
  await page.addInitScript((extra) => {
    if (localStorage.getItem('peripheral.settings')) return;
    localStorage.setItem(
      'peripheral.settings',
      JSON.stringify({ state: { introSeen: true, ...extra }, version: 1 }),
    );
  }, settings);
}

export async function cameraIsPlaying(page: Page) {
  await page.waitForFunction(() => {
    const video = document.querySelector('video');
    return !!video && video.videoWidth > 0 && !video.paused;
  });
}

export interface PixelReport {
  /** Pixels that are not black, outside the allowed box. */
  outside: number;
  /** Pixels that are not black, inside the allowed box. */
  inside: number;
}

/**
 * Screenshot the page and count lit pixels inside and outside one allowed box.
 * The PNG is decoded in the browser, so the test needs no image library.
 */
export async function litPixels(
  page: Page,
  allowed: { x: number; y: number; width: number; height: number },
): Promise<PixelReport> {
  const png = (await page.screenshot({ scale: 'css' })).toString('base64');
  return page.evaluate(
    async ({ png, allowed }) => {
      const blob = await (await fetch(`data:image/png;base64,${png}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d')!;
      context.drawImage(bitmap, 0, 0);
      const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
      let outside = 0;
      let inside = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          if (data[i]! + data[i + 1]! + data[i + 2]! <= 12) continue;
          const within =
            x >= allowed.x - 1 &&
            x <= allowed.x + allowed.width + 1 &&
            y >= allowed.y - 1 &&
            y <= allowed.y + allowed.height + 1;
          if (within) inside++;
          else outside++;
        }
      }
      return { outside, inside };
    },
    { png, allowed },
  );
}

interface Handle {
  tracks(): { id: number; label: string; confirmed: boolean }[];
  rects(): Record<string, { x: number; y: number; w: number; h: number }>;
  dim(): { amount: number; sweep: number };
  state(): unknown;
  bench: { framesSent: number; results: number };
  moments(): SavedMoment[];
}

export interface SavedMoment {
  label: string;
  name: string;
  place: string;
  hasImage: boolean;
}
const handle = () => (window as unknown as { __peripheral: Handle }).__peripheral;

/** Wait until the detector is running and sees every named object in the fixture. */
export async function sees(page: Page, labels: string[]) {
  await page.waitForFunction(
    (wanted) => {
      const api = (window as unknown as { __peripheral?: Handle }).__peripheral;
      if (!api) return false;
      const rects = api.rects();
      const seen = api.tracks().filter((t) => t.confirmed && rects[t.id]);
      return wanted.every((label) => seen.some((t) => t.label === label));
    },
    labels,
    { timeout: 45_000 },
  );
}

/** The on-screen centre of the tracked object with this label. */
export async function centreOf(page: Page, label: string) {
  return page.evaluate((wanted) => {
    const api = (window as unknown as { __peripheral: Handle }).__peripheral;
    const track = api.tracks().find((t) => t.confirmed && t.label === wanted)!;
    const rect = api.rects()[track.id]!;
    return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, rect };
  }, label);
}

export const framesSent = (page: Page) => page.evaluate(`(${handle})().bench.framesSent`);
export const dimAmount = (page: Page) =>
  page.evaluate(`(${handle})().dim().amount`) as Promise<number>;

/** Brightness (0 to 255) of the screenshot at each point. */
export async function brightnessAt(page: Page, points: { x: number; y: number }[]) {
  const png = (await page.screenshot({ scale: 'css' })).toString('base64');
  return page.evaluate(
    async ({ png, points }) => {
      const blob = await (await fetch(`data:image/png;base64,${png}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d')!;
      context.drawImage(bitmap, 0, 0);
      return points.map(({ x, y }) => {
        // Average a 5 px square, so one noisy pixel does not decide the result.
        const { data } = context.getImageData(Math.round(x) - 2, Math.round(y) - 2, 5, 5);
        let sum = 0;
        for (let i = 0; i < data.length; i += 4) sum += data[i]! + data[i + 1]! + data[i + 2]!;
        return sum / (25 * 3);
      });
    },
    { png, points },
  );
}

export const savedMoments = (page: Page) =>
  page.evaluate(`(${handle})().moments()`) as Promise<SavedMoment[]>;
