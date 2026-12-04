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
