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

    await userEvent.click(screen.getByRole('combobox', { name: 'Статус' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Чернетки' }));

    await vi.waitFor(() => expect(vi.mocked(getReceipts).mock.lastCall?.[0]).toMatchObject({ status: 'DRAFT' }));
  });

  it('builds a new receipt by scanning and saves it as a draft', async () => {
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');

    await userEvent.click(screen.getByRole('button', { name: 'Нова накладна' }));
    await scan('4820000000001');
    await screen.findByLabelText('Кількість: Мило');
    await scan('4820000000001');
    await vi.waitFor(() => expect(screen.getByLabelText('Кількість: Мило')).toHaveValue('2'));
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти чернетку' }));

    expect(createReceipt).toHaveBeenCalledWith({
      supplierId: null,
      invoiceNumber: null,
      note: null,
      items: [{ productId: 1, quantity: 2, unitCost: 30, retailPrice: null }],
    });
    expect(notifySuccess).toHaveBeenCalledWith('Чернетку збережено');
    expect(await screen.findByText('Накладна №5')).toBeInTheDocument();
  });

  it('adds a product found by name', async () => {
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'Нова накладна' }));

    await userEvent.type(screen.getByLabelText('Find a product'), 'мило');
    await userEvent.click(await screen.findByText(/in stock 10/));

    expect(vi.mocked(getProducts).mock.lastCall?.[0]).toEqual({ q: 'мило', pageSize: 8 });
    expect(screen.getByLabelText('Кількість: Мило')).toHaveValue('1');
  });

  it('opens a draft, saves the edits and posts it after confirmation', async () => {
    render(<ReceiptsPage />);

    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    expect(await screen.findByText('Накладна №5')).toBeInTheDocument();
    expect(getReceipt).toHaveBeenCalledWith(5);

    await userEvent.click(screen.getByRole('button', { name: 'Провести' }));
    expect(postReceipt).not.toHaveBeenCalled();
    await confirm(/Залишки та закупівельні ціни зміняться/, 'Провести');

    await vi.waitFor(() => expect(postReceipt).toHaveBeenCalledWith(5));
    expect(updateReceipt).toHaveBeenCalledWith(5, expect.objectContaining({ supplierId: 1, invoiceNumber: 'РН-42' }));
    expect(notifySuccess).toHaveBeenCalledWith('Накладну №5 проведено');
    // A posted receipt is read-only.
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Провести' })).not.toBeInTheDocument());
    expect(screen.getByText('проведено')).toBeInTheDocument();
  });

  it('does not post an empty receipt', async () => {
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'Нова накладна' }));

    await userEvent.click(screen.getByRole('button', { name: 'Провести' }));

    expect(notifyError).toHaveBeenCalledWith('Додайте хоча б один товар');
    expect(createReceipt).not.toHaveBeenCalled();
  });

  it('deletes a draft after confirmation and returns to the list', async () => {
    render(<ReceiptsPage />);
    await userEvent.click(await screen.findByText('Аромат ТОВ'));
    await screen.findByText('Накладна №5');

    await userEvent.click(screen.getByRole('button', { name: 'Видалити' }));
    await confirm('Накладна ще не проведена, залишки не зміняться.', 'Видалити');

    await vi.waitFor(() => expect(deleteReceipt).toHaveBeenCalledWith(5));
    expect(await screen.findByRole('button', { name: 'Нова накладна' })).toBeInTheDocument();
  });

  it('creates a missing product right from the receipt', async () => {
    const cream = makeProduct({ id: 2, sku: 'C1', name: 'Крем', purchasePrice: '0.00', retailPrice: '99.00' });
    vi.mocked(createProduct).mockResolvedValue(cream);
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'Нова накладна' }));

    await userEvent.click(screen.getByRole('button', { name: 'Новий товар' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Артикул/), 'C1');
    await userEvent.type(within(dialog).getByLabelText(/Назва/), 'Крем');
    await userEvent.type(within(dialog).getByLabelText(/Роздрібна ціна/), '99');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати товар' }));

    expect(createProduct).toHaveBeenCalledWith(expect.objectContaining({ sku: 'C1', retailPrice: 99 }));
    expect(await screen.findByLabelText('Кількість: Крем')).toBeInTheDocument();
  });

  it('shows the API error for an unknown barcode', async () => {
    const error = new Error('No product with barcode 999');
    vi.mocked(getProductByBarcode).mockRejectedValue(error);
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'Нова накладна' }));

    await scan('999');

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
  });
});

const PENDING_MESSAGE = 'Підтвердьте товари в рядках, позначених «Перевірте» і «Не знайдено»';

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
const recognizeDialog = () => screen.getByRole('dialog', { name: 'Розпізнати накладну' });

/** New receipt -> open the recognize modal and fill every field, without submitting. */
const fillRecognizeModal = async (language: Language = 'en') => {
  render(<ReceiptsPage />, { language });
  await screen.findByText('Аромат ТОВ');
  await userEvent.click(screen.getByRole('button', { name: 'Нова накладна' }));
  await userEvent.click(screen.getByRole('button', { name: 'Розпізнати накладну' }));
  const dialog = await screen.findByRole('dialog', { name: 'Розпізнати накладну' });
  await userEvent.click(within(dialog).getByRole('combobox', { name: /Постачальник/ }));
  await userEvent.click(await screen.findByRole('option', { name: 'Аромат ТОВ' }));
  await userEvent.type(within(dialog).getByLabelText(/Курс/), '41,5');
  await userEvent.type(within(dialog).getByLabelText(/Доставка/), '12,5');
  await userEvent.upload(fileInput(), [photo()]);
};

const submitRecognize = () => userEvent.click(within(recognizeDialog()).getByRole('button', { name: 'Розпізнати' }));

const recognizeWith = async (response: RecognizeInvoiceResponse, language: Language = 'en') => {
  vi.mocked(recognizeInvoice).mockResolvedValue(response);
  await fillRecognizeModal(language);
  await submitRecognize();
  await vi.waitFor(() => expect(screen.queryByRole('dialog', { name: 'Розпізнати накладну' })).not.toBeInTheDocument());
};

const pendingRow = (itemNo: string) => screen.getByText(new RegExp(`Item No ${itemNo}`)).closest('tr') as HTMLElement;

describe('ReceiptsPage invoice recognition', () => {
  it('AC-1: the "Розпізнати накладну" button opens the recognize modal', async () => {
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'Нова накладна' }));

    await userEvent.click(screen.getByRole('button', { name: 'Розпізнати накладну' }));

    expect(await screen.findByRole('dialog', { name: 'Розпізнати накладну' })).toBeInTheDocument();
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
    await vi.waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Розпізнати накладну' })).not.toBeInTheDocument(),
    );
    // The remembered line is a normal line with the memory badge.
    expect(screen.getByLabelText('Кількість: Мило')).toHaveValue('3');
    expect(screen.getByText("З пам'яті")).toBeInTheDocument();
    // The other two wait for the owner.
    expect(within(pendingRow('B2')).getByText('Перевірте')).toBeInTheDocument();
    expect(within(pendingRow('C3')).getByText('Не знайдено')).toBeInTheDocument();
    expect(notifyWarning).toHaveBeenCalledTimes(2);
    expect(notifyWarning).toHaveBeenCalledWith(SUBTOTAL_EN);
    expect(notifyWarning).toHaveBeenCalledWith(DELIVERY_EN);
    expect(notifySuccess).toHaveBeenCalledWith('Розпізнано рядків: 3');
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

    expect(screen.getByLabelText('Коментар')).toHaveValue('Recognised: rate 41.25, delivery $12.00');
  });

  it('AC-24: the draft note is built in the Ukrainian UI from rate and delivery', async () => {
    await recognizeWith(makeResponse([memoryLine], { rate: '41.25', delivery: '12.00' }), 'uk');

    expect(screen.getByLabelText('Коментар')).toHaveValue('Розпізнано: курс 41,25, доставка $12.00');
  });

  it('AC-24: switching the language afterwards does not retranslate the note', async () => {
    await recognizeWith(makeResponse([memoryLine], { rate: '41.25', delivery: '12.00' }));
    expect(screen.getByLabelText('Коментар')).toHaveValue('Recognised: rate 41.25, delivery $12.00');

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

    await userEvent.click(within(recognizeDialog()).getByRole('button', { name: 'Скасувати' }));

    expect(signal.aborted).toBe(true);
    await vi.waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Розпізнати накладну' })).not.toBeInTheDocument(),
    );
    resolveRequest(makeResponse([memoryLine, notFoundLine], { warnings: [DELIVERY_WARNING] }));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(screen.queryByLabelText('Кількість: Мило')).not.toBeInTheDocument();
    expect(screen.queryByText(/Item No C3/)).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue('INV-7')).not.toBeInTheDocument();
    expect(notifyWarning).not.toHaveBeenCalled();
    expect(notifySuccess).not.toHaveBeenCalled();
    // The button to start again is back, so the draft is still empty.
    expect(screen.getByRole('button', { name: 'Розпізнати накладну' })).toBeInTheDocument();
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

    await userEvent.click(within(recognizeDialog()).getByRole('button', { name: 'Скасувати' }));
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
      expect(within(dialog).getByLabelText(/Курс/)).toHaveValue('41,5');
      expect(within(dialog).getByLabelText(/Доставка/)).toHaveValue('12,5');
      expect(within(dialog).getByRole('combobox', { name: /Постачальник/ })).toHaveValue('Аромат ТОВ');
      expect(within(dialog).getByRole('button', { name: 'Розпізнати' })).toBeEnabled();
    });
    expect(notifySuccess).not.toHaveBeenCalled();
    expect(screen.queryByText(/Item No/)).not.toBeInTheDocument();
  });

  it('AC-3: an empty delivery field sends no delivery key', async () => {
    vi.mocked(recognizeInvoice).mockResolvedValue(makeResponse([memoryLine]));
    render(<ReceiptsPage />);
    await screen.findByText('Аромат ТОВ');
    await userEvent.click(screen.getByRole('button', { name: 'Нова накладна' }));
    await userEvent.click(screen.getByRole('button', { name: 'Розпізнати накладну' }));
    const dialog = await screen.findByRole('dialog', { name: 'Розпізнати накладну' });
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Постачальник/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Аромат ТОВ' }));
    await userEvent.type(within(dialog).getByLabelText(/Курс/), '41,5');
    await userEvent.upload(fileInput(), [photo()]);

    await submitRecognize();

    await vi.waitFor(() => expect(recognizeInvoice).toHaveBeenCalledTimes(1));
    const body = vi.mocked(recognizeInvoice).mock.calls[0][0];
    expect('delivery' in body).toBe(false);
  });

  it('AC-25: "Створити товар" opens the product form prefilled and the new product fills THAT pending line', async () => {
    const vanilla = makeProduct({
      id: 3,
      sku: 'V1',
      name: 'Мило Vanilla',
      purchasePrice: '5.50',
      retailPrice: '30.00',
    });
    vi.mocked(createProduct).mockResolvedValue(vanilla);
    await recognizeWith(makeResponse([notFoundLine, secondNotFoundLine]));

    await userEvent.click(within(pendingRow('D4')).getByRole('button', { name: 'Створити товар' }));

    const dialog = await screen.findByRole('dialog', { name: 'Новий товар' });
    expect(within(dialog).getByLabelText(/Назва/)).toHaveValue('Мило Vanilla');
    expect(within(dialog).getByRole('combobox', { name: 'Бренд' })).toHaveValue('PocketBac');
    expect(within(dialog).getByLabelText(/Закупівельна ціна/)).toHaveValue('5.5');

    await userEvent.type(within(dialog).getByLabelText(/Артикул/), 'V1');
    await userEvent.type(within(dialog).getByLabelText(/Роздрібна ціна/), '30');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати товар' }));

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
    expect(await screen.findByLabelText('Кількість: Мило Vanilla')).toHaveValue('7');
    expect(screen.getByLabelText('Ціна закупівлі: Мило Vanilla')).toHaveValue('5.5');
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

      const quantity = await screen.findByLabelText('Кількість: Мило');
      expect(quantity).toHaveValue('7');
      expect(screen.queryByText(/Item No D4/)).not.toBeInTheDocument();
      expect(screen.getByText(/Item No C3/)).toBeInTheDocument();
      expect(screen.getByLabelText('Find a product')).toHaveValue('');
    });
  });

  it.each([
    ['Зберегти чернетку', 'save'],
    ['Провести', 'post'],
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

  it('AC-27: "Провести" with only pending lines gives the pending error, not the empty-receipt one', async () => {
    await recognizeWith(makeResponse([notFoundLine]));

    await userEvent.click(screen.getByRole('button', { name: 'Провести' }));

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(PENDING_MESSAGE));
    expect(notifyError).not.toHaveBeenCalledWith('Додайте хоча б один товар');
  });

  it('AC-28: after the lines are confirmed, saving sends itemMatches for every Item No', async () => {
    await recognizeWith(makeResponse([memoryLine, checkLine]));
    await userEvent.click(within(pendingRow('B2')).getByRole('button', { name: 'Підтвердити' }));
    await screen.findByLabelText('Кількість: Крем');

    await userEvent.click(screen.getByRole('button', { name: 'Зберегти чернетку' }));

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
    const differenceText = /Різниця з накладною через округлення: 2,46/;

    it('is shown right after recognition', async () => {
      await recognizeWith(makeResponse([memoryLine]));

      expect(screen.getByText(differenceText)).toBeInTheDocument();
    });

    it('is hidden after the quantity is edited by hand', async () => {
      await recognizeWith(makeResponse([memoryLine]));

      await userEvent.type(screen.getByLabelText('Кількість: Мило'), '0');

      expect(screen.getByLabelText('Кількість: Мило')).toHaveValue('30');
      expect(screen.queryByText(/Різниця з накладною/)).not.toBeInTheDocument();
    });

    it('is hidden after a line is deleted', async () => {
      await recognizeWith(makeResponse([memoryLine, { ...memoryLine, itemNo: 'A9', product: cream }]));
      expect(screen.getByText(/Різниця з накладною/)).toBeInTheDocument();

      await userEvent.click(screen.getByLabelText('Прибрати: Крем'));

      await waitFor(() => expect(screen.queryByLabelText('Кількість: Крем')).not.toBeInTheDocument());
      expect(screen.queryByText(/Різниця з накладною/)).not.toBeInTheDocument();
    });

    it('is hidden after a pending line is removed with "Видалити"', async () => {
      await recognizeWith(makeResponse([memoryLine, notFoundLine]));
      expect(screen.getByText(/Різниця з накладною через округлення/)).toBeInTheDocument();

      await userEvent.click(within(pendingRow('C3')).getByRole('button', { name: 'Видалити' }));

      await waitFor(() => expect(screen.queryByText(/Item No C3/)).not.toBeInTheDocument());
      expect(screen.queryByText(/Різниця з накладною/)).not.toBeInTheDocument();
    });

    it('is hidden after a product is added', async () => {
      await recognizeWith(makeResponse([memoryLine]));

      await userEvent.type(screen.getByPlaceholderText(/Scan a barcode/), '4820000000001{Enter}');

      await vi.waitFor(() => expect(screen.getByLabelText('Кількість: Мило')).toHaveValue('4'));
      expect(screen.queryByText(/Різниця з накладною/)).not.toBeInTheDocument();
    });
  });
});
