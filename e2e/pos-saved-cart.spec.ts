import { test, expect, type Page } from '@playwright/test';
import { apiContext, loginPage } from './auth.js';
import { E2E_OWNER } from './stand.js';

const OWNER_NAME = 'Власник';

/** Logs out through the header user menu. */
const logOut = async (page: Page, userName: string) => {
  await page.getByRole('button', { name: userName }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
};

test('the till receipt survives a reload, is hidden from another user and comes back for its owner', async ({
  browser,
  playwright,
}) => {
  const stamp = Date.now();
  const barcode = `4${String(stamp).slice(-12)}`;
  const productName = `E2E Збережений ${stamp}`;
  const seller = { name: `Продавець Чек ${stamp}`, login: `sc${stamp}`, password: 'kasa2026!' };

  const api = await apiContext(playwright);
  const product = await api.post('/api/products', {
    data: { sku: `SC-${stamp}`, name: productName, barcode, retailPrice: 150, purchasePrice: 80 },
  });
  expect(product.ok()).toBeTruthy();
  const user = await api.post('/api/users', {
    data: { name: seller.name, login: seller.login, password: seller.password, role: 'SELLER' },
  });
  expect(user.ok()).toBeTruthy();

  // One browser context on purpose: the draft lives in this browser's storage and users share it.
  const context = await browser.newContext();
  const page = await context.newPage();
  const scanInput = page.getByPlaceholder('Scan a barcode or type it in');
  const cartRow = page.getByRole('row').filter({ hasText: productName });

  // Owner builds a receipt and reloads: the line is still there.
  await loginPage(page, E2E_OWNER.login, E2E_OWNER.password);
  await scanInput.fill(barcode);
  await page.keyboard.press('Enter');
  await expect(cartRow).toBeVisible();
  await page.reload();
  await expect(scanInput).toBeVisible();
  await expect(cartRow).toBeVisible();

  // A seller on the same browser sees an empty receipt.
  await logOut(page, OWNER_NAME);
  await loginPage(page, seller.login, seller.password);
  await expect(scanInput).toBeVisible();
  await expect(cartRow).toHaveCount(0);

  // The owner logs in again and gets the receipt back.
  await logOut(page, seller.name);
  await loginPage(page, E2E_OWNER.login, E2E_OWNER.password);
  await expect(cartRow).toBeVisible();

  await context.close();
});
