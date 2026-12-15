import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Page, Product } from '@crm/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProductByBarcode, getProducts } from '../api/products';
import { createSale } from '../api/sales';
import { i18n } from '../i18n';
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

const searchBox = () => screen.getByRole('textbox', { name: 'Find a product' });

const search = (text: string) => userEvent.type(searchBox(), text);

const scan = (barcode: string) => userEvent.type(screen.getByPlaceholderText(/barcode|штрихкод/i), `${barcode}{Enter}`);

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
    expect(screen.getByText(/Total:/)).toHaveTextContent(/100.00 UAH/);
  });

  it('shows an error for an unknown barcode', async () => {
    const error = new Error('No product with barcode 999');
    vi.mocked(getProductByBarcode).mockRejectedValue(error);
    render(<PosPage />);

    await scan('999');

    expect(notifyError).toHaveBeenCalledWith(error);
    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();
  });

  it('cannot pay with an empty cart', () => {
    render(<PosPage />);

    expect(screen.getByRole('button', { name: /Cash/ })).toBeDisabled();
  });

  it('pays, clears the cart and shows the receipt', async () => {
    render(<PosPage />);
    await scan('111');
    await userEvent.type(screen.getByPlaceholderText(/phone/i), '0501234567');

    await userEvent.click(screen.getByRole('button', { name: /Card/ }));

    expect(createSale).toHaveBeenCalledWith({
      items: [{ productId: 1, quantity: 1 }],
      paymentMethod: 'CARD',
      customerPhone: '0501234567',
    });
    expect(notifySuccess).toHaveBeenCalledWith('Sale #42 for 100.00 UAH, без фіскалізації');
    expect(screen.queryByText('Мило')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(/barcode/i)).toHaveFocus();
  });

  it('sends a percent discount and resets it after the sale', async () => {
    render(<PosPage />);
    await scan('111');
    await scan('111');

    await userEvent.type(screen.getByRole('textbox', { name: 'Discount' }), '10');
    expect(screen.getByText(/Total:/)).toHaveTextContent(/90.00 UAH/);
    await userEvent.click(screen.getByRole('button', { name: /Cash/ }));

    expect(createSale).toHaveBeenCalledWith({
      items: [{ productId: 1, quantity: 2 }],
      paymentMethod: 'CASH',
      customerPhone: undefined,
      discountPercent: 10,
    });
    expect(screen.getByRole('textbox', { name: 'Discount' })).toHaveValue('');
  });

  it('sends a discount in hryvnias', async () => {
    render(<PosPage />);
    await scan('111');
    await scan('111');

    await userEvent.click(screen.getByText('UAH'));
    await userEvent.type(screen.getByRole('textbox', { name: 'Discount' }), '15');
    await userEvent.click(screen.getByRole('button', { name: /Card/ }));

    expect(createSale).toHaveBeenCalledWith(expect.objectContaining({ discount: 15 }));
  });

  it('sends a line discount and counts it in the total', async () => {
    render(<PosPage />);
    await scan('111');
    await scan('111');

    await userEvent.click(screen.getByRole('button', { name: 'Discount on Мило' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Discount on the product' }), '20');
    expect(screen.getByText(/Total:/)).toHaveTextContent(/80.00 UAH/);
    await userEvent.click(screen.getByRole('button', { name: /Cash/ }));

    expect(createSale).toHaveBeenCalledWith(
      expect.objectContaining({ items: [{ productId: 1, quantity: 2, discountPercent: 20 }] }),
    );
  });

  it('blocks payment while a line discount is bigger than the line sum', async () => {
    render(<PosPage />);
    await scan('111');

    await userEvent.click(screen.getByRole('button', { name: 'Discount on Мило' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByText('UAH'));
    await userEvent.type(screen.getByRole('textbox', { name: 'Discount on the product' }), '60');

    expect(screen.getByRole('button', { name: /Cash/ })).toBeDisabled();
  });

  it('keeps the cart when payment fails', async () => {
    const error = new Error('Not enough stock');
    vi.mocked(createSale).mockRejectedValue(error);
    render(<PosPage />);
    await scan('111');

    await userEvent.click(screen.getByRole('button', { name: /Cash/ }));

    expect(notifyError).toHaveBeenCalledWith(error);
    expect(screen.getByText('Мило')).toBeInTheDocument();
  });
});

describe('PosPage language', () => {
  it('AC-3: shows the heading and the scanner placeholder in English', () => {
    render(<PosPage />);

    expect(screen.getByRole('heading', { name: 'Till' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Scan a barcode or type it in')).toBeInTheDocument();
  });

  it('AC-3: shows the page in Ukrainian', () => {
    render(<PosPage />, { language: 'uk' });

    expect(screen.getByRole('heading', { name: 'Каса' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Скануйте штрихкод або введіть вручну')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Або знайдіть за назвою чи артикулом')).toBeInTheDocument();
    expect(screen.getByText('Кошик порожній. Відскануйте або знайдіть товар.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Готівка/ })).toBeInTheDocument();
  });

  it('AC-8: the checkout total of 1234.50 reads "1 234,50 грн" in Ukrainian', async () => {
    vi.mocked(getProductByBarcode).mockResolvedValue(
      makeProduct({ id: 5, name: 'Набір', barcode: '555', retailPrice: '1234.50' }),
    );
    render(<PosPage />, { language: 'uk' });

    await scan('555');

    expect(screen.getByText(/Разом:/).textContent).toMatch(/^Разом: 1[\s\u00a0\u202f]234,50 грн$/);
  });

  it('AC-8: the checkout total of 1234.50 reads "1,234.50 UAH" in English', async () => {
    vi.mocked(getProductByBarcode).mockResolvedValue(
      makeProduct({ id: 5, name: 'Набір', barcode: '555', retailPrice: '1234.50' }),
    );
    render(<PosPage />);

    await scan('555');

    expect(screen.getByText(/Total:/).textContent).toBe('Total: 1,234.50 UAH');
  });

  it('AC-3: the cart, the phone and the discount survive a language switch', async () => {
    render(<PosPage />);
    await scan('111');
    await scan('111');
    await userEvent.type(screen.getByPlaceholderText('Customer phone (optional)'), '0501234567');
    await userEvent.type(screen.getByRole('textbox', { name: 'Discount' }), '10');
    expect(screen.getByText(/Total:/).textContent).toBe('Total: 90.00 UAH');

    await act(async () => {
      await i18n.changeLanguage('uk');
    });

    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Телефон клієнта (необов'язково)")).toHaveValue('0501234567');
    expect(screen.getByRole('textbox', { name: 'Знижка' })).toHaveValue('10');
    expect(screen.getByText(/Разом:/).textContent).toMatch(/^Разом: 90,00 грн$/);
    expect(screen.getByRole('columnheader', { name: 'Сума' })).toBeInTheDocument();
  });

  it('AC-3: the sale toast is in the language of the moment it fires', async () => {
    render(<PosPage />, { language: 'uk' });
    await scan('111');

    await userEvent.click(screen.getByRole('button', { name: /Картка/ }));

    expect(notifySuccess).toHaveBeenCalledWith('Чек №42 на 100,00 грн, без фіскалізації');
  });

  it('AC-3: the archived product error is in Ukrainian too', async () => {
    const archived = makeProduct({ id: 8, name: 'Мус Old', barcode: '4820000000011', isActive: false });
    vi.mocked(getProductByBarcode).mockResolvedValue(archived);
    render(<PosPage />, { language: 'uk' });

    await scan('4820000000011');

    expect(notifyError).toHaveBeenCalledWith(expect.objectContaining({ message: 'Товар «Мус Old» в архіві' }));
  });
});

describe('PosPage name search', () => {
  it('AC-1: shows the search field under the scanner and keeps the cursor in the scanner', () => {
    render(<PosPage />);

    expect(screen.getByPlaceholderText('Or find by name or SKU')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/barcode/i)).toHaveFocus();
  });

  it('AC-2: sends no request while typing and one request after a 300 ms pause', async () => {
    render(<PosPage />);

    await search('мус');
    expect(getProducts).not.toHaveBeenCalled();

    expect(await screen.findByText('Мус для волосся Kallos')).toBeInTheDocument();
    expect(getProducts).toHaveBeenCalledTimes(1);
    expect(getProducts).toHaveBeenCalledWith({ q: 'мус', pageSize: 8 });
    expect(screen.getByText('Kallos · KL-101 · in stock 4')).toBeInTheDocument();
    expect(screen.getByText('189.00 UAH')).toBeInTheDocument();
  });

  it('AC-6: shows "Nothing found" when nothing matches and leaves the cart alone', async () => {
    vi.mocked(getProducts).mockResolvedValue(pageOf([]));
    render(<PosPage />);

    await search('xyz');

    expect(await screen.findByText('Nothing found')).toBeInTheDocument();
    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();
  });

  it('AC-7: sends no request and shows no list for empty or whitespace-only text', async () => {
    render(<PosPage />);

    await search('   ');
    await new Promise((resolve) => setTimeout(resolve, 450));

    expect(getProducts).not.toHaveBeenCalled();
    expect(screen.queryByText('Nothing found')).not.toBeInTheDocument();
    expect(screen.queryByText('Мус для волосся Kallos')).not.toBeInTheDocument();
  });

  it('AC-8: a click adds the product to the cart, clears the search and focuses the scanner', async () => {
    render(<PosPage />);
    await search('мус');

    await userEvent.click(await screen.findByText('Мус для волосся Kallos'));

    const row = screen.getByRole('row', { name: /Мус для волосся Kallos/ });
    expect(within(row).getByText('1')).toBeInTheDocument();
    expect(within(row).getAllByText('189.00 UAH').length).toBeGreaterThan(0);
    expect(searchBox()).toHaveValue('');
    expect(screen.getAllByText('Мус для волосся Kallos')).toHaveLength(1);
    expect(screen.getByPlaceholderText(/barcode/i)).toHaveFocus();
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
    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();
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
    expect(screen.queryByText('Nothing found')).not.toBeInTheDocument();

    answerSecond(pageOf([]));
    expect(await screen.findByText('Nothing found')).toBeInTheDocument();
  });

  it('AC-10a: after a failed search there is no "Nothing found"', async () => {
    vi.mocked(getProducts).mockRejectedValue(new Error('500'));
    render(<PosPage />);

    await search('мус');

    await waitFor(() => expect(notifyError).toHaveBeenCalled());
    expect(screen.queryByText('Nothing found')).not.toBeInTheDocument();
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
    expect(screen.getByText(/Total:/)).toHaveTextContent(/50.00 UAH/);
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
    expect(screen.queryByText('Nothing found')).not.toBeInTheDocument();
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
    expect(screen.queryByText('Nothing found')).not.toBeInTheDocument();
  });

  it('AC-24: scanning an archived product reports the error, keeps the cart and the scanner focus', async () => {
    const archived = makeProduct({ id: 8, name: 'Мус Old', barcode: '4820000000011', isActive: false });
    vi.mocked(getProductByBarcode).mockResolvedValue(archived);
    render(<PosPage />);

    await scan('4820000000011');

    expect(notifyError).toHaveBeenCalledWith(expect.objectContaining({ message: 'Product "Мус Old" is archived' }));
    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/barcode/i)).toHaveFocus();
  });

  it('AC-11: a product with stock 0 shows the badge and can be paid for (createSale is called)', async () => {
    const cream = makeProduct({ id: 9, name: 'Крем Nivea', barcode: '999', stock: 0, retailPrice: '120.00' });
    vi.mocked(getProductByBarcode).mockResolvedValue(cream);
    render(<PosPage />);
    await scan('999');

    expect(screen.getByText('in stock 0')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Cash/ }));

    expect(createSale).toHaveBeenCalledWith(
      expect.objectContaining({ items: [{ productId: 9, quantity: 1 }], paymentMethod: 'CASH' }),
    );
  });
});
