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
  await expect(ownerPage.getByRole('heading', { name: 'Каса' })).toBeVisible();

  await openFromMenu(ownerPage, 'Користувачі');
  await ownerPage.getByRole('button', { name: 'Додати користувача' }).click();
  const dialog = ownerPage.getByRole('dialog');
  await dialog.getByLabel("Ім'я").fill('Олена');
  await dialog.getByLabel('Логін').fill(SELLER.login);
  await dialog.getByLabel('Пароль').fill(SELLER.password);
  await dialog.getByRole('button', { name: 'Додати' }).click();
  await expect(ownerPage.getByRole('row').filter({ hasText: SELLER.login })).toBeVisible();

  // Owner can see the cost column.
  await openFromMenu(ownerPage, 'Товари');
  await expect(ownerPage.getByRole('columnheader', { name: 'Закупівля' })).toBeVisible();

  // Scenario 2: seller logs in in her own context.
  const sellerContext = await browser.newContext();
  const sellerPage = await sellerContext.newPage();
  await loginPage(sellerPage, SELLER.login, SELLER.password);
  const nav = sellerPage.getByRole('navigation');
  await expect(nav.getByText('Каса', { exact: true })).toBeVisible();
  for (const hidden of ['Прихід', 'Ревізія', 'Користувачі']) {
    await expect(nav.getByText(hidden, { exact: true })).toHaveCount(0);
  }

  await openFromMenu(sellerPage, 'Товари');
  await expect(sellerPage.getByText(productName)).toBeVisible();
  await expect(sellerPage.getByText('Закупівля')).toHaveCount(0);

  // Sell one unit through the POS.
  await openFromMenu(sellerPage, 'Каса');
  await sellerPage.getByPlaceholder('Скануйте штрихкод або введіть вручну').fill(barcode);
  await sellerPage.keyboard.press('Enter');
  await expect(sellerPage.getByText(productName)).toBeVisible();
  await sellerPage.getByRole('button', { name: 'Готівка' }).click();
  await expect(sellerPage.getByText(/Чек №\d+ на/)).toBeVisible();

  // Sale card shows the seller.
  await openFromMenu(sellerPage, 'Продажі');
  await sellerPage
    .getByRole('row')
    .filter({ hasText: /150,00/ })
    .first()
    .click();
  await expect(sellerPage.getByText('Продавець: Олена')).toBeVisible();

  // Scenario 3: owner disables Olena; her next action sends her to the login page.
  await ownerPage.goto('/');
  await openFromMenu(ownerPage, 'Користувачі');
  await ownerPage.getByRole('button', { name: 'Дії: Олена' }).click();
  await ownerPage.getByRole('menuitem', { name: 'Вимкнути' }).click();
  await expect(ownerPage.getByRole('row').filter({ hasText: 'Вимкнений' })).toBeVisible();

  await openFromMenu(sellerPage, 'Товари');
  await expect(sellerPage.getByText('Сесія закінчилась, увійдіть знову')).toBeVisible();
  await expect(sellerPage.getByRole('button', { name: 'Увійти' })).toBeVisible();

  await ownerContext.close();
  await sellerContext.close();
});
