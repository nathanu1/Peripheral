import { expect, test, type Page } from '@playwright/test';
import {
  brightnessAt,
  cameraIsPlaying,
  centreOf,
  dimAmount,
  framesSent,
  sees,
  skipIntro,
} from './helpers';

// The fixture camera shows a bottle, a cat and a person on a plain grey wall.
// These tests run the real detector, on the CPU, so they are given more time.
test.describe.configure({ timeout: 90_000 });

const labels = (page: Page) => page.getByTestId('label');

async function open(page: Page, settings: Record<string, unknown> = {}) {
  await skipIntro(page, settings);
  await page.goto('/');
  await cameraIsPlaying(page);
  await sees(page, ['bottle', 'cat', 'person']);
}

async function hold(page: Page, point: { x: number; y: number }, ms = 700) {
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

async function startFocus(page: Page, list: string) {
  await page.mouse.click(8, 500); // wake the controls
  await page.getByRole('radio', { name: 'Focus' }).click();
  await expect(page.getByTestId('focus-sheet')).toBeVisible();
  await page.getByLabel('Add an item').fill(list);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByTestId('focus-sheet')).toHaveCount(0);
}

test.describe('Glance', () => {
  test('seeing things shows nothing until you ask', async ({ page }) => {
    await open(page);
    await page.waitForTimeout(1500);
    await expect(labels(page)).toHaveCount(0);
    await expect(page.getByTestId('outline')).toHaveCount(0);
    expect(await dimAmount(page)).toBe(0);
  });

  test('press and hold names exactly one thing, anchored beside it', async ({ page }) => {
    await open(page);
    const cat = await centreOf(page, 'cat');
    await page.mouse.move(cat.x, cat.y);
    await page.mouse.down();
    await expect(page.getByTestId('armed-ring')).toBeVisible();
    await page.waitForTimeout(600);
    await page.mouse.up();
    await expect(labels(page)).toHaveCount(1);
    await expect(labels(page)).toHaveText('Cat');

    // The label sits next to the object, not on top of it, and inside the screen.
    const box = (await labels(page).boundingBox())!;
    const { rect } = await centreOf(page, 'cat');
    const viewport = page.viewportSize()!;
    const overlapX = Math.min(box.x + box.width, rect.x + rect.w) - Math.max(box.x, rect.x);
    const overlapY = Math.min(box.y + box.height, rect.y + rect.h) - Math.max(box.y, rect.y);
    expect(overlapX <= 1 || overlapY <= 1).toBe(true);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  });

  test('a quick tap on something asks about it too', async ({ page }) => {
    await open(page);
    await hold(page, await centreOf(page, 'cat'), 80);
    await expect(labels(page)).toHaveText('Cat');
  });

  test('asking about something else replaces the label; there is never more than one', async ({
    page,
  }) => {
    await open(page);
    await hold(page, await centreOf(page, 'cat'));
    await expect(labels(page)).toHaveText('Cat');
    await hold(page, await centreOf(page, 'bottle'));
    await expect(labels(page)).toHaveText('Bottle');
    await expect(labels(page)).toHaveCount(1);
  });

  test('a person is never named', async ({ page }) => {
    await open(page);
    await hold(page, await centreOf(page, 'person'));
    await page.waitForTimeout(800);
    await expect(labels(page)).toHaveCount(0);
    await expect(page.getByText(/person/i)).toHaveCount(0);
  });

  test('a tap elsewhere dismisses the label', async ({ page }) => {
    await open(page);
    await hold(page, await centreOf(page, 'cat'));
    await expect(labels(page)).toHaveCount(1);
    await page.mouse.click(8, 500);
    await expect(labels(page)).toHaveCount(0);
  });

  test('the label leaves by itself after 8 seconds', async ({ page }) => {
    await open(page);
    await hold(page, await centreOf(page, 'cat'));
    await expect(labels(page)).toHaveCount(1);
    await page.waitForTimeout(6500);
    await expect(labels(page)).toHaveCount(1);
    await expect(labels(page)).toHaveCount(0, { timeout: 4000 });
  });

  test('holding on nothing says so, briefly', async ({ page }) => {
    await open(page);
    await hold(page, { x: 8, y: 500 });
    await expect(page.getByTestId('miss-note')).toHaveText('Nothing I recognize here.');
    await expect(page.getByTestId('miss-note')).toHaveCount(0, { timeout: 5000 });
  });
});

test.describe('Focus', () => {
  test('dims everything except what is on the list, and never dims a person', async ({ page }) => {
    await open(page);
    const bottle = await centreOf(page, 'bottle');
    const cat = await centreOf(page, 'cat');
    const person = await centreOf(page, 'person');
    const wall = { x: 12, y: cat.y };
    const points = [bottle, cat, person, wall];
    const before = await brightnessAt(page, points);

    await startFocus(page, 'bottle');
    await expect.poll(() => dimAmount(page)).toBeGreaterThanOrEqual(0.45);
    await page.waitForTimeout(1500); // the sweep and the outline settle
    const after = await brightnessAt(page, points);

    expect(after[0]!).toBeGreaterThan(before[0]! * 0.85); // the bottle keeps its light
    expect(after[2]!).toBeGreaterThan(before[2]! * 0.85); // so does the person
    expect(after[1]!).toBeLessThan(before[1]! * 0.7); // the cat is dimmed
    expect(after[3]!).toBeLessThan(before[3]! * 0.7); // and the wall

    await expect(page.getByTestId('outline')).toHaveCount(1);
    await expect(labels(page)).toHaveText(['Bottle']);
    expect(await labels(page).count()).toBeLessThanOrEqual(3);
  });

  test('says which items it cannot recognize yet', async ({ page }) => {
    await open(page);
    await page.mouse.click(8, 500);
    await page.getByRole('radio', { name: 'Focus' }).click();
    await page.getByLabel('Add an item').fill('bottle, basil');
    await page.keyboard.press('Enter');
    const sheet = page.getByTestId('focus-sheet');
    await expect(sheet.getByRole('list', { name: 'Your list' })).toContainText('bottle');
    await expect(sheet).toContainText(/basil/);
    await expect(sheet).toContainText(/recognize/);
  });

  test('going back to Glance lifts the dim', async ({ page }) => {
    await open(page);
    await startFocus(page, 'bottle');
    await expect.poll(() => dimAmount(page)).toBeGreaterThanOrEqual(0.45);
    await page.mouse.click(8, 500);
    await page.getByRole('radio', { name: 'Glance' }).click();
    await expect.poll(() => dimAmount(page)).toBe(0);
    await expect(page.getByTestId('outline')).toHaveCount(0);
  });

  test('Focus is restored after a reload', async ({ page }) => {
    await open(page);
    await startFocus(page, 'bottle');
    await page.reload();
    await cameraIsPlaying(page);
    await sees(page, ['bottle']);
    await expect.poll(() => dimAmount(page)).toBeGreaterThanOrEqual(0.45);
    await expect(page.getByRole('radio', { name: 'Focus' })).toBeChecked();
  });
});

test.describe('privacy', () => {
  test('nothing leaves this origin while the camera is in use', async ({ page }) => {
    const foreign: string[] = [];
    const posts: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (!['data:', 'blob:'].includes(url.protocol) && url.host !== 'localhost:5173') {
        foreign.push(request.url());
      }
      if (request.method() !== 'GET') posts.push(request.url());
    });
    await open(page);
    await hold(page, await centreOf(page, 'cat'));
    await startFocus(page, 'bottle');
    await page.waitForTimeout(1000);
    expect(foreign).toEqual([]);
    expect(posts).toEqual([]);
  });

  test('Pause stops frames from reaching the model', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Camera on. Pause' }).click();
    await expect(page.getByTestId('paused-notice')).toBeVisible();
    await page.waitForTimeout(600); // a frame already in flight may still finish
    const sent = await framesSent(page);
    await page.waitForTimeout(1500);
    expect(await framesSent(page)).toBe(sent);
    await expect(labels(page)).toHaveCount(0);
  });
});
