import { test, expect, type Page } from '@playwright/test';
import type {
  Product,
  Receipt,
  RecognizeInvoiceRequest,
  RecognizeInvoiceResponse,
  SaveReceiptRequest,
} from '@crm/shared';
import { apiContext, loginBrowser } from './auth.js';

const PENDING_MESSAGE = 'Підтвердьте товари в рядках, позначених «Перевірте» і «Не знайдено»';
const WARNING_TEXT =
  'Сума рядків $84.17 не збігається з підсумком накладної $88.35. Можливо, якийсь скріншот пропущено';
const CHECK_ITEM_NO = '028000111';
const NOT_FOUND_ITEM_NO = '028000966';

// 1x1 transparent PNG
const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** Opens a page from the side menu. */
const openFromMenu = async (page: Page, label: string) => {
  await page.getByRole('navigation').getByText(label, { exact: true }).click();
};

test('owner recognizes an invoice, confirms one line, creates a product for the other and saves the draft', async ({
  page,
  context,
  playwright,
}) => {
  const request = await apiContext(playwright);
  await loginBrowser(context, request);
  const unique = Date.now();

  // Arrange: an active supplier and the product the recognition suggests for the "check" line.
  const supplierResponse = await request.post('/api/suppliers', { data: { name: `E2E Постачальник ${unique}` } });
  expect(supplierResponse.ok()).toBeTruthy();
  const supplier = (await supplierResponse.json()) as { id: number; name: string };

  const productName = `Антисептик Mahogany Teakwood ${unique}`;
  const productResponse = await request.post('/api/products', {
    data: { sku: `E2E-IR-${unique}`, name: productName, retailPrice: 150, purchasePrice: 100 },
  });
  expect(productResponse.ok()).toBeTruthy();
  const suggested = (await productResponse.json()) as Product;

  const recognition: RecognizeInvoiceResponse = {
    invoiceNumber: null,
    rate: '41.50',
    delivery: '0.00',
    brand: 'Bath & Body Works',
    linesSubtotal: '84.17',
    expectedTotal: '88.35',
    warnings: [{ code: 'SUBTOTAL_MISMATCH', params: { linesSum: '84.17', subtotal: '88.35' } }],
    lines: [
      {
        itemNo: CHECK_ITEM_NO,
        scent: 'Mahogany Teakwood',
        type: 'Antibacterial Hand Gel',
        typeUk: 'Антисептик',
        quantity: 2,
        unitCost: '40.82',
        status: 'check',
        product: suggested,
        candidates: [suggested],
      },
      {
        itemNo: NOT_FOUND_ITEM_NO,
        scent: 'Leather Stitched',
        type: 'Car Fragrance Holder',
        typeUk: 'Тримач',
        quantity: 3,
        unitCost: '266.86',
        status: 'notFound',
        product: null,
        candidates: [],
      },
    ],
  };

  let recognizeBody: RecognizeInvoiceRequest | null = null;
  await page.route('**/api/receipts/recognize', async (route) => {
    recognizeBody = route.request().postDataJSON() as RecognizeInvoiceRequest;
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(recognition) });
  });

  // Open a new receipt and the recognition window.
  await page.goto('/');
  await openFromMenu(page, 'Прихід');
  await page.getByRole('button', { name: 'Нова накладна' }).click();
  await page.getByRole('button', { name: 'Розпізнати накладну' }).click();

  const dialog = page.getByRole('dialog', { name: 'Розпізнати накладну' });
  await dialog.getByLabel(/Постачальник/).click();
  await page.getByRole('option', { name: supplier.name }).click();
  await dialog.getByLabel(/Курс/).fill('41,50');
  await dialog.getByLabel(/Доставка/).fill('20');
  await dialog.locator('input[type="file"]').setInputFiles({
    name: 'invoice.png',
    mimeType: 'image/png',
    buffer: PNG_BYTES,
  });
  await dialog.getByRole('button', { name: 'Розпізнати', exact: true }).click();

  // Two pending rows and the warning notification.
  await expect(page.getByRole('alert').filter({ hasText: WARNING_TEXT })).toBeVisible();
  const checkRow = page.getByRole('row').filter({ hasText: `Item No ${CHECK_ITEM_NO}` });
  const notFoundRow = page.getByRole('row').filter({ hasText: `Item No ${NOT_FOUND_ITEM_NO}` });
  await expect(checkRow).toContainText('Перевірте');
  await expect(notFoundRow).toContainText('Не знайдено');
  expect(recognizeBody).not.toBeNull();
  const sent = recognizeBody as unknown as RecognizeInvoiceRequest;
  expect(sent.supplierId).toBe(supplier.id);
  expect(sent.files[0].mimeType).toBe('image/png');

  // The yellow warning stays until closed and covers the header buttons, so the owner closes it.
  await page.getByRole('alert').filter({ hasText: WARNING_TEXT }).getByRole('button').click();
  await expect(page.getByRole('alert').filter({ hasText: WARNING_TEXT })).toHaveCount(0);

  // Saving is blocked while rows wait.
  await page.getByRole('button', { name: 'Зберегти чернетку' }).click();
  await expect(page.getByRole('alert').filter({ hasText: PENDING_MESSAGE })).toBeVisible();

  // Confirm the first row.
  await checkRow.getByRole('button', { name: 'Підтвердити' }).click();
  await expect(page.getByRole('row').filter({ hasText: `Item No ${CHECK_ITEM_NO}` })).toHaveCount(0);

  // Create a product for the second row; the name is prefilled.
  await notFoundRow.getByRole('button', { name: 'Створити товар' }).click();
  const productDialog = page.getByRole('dialog', { name: 'Новий товар' });
  await expect(productDialog.getByLabel(/Назва/)).toHaveValue('Тримач Leather Stitched');
  await productDialog.getByLabel(/Артикул/).fill(`E2E-IR-NEW-${unique}`);
  await productDialog.getByLabel(/Роздрібна ціна/).fill('500');
  await productDialog.getByRole('button', { name: 'Додати товар' }).click();
  await expect(productDialog).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: `Item No ${NOT_FOUND_ITEM_NO}` })).toHaveCount(0);

  // Save the draft and check the request carries both Item Nos.
  const saveRequest = page.waitForRequest(
    (req) => req.url().includes('/api/receipts') && !req.url().includes('recognize') && req.method() === 'POST',
  );
  await page.getByRole('button', { name: 'Зберегти чернетку' }).click();
  const saveBody = (await saveRequest).postDataJSON() as SaveReceiptRequest;
  const matchedItemNos = (saveBody.itemMatches ?? []).map((match) => match.itemNo).sort();
  expect(matchedItemNos).toEqual([CHECK_ITEM_NO, NOT_FOUND_ITEM_NO].sort());
  await expect(page.getByRole('heading', { name: /Накладна №\d+/ })).toBeVisible();

  // The saved draft has two lines with the invoice prices.
  const list = await request.get('/api/receipts?status=DRAFT&pageSize=50');
  const drafts = ((await list.json()) as { items: { id: number; supplierId: number | null }[] }).items;
  const draft = drafts.find((item) => item.supplierId === supplier.id);
  expect(draft).toBeDefined();
  const receipt = (await (await request.get(`/api/receipts/${draft!.id}`)).json()) as Receipt;
  expect(receipt.items).toHaveLength(2);
  const costs = receipt.items.map((item) => Number(item.unitCost)).sort((a, b) => a - b);
  expect(costs[0]).toBeCloseTo(40.82, 2);
  expect(costs[1]).toBeCloseTo(266.86, 2);
});
