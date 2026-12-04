import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { cameraIsPlaying, skipIntro } from './helpers';

async function expectNoSeriousViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
}

test('the first-run intro has no serious accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('intro-card')).toBeVisible();
  await expectNoSeriousViolations(page);
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('button', { name: 'Allow camera' })).toBeVisible();
  await expectNoSeriousViolations(page);
});

test.describe('after the intro', () => {
  test.beforeEach(async ({ page }) => {
    await skipIntro(page);
  });

  test('the camera screen has no serious accessibility violations', async ({ page }) => {
    await page.goto('/');
    await cameraIsPlaying(page);
    await expectNoSeriousViolations(page);
    await page.getByRole('button', { name: 'Camera on. Pause' }).click();
    await expect(page.getByTestId('paused-notice')).toHaveCSS('opacity', '1'); // let the reveal finish
    await expectNoSeriousViolations(page);
  });

  test('an error state has no serious accessibility violations', async ({ page }) => {
    await page.goto('/?error=denied');
    await expect(page.getByRole('alert')).toHaveCSS('opacity', '1');
    await expectNoSeriousViolations(page);
  });

  for (const route of ['/settings', '/bench', '/about', '/moments']) {
    test(`${route} has no serious accessibility violations`, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoSeriousViolations(page);
    });
  }

  test('settings change and persist', async ({ page }) => {
    await page.goto('/settings');
    const voice = page.getByRole('switch', { name: 'Voice mode' });
    await expect(voice).not.toBeChecked();
    await voice.click();
    await expect(voice).toBeChecked();
    await page.getByLabel('Detector').selectOption('dfine-n');
    await page.reload();
    await expect(page.getByRole('switch', { name: 'Voice mode' })).toBeChecked();
    await expect(page.getByLabel('Detector')).toHaveValue('dfine-n');
    for (const control of await page.getByRole('switch').all()) {
      const box = (await control.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
  });

  test('the layout holds at 200% text size', async ({ page }) => {
    await page
      .addStyleTag({ content: 'html { font-size: 200% !important; }' })
      .catch(() => undefined);
    await page.goto('/settings');
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await page.goto('/?error=denied');
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    const notice = (await page.getByRole('alert').boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(notice.x).toBeGreaterThanOrEqual(0);
    expect(notice.x + notice.width).toBeLessThanOrEqual(viewport.width);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('nothing scales, blurs or slides', async ({ page }) => {
    // Record every transform or filter that any element is ever given while animating.
    await page.addInitScript(() => {
      const seen: string[] = [];
      (window as unknown as { __moved: string[] }).__moved = seen;
      const check = () => {
        for (const el of document.querySelectorAll<HTMLElement>('[data-testid], [data-controls]')) {
          const style = getComputedStyle(el);
          const scaled =
            style.transform !== 'none' && !/^matrix\(1, 0, 0, 1, /.test(style.transform);
          if (scaled || (style.filter !== 'none' && style.filter !== 'blur(0px)')) {
            seen.push(`${el.dataset.testid ?? 'controls'}: ${style.transform} ${style.filter}`);
          }
        }
        requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    });
    await page.goto('/');
    await expect(page.getByTestId('intro-card')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByTestId('intro-card')).toContainText('Press and hold');
    await page.getByRole('button', { name: 'Skip' }).click();
    await page.getByRole('button', { name: 'Allow camera' }).click();
    await cameraIsPlaying(page);
    await page.getByRole('button', { name: 'Camera on. Pause' }).click();
    await expect(page.getByTestId('paused-notice')).toBeVisible();
    await page.goto('/?error=tooDark');
    await expect(page.getByRole('alert')).toBeVisible();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as unknown as { __moved: string[] }).__moved)).toEqual(
      [],
    );
  });
});

test('reduced transparency swaps glass for a solid surface', async ({ page }) => {
  await skipIntro(page);
  const session = await page.context().newCDPSession(page);
  await page.goto('/');
  await cameraIsPlaying(page);
  const glass = page.getByRole('radiogroup');
  await expect(glass).toHaveCSS('background-color', 'rgba(30, 30, 32, 0.55)');
  expect(await glass.evaluate((el) => getComputedStyle(el).backdropFilter)).toContain('blur(24px)');
  await session.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  });
  await expect(glass).toHaveCSS('background-color', 'rgb(28, 28, 30)');
  expect(await glass.evaluate((el) => getComputedStyle(el).backdropFilter)).toBe('none');
});
