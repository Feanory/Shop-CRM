import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { apiContext, loginBrowser } from './auth.js';

interface CreatedProduct {
  id: number;
  name: string;
}

interface CreatedSale {
  id: number;
  total: string;
}

/** Creates a product (retail 150.00) and puts `stock` units on the shelf through a quick receipt. */
const createProductWithStock = async (
  request: APIRequestContext,
  name: string,
  stock: number,
): Promise<CreatedProduct> => {
  const created = await request.post('/api/products', {
    data: { sku: `E2E-${Date.now()}`, name, retailPrice: 150, purchasePrice: 80 },
  });
  expect(created.ok()).toBeTruthy();
  const product = (await created.json()) as CreatedProduct;

  const received = await request.post('/api/products/receipts', {
    data: { items: [{ productId: product.id, quantity: stock, unitCost: 80 }] },
  });
  expect(received.ok()).toBeTruthy();
  return product;
};

/** Sells `quantity` units with a line discount of 10 hryvnias, paid in cash. */
const createSale = async (request: APIRequestContext, productId: number, quantity: number): Promise<CreatedSale> => {
  const response = await request.post('/api/sales', {
    data: { items: [{ productId, quantity, discount: 10 }], paymentMethod: 'CASH' },
  });
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as CreatedSale;
};

/** Reads a money card on the reports page ("Виручка413,33 грн" -> 413.33). */
const readReportMoney = async (page: Page, label: string): Promise<number> => {
  const text = (await page.getByLabel(label, { exact: true }).textContent()) ?? '';
  const amount = text
    .replace(label, '')
    .replace(/[^\d,-]/g, '')
    .replace(',', '.');
  return Number(amount);
};

/** Opens today's report and returns its revenue and returns, so other specs' sales today do not matter. */
const readTodayReport = async (page: Page): Promise<{ revenue: number; returns: number }> => {
  await openFromMenu(page, 'Звіти');
  await page.getByLabel('Період').getByText('Сьогодні', { exact: true }).click();
  await expect(page.getByLabel('Виручка', { exact: true })).toContainText('грн');
  return { revenue: await readReportMoney(page, 'Виручка'), returns: await readReportMoney(page, 'Повернення') };
};

/** Opens a page from the side menu. */
const openFromMenu = async (page: Page, label: string) => {
  await page.getByRole('navigation').getByText(label, { exact: true }).click();
};

test('sale, partial return, stock and report', async ({ page, context, playwright }) => {
  const request = await apiContext(playwright);
  await loginBrowser(context, request);
  const productName = `E2E Парфум ${Date.now()}`;
  await page.goto('/');
  const before = await readTodayReport(page);

  // Arrange: product 150.00 with stock 5, sale of 3 with a line discount of 10 -> 3 * 150 - 10 = 440.00
  const product = await createProductWithStock(request, productName, 5);
  const sale = await createSale(request, product.id, 3);
  expect(Number(sale.total)).toBe(440);

  // Sales list shows today's receipt
  await page.goto('/');
  await openFromMenu(page, 'Продажі');
  const saleRow = page.getByRole('row').filter({ has: page.getByRole('cell', { name: String(sale.id), exact: true }) });
  await expect(saleRow).toBeVisible();
  await saleRow.click();

  // Sale card: sold 3 / returned 0, total 440,00
  await expect(page.getByRole('heading', { name: `Чек № ${sale.id}` })).toBeVisible();
  const itemRow = page.getByRole('row').filter({ hasText: productName });
  await expect(itemRow).toContainText('3 / 0');
  await expect(itemRow).toContainText(/440,00\s*грн/);

  // Return 1 unit: 440.00 / 3 = 146.67
  await page.getByRole('button', { name: 'Повернення' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(new RegExp(`${productName}.*макс\\. 3`)).fill('1');
  await expect(dialog.getByText(/Разом до повернення:\s*146,67\s*грн/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Підтвердити' }).click();

  // Success notification (uses "₴", the card uses "грн")
  await expect(page.getByText(/Повернення на 146,67\s*₴ проведено/)).toBeVisible();

  // Card now shows returned 1 and a return row
  await expect(dialog).toBeHidden();
  await expect(itemRow).toContainText('3 / 1');
  await expect(page.getByTestId('sale-return')).toContainText(/146,67\s*грн/);

  // Stock: 5 - 3 + 1 = 3
  await openFromMenu(page, 'Товари');
  await page.getByLabel('Пошук').fill(productName);
  const productRow = page.getByRole('row').filter({ hasText: productName });
  await expect(productRow).toHaveCount(1);
  await expect(productRow.getByRole('cell').last()).toHaveText('3');

  // Report for today grows by revenue 440.00 - 146.67 = 293.33 and returns 146.67
  // (other specs may have sold something today on the same stand).
  await expect
    .poll(async () => {
      const after = await readTodayReport(page);
      return [Math.round((after.revenue - before.revenue) * 100), Math.round((after.returns - before.returns) * 100)];
    })
    .toEqual([29333, 14667]);
});
