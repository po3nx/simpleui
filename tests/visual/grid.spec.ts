import { expect, test, type Page } from '@playwright/test';

/**
 * Visual baseline DataGrid (DG-084): 12 skenario × 3 tema.
 * Baseline per platform; screenshot halaman agar popup/filter ikut terlihat.
 */

const GRID_URL = 'http://127.0.0.1:4176/tools/a11y-harness/';
const THEMES = ['light', 'dark', 'high-contrast'] as const;

async function open(page: Page, query = '', theme = 'light', width = 900) {
  await page.setViewportSize({ width, height: 700 });
  await page.goto(`${GRID_URL}${query}`);
  await expect(page.locator('[role="grid"]')).toBeVisible();
  await page.evaluate((next) => {
    document.body.dataset['theme'] = next;
  }, theme);
  await expect(page.locator('body')).toHaveAttribute('data-theme', theme);
}

async function shot(page: Page, name: string, theme: string) {
  await expect(page).toHaveScreenshot(`grid-${name}-${theme}.png`);
}

for (const theme of THEMES) {
  // eslint-disable-next-line max-lines-per-function -- matriks 12 skenario.
  test.describe(`tema ${theme}`, () => {
    test('01 basic', async ({ page }) => {
      await open(page, '', theme);
      await shot(page, 'basic', theme);
    });

    test('02 selection', async ({ page }) => {
      await open(page, '', theme);
      await page.locator('.sui-grid__rows .sui-grid__select').first().click();
      await shot(page, 'selection', theme);
    });

    test('03 filter row', async ({ page }) => {
      await open(page, '', theme);
      const filterInput = page.locator(
        '.sui-grid__filter-cell[data-column-id="city"] input',
      );
      await filterInput.fill('Bandung');
      await filterInput.press('Tab');
      await expect(
        page.locator('.sui-grid__rows .sui-grid__row').first(),
      ).toContainText('Bandung');
      await shot(page, 'filter-row', theme);
    });

    test('04 header filter', async ({ page }) => {
      await open(page, '', theme);
      await page.locator('.sui-grid__header-filter').first().click();
      await expect(page.locator('.sui-grid__filter-panel')).toBeVisible();
      await shot(page, 'header-filter', theme);
    });

    test('05 grouping collapsed', async ({ page }) => {
      await open(page, '?group=city', theme);
      await expect(page.locator('.sui-grid__row--group').first()).toBeVisible();
      await shot(page, 'grouping', theme);
    });

    test('06 grouping expanded', async ({ page }) => {
      await open(page, '?group=city', theme);
      await page.locator('.sui-grid__group-toggle').first().click();
      await expect(
        page.locator('.sui-grid__row--group').first(),
      ).toHaveAttribute('aria-expanded', 'true');
      await shot(page, 'grouping-expanded', theme);
    });

    test('07 master detail', async ({ page }) => {
      await open(page, '?detail=1', theme);
      await page.locator('.sui-grid__detail-toggle').first().click();
      await expect(page.locator('.sui-grid__row--detail')).toBeVisible();
      await shot(page, 'detail', theme);
    });

    test('08 editing', async ({ page }) => {
      await open(page, '', theme);
      await page
        .locator('.sui-grid__rows [data-column-id="name"]')
        .first()
        .dblclick();
      await expect(page.locator('.sui-grid__editor')).toBeVisible();
      await shot(page, 'editing', theme);
    });

    test('09 rtl', async ({ page }) => {
      await open(page, '?rtl=1', theme);
      await shot(page, 'rtl', theme);
    });

    test('10 narrow scroll', async ({ page }) => {
      await open(page, '', theme, 520);
      await page.locator('.sui-grid__viewport').evaluate((element) => {
        element.scrollLeft = 120;
        element.dispatchEvent(new Event('scroll'));
      });
      await shot(page, 'narrow', theme);
    });

    test('11 empty', async ({ page }) => {
      await open(page, '?empty=1', theme);
      await shot(page, 'empty', theme);
    });

    test('12 halaman 2', async ({ page }) => {
      await open(page, '', theme);
      await page.locator('[aria-label="Halaman berikutnya"]').click();
      await expect(page.locator('.sui-grid__pager-status')).toContainText(
        'Halaman 2',
      );
      await shot(page, 'page-2', theme);
    });
  });
}
