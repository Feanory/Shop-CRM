import type { CurrentUser, Language, Product } from '@crm/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  countProduct,
  createProduct,
  getProduct,
  getProductFilterOptions,
  getProductMovements,
  getProducts,
  receiveProduct,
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

const render = (ui: ReactNode, user: CurrentUser = owner, language: Language = 'en') =>
  renderPlain(<CurrentUserProvider user={user}>{ui}</CurrentUserProvider>, { language });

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
  vi.mocked(receiveProduct).mockReset().mockResolvedValue({ received: 1 });
  vi.mocked(countProduct)
    .mockReset()
    .mockResolvedValue({ ...soap, stock: 7 });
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

    await userEvent.type(screen.getByLabelText('Search'), 'cream');

    await vi.waitFor(() => expect(lastQuery()).toMatchObject({ q: 'cream', page: 1 }));
    expect(vi.mocked(getProducts).mock.calls.filter(([query]) => query?.q === 'c')).toHaveLength(0);
  });

  it('sorts by a column and goes to another page', async () => {
    render(<ProductsPage />);
    await screen.findByText('Мило');

    await userEvent.click(screen.getByRole('button', { name: /Stock/ }));
    await vi.waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'stock', order: 'asc', page: 1 }));

    await userEvent.click(screen.getByRole('button', { name: '2' }));
    await vi.waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'stock', page: 2 }));
  });

  it('creates a product in a modal and reloads the list', async () => {
    render(<ProductsPage />);
    await screen.findByText('Мило');

    await userEvent.click(screen.getByRole('button', { name: 'New product' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/SKU/), 'C1');
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Крем');
    await userEvent.type(within(dialog).getByLabelText(/Retail price/), '99');
    const callsBefore = vi.mocked(getProducts).mock.calls.length;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add product' }));

    expect(createProduct).toHaveBeenCalledWith(expect.objectContaining({ sku: 'C1', retailPrice: 99 }));
    expect(notifySuccess).toHaveBeenCalledWith('Product “Крем” added');
    await vi.waitFor(() => expect(vi.mocked(getProducts).mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it('shows the API error when creating fails', async () => {
    const error = new Error('sku already exists');
    vi.mocked(createProduct).mockRejectedValue(error);
    render(<ProductsPage />);
    await screen.findByText('Мило');

    await userEvent.click(screen.getByRole('button', { name: 'New product' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/SKU/), 'C1');
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Крем');
    await userEvent.type(within(dialog).getByLabelText(/Retail price/), '99');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add product' }));

    expect(notifyError).toHaveBeenCalledWith(error);
  });

  it('opens the product card with its history and saves edits', async () => {
    vi.mocked(updateProduct).mockResolvedValue({ ...soap, name: 'Мило 2' });
    render(<ProductsPage />);

    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');
    expect(getProductMovements).toHaveBeenCalledWith(1);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(updateProduct).toHaveBeenCalledWith(1, expect.objectContaining({ sku: 'SKU-1', name: 'Мило' }));
    expect(notifySuccess).toHaveBeenCalledWith('Changes saved');
  });

  it('asks for confirmation before a write-off, with the reason translated', async () => {
    const balm = makeProduct({ id: 1, name: 'Balm', stock: 10 });
    vi.mocked(getProducts).mockResolvedValue(page([balm]));
    vi.mocked(getProduct).mockResolvedValue({ ...balm, stock: 8 });
    render(<ProductsPage />);
    await userEvent.click(await screen.findByText('Balm'));
    const dialog = await screen.findByRole('dialog');

    await userEvent.click(within(dialog).getByRole('tab', { name: 'Write off' }));
    await userEvent.type(within(dialog).getByLabelText(/Кількість/), '2');
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Причина/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Тестер' }));
    await userEvent.type(within(dialog).getByLabelText('Коментар'), 'for the window');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Списати' }));

    expect(await screen.findByText('Balm: 2 pcs (Tester: for the window)')).toBeInTheDocument();
    expect(writeOffProduct).not.toHaveBeenCalled();
    const confirmDialog = screen
      .getByText('Balm: 2 pcs (Tester: for the window)')
      .closest('[role="dialog"]') as HTMLElement;
    expect(within(confirmDialog).getByText('Write off the product?')).toBeInTheDocument();
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'Write off' }));

    await vi.waitFor(() => expect(writeOffProduct).toHaveBeenCalledWith(1, 2, 'Тестер: for the window'));
    expect(notifySuccess).toHaveBeenCalledWith('Product written off');
    expect(await screen.findByText('8 pcs')).toBeInTheDocument();
  });

  it('write-off confirmation in Ukrainian shows the stored reason', async () => {
    render(<ProductsPage />, owner, 'uk');
    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    await userEvent.click(within(dialog).getByRole('tab', { name: 'Списання' }));
    await userEvent.type(within(dialog).getByLabelText(/Кількість/), '2');
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Причина/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Тестер' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Списати' }));

    expect(await screen.findByText('Мило: 2 шт. (Тестер)')).toBeInTheDocument();
    const confirmDialog = screen.getByText('Мило: 2 шт. (Тестер)').closest('[role="dialog"]') as HTMLElement;
    expect(within(confirmDialog).getByText('Списати товар?')).toBeInTheDocument();
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'Списати' }));

    await vi.waitFor(() => expect(writeOffProduct).toHaveBeenCalledWith(1, 2, 'Тестер'));
    expect(notifySuccess).toHaveBeenCalledWith('Товар списано');
  });

  it('toast after a receipt in English and Ukrainian', async () => {
    const { unmount } = render(<ProductsPage />);
    await userEvent.click(await screen.findByText('Мило'));
    let dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('tab', { name: 'Receive' }));
    await userEvent.type(within(dialog).getByLabelText(/Кількість/), '3');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Оприбуткувати' }));
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Stock received'));
    unmount();

    render(<ProductsPage />, owner, 'uk');
    await userEvent.click(await screen.findByText('Мило'));
    dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('tab', { name: 'Прихід' }));
    await userEvent.type(within(dialog).getByLabelText(/Кількість/), '3');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Оприбуткувати' }));
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Прихід оприбутковано'));
  });

  it('toast after a stock count in English and Ukrainian', async () => {
    const { unmount } = render(<ProductsPage />);
    await userEvent.click(await screen.findByText('Мило'));
    let dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('tab', { name: 'Stock count' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Зберегти залишок' }));
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Stock updated'));
    unmount();

    render(<ProductsPage />, owner, 'uk');
    await userEvent.click(await screen.findByText('Мило'));
    dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('tab', { name: 'Інвентаризація' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Зберегти залишок' }));
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Залишок оновлено'));
  });

  it('archives a product after confirmation', async () => {
    vi.mocked(updateProduct).mockResolvedValue({ ...soap, isActive: false });
    render(<ProductsPage />);
    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Archive' }));

    const message =
      '“Мило” will disappear from the list and the till. Its movement history is kept, and the product can be restored.';
    const confirmDialog = (await screen.findByText(message)).closest('[role="dialog"]') as HTMLElement;
    expect(within(confirmDialog).getByText('Archive the product?')).toBeInTheDocument();
    expect(updateProduct).not.toHaveBeenCalled();
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'Archive' }));

    await vi.waitFor(() => expect(updateProduct).toHaveBeenCalledWith(1, { isActive: false }));
    expect(notifySuccess).toHaveBeenCalledWith('Product archived');
  });

  it('archive confirmation in Ukrainian', async () => {
    vi.mocked(updateProduct).mockResolvedValue({ ...soap, isActive: false });
    render(<ProductsPage />, owner, 'uk');
    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    await userEvent.click(within(dialog).getByRole('button', { name: 'В архів' }));

    const message = '«Мило» зникне зі списку і з каси. Історія руху збережеться, товар можна повернути.';
    const confirmDialog = (await screen.findByText(message)).closest('[role="dialog"]') as HTMLElement;
    expect(within(confirmDialog).getByText('Перенести в архів?')).toBeInTheDocument();
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'В архів' }));

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Товар перенесено в архів'));
  });

  it('the archive confirmation keeps a name with placeholders literal', async () => {
    const odd = makeProduct({ id: 1, name: '{{count}} $t(common.save) <b>&' });
    vi.mocked(getProducts).mockResolvedValue(page([odd]));
    render(<ProductsPage />);
    await userEvent.click(await screen.findByText('{{count}} $t(common.save) <b>&'));
    const dialog = await screen.findByRole('dialog');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Archive' }));

    expect(
      await screen.findByText(
        '“{{count}} $t(common.save) <b>&” will disappear from the list and the till. Its movement history is kept, and the product can be restored.',
      ),
    ).toBeInTheDocument();
  });

  it('restores an archived product without a confirmation', async () => {
    const archived = makeProduct({ id: 1, name: 'Мило', isActive: false });
    vi.mocked(getProducts).mockResolvedValue(page([archived]));
    vi.mocked(updateProduct).mockResolvedValue({ ...archived, isActive: true });
    render(<ProductsPage />);
    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Restore from the archive' }));

    await vi.waitFor(() => expect(updateProduct).toHaveBeenCalledWith(1, { isActive: true }));
    expect(notifySuccess).toHaveBeenCalledWith('Product restored from the archive');
  });

  it('restore toast in Ukrainian', async () => {
    const archived = makeProduct({ id: 1, name: 'Мило', isActive: false });
    vi.mocked(getProducts).mockResolvedValue(page([archived]));
    vi.mocked(updateProduct).mockResolvedValue({ ...archived, isActive: true });
    render(<ProductsPage />, owner, 'uk');
    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Повернути з архіву' }));

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Товар повернуто з архіву'));
  });

  it('heading, new product button and modal title in English', async () => {
    render(<ProductsPage />);
    await screen.findByText('Мило');

    expect(screen.getByRole('heading', { name: 'Products' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'New product' }));
    expect(await screen.findByRole('dialog', { name: 'New product' })).toBeInTheDocument();
  });

  it('shows a loading placeholder with an English label', () => {
    vi.mocked(getProducts).mockReturnValue(new Promise(() => {}));
    render(<ProductsPage />);

    expect(screen.getByLabelText('Loading')).toBeInTheDocument();
  });

  it('Ukrainian page: heading, filters, table and the create toast', async () => {
    render(<ProductsPage />, owner, 'uk');
    await screen.findByText('Мило');

    expect(screen.getByRole('heading', { name: 'Товари' })).toBeInTheDocument();
    expect(screen.getByLabelText('Пошук')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Артикул/ })).toBeInTheDocument();
    expect(screen.getByText('Показано 1–50 з 120')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Новий товар' }));
    const dialog = await screen.findByRole('dialog', { name: 'Новий товар' });
    await userEvent.type(within(dialog).getByLabelText(/Артикул/), 'C1');
    await userEvent.type(within(dialog).getByLabelText(/Назва/), 'Крем');
    await userEvent.type(within(dialog).getByLabelText(/Роздрібна ціна/), '99');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Додати товар' }));

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Товар «Крем» додано'));
  });

  it('Ukrainian page: loading label', () => {
    vi.mocked(getProducts).mockReturnValue(new Promise(() => {}));
    render(<ProductsPage />, owner, 'uk');

    expect(screen.getByLabelText('Завантаження')).toBeInTheDocument();
  });

  it('Ukrainian page: saved toast', async () => {
    vi.mocked(updateProduct).mockResolvedValue(soap);
    render(<ProductsPage />, owner, 'uk');
    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Зберегти зміни' }));

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Зміни збережено'));
  });

  it('AC-12: product, category and brand are shown as stored in the English UI', async () => {
    const cream = makeProduct({ id: 3, name: 'Крем ваніль', category: 'Креми', brand: 'Bioderma' });
    vi.mocked(getProducts).mockResolvedValue(page([cream]));
    vi.mocked(getProductFilterOptions).mockResolvedValue({
      brands: [{ value: 'Bioderma', count: 3 }],
      categories: [{ value: 'Креми', count: 5 }],
    });
    render(<ProductsPage />);

    expect(await screen.findByText('Крем ваніль')).toBeInTheDocument();
    expect(screen.getByText('Креми')).toBeInTheDocument();
    expect(screen.getByText('Bioderma')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Category/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: 'Brand' }));
    expect(await screen.findByRole('option', { name: 'Bioderma (3)' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByText('Крем ваніль'));
    const dialog = await screen.findByRole('dialog', { name: 'Крем ваніль' });
    expect(within(dialog).getByText('Креми', { selector: '.mantine-Badge-label' })).toBeInTheDocument();
    expect(within(dialog).getByText('Bioderma', { selector: '.mantine-Badge-label' })).toBeInTheDocument();
  });

  it('AC-11: seller sees no cost column, markup or purchase field', async () => {
    const { purchasePrice: _hidden, ...withoutCost } = soap;
    vi.mocked(getProducts).mockResolvedValue(page([withoutCost as Product]));
    render(<ProductsPage />, seller);

    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    expect(screen.queryByRole('columnheader', { name: /Cost/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Cost')).not.toBeInTheDocument();
    expect(screen.queryByText('Markup')).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Purchase price/)).not.toBeInTheDocument();
  });

  it('AC-14: seller has no receipt or stock-correction, but can write off', async () => {
    const { purchasePrice: _hidden, ...withoutCost } = soap;
    vi.mocked(getProducts).mockResolvedValue(page([withoutCost as Product]));
    render(<ProductsPage />, seller);

    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).queryByRole('tab', { name: 'Receive' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('tab', { name: 'Stock count' })).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Виправити залишок/)).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('tab', { name: 'Write off' }));
    expect(within(dialog).getByRole('button', { name: 'Списати' })).toBeInTheDocument();
  });

  it('AC-12: seller creates a product without purchasePrice', async () => {
    render(<ProductsPage />, seller);
    await screen.findByText('Мило');

    await userEvent.click(screen.getByRole('button', { name: 'New product' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText(/Purchase price/)).not.toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/SKU/), 'C1');
    await userEvent.type(within(dialog).getByLabelText(/Name/), 'Крем');
    await userEvent.type(within(dialog).getByLabelText(/Retail price/), '99');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add product' }));

    expect(createProduct).toHaveBeenCalledTimes(1);
    expect('purchasePrice' in vi.mocked(createProduct).mock.calls[0][0]).toBe(false);
  });

  it('AC-11: owner still sees cost, markup and all stock operations', async () => {
    render(<ProductsPage />);

    await userEvent.click(await screen.findByText('Мило'));
    const dialog = await screen.findByRole('dialog');

    expect(screen.getAllByText('Cost').length).toBeGreaterThan(0);
    expect(within(dialog).getByText('Markup')).toBeInTheDocument();
    expect(within(dialog).getByRole('tab', { name: 'Receive' })).toBeInTheDocument();
    expect(within(dialog).getByRole('tab', { name: 'Stock count' })).toBeInTheDocument();
  });
});
