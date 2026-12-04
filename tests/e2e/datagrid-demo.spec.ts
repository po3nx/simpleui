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

/**
 * DG-086 regresi: demo harus benar-benar bereaksi, bukan hanya merender grid.
 * Sebelumnya galeri tidak menyambungkan onSortChange/onPageChange/onFilterChange
 * sehingga tombol terlihat aktif tetapi data tidak berubah.
 */
test('demo interaktif mengubah data: sort, pager, filter, cari', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:4174/#/datagrid');
  const grid = page.locator('.sui-docs-demo__grid');
  const rows = grid.locator(
    '.sui-grid__row:not(.sui-grid__row--header):not(.sui-grid__row--filter)',
  );
  const scenario = page.locator('#demo-scenario');
  // `aria-rowcount` = jumlah baris data; jumlah elemen DOM dibatasi virtualisasi.
  const rowCount = grid.locator('[role="grid"]');

  // Sorting: klik header mengubah indikator dan urutan baris.
  await scenario.selectOption('dasar');
  const totalHeader = grid
    .locator('.sui-grid__header-button', { hasText: 'Total' })
    .first();
  await totalHeader.click();
  await expect(
    grid.locator('[data-column-id="total"]').first(),
  ).toHaveAttribute('aria-sort', 'ascending');
  await expect(rows.first()).toContainText('37');
  await totalHeader.click();
  await expect(
    grid.locator('[data-column-id="total"]').first(),
  ).toHaveAttribute('aria-sort', 'descending');
  await expect(rows.first()).toContainText('888');

  // Pager: halaman berikutnya menampilkan baris lain.
  await scenario.selectOption('pager-5');
  await expect(grid.locator('.sui-grid__pager-status')).toContainText(
    'Halaman 1 dari 5',
  );
  await expect(rowCount).toHaveAttribute('aria-rowcount', '5');
  await grid
    .locator('.sui-grid__pager-button', { hasText: '›' })
    .first()
    .click();
  await expect(grid.locator('.sui-grid__pager-status')).toContainText(
    'Halaman 2 dari 5',
  );
  await expect(rows.first()).toContainText('Karyawan 06');

  // Filter row: mengetik nilai menyaring baris.
  await scenario.selectOption('filter-row');
  const cityInput = grid.locator('.sui-grid__filter-input').nth(1);
  await cityInput.fill('Bandung');
  await cityInput.press('Enter');
  await expect(rowCount).toHaveAttribute('aria-rowcount', '6');
  await expect(rows.first()).toContainText('Bandung');

  // Header filter: popup menyaring setelah "Kosongkan" + pilih satu nilai.
  await scenario.selectOption('header-filter');
  await grid.locator('.sui-grid__header-filter').nth(2).click();
  const panel = page.locator('.sui-grid__filter-panel');
  await panel.getByRole('button', { name: 'Kosongkan' }).click();
  await panel.locator('.sui-grid__filter-search').fill('222');
  await panel.locator('.sui-grid__filter-option:visible').first().click();
  await panel.locator('.sui-grid__filter-apply').click();
  await expect(rowCount).toHaveAttribute('aria-rowcount', '1');
  await expect(rows.first()).toContainText('222');

  // Search panel: pencarian teks menyaring baris.
  await scenario.selectOption('search-panel');
  await expect(rowCount).toHaveAttribute('aria-rowcount', '20');
  await grid.locator('.sui-grid__search-input').fill('Bandung');
  await expect(rowCount).toHaveAttribute('aria-rowcount', '6');

  expect(errors).toEqual([]);
});

/**
 * DG-096: menyembunyikan kolom lalu sorting tidak boleh mengembalikan kolom
 * tersembunyi. Render internal header sebelumnya memakai daftar kolom awal.
 */
test('kolom tersembunyi bertahan setelah sorting', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:4174/#/datagrid');
  const grid = page.locator('.sui-docs-demo__grid');
  const headerIds = (): Promise<(string | null)[]> =>
    grid
      .locator('.sui-grid__row--header .sui-grid__header-cell')
      .evaluateAll((cells) =>
        cells.map((cell) => cell.getAttribute('data-column-id')),
      );
  const rowIds = (): Promise<(string | null)[]> =>
    grid
      .locator('.sui-grid__rows [role="row"]')
      .first()
      .locator('[role="gridcell"]')
      .evaluateAll((cells) =>
        cells.map((cell) => cell.getAttribute('data-column-id')),
      );

  await page.locator('#demo-scenario').selectOption('column-chooser');
  await grid.locator('.sui-grid__chooser-button').first().click();
  await page
    .locator('.sui-grid__chooser-panel .sui-grid__chooser-option input')
    .first()
    .click();
  await expect
    .poll(async () => (await headerIds()).length, { timeout: 5000 })
    .toBe(4);

  await grid
    .locator('.sui-grid__header-button', { hasText: 'Total' })
    .first()
    .click();

  await expect(
    grid.locator('.sui-grid__row--header [data-column-id="total"]'),
  ).toHaveAttribute('aria-sort', 'ascending');
  await expect.poll(async () => (await headerIds()).length).toBe(4);
  expect(await headerIds()).toEqual(await rowIds());
  await expect(grid.locator('[role="grid"]')).toHaveAttribute(
    'aria-colcount',
    '4',
  );
  expect(errors).toEqual([]);
});
