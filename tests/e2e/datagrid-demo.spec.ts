import { expect, test } from '@playwright/test';

/** Dokumentasi DataGrid: 40 demo dirender dengan adapter vanilla (DG-086). */
test('galeri 40 demo DataGrid dapat dirender dan diganti', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:4174/#/datagrid');
  await expect(page.locator('.sui-docs-article h1')).toContainText('DataGrid');
  await expect(page.locator('#demo-scenario option')).toHaveCount(40);
  await expect(
    page.locator('.sui-docs-demo__grid [role="grid"]'),
  ).toBeVisible();
  await expect(
    page.locator('.sui-docs-demo__grid .sui-grid__rows .sui-grid__row').first(),
  ).toContainText('Karyawan');

  const scenarios = await page
    .locator('#demo-scenario option')
    .evaluateAll((options) => options.map((option) => option.value));
  for (const scenario of scenarios) {
    await page.locator('#demo-scenario').selectOption(scenario);
    await expect(
      page.locator('.sui-docs-demo__grid [role="grid"]'),
    ).toHaveCount(1);
  }

  await page.locator('#demo-scenario').selectOption('master-detail');
  await page.locator('.sui-grid__detail-toggle').first().click();
  await expect(page.locator('.sui-grid__row--detail')).toContainText('Detail');

  await page.locator('#demo-scenario').selectOption('kosong');
  await expect(
    page.locator(
      '.sui-docs-demo__grid .sui-grid__row:not(.sui-grid__row--header)',
    ),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});
