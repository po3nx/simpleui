import { expect, test } from '@playwright/test';

/** Smoke artefak CDN/UMD yang akan dipublikasikan (DG-089). */
test('bundel UMD vanilla dapat dimuat sebagai script tag', async ({ page }) => {
  await page.setContent(`
    <div id="grid" style="height: 320px"></div>
  `);
  await page.addScriptTag({
    url: 'http://127.0.0.1:4176/packages/adapter-vanilla/dist/simpleui-vanilla.umd.js',
  });
  const version = await page.evaluate(() => {
    const api = (
      window as unknown as { SimpleUI?: { createDataGrid?: unknown } }
    ).SimpleUI;
    return typeof api?.createDataGrid;
  });
  expect(version).toBe('function');

  await page.evaluate(() => {
    const api = (
      window as unknown as {
        SimpleUI: {
          createDataGrid: (
            element: HTMLElement,
            options: Record<string, unknown>,
          ) => unknown;
        };
      }
    ).SimpleUI;
    api.createDataGrid(document.querySelector('#grid') as HTMLElement, {
      columns: [
        { dataField: 'name', caption: 'Nama' },
        { dataField: 'total', caption: 'Total', dataType: 'number' },
      ],
      rows: [
        { id: 1, name: 'Ani', total: 10 },
        { id: 2, name: 'Budi', total: 20 },
      ],
      keyExpr: 'id',
    });
  });
  await expect(page.locator('#grid [role="grid"]')).toBeVisible();
  await expect(page.locator('#grid .sui-grid__row').nth(1)).toContainText(
    'Ani',
  );
});
