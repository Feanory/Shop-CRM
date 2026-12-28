import { test, expect, type Page } from '@playwright/test';
import { apiContext, loginPage } from './auth.js';
import { E2E_OWNER } from './stand.js';

const openFromMenu = async (page: Page, label: string) => {
  await page.getByRole('navigation').getByText(label, { exact: true }).click();
};

test('a Horoshop sale gets the surcharge, keeps it in the card and shows up in the channel report', async ({
  browser,
  playwright,
}) => {
  const stamp = Date.now();
  const barcode = `4${String(stamp).slice(-12)}`;
  const productName = `E2E Канал ${stamp}`;

  const api = await apiContext(playwright);
  const created = await api.post('/api/products', {
    data: { sku: `CH-${stamp}`, name: productName, barcode, retailPrice: 7497, purchasePrice: 3000 },
  });
  expect(created.ok()).toBeTruthy();
  const product = (await created.json()) as { id: number };
  const received = await api.post('/api/products/receipts', {
    data: { items: [{ productId: product.id, quantity: 5, unitCost: 3000 }] },
  });
  expect(received.ok()).toBeTruthy();

  const context = await browser.newContext();
  const page = await context.newPage();
  await loginPage(page, E2E_OWNER.login, E2E_OWNER.password);

  // 7497.00 + 10% = 8246.70, rounded to the nearest 5 hryvnias.
  await page.getByText('Horoshop', { exact: true }).click();
  await page.getByPlaceholder('Scan a barcode or type it in').fill(barcode);
  await page.keyboard.press('Enter');
  await expect(page.getByText(/Total: 8,245\.00/)).toBeVisible();
  await expect(page.getByText(/base 7,497\.00/)).toBeVisible();

  // On a phone the till with a receipt fits the screen.
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.getByRole('columnheader', { name: 'Price' })).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBeLessThanOrEqual(0);
  await expect(page.getByText(/base 7,497\.00/)).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.getByRole('button', { name: 'Cash' }).click();
  await expect(page.getByText(/Sale #\d+ for/)).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Instagram' })).toBeChecked();

  await openFromMenu(page, 'Sales');
  const row = page.getByRole('row').filter({ hasText: /8,245\.00/ });
  await expect(row).toContainText('Horoshop');
  await row.click();
  await expect(page.getByRole('combobox', { name: 'Channel' })).toHaveValue('Horoshop');
  await expect(page.getByText(/Surcharge: 748\.00/)).toBeVisible();

  await openFromMenu(page, 'Reports');
  const reportRow = page.getByRole('row').filter({ hasText: 'Horoshop' });
  await expect(reportRow).toContainText('748.00');
  await expect(reportRow).toContainText('8,245.00');

  await context.close();
});
