import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Page, Product } from '@crm/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProductByBarcode, getProducts } from '../api/products';
import { createSale } from '../api/sales';
import { makeProduct, makeSale } from '../test/fixtures';
import { render } from '../test/render';
import { notifyError, notifySuccess } from '../utils/notify';
import { PosPage } from './PosPage';

vi.mock('../api/products', () => ({ getProductByBarcode: vi.fn(), getProducts: vi.fn() }));
vi.mock('../api/sales', () => ({ createSale: vi.fn() }));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const soap = makeProduct({ id: 1, name: 'Мило', barcode: '111', retailPrice: '50.00' });

const mousse = makeProduct({
  id: 7,
  name: 'Мус для волосся Kallos',
  brand: 'Kallos',
  sku: 'KL-101',
  barcode: '4820000000007',
  retailPrice: '189.00',
  stock: 4,
});

const pageOf = (items: Product[]): Page<Product> => ({ items, total: items.length, page: 1, pageSize: 8 });

const searchBox = () => screen.getByRole('textbox', { name: 'Пошук товару' });

const search = (text: string) => userEvent.type(searchBox(), text);

const scan = (barcode: string) => userEvent.type(screen.getByPlaceholderText(/штрихкод/i), `${barcode}{Enter}`);

beforeEach(() => {
  vi.mocked(getProductByBarcode).mockReset().mockResolvedValue(soap);
  vi.mocked(getProducts)
    .mockReset()
    .mockResolvedValue(pageOf([mousse]));
  vi.mocked(createSale)
    .mockReset()
    .mockResolvedValue(makeSale({ id: 42, total: '100.00', fiscalStatus: 'SKIPPED' }));
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
});

describe('PosPage', () => {
  it('adds scanned products to the cart and updates the total', async () => {
    render(<PosPage />);

    await scan('111');
    await scan('111');

    expect(getProductByBarcode).toHaveBeenCalledWith('111');
    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(screen.getByText(/Разом:/)).toHaveTextContent(/100,00 грн/);
  });

  it('shows an error for an unknown barcode', async () => {
    const error = new Error('No product with barcode 999');
    vi.mocked(getProductByBarcode).mockRejectedValue(error);
    render(<PosPage />);

    await scan('999');

    expect(notifyError).toHaveBeenCalledWith(error);
    expect(screen.getByText(/Кошик порожній/)).toBeInTheDocument();
  });

  it('cannot pay with an empty cart', () => {
    render(<PosPage />);

    expect(screen.getByRole('button', { name: /Готівка/ })).toBeDisabled();
  });

  it('pays, clears the cart and shows the receipt', async () => {
    render(<PosPage />);
    await scan('111');
    await userEvent.type(screen.getByPlaceholderText(/Телефон/), '0501234567');

    await userEvent.click(screen.getByRole('button', { name: /Картка/ }));

    expect(createSale).toHaveBeenCalledWith({
      items: [{ productId: 1, quantity: 1 }],
      paymentMethod: 'CARD',
      customerPhone: '0501234567',
    });
    expect(notifySuccess).toHaveBeenCalledWith(expect.stringMatching(/^Чек №42 на 100,00 грн, без фіскалізації$/));
    expect(screen.queryByText('Мило')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(/штрихкод/i)).toHaveFocus();
  });

  it('sends a percent discount and resets it after the sale', async () => {
    render(<PosPage />);
    await scan('111');
    await scan('111');

    await userEvent.type(screen.getByRole('textbox', { name: 'Знижка' }), '10');
    expect(screen.getByText(/Разом:/)).toHaveTextContent(/90,00 грн/);
    await userEvent.click(screen.getByRole('button', { name: /Готівка/ }));

    expect(createSale).toHaveBeenCalledWith({
      items: [{ productId: 1, quantity: 2 }],
      paymentMethod: 'CASH',
      customerPhone: undefined,
      discountPercent: 10,
    });
    expect(screen.getByRole('textbox', { name: 'Знижка' })).toHaveValue('');
  });

  it('sends a discount in hryvnias', async () => {
    render(<PosPage />);
    await scan('111');
    await scan('111');

    await userEvent.click(screen.getByText('грн'));
    await userEvent.type(screen.getByRole('textbox', { name: 'Знижка' }), '15');
    await userEvent.click(screen.getByRole('button', { name: /Картка/ }));

    expect(createSale).toHaveBeenCalledWith(expect.objectContaining({ discount: 15 }));
  });

  it('sends a line discount and counts it in the total', async () => {
    render(<PosPage />);
    await scan('111');
    await scan('111');

    await userEvent.click(screen.getByRole('button', { name: 'Знижка на Мило' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Знижка на товар' }), '20');
    expect(screen.getByText(/Разом:/)).toHaveTextContent(/80,00 грн/);
    await userEvent.click(screen.getByRole('button', { name: /Готівка/ }));

    expect(createSale).toHaveBeenCalledWith(
      expect.objectContaining({ items: [{ productId: 1, quantity: 2, discountPercent: 20 }] }),
    );
  });

  it('blocks payment while a line discount is bigger than the line sum', async () => {
    render(<PosPage />);
    await scan('111');

    await userEvent.click(screen.getByRole('button', { name: 'Знижка на Мило' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByText('грн'));
    await userEvent.type(screen.getByRole('textbox', { name: 'Знижка на товар' }), '60');

    expect(screen.getByRole('button', { name: /Готівка/ })).toBeDisabled();
  });

  it('keeps the cart when payment fails', async () => {
    const error = new Error('Not enough stock');
    vi.mocked(createSale).mockRejectedValue(error);
    render(<PosPage />);
    await scan('111');

    await userEvent.click(screen.getByRole('button', { name: /Готівка/ }));

    expect(notifyError).toHaveBeenCalledWith(error);
    expect(screen.getByText('Мило')).toBeInTheDocument();
  });
});

describe('PosPage name search', () => {
  it('AC-1: shows the search field under the scanner and keeps the cursor in the scanner', () => {
    render(<PosPage />);

    expect(screen.getByPlaceholderText('Або знайдіть за назвою чи артикулом')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/штрихкод/i)).toHaveFocus();
  });

  it('AC-2: sends no request while typing and one request after a 300 ms pause', async () => {
    render(<PosPage />);

    await search('мус');
    expect(getProducts).not.toHaveBeenCalled();

    expect(await screen.findByText('Мус для волосся Kallos')).toBeInTheDocument();
    expect(getProducts).toHaveBeenCalledTimes(1);
    expect(getProducts).toHaveBeenCalledWith({ q: 'мус', pageSize: 8 });
    expect(screen.getByText('Kallos · KL-101 · залишок 4')).toBeInTheDocument();
    expect(screen.getByText('189,00 грн')).toBeInTheDocument();
  });

  it('AC-6: shows "Нічого не знайдено" when nothing matches and leaves the cart alone', async () => {
    vi.mocked(getProducts).mockResolvedValue(pageOf([]));
    render(<PosPage />);

    await search('xyz');

    expect(await screen.findByText('Нічого не знайдено')).toBeInTheDocument();
    expect(screen.getByText(/Кошик порожній/)).toBeInTheDocument();
  });

  it('AC-7: sends no request and shows no list for empty or whitespace-only text', async () => {
    render(<PosPage />);

    await search('   ');
    await new Promise((resolve) => setTimeout(resolve, 450));

    expect(getProducts).not.toHaveBeenCalled();
    expect(screen.queryByText('Нічого не знайдено')).not.toBeInTheDocument();
    expect(screen.queryByText('Мус для волосся Kallos')).not.toBeInTheDocument();
  });

  it('AC-8: a click adds the product to the cart, clears the search and focuses the scanner', async () => {
    render(<PosPage />);
    await search('мус');

    await userEvent.click(await screen.findByText('Мус для волосся Kallos'));

    const row = screen.getByRole('row', { name: /Мус для волосся Kallos/ });
    expect(within(row).getByText('1')).toBeInTheDocument();
    expect(within(row).getAllByText('189,00 грн').length).toBeGreaterThan(0);
    expect(searchBox()).toHaveValue('');
    expect(screen.getAllByText('Мус для волосся Kallos')).toHaveLength(1);
    expect(screen.getByPlaceholderText(/штрихкод/i)).toHaveFocus();
  });

  it('AC-9: picking a product that is already in the cart adds 1 to the same line', async () => {
    vi.mocked(getProductByBarcode).mockResolvedValue(mousse);
    render(<PosPage />);
    await scan('4820000000007');
    await search('мус');

    await waitFor(() => {
      const matches = screen.getAllByText('Мус для волосся Kallos');
      expect(matches.some((element) => !element.closest('table'))).toBe(true);
    });
    const pickerEntry = screen.getAllByText('Мус для волосся Kallos').find((element) => !element.closest('table'));
    if (!pickerEntry) {
      throw new Error('Search result not found outside the cart table');
    }
    await userEvent.click(pickerEntry);

    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(within(rows[1]).getByText('2')).toBeInTheDocument();
  });

  it('AC-10: a search error is reported through notifyError and the cart stays the same', async () => {
    const error = new Error('500');
    vi.mocked(getProducts).mockRejectedValue(error);
    render(<PosPage />);

    await search('мус');

    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
    expect(screen.getByText(/Кошик порожній/)).toBeInTheDocument();
  });

  it('AC-10a: old results are hidden under a new text until its answer arrives', async () => {
    let answerSecond: (page: Page<Product>) => void = () => {};
    vi.mocked(getProducts)
      .mockResolvedValueOnce(pageOf([mousse]))
      .mockReturnValueOnce(new Promise((resolve) => (answerSecond = resolve)));
    render(<PosPage />);
    await search('мус');
    await screen.findByText('Мус для волосся Kallos');

    await search(' xyz');

    await waitFor(() => expect(getProducts).toHaveBeenCalledTimes(2));
    expect(screen.queryByText('Мус для волосся Kallos')).not.toBeInTheDocument();
    expect(screen.queryByText('Нічого не знайдено')).not.toBeInTheDocument();

    answerSecond(pageOf([]));
    expect(await screen.findByText('Нічого не знайдено')).toBeInTheDocument();
  });

  it('AC-10a: after a failed search there is no "Нічого не знайдено"', async () => {
    vi.mocked(getProducts).mockRejectedValue(new Error('500'));
    render(<PosPage />);

    await search('мус');

    await waitFor(() => expect(notifyError).toHaveBeenCalled());
    expect(screen.queryByText('Нічого не знайдено')).not.toBeInTheDocument();
  });

  it('AC-3: brand "kallos" and SKU "kl-205" in another case go to getProducts as typed, only the returned product is shown', async () => {
    const shampoo = makeProduct({ id: 8, name: 'Шампунь Kallos', brand: 'Kallos', sku: 'KL-205', stock: 3 });
    vi.mocked(getProducts)
      .mockResolvedValueOnce(pageOf([mousse, shampoo]))
      .mockResolvedValueOnce(pageOf([shampoo]));
    render(<PosPage />);

    await search('kallos');
    expect(await screen.findByText('Мус для волосся Kallos')).toBeInTheDocument();
    expect(screen.getByText('Шампунь Kallos')).toBeInTheDocument();
    expect(getProducts).toHaveBeenLastCalledWith({ q: 'kallos', pageSize: 8 });

    await userEvent.clear(searchBox());
    await search('kl-205');
    expect(await screen.findByText('Шампунь Kallos')).toBeInTheDocument();

    expect(getProducts).toHaveBeenLastCalledWith({ q: 'kl-205', pageSize: 8 });
    expect(screen.queryByText('Мус для волосся Kallos')).not.toBeInTheDocument();
  });

  it('AC-10: after a failed search the scanner still adds a product to the cart', async () => {
    vi.mocked(getProducts).mockRejectedValue(new Error('500'));
    render(<PosPage />);
    await search('мус');
    await waitFor(() => expect(notifyError).toHaveBeenCalledTimes(1));

    await scan('111');

    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(screen.getByText(/Разом:/)).toHaveTextContent(/50,00 грн/);
  });

  it('AC-10a: a response that arrives after the field was cleared does not show the list again', async () => {
    let answer: (page: Page<Product>) => void = () => {};
    vi.mocked(getProducts).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    render(<PosPage />);
    await search('мус');
    await waitFor(() => expect(getProducts).toHaveBeenCalledTimes(1));

    await userEvent.clear(searchBox());
    answer(pageOf([mousse]));
    await new Promise((resolve) => setTimeout(resolve, 450));

    expect(screen.queryByText('Мус для волосся Kallos')).not.toBeInTheDocument();
    expect(screen.queryByText('Нічого не знайдено')).not.toBeInTheDocument();
  });

  it('AC-10a: a response that arrives after a result was clicked does not show the list again', async () => {
    let answerLate: (page: Page<Product>) => void = () => {};
    vi.mocked(getProducts)
      .mockResolvedValueOnce(pageOf([mousse]))
      .mockReturnValueOnce(new Promise((resolve) => (answerLate = resolve)));
    render(<PosPage />);
    await search('мус');
    await screen.findByText('Мус для волосся Kallos');
    await search(' x');
    await waitFor(() => expect(getProducts).toHaveBeenCalledTimes(2));
    await userEvent.type(searchBox(), '{Backspace}{Backspace}');
    const entry = await screen.findByText('Мус для волосся Kallos');

    await userEvent.click(entry);
    answerLate(pageOf([mousse]));
    await new Promise((resolve) => setTimeout(resolve, 450));

    expect(searchBox()).toHaveValue('');
    expect(screen.getAllByText('Мус для волосся Kallos')).toHaveLength(1);
    expect(screen.queryByText('Нічого не знайдено')).not.toBeInTheDocument();
  });

  it('AC-24: scanning an archived product reports the error, keeps the cart and the scanner focus', async () => {
    const archived = makeProduct({ id: 8, name: 'Мус Old', barcode: '4820000000011', isActive: false });
    vi.mocked(getProductByBarcode).mockResolvedValue(archived);
    render(<PosPage />);

    await scan('4820000000011');

    expect(notifyError).toHaveBeenCalledWith(expect.objectContaining({ message: 'Товар «Мус Old» в архіві' }));
    expect(screen.getByText(/Кошик порожній/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/штрихкод/i)).toHaveFocus();
  });

  it('AC-11: a product with stock 0 shows the badge and can be paid for (createSale is called)', async () => {
    const cream = makeProduct({ id: 9, name: 'Крем Nivea', barcode: '999', stock: 0, retailPrice: '120.00' });
    vi.mocked(getProductByBarcode).mockResolvedValue(cream);
    render(<PosPage />);
    await scan('999');

    expect(screen.getByText('на складі 0')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Готівка/ }));

    expect(createSale).toHaveBeenCalledWith(
      expect.objectContaining({ items: [{ productId: 9, quantity: 1 }], paymentMethod: 'CASH' }),
    );
  });
});
