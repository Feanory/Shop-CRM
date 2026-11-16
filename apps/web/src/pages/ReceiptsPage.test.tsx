import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createProduct, getProductByBarcode, getProductFilterOptions, getProducts } from '../api/products';
import { createReceipt, deleteReceipt, getReceipt, getReceipts, postReceipt, updateReceipt } from '../api/receipts';
import { getSuppliers } from '../api/suppliers';
import { makeProduct, makeReceipt, makeReceiptSummary, makeSupplier } from '../test/fixtures';
import { render } from '../test/render';
import { notifyError, notifySuccess } from '../utils/notify';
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
  updateReceipt: vi.fn(),
}));
vi.mock('../api/suppliers', () => ({ getSuppliers: vi.fn() }));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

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
  vi.mocked(getProducts).mockReset().mockResolvedValue({ items: [soap], total: 1, page: 1, pageSize: 8 });
  vi.mocked(getProductByBarcode).mockReset().mockResolvedValue(soap);
  vi.mocked(createProduct).mockReset();
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
});

const scan = (barcode: string) =>
  userEvent.type(screen.getByPlaceholderText(/Скануйте штрихкод/), `${barcode}{Enter}`);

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

    await userEvent.type(screen.getByLabelText('Пошук товару'), 'мило');
    await userEvent.click(await screen.findByText(/залишок 10/));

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
