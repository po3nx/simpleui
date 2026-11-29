import { expect, test } from '@playwright/test';

/** DataGrid harus berjalan di bawah CSP ketat tanpa inline script/eval. */
test('grid berjalan dengan CSP script-src self', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      message.text().includes('Content Security')
    ) {
      violations.push(message.text());
    }
  });
  page.on('pageerror', (error) => violations.push(error.message));

  await page.route('**/tools/a11y-harness/csp.html', async (route) => {
    await route.continue({
      headers: {
        ...route.request().headers(),
        'content-security-policy':
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self';",
      },
    });
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      (window as unknown as { __csp: string[] }).__csp ??= [];
      (window as unknown as { __csp: string[] }).__csp.push(
        event.violatedDirective,
      );
    });
  });

  await page.goto('http://127.0.0.1:4176/tools/a11y-harness/csp.html');
  await expect(page.locator('[role="grid"]')).toBeVisible();
  await expect(page.locator('.sui-grid__search')).toBeVisible();

  const csp = await page.evaluate(
    () => (window as unknown as { __csp?: string[] }).__csp ?? [],
  );
  expect(csp).toEqual([]);
  expect(violations).toEqual([]);
});
