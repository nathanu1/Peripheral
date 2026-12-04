import { expect, test } from '@playwright/test';
import { cameraIsPlaying, litPixels, sees, skipIntro } from './helpers';

test.describe('first run', () => {
  test('three cards, then the permission step, then the live camera', async ({ page }) => {
    await page.goto('/');
    const card = page.getByTestId('intro-card');
    await expect(card).toContainText('Peripheral stays out of your way.');
    await expect(page.locator('video')).toHaveCount(0); // no camera before the user allows it
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(card).toContainText('Press and hold to see what something is.');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(card).toContainText('Give it a list, and it dims everything else.');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(card).toContainText(
      'Peripheral uses the camera to recognize objects on your phone. Nothing is recorded.',
    );
    await page.getByRole('button', { name: 'Allow camera' }).click();
    await cameraIsPlaying(page);
    await expect(page.getByTestId('dot')).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('intro-card')).toHaveCount(0); // the intro shows once
    await cameraIsPlaying(page);
  });

  test('can be skipped from the first card', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page.getByRole('button', { name: 'Allow camera' })).toBeVisible();
  });
});

test.describe('camera', () => {
  test.beforeEach(async ({ page }) => {
    await skipIntro(page);
  });

  test('idle shows zero app pixels except the PrivacyDot', async ({ page }) => {
    await page.goto('/');
    await cameraIsPlaying(page);
    // Recognition gets ready (its notice goes away), then the floating controls fade out.
    await sees(page, ['cat']);
    await expect(page.getByTestId('status-pill')).toHaveCount(0);
    await expect(page.locator('[data-controls]')).toHaveCSS('opacity', '0', { timeout: 8000 });
    // Hide the camera picture itself, so anything still lit is an app pixel.
    await page.addStyleTag({ content: 'video { visibility: hidden !important; }' });
    const dot = await page.getByTestId('dot').boundingBox();
    expect(dot).not.toBeNull();
    const pixels = await litPixels(page, dot!);
    expect(pixels.outside).toBe(0);
    expect(pixels.inside).toBeGreaterThan(20);
    expect(dot!.width).toBeLessThanOrEqual(8);
  });

  test('a tap brings the controls back, and they work', async ({ page }) => {
    await page.goto('/');
    await cameraIsPlaying(page);
    const controls = page.locator('[data-controls]');
    await expect(controls).toHaveCSS('opacity', '0', { timeout: 8000 });
    await page.mouse.click(200, 300);
    await expect(controls).toHaveCSS('opacity', '1');

    const glance = page.getByRole('radio', { name: 'Glance' });
    const focus = page.getByRole('radio', { name: 'Focus' });
    await expect(glance).toBeChecked();
    // Focus needs a list first: choosing it opens the list sheet and leaves Glance on.
    await focus.click();
    await expect(page.getByTestId('focus-sheet')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('focus-sheet')).toHaveCount(0);
    await page.mouse.click(8, 300);
    await expect(controls).toHaveCSS('opacity', '1');
    await expect(glance).toBeChecked();

    for (const control of [glance, focus, page.getByRole('link', { name: 'Settings' })]) {
      const box = (await control.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(40); // 44 px control, less the 2 px inset on each side
    }
    expect((await page.getByRole('radiogroup').boundingBox())!.height).toBe(44);

    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  });

  test('keyboard focus wakes the controls and keeps them awake', async ({ page }) => {
    await page.goto('/');
    await cameraIsPlaying(page);
    const controls = page.locator('[data-controls]');
    await expect(controls).toHaveCSS('opacity', '0', { timeout: 8000 });
    await page.keyboard.press('Tab'); // the PrivacyDot
    await page.keyboard.press('Tab'); // glasses view
    await page.keyboard.press('Tab'); // the mode switch
    await expect(page.getByRole('radio', { name: 'Glance' })).toBeFocused();
    await page.waitForTimeout(5000);
    await expect(controls).toHaveCSS('opacity', '1');
  });

  test('Pause turns the camera off, and Resume turns it back on', async ({ page }) => {
    await page.goto('/');
    await cameraIsPlaying(page);
    await page.evaluate(() => {
      const stream = document.querySelector('video')!.srcObject as MediaStream;
      (window as unknown as { track: MediaStreamTrack }).track = stream.getVideoTracks()[0]!;
    });
    await page.getByRole('button', { name: 'Camera on. Pause' }).click();
    await expect(page.getByTestId('paused-notice')).toBeVisible();
    await expect(page.locator('video')).toHaveCount(0);
    await expect(page.getByTestId('dot')).toHaveCount(0); // no green dot while the camera is off
    expect(
      await page.evaluate(
        () => (window as unknown as { track: MediaStreamTrack }).track.readyState,
      ),
    ).toBe('ended');
    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    await cameraIsPlaying(page);
    await expect(page.getByTestId('dot')).toBeVisible();
  });

  test('the camera is released when you leave for settings', async ({ page }) => {
    await page.goto('/');
    await cameraIsPlaying(page);
    await page.evaluate(() => {
      const stream = document.querySelector('video')!.srcObject as MediaStream;
      (window as unknown as { track: MediaStreamTrack }).track = stream.getVideoTracks()[0]!;
    });
    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    expect(
      await page.evaluate(
        () => (window as unknown as { track: MediaStreamTrack }).track.readyState,
      ),
    ).toBe('ended');
  });
});
