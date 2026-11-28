import { expect, test } from '@playwright/test';
import { cameraIsPlaying, skipIntro } from './helpers';

const COPY = {
  noCamera: 'No camera found. Connect one and try again.',
  denied: 'Camera access is off. Allow it in your browser settings, then try again.',
  busy: 'Another app is using the camera. Close it and try again.',
  tooDark: 'Too dark. Try more light.',
  modelFailed: 'Recognition didn’t load. Check your connection and try again.',
  offline: 'You’re offline. Reconnect to ask about this.',
};

test.beforeEach(async ({ page }) => {
  await skipIntro(page);
});

for (const [kind, message] of Object.entries(COPY)) {
  test(`${kind} has copy and a visual`, async ({ page }) => {
    await page.goto(`/?error=${kind}`);
    const notice = page.getByRole('alert');
    await expect(notice).toHaveText(new RegExp(`^${message}`));
    await expect(notice.locator('svg')).toBeVisible(); // a glyph, so color is never the only signal
    await expect(notice).toHaveCSS('background-color', 'rgba(18, 18, 20, 0.85)');
  });
}

for (const [name, kind] of [
  ['NotAllowedError', 'denied'],
  ['NotFoundError', 'noCamera'],
  ['NotReadableError', 'busy'],
] as const) {
  test(`a real ${name} from the browser shows the ${kind} error, and Try again recovers`, async ({
    page,
  }) => {
    await page.addInitScript((errorName) => {
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = (constraints) =>
        (window as unknown as { allowCamera?: boolean }).allowCamera
          ? real(constraints)
          : Promise.reject(new DOMException('blocked', errorName));
    }, name);
    await page.goto('/');
    await expect(page.getByRole('alert')).toHaveText(new RegExp(`^${COPY[kind]}`));
    await expect(page.getByTestId('dot')).toHaveCount(0);
    await page.evaluate(
      () => ((window as unknown as { allowCamera?: boolean }).allowCamera = true),
    );
    await page.getByRole('button', { name: 'Try again' }).click();
    await cameraIsPlaying(page);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
}

test('a notice over the camera leaves on a tap', async ({ page }) => {
  await page.goto('/?error=tooDark');
  await cameraIsPlaying(page);
  await expect(page.getByRole('alert')).toBeVisible();
  await page.mouse.click(200, 200);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
