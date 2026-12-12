import type { CurrentUser, Product } from '@crm/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createProduct,
  getProduct,
  getProductFilterOptions,
  getProductMovements,
  getProducts,
  updateProduct,
  writeOffProduct,
} from '../api/products';
import { makeProduct } from '../test/fixtures';
import { CurrentUserProvider } from '../auth/CurrentUserContext';
import { render as renderPlain } from '../test/render';
import { notifyError, notifySuccess } from '../utils/notify';
import { ProductsPage } from './ProductsPage';

vi.mock('../api/products', () => ({
  getProducts: vi.fn(),
  getProduct: vi.fn(),
  getProductFilterOptions: vi.fn(),
  getProductMovements: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  receiveProduct: vi.fn(),
  writeOffProduct: vi.fn(),
  countProduct: vi.fn(),
}));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const owner = { id: 1, name: 'Власник', login: 'owner', role: 'OWNER' } as const;
const seller = { id: 2, name: 'Олена', login: 'olena', role: 'SELLER' } as const;

const render = (ui: ReactNode, user: CurrentUser = owner) =>
  renderPlain(<CurrentUserProvider user={user}>{ui}</CurrentUserProvider>);

const page = (items: Product[], total = items.length) => ({ items, total, page: 1, pageSize: 50 });

const soap = makeProduct({ id: 1, name: 'Мило', stock: 10 });

beforeEach(() => {
  vi.mocked(getProducts)
    .mockReset()
    .mockResolvedValue(page([soap], 120));
  vi.mocked(getProduct)
    .mockReset()
    .mockResolvedValue({ ...soap, stock: 8 });
  vi.mocked(getProductFilterOptions)
    .mockReset()
    .mockResolvedValue({ brands: [{ value: 'BBW', count: 3 }], categories: [] });
  vi.mocked(getProductMovements).mockReset().mockResolvedValue([]);
  vi.mocked(createProduct).mockReset().mockResolvedValue(makeProduct());
  vi.mocked(updateProduct).mockReset();
  vi.mocked(writeOffProduct)
    .mockReset()
    .mockResolvedValue({ ...soap, stock: 8 });
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
});

const lastQuery = () => vi.mocked(getProducts).mock.lastCall?.[0];

describe('ProductsPage', () => {
  it('loads the first page sorted by name and shows the total', async () => {
    render(<ProductsPage />);

    expect(await screen.findByText('Мило')).toBeInTheDocument();
    expect(lastQuery()).toMatchObject({ q: '', sort: 'name', order: 'asc', page: 1, pageSize: 50 });
    expect(screen.getByText('Показано 1–50 з 120')).toBeInTheDocument();
  });

  it('searches after typing stops, not on every letter', async () => {
    render(<ProductsPage />);
    await screen.findByText('Мило');

    await userEvent.type(screen.getByLabelText('Пошук'), 'крем');

    await vi.waitFor(() => expect(lastQuery()).toMatchObject({ q: 'крем', page: 1 }));
    expect(vi.mocked(getProducts).mock.calls.filter(([query]) => query?.q === 'к')).toHaveLength(0);
  });

  it('sorts by a column and goes to another page', async () => {
    render(<ProductsPage />);
    await screen.findByText('Мило');

    await userEvent.click(screen.getByRole('button', { name: /Залишок/ }));
    await vi.waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'stock', order: 'asc', page: 1 }));

    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await vi.waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'stock', page: 2 }));
  });

  it('creates a product in a modal and reloads the list', async () => {
    render(<ProductsPage />);
    await screen.findByText('Мило');

    await userEvent.click(screen.getByRole('button', { name: 'Новий товар' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Артикул/), 'C1');
    await userEvent.type(within(dialog).getByLabelText(/Назва/), 'Крем');
    await userEvent.type(within(dialog).getByLabelText(/Роздрібна ціна/), '99');
    const callsBefore = vi.mocked(getProducts).mock.calls.length;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати товар' }));

    expect(createProduct).toHaveBeenCalledWith(expect.objectContaining({ sku: 'C1', retailPrice: 99 }));
    expect(notifySuccess).toHaveBeenCalledWith('Товар «Крем» додано');
    await vi.waitFor(() => expect(vi.mocked(getProducts).mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it('shows the API error when creating fails', async () => {
    const error = new Error('sku already exists');
    vi.mocked(createProduct).mockRejectedValue(error);
    render(<ProductsPage />);
    await screen.findByText('Мило');

    await userEvent.click(screen.getByRole('button', { name: 'Новий товар' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Артикул/), 'C1');
    await userEvent.type(within(dialog).getByLabelText(/Назва/), 'Крем');
    await userEvent.type(within(dialog).getByLabelText(/Роздрібна ціна/), '99');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати товар' }));

    expect(notifyError).toHaveBeenCalledWith(error);
  });

  it('opens the product card with its history and saves edits', async () => {
    vi.mocked(updateProduct).mockResolvedValue({ ...soap, name: 'Мило 2' });
    render(<ProductsPage />);

    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');
    expect(getProductMovements).toHaveBeenCalledWith(1);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Зберегти зміни' }));

    expect(updateProduct).toHaveBeenCalledWith(1, expect.objectContaining({ sku: 'SKU-1', name: 'Мило' }));
    expect(notifySuccess).toHaveBeenCalledWith('Зміни збережено');
  });

  it('asks for confirmation before a write-off', async () => {
    render(<ProductsPage />);
    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    await userEvent.click(within(dialog).getByRole('tab', { name: 'Списання' }));
    await userEvent.type(within(dialog).getByLabelText(/Кількість/), '2');
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Причина/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Тестер' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Списати' }));

    expect(await screen.findByText('Мило: 2 шт. (Тестер)')).toBeInTheDocument();
    expect(writeOffProduct).not.toHaveBeenCalled();
    const confirmDialog = screen.getByText('Мило: 2 шт. (Тестер)').closest('[role="dialog"]') as HTMLElement;
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'Списати' }));

    await vi.waitFor(() => expect(writeOffProduct).toHaveBeenCalledWith(1, 2, 'Тестер'));
    expect(notifySuccess).toHaveBeenCalledWith('Товар списано');
    expect(await screen.findByText('8 шт.')).toBeInTheDocument();
  });

  it('AC-11: seller sees no cost column, markup or purchase field', async () => {
    const { purchasePrice: _hidden, ...withoutCost } = soap;
    vi.mocked(getProducts).mockResolvedValue(page([withoutCost as Product]));
    render(<ProductsPage />, seller);

    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    expect(screen.queryByRole('columnheader', { name: /Закупівля/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Закупівля')).not.toBeInTheDocument();
    expect(screen.queryByText('Націнка')).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Закупівельна ціна/)).not.toBeInTheDocument();
  });

  it('AC-14: seller has no receipt or stock-correction, but can write off', async () => {
    const { purchasePrice: _hidden, ...withoutCost } = soap;
    vi.mocked(getProducts).mockResolvedValue(page([withoutCost as Product]));
    render(<ProductsPage />, seller);

    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).queryByRole('tab', { name: 'Прихід' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('tab', { name: 'Інвентаризація' })).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Виправити залишок/)).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('tab', { name: 'Списання' }));
    expect(within(dialog).getByRole('button', { name: 'Списати' })).toBeInTheDocument();
  });

  it('AC-12: seller creates a product without purchasePrice', async () => {
    render(<ProductsPage />, seller);
    await screen.findByText('Мило');

    await userEvent.click(screen.getByRole('button', { name: 'Новий товар' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText(/Закупівельна ціна/)).not.toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Артикул/), 'C1');
    await userEvent.type(within(dialog).getByLabelText(/Назва/), 'Крем');
    await userEvent.type(within(dialog).getByLabelText(/Роздрібна ціна/), '99');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати товар' }));

    expect(createProduct).toHaveBeenCalledTimes(1);
    expect('purchasePrice' in vi.mocked(createProduct).mock.calls[0][0]).toBe(false);
  });

  it('AC-11: owner still sees cost, markup and all stock operations', async () => {
    render(<ProductsPage />);

    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    expect(screen.getAllByText('Закупівля').length).toBeGreaterThan(0);
    expect(within(dialog).getByText('Націнка')).toBeInTheDocument();
    expect(within(dialog).getByRole('tab', { name: 'Прихід' })).toBeInTheDocument();
    expect(within(dialog).getByRole('tab', { name: 'Інвентаризація' })).toBeInTheDocument();
  });
});
