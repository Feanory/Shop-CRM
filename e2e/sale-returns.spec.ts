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

/** Reads a money card on the reports page ("Revenue1,413.33 UAH" -> 1413.33). */
const readReportMoney = async (page: Page, label: string): Promise<number> => {
  // innerText, not textContent: Mantine puts <style> tags with numbers next to responsive elements.
  const text = await page.getByLabel(label, { exact: true }).innerText();
  const amount = text.replace(label, '').replace(/[^\d.-]/g, '');
  return Number(amount);
};

/** Opens today's report and returns its revenue and returns, so other specs' sales today do not matter. */
const readTodayReport = async (page: Page): Promise<{ revenue: number; returns: number }> => {
  await openFromMenu(page, 'Reports');
  await page.getByLabel('Period').getByText('Today', { exact: true }).click();
  await expect(page.getByLabel('Revenue', { exact: true })).toContainText('UAH');
  return { revenue: await readReportMoney(page, 'Revenue'), returns: await readReportMoney(page, 'Returns') };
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
  await openFromMenu(page, 'Sales');
  const saleRow = page.getByRole('row').filter({ has: page.getByRole('cell', { name: String(sale.id), exact: true }) });
  await expect(saleRow).toBeVisible();
  await saleRow.click();

  // Sale card: sold 3 / returned 0, total 440.00
  await expect(page.getByRole('heading', { name: `Sale #${sale.id}` })).toBeVisible();
  const itemRow = page.getByRole('row').filter({ hasText: productName });
  await expect(itemRow).toContainText('3 / 0');
  await expect(itemRow).toContainText(/440\.00\s*UAH/);

  // Return 1 unit: 440.00 / 3 = 146.67
  await page.getByRole('button', { name: 'Return', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(new RegExp(`${productName}.*max\\. 3`)).fill('1');
  await expect(dialog.getByText(/Total to refund:\s*146\.67\s*UAH/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirm' }).click();

  // Success notification
  await expect(page.getByText(/Return of 146\.67\s*UAH completed/)).toBeVisible();

  // Card now shows returned 1 and a return row
  await expect(dialog).toBeHidden();
  await expect(itemRow).toContainText('3 / 1');
  await expect(page.getByTestId('sale-return')).toContainText(/146\.67\s*UAH/);

  // Stock: 5 - 3 + 1 = 3
  await openFromMenu(page, 'Products');
  await page.getByLabel('Search', { exact: true }).fill(productName);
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
