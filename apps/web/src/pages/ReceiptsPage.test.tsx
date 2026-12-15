import type { InvoiceWarning, Language, RecognizedLine, RecognizeInvoiceResponse } from '@crm/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createProduct, getProductByBarcode, getProductFilterOptions, getProducts } from '../api/products';
import { ApiError } from '../api/request';
import {
  createReceipt,
  deleteReceipt,
  getReceipt,
  getReceipts,
  postReceipt,
  recognizeInvoice,
  updateReceipt,
} from '../api/receipts';
import { getSuppliers } from '../api/suppliers';
import { i18n } from '../i18n';
import { makeProduct, makeReceipt, makeReceiptSummary, makeSupplier } from '../test/fixtures';
import { render } from '../test/render';
import { notifyError, notifySuccess, notifyWarning } from '../utils/notify';
import { ReceiptsPage } from './ReceiptsPage';

vi.mock('../api/products', () => ({
  createProduct: vi.fn(),
  getProductByBarcode: vi.fn(),
  getProductFilterOptions: vi.fn(),
  getProducts: vi.fn(),
}));
vi.mock('../api/receipts', () => ({
  createReceipt: vi.fn(),
  deleteReceipt: vi.fn(),
  getReceipt: vi.fn(),
  getReceipts: vi.fn(),
  postReceipt: vi.fn(),
  recognizeInvoice: vi.fn(),
  updateReceipt: vi.fn(),
}));
vi.mock('../api/suppliers', () => ({ getSuppliers: vi.fn() }));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn(), notifyWarning: vi.fn() }));

const soap = makeProduct({ id: 1, name: 'Мило', purchasePrice: '30.00', retailPrice: '50.00' });
const draftReceipt = makeReceipt({ id: 5, items: [{ ...makeReceipt().items[0], product: soap }] });
const postedReceipt = { ...draftReceipt, status: 'POSTED' as const, postedAt: '2026-11-16T09:00:00.000Z' };

beforeEach(() => {
  vi.mocked(getReceipts)
    .mockReset()
    .mockResolvedValue({ items: [makeReceiptSummary({ id: 5 })], total: 1, page: 1, pageSize: 50 });
  vi.mocked(getReceipt).mockReset().mockResolvedValue(draftReceipt);
  vi.mocked(createReceipt).mockReset().mockResolvedValue(draftReceipt);
  vi.mocked(updateReceipt).mockReset().mockResolvedValue(draftReceipt);
  vi.mocked(postReceipt).mockReset().mockResolvedValue(postedReceipt);
  vi.mocked(deleteReceipt).mockReset().mockResolvedValue({ deleted: true });
  vi.mocked(getSuppliers).mockReset().mockResolvedValue([makeSupplier()]);
  vi.mocked(getProductFilterOptions).mockReset().mockResolvedValue({ brands: [], categories: [] });
  vi.mocked(getProducts)
    .mockReset()
    .mockResolvedValue({ items: [soap], total: 1, page: 1, pageSize: 8 });
  vi.mocked(getProductByBarcode).mockReset().mockResolvedValue(soap);
  vi.mocked(createProduct).mockReset();
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
  vi.mocked(notifyWarning).mockReset();
  vi.mocked(recognizeInvoice).mockReset();
});

const scan = (barcode: string) => userEvent.type(screen.getByPlaceholderText(/Scan a barcode/), `${barcode}{Enter}`);

const confirm = async (questionText: RegExp | string, buttonName: string) => {
  const question = await screen.findByText(questionText);
  const dialog = question.closest('[role="dialog"]') as HTMLElement;
  await userEvent.click(within(dialog).getByRole('button', { name: buttonName }));
};

describe('ReceiptsPage', () => {
  it('lists receipts and filters them by status', async () => {
    render(<ReceiptsPage />);

    expect(await screen.findByText('Аромат ТОВ')).toBeInTheDocument();
    expect(vi.mocked(getReceipts).mock.lastCall?.[0]).toMatchObject({ page: 1, pageSize: 50 });

    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Drafts' }));

    await vi.waitFor(() => expect(vi.mocked(getReceipts).mock.lastCall?.[0]).toMatchObject({ status: 'DRAFT' }));
  });

  it('builds a new receipt by scanning and saves it as a draft', async () => {
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');

    await userEvent.click(screen.getByRole('button', { name: 'New receipt' }));
    await scan('4820000000001');
    await screen.findByLabelText('Quantity: Мило');
    await scan('4820000000001');
    await vi.waitFor(() => expect(screen.getByLabelText('Quantity: Мило')).toHaveValue('2'));
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(createReceipt).toHaveBeenCalledWith({
      supplierId: null,
      invoiceNumber: null,
      note: null,
      items: [{ productId: 1, quantity: 2, unitCost: 30, retailPrice: null }],
    });
    expect(notifySuccess).toHaveBeenCalledWith('Draft saved');
    expect(await screen.findByText('Receipt #5')).toBeInTheDocument();
  });

  it('adds a product found by name', async () => {
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'New receipt' }));

    await userEvent.type(screen.getByLabelText('Find a product'), 'мило');
    await userEvent.click(await screen.findByText(/in stock 10/));

    expect(vi.mocked(getProducts).mock.lastCall?.[0]).toEqual({ q: 'мило', pageSize: 8 });
    expect(screen.getByLabelText('Quantity: Мило')).toHaveValue('1');
  });

  it('opens a draft, saves the edits and posts it after confirmation', async () => {
    render(<ReceiptsPage />);

    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    expect(await screen.findByText('Receipt #5')).toBeInTheDocument();
    expect(getReceipt).toHaveBeenCalledWith(5);

    await userEvent.click(screen.getByRole('button', { name: 'Post' }));
    expect(postReceipt).not.toHaveBeenCalled();
    await confirm(
      'Items: 1, total 150.00 UAH. Stock and purchase prices will change; a posted receipt cannot be edited.',
      'Post',
    );

    await vi.waitFor(() => expect(postReceipt).toHaveBeenCalledWith(5));
    expect(updateReceipt).toHaveBeenCalledWith(5, expect.objectContaining({ supplierId: 1, invoiceNumber: 'РН-42' }));
    expect(notifySuccess).toHaveBeenCalledWith('Receipt #5 posted');
    // A posted receipt is read-only.
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Post' })).not.toBeInTheDocument());
    expect(screen.getByText('posted')).toBeInTheDocument();
  });

  it('does not post an empty receipt', async () => {
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'New receipt' }));

    await userEvent.click(screen.getByRole('button', { name: 'Post' }));

    expect(notifyError).toHaveBeenCalledWith('Add at least one product');
    expect(createReceipt).not.toHaveBeenCalled();
  });

  it('deletes a draft after confirmation and returns to the list', async () => {
    render(<ReceiptsPage />);
    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    await screen.findByText('Receipt #5');

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await confirm('The receipt is not posted yet, stock will not change.', 'Delete');

    await vi.waitFor(() => expect(deleteReceipt).toHaveBeenCalledWith(5));
    expect(await screen.findByRole('button', { name: 'New receipt' })).toBeInTheDocument();
  });

  it('creates a missing product right from the receipt', async () => {
    const cream = makeProduct({ id: 2, sku: 'C1', name: 'Крем', purchasePrice: '0.00', retailPrice: '99.00' });
    vi.mocked(createProduct).mockResolvedValue(cream);
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'New receipt' }));

    await userEvent.click(screen.getByRole('button', { name: 'New product' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/SKU/), 'C1');
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Крем');
    await userEvent.type(within(dialog).getByLabelText(/Retail price/), '99');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add product' }));

    expect(createProduct).toHaveBeenCalledWith(expect.objectContaining({ sku: 'C1', retailPrice: 99 }));
    expect(await screen.findByLabelText('Quantity: Крем')).toBeInTheDocument();
  });

  it('shows the API error for an unknown barcode', async () => {
    const error = new Error('No product with barcode 999');
    vi.mocked(getProductByBarcode).mockRejectedValue(error);
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'New receipt' }));

    await scan('999');

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
  });
});

const PENDING_MESSAGE = 'Confirm the products in the lines marked “Check” and “Not found”';

const cream = makeProduct({ id: 2, sku: 'C1', name: 'Крем', purchasePrice: '20.00', retailPrice: '99.00' });

const makeRecognized = (overrides: Partial<RecognizedLine>): RecognizedLine => ({
  itemNo: null,
  scent: null,
  type: null,
  typeUk: null,
  quantity: 1,
  unitCost: '10.00',
  status: 'notFound',
  product: null,
  candidates: [],
  ...overrides,
});

const memoryLine = makeRecognized({ itemNo: 'A1', quantity: 3, unitCost: '40.82', status: 'memory', product: soap });
const checkLine = makeRecognized({
  itemNo: 'B2',
  scent: 'Rose',
  type: 'Hand Cream',
  typeUk: 'Крем',
  quantity: 2,
  unitCost: '10.00',
  status: 'check',
  product: cream,
  candidates: [cream],
});
const notFoundLine = makeRecognized({
  itemNo: 'C3',
  scent: 'Mahogany Teakwood',
  type: 'Hand Sanitizer',
  typeUk: 'Антисептик',
  quantity: 4,
  unitCost: '12.50',
});
const secondNotFoundLine = makeRecognized({
  itemNo: 'D4',
  scent: 'Vanilla',
  type: 'Hand Soap',
  typeUk: 'Мило',
  quantity: 7,
  unitCost: '5.50',
});

const makeResponse = (
  lines: RecognizedLine[],
  overrides: Partial<RecognizeInvoiceResponse> = {},
): RecognizeInvoiceResponse => ({
  invoiceNumber: 'INV-7',
  rate: '41.50',
  delivery: '12.50',
  brand: 'PocketBac',
  linesSubtotal: '100.00',
  expectedTotal: '120.00',
  warnings: [],
  lines,
  ...overrides,
});

const SUBTOTAL_WARNING: InvoiceWarning = {
  code: 'SUBTOTAL_MISMATCH',
  params: { linesSum: '120.00', subtotal: '125.00' },
};
const DELIVERY_WARNING: InvoiceWarning = { code: 'DELIVERY_NOT_DISTRIBUTED', params: { delivery: '12.00' } };
const EXTRAS_WARNING: InvoiceWarning = { code: 'EXTRAS_NOT_INCLUDED', params: { tax: '5.00', orderDiscount: null } };
const SUBTOTAL_EN = 'Line total $120.00 does not match the invoice subtotal $125.00. A screenshot may be missing';
const SUBTOTAL_UK =
  'Сума рядків $120.00 не збігається з підсумком накладної $125.00. Можливо, якийсь скріншот пропущено';
const DELIVERY_EN = 'Delivery $12.00 is not distributed: no lines with a sum';
const DELIVERY_UK = 'Доставку $12.00 не розподілено: немає рядків із сумою';
const EXTRAS_EN = 'The invoice has tax $5.00. It is not included in the purchase price';
const EXTRAS_UK = 'У накладній є податок $5.00. У ціну закупівлі вони не враховані';

const photo = () => new File(['abc'], 'invoice.png', { type: 'image/png' });
const fileInput = () => document.querySelector('input[type="file"]') as HTMLInputElement;
const recognizeDialogName = (language: Language) => (language === 'uk' ? 'Розпізнати накладну' : 'Recognise invoice');
const recognizeDialog = (language: Language = 'en') =>
  screen.getByRole('dialog', { name: recognizeDialogName(language) });

/** New receipt -> open the recognize modal and fill every field, without submitting. */
const fillRecognizeModal = async (language: Language = 'en') => {
  render(<ReceiptsPage />, { language });
  await screen.findByText('Аромат ТОВ');
  await userEvent.click(screen.getByRole('button', { name: language === 'uk' ? 'Нова накладна' : 'New receipt' }));
  await userEvent.click(
    screen.getByRole('button', { name: language === 'uk' ? 'Розпізнати накладну' : 'Recognise invoice' }),
  );
  const dialog = await screen.findByRole('dialog', { name: recognizeDialogName(language) });
  await userEvent.click(
    within(dialog).getByRole('combobox', { name: language === 'uk' ? /Постачальник/ : /Supplier/ }),
  );
  await userEvent.click(await screen.findByRole('option', { name: 'Аромат ТОВ' }));
  await userEvent.type(within(dialog).getByLabelText(language === 'uk' ? /Курс/ : /Rate/), '41,5');
  await userEvent.type(within(dialog).getByLabelText(language === 'uk' ? /Доставка/ : /Delivery/), '12,5');
  await userEvent.upload(fileInput(), [photo()]);
};

const submitRecognize = (language: Language = 'en') =>
  userEvent.click(
    within(recognizeDialog(language)).getByRole('button', { name: language === 'uk' ? 'Розпізнати' : 'Recognise' }),
  );

const recognizeWith = async (response: RecognizeInvoiceResponse, language: Language = 'en') => {
  vi.mocked(recognizeInvoice).mockResolvedValue(response);
  await fillRecognizeModal(language);
  await submitRecognize(language);
  await vi.waitFor(() =>
    expect(screen.queryByRole('dialog', { name: recognizeDialogName(language) })).not.toBeInTheDocument(),
  );
};

const pendingRow = (itemNo: string) => screen.getByText(new RegExp(`Item No ${itemNo}`)).closest('tr') as HTMLElement;

describe('ReceiptsPage invoice recognition', () => {
  it('AC-1: the "Recognise invoice" button opens the recognize modal', async () => {
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'New receipt' }));

    await userEvent.click(screen.getByRole('button', { name: 'Recognise invoice' }));

    expect(await screen.findByRole('dialog', { name: 'Recognise invoice' })).toBeInTheDocument();
  });

  it('AC-9: sends the form to recognizeInvoice, applies the lines, shows warnings and closes the modal', async () => {
    const response = makeResponse([memoryLine, checkLine, notFoundLine], {
      warnings: [SUBTOTAL_WARNING, DELIVERY_WARNING],
    });
    vi.mocked(recognizeInvoice).mockResolvedValue(response);
    await fillRecognizeModal();

    await submitRecognize();

    await vi.waitFor(() => expect(recognizeInvoice).toHaveBeenCalledTimes(1));
    expect(recognizeInvoice).toHaveBeenCalledWith(
      { supplierId: 1, rate: '41,5', delivery: '12,5', files: [{ mimeType: 'image/png', data: 'YWJj' }] },
      expect.any(AbortSignal),
    );
    await vi.waitFor(() => expect(screen.queryByRole('dialog', { name: 'Recognise invoice' })).not.toBeInTheDocument());
    // The remembered line is a normal line with the memory badge.
    expect(screen.getByLabelText('Quantity: Мило')).toHaveValue('3');
    expect(screen.getByText('From memory')).toBeInTheDocument();
    // The other two wait for the owner.
    expect(within(pendingRow('B2')).getByText('Check')).toBeInTheDocument();
    expect(within(pendingRow('C3')).getByText('Not found')).toBeInTheDocument();
    expect(notifyWarning).toHaveBeenCalledTimes(2);
    expect(notifyWarning).toHaveBeenCalledWith(SUBTOTAL_EN);
    expect(notifyWarning).toHaveBeenCalledWith(DELIVERY_EN);
    expect(notifySuccess).toHaveBeenCalledWith('Lines recognised: 3');
    // The invoice number and note come into the empty fields.
    expect(screen.getByDisplayValue('INV-7')).toBeInTheDocument();
  });

  it('AC-20: shows each warning through notifyWarning in English in the English UI', async () => {
    await recognizeWith(makeResponse([memoryLine], { warnings: [SUBTOTAL_WARNING, EXTRAS_WARNING, DELIVERY_WARNING] }));

    expect(vi.mocked(notifyWarning).mock.calls.map((call) => call[0])).toEqual([SUBTOTAL_EN, EXTRAS_EN, DELIVERY_EN]);
  });

  it('AC-20: shows each warning in Ukrainian in the Ukrainian UI', async () => {
    await recognizeWith(
      makeResponse([memoryLine], { warnings: [SUBTOTAL_WARNING, EXTRAS_WARNING, DELIVERY_WARNING] }),
      'uk',
    );

    expect(vi.mocked(notifyWarning).mock.calls.map((call) => call[0])).toEqual([SUBTOTAL_UK, EXTRAS_UK, DELIVERY_UK]);
  });

  it('AC-24: the draft note is built in the English UI from rate and delivery', async () => {
    await recognizeWith(makeResponse([memoryLine], { rate: '41.25', delivery: '12.00' }));

    expect(screen.getByLabelText('Comment')).toHaveValue('Recognised: rate 41.25, delivery $12.00');
  });

  it('AC-24: the draft note is built in the Ukrainian UI from rate and delivery', async () => {
    await recognizeWith(makeResponse([memoryLine], { rate: '41.25', delivery: '12.00' }), 'uk');

    expect(screen.getByLabelText('Коментар')).toHaveValue('Розпізнано: курс 41,25, доставка $12.00');
  });

  it('AC-24: switching the language afterwards does not retranslate the note', async () => {
    await recognizeWith(makeResponse([memoryLine], { rate: '41.25', delivery: '12.00' }));
    expect(screen.getByLabelText('Comment')).toHaveValue('Recognised: rate 41.25, delivery $12.00');

    await act(async () => {
      await i18n.changeLanguage('uk');
    });

    expect(screen.getByLabelText('Коментар')).toHaveValue('Recognised: rate 41.25, delivery $12.00');
  });

  it('AC-6: closing the modal while recognizing aborts the request and a late answer changes nothing', async () => {
    let resolveRequest: (response: RecognizeInvoiceResponse) => void = () => {};
    vi.mocked(recognizeInvoice).mockReturnValue(
      new Promise<RecognizeInvoiceResponse>((resolve) => {
        resolveRequest = resolve;
      }),
    );
    await fillRecognizeModal();
    await submitRecognize();
    await vi.waitFor(() => expect(recognizeInvoice).toHaveBeenCalled());
    const signal = vi.mocked(recognizeInvoice).mock.calls[0][1] as AbortSignal;
    expect(signal.aborted).toBe(false);

    await userEvent.click(within(recognizeDialog()).getByRole('button', { name: 'Cancel' }));

    expect(signal.aborted).toBe(true);
    await vi.waitFor(() => expect(screen.queryByRole('dialog', { name: 'Recognise invoice' })).not.toBeInTheDocument());
    resolveRequest(makeResponse([memoryLine, notFoundLine], { warnings: [DELIVERY_WARNING] }));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(screen.queryByLabelText('Quantity: Мило')).not.toBeInTheDocument();
    expect(screen.queryByText(/Item No C3/)).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue('INV-7')).not.toBeInTheDocument();
    expect(notifyWarning).not.toHaveBeenCalled();
    expect(notifySuccess).not.toHaveBeenCalled();
    // The button to start again is back, so the draft is still empty.
    expect(screen.getByRole('button', { name: 'Recognise invoice' })).toBeInTheDocument();
  });

  it('AC-6: an aborted request is not reported as an error', async () => {
    vi.mocked(recognizeInvoice).mockImplementation(
      (_body, signal) =>
        new Promise<RecognizeInvoiceResponse>((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new DOMException('The operation was aborted.', 'AbortError')));
        }),
    );
    await fillRecognizeModal();
    await submitRecognize();
    await vi.waitFor(() => expect(recognizeInvoice).toHaveBeenCalled());

    await userEvent.click(within(recognizeDialog()).getByRole('button', { name: 'Cancel' }));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(notifyError).not.toHaveBeenCalled();
  });

  it.each([
    ['AC-12', 422, 'Не вдалося розпізнати накладну'],
    ['AC-30', 502, 'Сервіс розпізнавання тимчасово недоступний'],
    ['AC-31', 503, 'Розпізнавання не налаштоване'],
  ])('%s: a %i answer shows the error and keeps the modal open with the values', async (_ac, status, message) => {
    const error = new ApiError(message, status);
    vi.mocked(recognizeInvoice).mockRejectedValue(error);
    await fillRecognizeModal();

    await submitRecognize();

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
    await vi.waitFor(() => {
      const dialog = recognizeDialog();
      expect(within(dialog).getByLabelText(/Rate/)).toHaveValue('41,5');
      expect(within(dialog).getByLabelText(/Delivery/)).toHaveValue('12,5');
      expect(within(dialog).getByRole('combobox', { name: /Supplier/ })).toHaveValue('Аромат ТОВ');
      expect(within(dialog).getByRole('button', { name: 'Recognise' })).toBeEnabled();
    });
    expect(notifySuccess).not.toHaveBeenCalled();
    expect(screen.queryByText(/Item No/)).not.toBeInTheDocument();
  });

  it('AC-3: an empty delivery field sends no delivery key', async () => {
    vi.mocked(recognizeInvoice).mockResolvedValue(makeResponse([memoryLine]));
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'New receipt' }));
    await userEvent.click(screen.getByRole('button', { name: 'Recognise invoice' }));
    const dialog = await screen.findByRole('dialog', { name: 'Recognise invoice' });
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Supplier/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Аромат ТОВ' }));
    await userEvent.type(within(dialog).getByLabelText(/Rate/), '41,5');
    await userEvent.upload(fileInput(), [photo()]);

    await submitRecognize();

    await vi.waitFor(() => expect(recognizeInvoice).toHaveBeenCalledTimes(1));
    const body = vi.mocked(recognizeInvoice).mock.calls[0][0];
    expect('delivery' in body).toBe(false);
  });

  it('AC-25: "Create product" opens the product form prefilled and the new product fills THAT pending line', async () => {
    const vanilla = makeProduct({
      id: 3,
      sku: 'V1',
      name: 'Мило Vanilla',
      purchasePrice: '5.50',
      retailPrice: '30.00',
    });
    vi.mocked(createProduct).mockResolvedValue(vanilla);
    await recognizeWith(makeResponse([notFoundLine, secondNotFoundLine]));

    await userEvent.click(within(pendingRow('D4')).getByRole('button', { name: 'Create product' }));

    const dialog = await screen.findByRole('dialog', { name: 'New product' });
    expect(within(dialog).getByLabelText(/Name/)).toHaveValue('Мило Vanilla');
    expect(within(dialog).getByRole('combobox', { name: 'Brand' })).toHaveValue('PocketBac');
    expect(within(dialog).getByLabelText(/Purchase price/)).toHaveValue('5.5');

    await userEvent.type(within(dialog).getByLabelText(/SKU/), 'V1');
    await userEvent.type(within(dialog).getByLabelText(/Retail price/), '30');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add product' }));

    await vi.waitFor(() => expect(createProduct).toHaveBeenCalledTimes(1));
    expect(createProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Мило Vanilla',
        brand: 'PocketBac',
        purchasePrice: 5.5,
        invoiceLine: { type: 'Hand Soap', scent: 'Vanilla' },
      }),
    );
    // The product took the quantity and price of the invoice line, not a new line with 1 piece.
    expect(await screen.findByLabelText('Quantity: Мило Vanilla')).toHaveValue('7');
    expect(screen.getByLabelText('Purchase price: Мило Vanilla')).toHaveValue('5.5');
    expect(screen.queryByText(/Item No D4/)).not.toBeInTheDocument();
    // The other pending line is untouched.
    expect(screen.getByText(/Item No C3/)).toBeInTheDocument();
  });

  describe('AC-23: product search inside a pending row', () => {
    const rowSearch = (itemNo: string) => within(pendingRow(itemNo)).getByRole('combobox');

    it('typing in a row search leaves the main search empty and shows one set of results', async () => {
      await recognizeWith(makeResponse([notFoundLine, secondNotFoundLine]));

      await userEvent.type(rowSearch('C3'), 'мило');

      expect(await screen.findByRole('option', { name: 'Мило' })).toBeInTheDocument();
      expect(screen.getByLabelText('Find a product')).toHaveValue('');
      expect(rowSearch('C3')).toHaveValue('мило');
      expect(rowSearch('D4')).toHaveValue('');
      expect(screen.getAllByRole('option', { name: 'Мило' })).toHaveLength(1);
      expect(screen.queryByText(/in stock/)).not.toBeInTheDocument();
      expect(vi.mocked(getProducts).mock.lastCall?.[0]).toEqual({ q: 'мило', pageSize: 30 });
    });

    it('typing in the main search does not fill any row search', async () => {
      await recognizeWith(makeResponse([notFoundLine]));

      await userEvent.type(screen.getByLabelText('Find a product'), 'мило');

      expect(rowSearch('C3')).toHaveValue('');
    });

    it('picking a found product confirms that row and moves it to the lines', async () => {
      await recognizeWith(makeResponse([notFoundLine, secondNotFoundLine]));

      await userEvent.type(rowSearch('D4'), 'мило');
      await userEvent.click(await screen.findByRole('option', { name: 'Мило' }));

      const quantity = await screen.findByLabelText('Quantity: Мило');
      expect(quantity).toHaveValue('7');
      expect(screen.queryByText(/Item No D4/)).not.toBeInTheDocument();
      expect(screen.getByText(/Item No C3/)).toBeInTheDocument();
      expect(screen.getByLabelText('Find a product')).toHaveValue('');
    });
  });

  it.each([
    ['Save draft', 'save'],
    ['Post', 'post'],
  ])(
    'AC-27: "%s" with pending lines is blocked with an error, no request and no confirm dialog',
    async (buttonName) => {
      await recognizeWith(makeResponse([memoryLine, notFoundLine]));

      await userEvent.click(screen.getByRole('button', { name: buttonName }));

      await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(PENDING_MESSAGE));
      expect(createReceipt).not.toHaveBeenCalled();
      expect(updateReceipt).not.toHaveBeenCalled();
      expect(postReceipt).not.toHaveBeenCalled();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByText(/Item No C3/)).toBeInTheDocument();
    },
  );

  it('AC-27: "Post" with only pending lines gives the pending error, not the empty-receipt one', async () => {
    await recognizeWith(makeResponse([notFoundLine]));

    await userEvent.click(screen.getByRole('button', { name: 'Post' }));

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(PENDING_MESSAGE));
    expect(notifyError).not.toHaveBeenCalledWith('Add at least one product');
  });

  it('AC-28: after the lines are confirmed, saving sends itemMatches for every Item No', async () => {
    await recognizeWith(makeResponse([memoryLine, checkLine]));
    await userEvent.click(within(pendingRow('B2')).getByRole('button', { name: 'Confirm' }));
    await screen.findByLabelText('Quantity: Крем');

    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    await vi.waitFor(() => expect(createReceipt).toHaveBeenCalledTimes(1));
    expect(notifyError).not.toHaveBeenCalled();
    expect(createReceipt).toHaveBeenCalledWith({
      supplierId: 1,
      invoiceNumber: 'INV-7',
      note: 'Recognised: rate 41.50, delivery $12.50',
      items: [
        { productId: 1, quantity: 3, unitCost: 40.82, retailPrice: null },
        { productId: 2, quantity: 2, unitCost: 10, retailPrice: null },
      ],
      itemMatches: [
        { itemNo: 'A1', productId: 1 },
        { itemNo: 'B2', productId: 2 },
      ],
    });
  });

  describe('AC-17: the rounding difference is hidden after manual edits', () => {
    // 3 x 40.82 = 122.46 against an invoice total of 120.00.
    const differenceText = /Difference from the invoice due to rounding: 2\.46 UAH/;

    it('is shown right after recognition', async () => {
      await recognizeWith(makeResponse([memoryLine]));

      expect(screen.getByText(differenceText)).toBeInTheDocument();
    });

    it('is hidden after the quantity is edited by hand', async () => {
      await recognizeWith(makeResponse([memoryLine]));

      await userEvent.type(screen.getByLabelText('Quantity: Мило'), '0');

      expect(screen.getByLabelText('Quantity: Мило')).toHaveValue('30');
      expect(screen.queryByText(/Difference from the invoice/)).not.toBeInTheDocument();
    });

    it('is hidden after a line is deleted', async () => {
      await recognizeWith(makeResponse([memoryLine, { ...memoryLine, itemNo: 'A9', product: cream }]));
      expect(screen.getByText(/Difference from the invoice/)).toBeInTheDocument();

      await userEvent.click(screen.getByLabelText('Remove: Крем'));

      await waitFor(() => expect(screen.queryByLabelText('Quantity: Крем')).not.toBeInTheDocument());
      expect(screen.queryByText(/Difference from the invoice/)).not.toBeInTheDocument();
    });

    it('is hidden after a pending line is removed with "Remove"', async () => {
      await recognizeWith(makeResponse([memoryLine, notFoundLine]));
      expect(screen.getByText(/Difference from the invoice due to rounding/)).toBeInTheDocument();

      await userEvent.click(within(pendingRow('C3')).getByRole('button', { name: 'Remove' }));

      await waitFor(() => expect(screen.queryByText(/Item No C3/)).not.toBeInTheDocument());
      expect(screen.queryByText(/Difference from the invoice/)).not.toBeInTheDocument();
    });

    it('is hidden after a product is added', async () => {
      await recognizeWith(makeResponse([memoryLine]));

      await userEvent.type(screen.getByPlaceholderText(/Scan a barcode/), '4820000000001{Enter}');

      await vi.waitFor(() => expect(screen.getByLabelText('Quantity: Мило')).toHaveValue('4'));
      expect(screen.queryByText(/Difference from the invoice/)).not.toBeInTheDocument();
    });
  });
});

describe('ReceiptsPage texts', () => {
  it('shows the list in English: heading, filter placeholder and the new receipt button', async () => {
    render(<ReceiptsPage />);

    expect(await screen.findByRole('heading', { name: 'Receipts' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('All receipts')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New receipt' })).toBeInTheDocument();
    expect(await screen.findByText('draft')).toBeInTheDocument();
  });

  it('shows the list in Ukrainian', async () => {
    render(<ReceiptsPage />, { language: 'uk' });

    expect(await screen.findByRole('heading', { name: 'Прихід' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Усі накладні')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Статус' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Нова накладна' })).toBeInTheDocument();
    expect(await screen.findByText('чернетка')).toBeInTheDocument();
    expect(screen.getByText('Накладна постачальника')).toBeInTheDocument();
    expect(screen.getByText(/150,00 грн/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: 'Статус' }));
    expect(await screen.findByRole('option', { name: 'Чернетки' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Проведені' })).toBeInTheDocument();
  });

  it('shows the editor of an opened draft in Ukrainian', async () => {
    render(<ReceiptsPage />, { language: 'uk' });

    await userEvent.click(await screen.findByText('Аромат ТОВ'));

    expect(await screen.findByText('Накладна №5')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'До списку' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Видалити' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Зберегти чернетку' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Провести' })).toBeInTheDocument();
    expect(screen.getByLabelText('Кількість: Мило')).toBeInTheDocument();
    expect(screen.getByLabelText('Коментар')).toBeInTheDocument();
    expect(screen.getByText('Разом: 150,00 грн')).toBeInTheDocument();
  });

  it('shows the editor of a new receipt and the way back in English', async () => {
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');

    await userEvent.click(screen.getByRole('button', { name: 'New receipt' }));

    expect(screen.getByRole('heading', { name: 'New receipt' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to the list' })).toBeInTheDocument();
    expect(screen.getByText('No products yet. Scan a barcode or find a product by name.')).toBeInTheDocument();
  });

  it('keeps an unsaved draft (lines and a typed note) when the language is switched', async () => {
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'New receipt' }));
    await scan('4820000000001');
    await screen.findByLabelText('Quantity: Мило');
    await userEvent.type(screen.getByLabelText('Comment'), 'my note');

    await act(async () => {
      await i18n.changeLanguage('uk');
    });

    expect(screen.getByRole('heading', { name: 'Нова накладна' })).toBeInTheDocument();
    expect(screen.getByLabelText('Кількість: Мило')).toHaveValue('1');
    expect(screen.getByLabelText('Коментар')).toHaveValue('my note');
    expect(screen.getByText('Разом: 30,00 грн')).toBeInTheDocument();
  });

  it('posts in Ukrainian: confirm texts and the toast', async () => {
    render(<ReceiptsPage />, { language: 'uk' });
    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    await screen.findByText('Накладна №5');

    await userEvent.click(screen.getByRole('button', { name: 'Провести' }));

    expect(await screen.findByText('Провести накладну?')).toBeInTheDocument();
    await confirm(
      'Позицій: 1, сума 150,00 грн. Залишки та закупівельні ціни зміняться; проведену накладну не можна редагувати.',
      'Провести',
    );
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Накладну №5 проведено'));
  });

  it('asks in English before posting', async () => {
    render(<ReceiptsPage />);
    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    await screen.findByText('Receipt #5');

    await userEvent.click(screen.getByRole('button', { name: 'Post' }));

    expect(await screen.findByText('Post the receipt?')).toBeInTheDocument();
  });

  it('deletes in Ukrainian: confirm texts and the toast', async () => {
    render(<ReceiptsPage />, { language: 'uk' });
    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    await screen.findByText('Накладна №5');

    await userEvent.click(screen.getByRole('button', { name: 'Видалити' }));
    expect(await screen.findByText('Видалити чернетку?')).toBeInTheDocument();
    await confirm('Накладна ще не проведена, залишки не зміняться.', 'Видалити');

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Чернетку видалено'));
  });

  it('asks in English before deleting and says the draft is deleted', async () => {
    render(<ReceiptsPage />);
    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    await screen.findByText('Receipt #5');

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Delete the draft?')).toBeInTheDocument();
    await confirm('The receipt is not posted yet, stock will not change.', 'Delete');

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Draft deleted'));
  });

  it('reports a draft problem in the language current when saving', async () => {
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'New receipt' }));
    await scan('4820000000001');
    await userEvent.clear(await screen.findByLabelText('Quantity: Мило'));

    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(notifyError).toHaveBeenLastCalledWith('Enter the quantity for “Мило”');

    await act(async () => {
      await i18n.changeLanguage('uk');
    });
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти чернетку' }));
    expect(notifyError).toHaveBeenLastCalledWith('Вкажіть кількість для «Мило»');
  });

  it('reports pending lines and an empty receipt in Ukrainian', async () => {
    render(<ReceiptsPage />, { language: 'uk' });
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'Нова накладна' }));

    await userEvent.click(screen.getByRole('button', { name: 'Провести' }));

    expect(notifyError).toHaveBeenCalledWith('Додайте хоча б один товар');
  });

  it('says a product was added to the receipt in both languages, keeping the name literal', async () => {
    const odd = makeProduct({ id: 7, sku: 'X1', name: 'Крем {{x}} $t(a)', purchasePrice: '1.00', retailPrice: '2.00' });
    vi.mocked(createProduct).mockResolvedValue(odd);
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'New receipt' }));
    await userEvent.click(screen.getByRole('button', { name: 'New product' }));
    const dialog = await screen.findByRole('dialog', { name: 'New product' });
    await userEvent.type(within(dialog).getByLabelText(/SKU/), 'X1');
    await userEvent.click(within(dialog).getByLabelText(/Name/));
    await userEvent.paste('Крем {{x}} $t(a)');
    await userEvent.type(within(dialog).getByLabelText(/Retail price/), '2');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add product' }));

    await vi.waitFor(() =>
      expect(notifySuccess).toHaveBeenCalledWith('Product “Крем {{x}} $t(a)” added to the receipt'),
    );
  });

  it('says a product was added to the receipt in Ukrainian', async () => {
    const cream = makeProduct({ id: 2, sku: 'C1', name: 'Крем', purchasePrice: '0.00', retailPrice: '99.00' });
    vi.mocked(createProduct).mockResolvedValue(cream);
    render(<ReceiptsPage />, { language: 'uk' });
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'Нова накладна' }));
    await userEvent.click(screen.getByRole('button', { name: 'Новий товар' }));
    const dialog = await screen.findByRole('dialog', { name: 'Новий товар' });
    await userEvent.type(within(dialog).getByLabelText(/Артикул/), 'C1');
    await userEvent.type(within(dialog).getByLabelText(/Назва/), 'Крем');
    await userEvent.type(within(dialog).getByLabelText(/Роздрібна ціна/), '99');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати товар' }));

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Товар «Крем» додано в накладну'));
  });

  it('says how many lines were recognised in Ukrainian', async () => {
    await recognizeWith(makeResponse([memoryLine, notFoundLine]), 'uk');

    expect(notifySuccess).toHaveBeenCalledWith('Розпізнано рядків: 2');
  });
});

describe('ReceiptsPage invoice recognition texts', () => {
  it('shows the recognize modal in English with the form texts', async () => {
    await fillRecognizeModal();

    const dialog = recognizeDialog();
    expect(within(dialog).getByRole('combobox', { name: /Supplier/ })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Rate, UAH per \$/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Delivery, \$/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Recognise' })).toBeInTheDocument();
  });

  it('shows the recognize modal in Ukrainian with the form texts', async () => {
    await fillRecognizeModal('uk');

    const dialog = recognizeDialog('uk');
    expect(within(dialog).getByRole('combobox', { name: /Постачальник/ })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Курс, ₴ за \$/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Доставка, \$/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Скасувати' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Розпізнати' })).toBeInTheDocument();
  });

  it('shows the pending lines in Ukrainian after recognition', async () => {
    await recognizeWith(makeResponse([memoryLine, checkLine, notFoundLine]), 'uk');

    expect(within(pendingRow('B2')).getByText('Перевірте')).toBeInTheDocument();
    expect(within(pendingRow('B2')).getByRole('button', { name: 'Підтвердити' })).toBeInTheDocument();
    expect(within(pendingRow('C3')).getByText('Не знайдено')).toBeInTheDocument();
    expect(within(pendingRow('C3')).getByRole('button', { name: 'Створити товар' })).toBeInTheDocument();
    expect(within(pendingRow('C3')).getByRole('button', { name: 'Видалити' })).toBeInTheDocument();
    expect(within(pendingRow('C3')).getByPlaceholderText('Інший товар…')).toBeInTheDocument();
  });

  it('shows the pending lines in English after recognition', async () => {
    await recognizeWith(makeResponse([memoryLine, checkLine, notFoundLine]));

    expect(within(pendingRow('B2')).getByRole('button', { name: 'Confirm' })).toBeInTheDocument();
    expect(within(pendingRow('C3')).getByRole('button', { name: 'Create product' })).toBeInTheDocument();
    expect(within(pendingRow('C3')).getByRole('button', { name: 'Remove' })).toBeInTheDocument();
    expect(within(pendingRow('C3')).getByPlaceholderText('Another product…')).toBeInTheDocument();
  });
});
