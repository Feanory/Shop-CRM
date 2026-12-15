import { test, expect, type Page } from '@playwright/test';
import { apiContext, loginPage } from './auth.js';
import { E2E_OWNER } from './stand.js';

const SELLER = { login: 'olena', password: 'kasa2026!' };

const openFromMenu = async (page: Page, label: string) => {
  await page.getByRole('navigation').getByText(label, { exact: true }).click();
};

test('owner creates a seller, seller sells without cost access, owner disables her', async ({
  browser,
  playwright,
}) => {
  const stamp = Date.now();
  const barcode = `4${String(stamp).slice(-12)}`;
  const productName = `E2E Крем ${stamp}`;

  // Seed: product with purchase price and stock, through the owner API.
  const api = await apiContext(playwright);
  const created = await api.post('/api/products', {
    data: { sku: `AUTH-${stamp}`, name: productName, barcode, retailPrice: 150, purchasePrice: 80 },
  });
  expect(created.ok()).toBeTruthy();
  const product = (await created.json()) as { id: number };
  const received = await api.post('/api/products/receipts', {
    data: { items: [{ productId: product.id, quantity: 5, unitCost: 80 }] },
  });
  expect(received.ok()).toBeTruthy();

  // Scenario 1: owner logs in via the form and creates the seller.
  const ownerContext = await browser.newContext();
  const ownerPage = await ownerContext.newPage();
  await loginPage(ownerPage, E2E_OWNER.login, E2E_OWNER.password);
  await expect(ownerPage.getByRole('heading', { name: 'Till' })).toBeVisible();

  await openFromMenu(ownerPage, 'Users');
  await ownerPage.getByRole('button', { name: 'Add user' }).click();
  const dialog = ownerPage.getByRole('dialog');
  await dialog.getByLabel(/^Name/).fill('Олена');
  await dialog.getByLabel(/^Login/).fill(SELLER.login);
  await dialog.getByLabel(/^Password/).fill(SELLER.password);
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(ownerPage.getByRole('row').filter({ hasText: SELLER.login })).toBeVisible();

  // Owner can see the cost column.
  await openFromMenu(ownerPage, 'Products');
  await expect(ownerPage.getByRole('columnheader', { name: 'Cost' })).toBeVisible();

  // Scenario 2: seller logs in in her own context.
  const sellerContext = await browser.newContext();
  const sellerPage = await sellerContext.newPage();
  await loginPage(sellerPage, SELLER.login, SELLER.password);
  const nav = sellerPage.getByRole('navigation');
  await expect(nav.getByText('Till', { exact: true })).toBeVisible();
  for (const hidden of ['Receipts', 'Stocktakes', 'Users']) {
    await expect(nav.getByText(hidden, { exact: true })).toHaveCount(0);
  }

  await openFromMenu(sellerPage, 'Products');
  await expect(sellerPage.getByText(productName)).toBeVisible();
  await expect(sellerPage.getByText('Cost', { exact: true })).toHaveCount(0);

  // Sell one unit through the POS.
  await openFromMenu(sellerPage, 'Till');
  await sellerPage.getByPlaceholder('Scan a barcode or type it in').fill(barcode);
  await sellerPage.keyboard.press('Enter');
  await expect(sellerPage.getByText(productName)).toBeVisible();
  await sellerPage.getByRole('button', { name: 'Cash' }).click();
  await expect(sellerPage.getByText(/Sale #\d+ for/)).toBeVisible();

  // Sale card shows the seller.
  await openFromMenu(sellerPage, 'Sales');
  await sellerPage
    .getByRole('row')
    .filter({ hasText: /150\.00/ })
    .first()
    .click();
  await expect(sellerPage.getByText('Seller: Олена')).toBeVisible();

  // Scenario 3: owner disables Olena; her next action sends her to the login page.
  await ownerPage.goto('/');
  await openFromMenu(ownerPage, 'Users');
  await ownerPage.getByRole('button', { name: 'Actions: Олена' }).click();
  await ownerPage.getByRole('menuitem', { name: 'Disable' }).click();
  await expect(ownerPage.getByRole('row').filter({ hasText: 'Disabled' })).toBeVisible();

  await openFromMenu(sellerPage, 'Products');
  await expect(sellerPage.getByText('Session expired, please sign in again')).toBeVisible();
  await expect(sellerPage.getByRole('button', { name: 'Sign in' })).toBeVisible();

  await ownerContext.close();
  await sellerContext.close();
});
