import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { cameraIsPlaying, centreOf, savedMoments, sees, skipIntro } from './helpers';

// The fixture camera shows a bottle, a cat (in the centre) and a person just below the cat.
test.describe.configure({ timeout: 90_000 });

const card = (page: Page) => page.getByTestId('hud-card');
const tap = (page: Page) => page.getByRole('button', { name: 'Tap', exact: true }).click();
const lit = (page: Page) =>
  page
    .getByTestId('highlight')
    .evaluateAll((nodes) => nodes.filter((n) => (n as HTMLElement).style.opacity === '1').length);

async function open(page: Page, settings: Record<string, unknown> = {}) {
  await skipIntro(page, settings);
  await page.goto('/');
  await cameraIsPlaying(page);
  await sees(page, ['bottle', 'cat', 'person']);
}

async function hold(page: Page, point: { x: number; y: number }) {
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
}

test.describe('Moments, phone view', () => {
  test('nothing is saved by looking, or by asking what something is', async ({ page }) => {
    await open(page);
    await hold(page, await centreOf(page, 'bottle'));
    await expect(page.getByTestId('label')).toHaveText('Bottle');
    await page.waitForTimeout(1000);
    expect(await savedMoments(page)).toEqual([]);
  });

  test('Remember this saves one Moment with its place and a picture', async ({ page }) => {
    await open(page, { place: 'Kitchen' });
    await hold(page, await centreOf(page, 'bottle'));
    await page.getByTestId('remember').click();
    await expect(page.getByTestId('remember')).toHaveText('Saved · Kitchen');
    expect(await savedMoments(page)).toMatchObject([
      { label: 'bottle', name: 'Bottle', place: 'Kitchen', hasImage: true },
    ]);
  });

  test('no picture is kept when a person is in the shot', async ({ page }) => {
    await open(page);
    await hold(page, await centreOf(page, 'cat')); // the person stands right under the cat
    await page.getByTestId('remember').click();
    await expect(page.getByTestId('remember')).toHaveText('Saved');
    expect(await savedMoments(page)).toMatchObject([{ label: 'cat', hasImage: false }]);
  });

  test('a person can never be remembered', async ({ page }) => {
    await open(page);
    await hold(page, await centreOf(page, 'person'));
    await page.waitForTimeout(800);
    await expect(page.getByTestId('remember')).toHaveCount(0);
    expect(await savedMoments(page)).toEqual([]);
  });

  test('the log survives a reload, answers a question, renames and deletes', async ({ page }) => {
    await open(page, { place: 'Kitchen' });
    await hold(page, await centreOf(page, 'bottle'));
    await page.getByTestId('remember').click();
    await expect(page.getByTestId('remember')).toContainText('Saved');

    await page.goto('/moments');
    const row = page.getByTestId('moment');
    await expect(row).toHaveCount(1);
    await expect(page.getByRole('region', { name: 'Kitchen' })).toBeVisible();
    await expect(row.locator('img')).toBeVisible();

    await row.getByLabel('Name').fill('my inhaler');
    await row.getByLabel('Name').press('Enter');
    await page.reload();
    await expect(page.getByTestId('moment').getByLabel('Name')).toHaveValue('my inhaler');

    await page.getByLabel('Find something').fill('where is my inhaler?');
    await page.getByRole('button', { name: 'Find', exact: true }).click();
    await expect(page.getByTestId('answer')).toContainText('my inhaler');
    await expect(page.getByTestId('answer')).toContainText('Last saved Kitchen');
    await page.getByLabel('Find something').fill('where is my umbrella');
    await page.getByRole('button', { name: 'Find', exact: true }).click();
    await expect(page.getByTestId('answer')).toContainText('Nothing saved matches');

    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);

    await page.getByRole('button', { name: 'Delete my inhaler' }).click();
    await expect(page.getByTestId('moment')).toHaveCount(0);
    await expect(page.getByTestId('empty')).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('empty')).toBeVisible();
  });

  test('Look for it boxes the thing when it is back in view', async ({ page }) => {
    await open(page);
    await hold(page, await centreOf(page, 'bottle'));
    await page.getByTestId('remember').click();
    await expect(page.getByTestId('remember')).toContainText('Saved');
    await page.mouse.click(8, 500);
    await page.getByRole('link', { name: 'Moments' }).click();
    await page.getByRole('button', { name: 'Find Bottle with the camera' }).click();
    await cameraIsPlaying(page);
    await expect(page.getByTestId('seek-banner')).toContainText('in view now', { timeout: 45_000 });
    expect(await lit(page)).toBe(1);
    await page.getByRole('button', { name: 'Stop looking' }).click();
    await expect(page.getByTestId('seek-banner')).toHaveCount(0);
  });

  test('Delete all asks first, then empties the log', async ({ page }) => {
    await open(page);
    await hold(page, await centreOf(page, 'bottle'));
    await page.getByTestId('remember').click();
    await expect(page.getByTestId('remember')).toContainText('Saved');
    await page.goto('/moments');
    await page.getByRole('button', { name: 'Delete all Moments' }).click();
    await expect(page.getByTestId('moment')).toHaveCount(1); // not yet
    await page.getByRole('button', { name: 'Yes, delete all 1' }).click();
    await expect(page.getByTestId('empty')).toBeVisible();
  });
});

test.describe('glasses view', () => {
  test('the display is empty until the band is tapped, and touch does nothing', async ({
    page,
  }) => {
    await open(page, { glassesPreview: true });
    await expect(page.getByTestId('hud-display')).toBeVisible();
    await expect(card(page)).toHaveCount(0);
    await hold(page, await centreOf(page, 'cat')); // touching the picture is not an input here
    await page.waitForTimeout(600);
    await expect(card(page)).toHaveCount(0);
    await expect(page.getByTestId('label')).toHaveCount(0);
    expect(await lit(page)).toBe(0);
  });

  test('tap names what is in the centre; a second tap remembers it', async ({ page }) => {
    await open(page, { glassesPreview: true, place: 'Hallway' });
    await tap(page);
    await expect(card(page)).toContainText('Cat');
    await expect(card(page).locator('[aria-current="true"]')).toHaveText('Remember this');
    expect(await lit(page)).toBe(1);
    expect(await savedMoments(page)).toEqual([]); // naming is not saving

    await tap(page);
    await expect(card(page)).toContainText('Saved');
    await expect(card(page)).toContainText('Cat · Hallway');
    expect(await savedMoments(page)).toHaveLength(1);
    await expect(card(page)).toHaveCount(0, { timeout: 5000 }); // the card leaves by itself
  });

  test('the D-pad chooses Find, and recall boxes the thing in view', async ({ page }) => {
    await open(page, { glassesPreview: true });
    await tap(page);
    await tap(page);
    await expect(card(page)).toContainText('Saved');
    await expect(card(page)).toHaveCount(0, { timeout: 5000 });

    await tap(page);
    await expect(card(page)).toContainText('Saved just now'); // it knows this was remembered
    await page.getByRole('button', { name: 'Down' }).click();
    await expect(card(page).locator('[aria-current="true"]')).toHaveText('Find something…');
    await tap(page);
    await expect(card(page)).toHaveAttribute('data-state', 'list');
    await tap(page);
    await expect(card(page)).toHaveAttribute('data-state', 'recall');
    await expect(page.getByTestId('in-view')).toHaveText('In view now');
    expect(await lit(page)).toBe(1);
    expect(await savedMoments(page)).toHaveLength(1); // finding never saves

    await page.getByRole('button', { name: 'Back' }).click();
    await expect(card(page)).toHaveCount(0);
    expect(await lit(page)).toBe(0);
  });

  test('works from the keyboard: Enter taps, arrows move, Escape goes back', async ({ page }) => {
    await open(page, { glassesPreview: true });
    await page.keyboard.press('Enter');
    await expect(card(page)).toContainText('Cat');
    await page.keyboard.press('Escape');
    await expect(card(page)).toHaveCount(0);
  });

  test('has no serious accessibility violations', async ({ page }) => {
    await open(page, { glassesPreview: true });
    await tap(page);
    await expect(card(page)).toHaveCSS('opacity', '1');
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });

  test('nothing leaves this origin while saving and recalling', async ({ page }) => {
    const foreign: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      const local = ['data:', 'blob:'].includes(url.protocol) || url.host === 'localhost:5173';
      if (!local || request.method() !== 'GET')
        foreign.push(`${request.method()} ${request.url()}`);
    });
    await open(page, { glassesPreview: true });
    await tap(page);
    await tap(page);
    await expect(card(page)).toContainText('Saved');
    await page.goto('/moments');
    await expect(page.getByTestId('moment')).toHaveCount(1);
    expect(foreign).toEqual([]);
  });
});
