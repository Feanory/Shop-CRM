import { test, expect, type Page } from '@playwright/test';
import { apiContext, loginBrowser } from './auth.js';

/** Opens a page from the side menu. */
const openFromMenu = async (page: Page, label: string) => {
  await page.getByRole('navigation').getByText(label, { exact: true }).click();
};

test('till finds a product by name, sells it at stock 0 and stock goes to -1', async ({
  page,
  context,
  playwright,
}) => {
  const request = await apiContext(playwright);
  await loginBrowser(context, request);
  const unique = Date.now();
  const productName = `Nivea Крем ${unique}`;

  // Arrange: retail 120.00, no receipt -> stock 0
  const created = await request.post('/api/products', {
    data: { sku: `E2E-NIV-${unique}`, name: productName, retailPrice: 120, purchasePrice: 60 },
  });
  expect(created.ok()).toBeTruthy();

  // Till: search by part of the name and pick the result
  await page.goto('/');
  await openFromMenu(page, 'Till');
  await page.getByLabel('Find a product').fill(`Nivea Крем ${unique}`.slice(0, 18));
  await page.getByText(productName, { exact: true }).click();

  // Cart row shows the yellow shortage badge
  const cartRow = page.getByRole('row').filter({ hasText: productName });
  await expect(cartRow).toBeVisible();
  await expect(cartRow.getByText('in stock 0')).toBeVisible();

  // Pay in cash
  await page.getByRole('button', { name: 'Cash' }).click();
  await expect(page.getByText(/Sale #\d+ for 120\.00\s*UAH,/)).toBeVisible();

  // Products: stock -1
  await openFromMenu(page, 'Products');
  await page.getByLabel('Search', { exact: true }).fill(productName);
  const productRow = page.getByRole('row').filter({ hasText: productName });
  await expect(productRow).toHaveCount(1);
  await expect(productRow.getByRole('cell').last()).toHaveText(/^-1$/);
});
