import { test, expect, type Page } from '@playwright/test';
import { apiContext, loginBrowser, loginPage } from './auth.js';

const NO_KEY_TEXT = 'AI is not set up: add a Gemini key to the server settings';

/** Opens a page from the side menu. */
const openFromMenu = async (page: Page, label: string) => {
  await page.getByRole('navigation').getByText(label, { exact: true }).click();
};

test('owner gets the order list without AI, copies it and a typed question shows the no-key text', async ({
  page,
  context,
  playwright,
}) => {
  const request = await apiContext(playwright);
  await loginBrowser(context, request);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const unique = Date.now();
  const productName = `E2E Мус ${unique}`;
  const sku = `E2E-RQ-${unique}`;

  // Arrange: receive 34 at cost 120 and sell 30 -> stock 4, sold 30, no minimum.
  // Formula: need = ceil(30 * 14 / 30) = 14, order = 14 - 4 = 10, sum = 10 * 120.00 (purchase price).
  const created = await request.post('/api/products', {
    data: { sku, name: productName, retailPrice: 150, purchasePrice: 120 },
  });
  expect(created.ok()).toBeTruthy();
  const product = (await created.json()) as { id: number };
  const received = await request.post('/api/products/receipts', {
    data: { items: [{ productId: product.id, quantity: 34, unitCost: 120 }] },
  });
  expect(received.ok()).toBeTruthy();
  const sold = await request.post('/api/sales', {
    data: { items: [{ productId: product.id, quantity: 30 }], paymentMethod: 'CASH' },
  });
  expect(sold.ok()).toBeTruthy();

  // Owner opens Reports -> Questions -> "What to order?"
  await page.goto('/');
  await openFromMenu(page, 'Reports');
  await page.getByRole('tab', { name: 'Questions' }).click();
  await page.getByRole('button', { name: 'What to order?' }).click();

  // The product row: stock 4, sold 30, order 10, sum 1,200.00
  const row = page.getByRole('row').filter({ hasText: productName });
  await expect(row).toHaveCount(1);
  const cells = row.getByRole('cell');
  await expect(cells.nth(1)).toHaveText('4');
  await expect(cells.nth(2)).toHaveText('30');
  await expect(cells.nth(3)).toHaveText('10');
  await expect(cells.nth(4)).toHaveText(/^1,200\.00/);

  // AI is off: the AC-23 text stands under the table
  await expect(page.getByText(NO_KEY_TEXT)).toBeVisible();

  // Copy puts the product's line into the clipboard
  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(page.getByText('List copied')).toBeVisible();
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard.split('\n')).toContain(`${productName} (${sku}) — 10 pcs`);

  // A typed question shows the same text as a notification and stays in the field
  const question = `Скільки продано ${unique}?`;
  await page.getByRole('textbox', { name: 'Question', exact: true }).fill(question);
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: NO_KEY_TEXT })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Question', exact: true })).toHaveValue(question);
});

test('seller does not see the Questions tab', async ({ browser, playwright }) => {
  const stamp = Date.now();
  const seller = { login: `rq${stamp}`, password: 'kasa2026!' };
  const api = await apiContext(playwright);
  const created = await api.post('/api/users', {
    data: { name: 'Продавець Питань', login: seller.login, password: seller.password, role: 'SELLER' },
  });
  expect(created.ok()).toBeTruthy();

  const sellerContext = await browser.newContext();
  const sellerPage = await sellerContext.newPage();
  await loginPage(sellerPage, seller.login, seller.password);
  await openFromMenu(sellerPage, 'Reports');
  await expect(sellerPage.getByRole('tab', { name: 'Sales' })).toBeVisible();
  await expect(sellerPage.getByRole('tab', { name: 'Questions' })).toHaveCount(0);
  await sellerContext.close();
});
