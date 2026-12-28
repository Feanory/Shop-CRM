import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Page, Product } from '@crm/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getChannelSurcharge, setChannelSurcharge } from '../api/channelSurcharge';
import { getProduct, getProductByBarcode, getProducts } from '../api/products';
import { ApiError } from '../api/request';
import { createSale } from '../api/sales';
import { i18n } from '../i18n';
import { makeProduct, makeSale } from '../test/fixtures';
import { render } from '../test/render';
import type { CartDiscount, CartLine } from '../types/cart';
import { kyivDay } from '../utils/date';
import { notifyError, notifySuccess, notifyWarning } from '../utils/notify';
import { toDraft, writeDraft } from '../utils/savedCart';
import { PosPage } from './PosPage';

vi.mock('../api/channelSurcharge', () => ({ getChannelSurcharge: vi.fn(), setChannelSurcharge: vi.fn() }));
vi.mock('../api/products', () => ({ getProduct: vi.fn(), getProductByBarcode: vi.fn(), getProducts: vi.fn() }));
vi.mock('../api/sales', () => ({ createSale: vi.fn() }));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn(), notifyWarning: vi.fn() }));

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
  vi.mocked(getChannelSurcharge).mockReset().mockResolvedValue({ percent: '10.00' });
  vi.mocked(setChannelSurcharge).mockReset();
  vi.mocked(getProductByBarcode).mockReset().mockResolvedValue(soap);
  vi.mocked(getProducts)
    .mockReset()
    .mockResolvedValue(pageOf([mousse]));
  vi.mocked(createSale)
    .mockReset()
    .mockResolvedValue(makeSale({ id: 42, total: '100.00', fiscalStatus: 'SKIPPED' }));
  vi.mocked(getProduct)
    .mockReset()
    .mockImplementation((id) => Promise.resolve(id === mousse.id ? mousse : soap));
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
  vi.mocked(notifyWarning).mockReset();
});

describe('PosPage', () => {
  it('adds scanned products to the cart and updates the total', async () => {
    render(<PosPage userId={1} />);

    await scan('111');
    await scan('111');

    expect(getProductByBarcode).toHaveBeenCalledWith('111');
    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(screen.getByText(/Total:/)).toHaveTextContent(/100.00 UAH/);
  });

  it('shows an error for an unknown barcode', async () => {
    const error = new Error('No product with barcode 999');
    vi.mocked(getProductByBarcode).mockRejectedValue(error);
    render(<PosPage userId={1} />);

    await scan('999');

    expect(notifyError).toHaveBeenCalledWith(error);
    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();
  });

  it('cannot pay with an empty cart', () => {
    render(<PosPage userId={1} />);

    expect(screen.getByRole('button', { name: /Cash/ })).toBeDisabled();
  });

  it('pays, clears the cart and shows the receipt', async () => {
    render(<PosPage userId={1} />);
    await scan('111');
    await userEvent.type(screen.getByPlaceholderText(/phone/i), '0501234567');

    await userEvent.click(screen.getByRole('button', { name: /Card/ }));

    expect(createSale).toHaveBeenCalledWith({
      items: [{ productId: 1, quantity: 1, basePrice: 50 }],
      channel: 'INSTAGRAM',
      paymentMethod: 'CARD',
      customerPhone: '0501234567',
    });
    expect(notifySuccess).toHaveBeenCalledWith('Sale #42 for 100.00 UAH, not fiscalized');
    expect(screen.queryByText('Мило')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(/barcode/i)).toHaveFocus();
  });

  it('sends a percent discount and resets it after the sale', async () => {
    render(<PosPage userId={1} />);
    await scan('111');
    await scan('111');

    await userEvent.type(screen.getByRole('textbox', { name: 'Discount' }), '10');
    expect(screen.getByText(/Total:/)).toHaveTextContent(/90.00 UAH/);
    await userEvent.click(screen.getByRole('button', { name: /Cash/ }));

    expect(createSale).toHaveBeenCalledWith({
      items: [{ productId: 1, quantity: 2, basePrice: 50 }],
      channel: 'INSTAGRAM',
      paymentMethod: 'CASH',
      customerPhone: undefined,
      discountPercent: 10,
    });
    expect(screen.getByRole('textbox', { name: 'Discount' })).toHaveValue('');
  });

  it('sends a discount in hryvnias', async () => {
    render(<PosPage userId={1} />);
    await scan('111');
    await scan('111');

    await userEvent.click(screen.getByText('UAH'));
    await userEvent.type(screen.getByRole('textbox', { name: 'Discount' }), '15');
    await userEvent.click(screen.getByRole('button', { name: /Card/ }));

    expect(createSale).toHaveBeenCalledWith(expect.objectContaining({ discount: 15 }));
  });

  it('sends a line discount and counts it in the total', async () => {
    render(<PosPage userId={1} />);
    await scan('111');
    await scan('111');

    await userEvent.click(screen.getByRole('button', { name: 'Discount on Мило' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Discount on the product' }), '20');
    expect(screen.getByText(/Total:/)).toHaveTextContent(/80.00 UAH/);
    await userEvent.click(screen.getByRole('button', { name: /Cash/ }));

    expect(createSale).toHaveBeenCalledWith(
      expect.objectContaining({ items: [{ productId: 1, quantity: 2, basePrice: 50, discountPercent: 20 }] }),
    );
  });

  it('blocks payment while a line discount is bigger than the line sum', async () => {
    render(<PosPage userId={1} />);
    await scan('111');

    await userEvent.click(screen.getByRole('button', { name: 'Discount on Мило' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByText('UAH'));
    await userEvent.type(screen.getByRole('textbox', { name: 'Discount on the product' }), '60');

    expect(screen.getByRole('button', { name: /Cash/ })).toBeDisabled();
  });

  it('keeps the cart when payment fails', async () => {
    const error = new Error('Not enough stock');
    vi.mocked(createSale).mockRejectedValue(error);
    render(<PosPage userId={1} />);
    await scan('111');

    await userEvent.click(screen.getByRole('button', { name: /Cash/ }));

    expect(notifyError).toHaveBeenCalledWith(error);
    expect(screen.getByText('Мило')).toBeInTheDocument();
  });
});

describe('PosPage language', () => {
  it('AC-3: shows the page in Ukrainian', () => {
    render(<PosPage userId={1} />, { language: 'uk' });

    expect(screen.getByRole('heading', { name: 'Каса' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Скануйте штрихкод або введіть вручну')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Або знайдіть за назвою чи артикулом')).toBeInTheDocument();
    expect(screen.getByText('Кошик порожній. Відскануйте або знайдіть товар.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Готівка/ })).toBeInTheDocument();
  });

  it('AC-3: the cart, the phone and the discount survive a language switch', async () => {
    render(<PosPage userId={1} />);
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
    render(<PosPage userId={1} />, { language: 'uk' });
    await scan('111');

    await userEvent.click(screen.getByRole('button', { name: /Картка/ }));

    expect(notifySuccess).toHaveBeenCalledWith('Чек №42 на 100,00 грн, без фіскалізації');
  });
});

describe('PosPage name search', () => {
  it('AC-1: shows the search field under the scanner and keeps the cursor in the scanner', () => {
    render(<PosPage userId={1} />);

    expect(screen.getByPlaceholderText('Or find by name or SKU')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/barcode/i)).toHaveFocus();
  });

  it('AC-2: sends no request while typing and one request after a 300 ms pause', async () => {
    render(<PosPage userId={1} />);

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
    render(<PosPage userId={1} />);

    await search('xyz');

    expect(await screen.findByText('Nothing found')).toBeInTheDocument();
    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();
  });

  it('AC-7: sends no request and shows no list for empty or whitespace-only text', async () => {
    render(<PosPage userId={1} />);

    await search('   ');
    await new Promise((resolve) => setTimeout(resolve, 450));

    expect(getProducts).not.toHaveBeenCalled();
    expect(screen.queryByText('Nothing found')).not.toBeInTheDocument();
    expect(screen.queryByText('Мус для волосся Kallos')).not.toBeInTheDocument();
  });

  it('AC-8: a click adds the product to the cart, clears the search and focuses the scanner', async () => {
    render(<PosPage userId={1} />);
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
    render(<PosPage userId={1} />);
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
    render(<PosPage userId={1} />);

    await search('мус');

    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();
  });

  it('AC-10a: old results are hidden under a new text until its answer arrives', async () => {
    let answerSecond: (page: Page<Product>) => void = () => {};
    vi.mocked(getProducts)
      .mockResolvedValueOnce(pageOf([mousse]))
      .mockReturnValueOnce(new Promise((resolve) => (answerSecond = resolve)));
    render(<PosPage userId={1} />);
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
    render(<PosPage userId={1} />);

    await search('мус');

    await waitFor(() => expect(notifyError).toHaveBeenCalled());
    expect(screen.queryByText('Nothing found')).not.toBeInTheDocument();
  });

  it('AC-3: brand "kallos" and SKU "kl-205" in another case go to getProducts as typed, only the returned product is shown', async () => {
    const shampoo = makeProduct({ id: 8, name: 'Шампунь Kallos', brand: 'Kallos', sku: 'KL-205', stock: 3 });
    vi.mocked(getProducts)
      .mockResolvedValueOnce(pageOf([mousse, shampoo]))
      .mockResolvedValueOnce(pageOf([shampoo]));
    render(<PosPage userId={1} />);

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
    render(<PosPage userId={1} />);
    await search('мус');
    await waitFor(() => expect(notifyError).toHaveBeenCalledTimes(1));

    await scan('111');

    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(screen.getByText(/Total:/)).toHaveTextContent(/50.00 UAH/);
  });

  it('AC-10a: a response that arrives after the field was cleared does not show the list again', async () => {
    let answer: (page: Page<Product>) => void = () => {};
    vi.mocked(getProducts).mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    render(<PosPage userId={1} />);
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
    render(<PosPage userId={1} />);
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
    render(<PosPage userId={1} />);

    await scan('4820000000011');

    expect(notifyError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Product "Мус Old" is archived and cannot be sold' }),
    );
    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/barcode/i)).toHaveFocus();
  });

  it('AC-11: a product with stock 0 shows the badge and can be paid for (createSale is called)', async () => {
    const cream = makeProduct({ id: 9, name: 'Крем Nivea', barcode: '999', stock: 0, retailPrice: '120.00' });
    vi.mocked(getProductByBarcode).mockResolvedValue(cream);
    render(<PosPage userId={1} />);
    await scan('999');

    expect(screen.getByText('in stock 0')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Cash/ }));

    expect(createSale).toHaveBeenCalledWith(
      expect.objectContaining({ items: [{ productId: 9, quantity: 1, basePrice: 120 }], paymentMethod: 'CASH' }),
    );
  });
});

describe('PosPage saved receipt', () => {
  const NO_DISCOUNT: CartDiscount = { mode: 'percent', value: 0 };
  const storedDraft = () => localStorage.getItem('crm.cart.1');

  const seed = (cart: CartLine[], phone = '', discount: CartDiscount = NO_DISCOUNT) => {
    writeDraft(1, toDraft({ cart, phone, discount, channel: 'INSTAGRAM', surchargePercent: null }, kyivDay()));
  };

  const cashButton = () => screen.getByRole('button', { name: /Cash/ });

  it('AC-1: a receipt with 2 lines, discounts and a phone comes back when the till is opened again', async () => {
    vi.mocked(getProductByBarcode).mockResolvedValueOnce(soap).mockResolvedValueOnce(mousse);
    const first = render(<PosPage userId={1} />);
    await scan('111');
    await scan('4820000000007');
    await userEvent.click(screen.getByRole('button', { name: 'Discount on Мило' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Discount on the product' }), '10');
    await userEvent.keyboard('{Escape}');
    await userEvent.type(screen.getByRole('textbox', { name: 'Discount' }), '5');
    await userEvent.type(screen.getByPlaceholderText(/phone/i), '0501234567');
    expect(screen.getByText(/Total:/)).toHaveTextContent(/222.30 UAH/);

    first.unmount();
    render(<PosPage userId={1} />);

    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(screen.getByText('Мус для волосся Kallos')).toBeInTheDocument();
    expect(screen.getByText(/Total:/)).toHaveTextContent(/222.30 UAH/);
    expect(screen.getByRole('textbox', { name: 'Discount' })).toHaveValue('5');
    expect(screen.getByPlaceholderText(/phone/i)).toHaveValue('0501234567');
  });

  it('AC-2: the search text is not restored with the receipt', async () => {
    const first = render(<PosPage userId={1} />);
    await scan('111');
    await search('мус');

    first.unmount();
    render(<PosPage userId={1} />);

    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(searchBox()).toHaveValue('');
  });

  it("AC-3: another user does not see the receipt, and the first user's receipt is still there", async () => {
    const first = render(<PosPage userId={1} />);
    await scan('111');
    first.unmount();

    const second = render(<PosPage userId={2} />);
    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();
    second.unmount();

    render(<PosPage userId={1} />);
    expect(screen.getByText('Мило')).toBeInTheDocument();
  });

  it('AC-7: stock that fell below the saved quantity keeps the line, shows the badge and does not block pay', async () => {
    seed([{ product: { ...soap, stock: 4 }, quantity: 3 }]);
    vi.mocked(getProduct).mockResolvedValue({ ...soap, stock: 1 });

    render(<PosPage userId={1} />);

    expect(await screen.findByText('in stock 1')).toBeInTheDocument();
    await waitFor(() => expect(cashButton()).toBeEnabled());
    expect(screen.getByRole('row', { name: /Мило/ })).toHaveTextContent('3');
  });

  it('AC-18: the stored receipt is visible and pay is disabled until the refresh ends', async () => {
    seed([{ product: soap, quantity: 2 }]);
    let finish: (product: Product) => void = () => {};
    vi.mocked(getProduct).mockReturnValue(new Promise((resolve) => (finish = resolve)));

    render(<PosPage userId={1} />);

    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(cashButton()).toBeDisabled();
    expect(screen.getByRole('button', { name: /Card/ })).toBeDisabled();

    await act(async () => finish(soap));

    await waitFor(() => expect(cashButton()).toBeEnabled());
  });

  it('AC-19: the price-change notice of a restored receipt is in Ukrainian with Ukrainian prices', async () => {
    seed([{ product: soap, quantity: 1 }]);
    vi.mocked(getProduct).mockResolvedValue({ ...soap, retailPrice: '75.00' });

    render(<PosPage userId={1} />, { language: 'uk' });

    await waitFor(() => expect(notifyWarning).toHaveBeenCalledTimes(1));
    expect(notifyWarning).toHaveBeenCalledWith(expect.stringMatching(/^Ціни змінились: Мило: 50,00 грн → 75,00 грн$/));
  });

  it('AC-12: the draft is removed before the sale request, and the till shows an empty receipt when reopened mid-payment', async () => {
    let draftAtRequest: string | null = 'not called';
    let finish: (sale: ReturnType<typeof makeSale>) => void = () => {};
    vi.mocked(createSale).mockImplementation(() => {
      draftAtRequest = storedDraft();
      return new Promise((resolve) => (finish = resolve));
    });
    const first = render(<PosPage userId={1} />);
    await scan('111');
    expect(storedDraft()).not.toBeNull();

    await userEvent.click(cashButton());

    expect(draftAtRequest).toBeNull();
    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear receipt' })).toBeDisabled();

    first.unmount();
    render(<PosPage userId={1} />);
    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();

    await act(async () => finish(makeSale({ id: 42 })));

    expect(storedDraft()).toBeNull();
  });

  it('AC-11: after a paid sale the receipt is empty and stays empty when the till is reopened', async () => {
    const first = render(<PosPage userId={1} />);
    await scan('111');
    expect(storedDraft()).not.toBeNull();

    await userEvent.click(cashButton());
    await waitFor(() => expect(notifySuccess).toHaveBeenCalled());

    expect(storedDraft()).toBeNull();
    first.unmount();
    render(<PosPage userId={1} />);
    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();
  });

  it('AC-12a: a failed payment writes the receipt back and the screen stays as it was', async () => {
    vi.mocked(createSale).mockRejectedValue(new Error('Not enough stock'));
    const first = render(<PosPage userId={1} />);
    await scan('111');

    await userEvent.click(cashButton());

    expect(notifyError).toHaveBeenCalled();
    expect(screen.getByText('Мило')).toBeInTheDocument();
    first.unmount();
    render(<PosPage userId={1} />);
    expect(screen.getByText('Мило')).toBeInTheDocument();
  });

  it('AC-12a: a payment that fails after the till was left writes the receipt back without changing the new screen', async () => {
    let fail: (error: Error) => void = () => {};
    vi.mocked(createSale).mockReturnValue(new Promise((_resolve, reject) => (fail = reject)));
    const first = render(<PosPage userId={1} />);
    await scan('111');
    await userEvent.click(cashButton());
    first.unmount();
    render(<PosPage userId={1} />);

    await act(async () => fail(new Error('offline')));

    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();
    expect(storedDraft()).not.toBeNull();
  });

  it('AC-13: "Clear receipt" asks first, then empties lines, discount and phone and removes the draft', async () => {
    render(<PosPage userId={1} />);
    await scan('111');
    await userEvent.type(screen.getByRole('textbox', { name: 'Discount' }), '10');
    await userEvent.type(screen.getByPlaceholderText(/phone/i), '0501234567');

    await userEvent.click(screen.getByRole('button', { name: 'Clear receipt' }));
    const dialog = await screen.findByRole('dialog');
    expect(screen.getByText('Мило')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Clear' }));

    await waitFor(() => expect(screen.getByText(/The cart is empty/)).toBeInTheDocument());
    expect(screen.getByRole('textbox', { name: 'Discount' })).toHaveValue('');
    expect(screen.getByPlaceholderText(/phone/i)).toHaveValue('');
    expect(storedDraft()).toBeNull();
  });

  it('AC-13: cancelling the confirmation changes nothing', async () => {
    render(<PosPage userId={1} />);
    await scan('111');
    await userEvent.type(screen.getByPlaceholderText(/phone/i), '0501234567');

    await userEvent.click(screen.getByRole('button', { name: 'Clear receipt' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/phone/i)).toHaveValue('0501234567');
    expect(storedDraft()).not.toBeNull();
  });

  it('AC-16: with blocked storage the receipt is built in memory and the sale is paid without an error', async () => {
    const blocked = () => {
      throw new Error('blocked');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);

    render(<PosPage userId={1} />);
    await scan('111');
    expect(screen.getByText('Мило')).toBeInTheDocument();
    await userEvent.click(cashButton());

    expect(createSale).toHaveBeenCalledTimes(1);
    expect(notifySuccess).toHaveBeenCalled();
    expect(notifyError).not.toHaveBeenCalled();
    expect(screen.queryByText('Мило')).not.toBeInTheDocument();
  });
});

describe('PosPage sales channels', () => {
  const cream = makeProduct({ id: 3, name: 'Крем', barcode: '333', retailPrice: '500.00' });

  const total = () => screen.getByText(/Total:/);
  const horoshop = () => screen.getByRole('radio', { name: 'Horoshop' });
  const instagram = () => screen.getByRole('radio', { name: 'Instagram' });
  const cash = () => screen.getByRole('button', { name: /Cash/ });
  const priceButton = () => screen.getByRole('button', { name: 'Price of Крем' });

  const typePrice = async (text: string) => {
    await userEvent.click(priceButton());
    await userEvent.type(screen.getByRole('textbox', { name: 'Price per item, UAH' }), text);
    await userEvent.keyboard('{Escape}');
  };

  const openWithCream = async () => {
    vi.mocked(getProductByBarcode).mockResolvedValue(cream);
    vi.mocked(getProduct).mockResolvedValue(cream);
    const view = render(<PosPage userId={1} />);
    await waitFor(() => expect(horoshop()).toBeEnabled());
    await scan('333');
    return view;
  };

  it('AC-2, AC-7: Horoshop adds the surcharge, the sale carries it, and the next receipt is Instagram again', async () => {
    await openWithCream();
    expect(total()).toHaveTextContent(/500\.00 UAH/);

    await userEvent.click(horoshop());
    expect(total()).toHaveTextContent(/550\.00 UAH/);
    expect(screen.getByText('base 500.00 UAH')).toBeInTheDocument();
    await userEvent.click(cash());

    expect(createSale).toHaveBeenCalledWith({
      items: [{ productId: 3, quantity: 1, basePrice: 500 }],
      channel: 'HOROSHOP',
      surchargePercent: 10,
      paymentMethod: 'CASH',
      customerPhone: undefined,
    });
    expect(instagram()).toBeChecked();
  });

  it('AC-3, AC-4: a typed price is sold as typed, and switching the channel drops it', async () => {
    await openWithCream();

    await typePrice('0.50');
    expect(total()).toHaveTextContent(/Total: 0\.50 UAH/);
    await userEvent.click(cash());
    expect(createSale).toHaveBeenCalledWith(
      expect.objectContaining({ items: [{ productId: 3, quantity: 1, basePrice: 500, unitPrice: 0.5 }] }),
    );

    await scan('333');
    await typePrice('520');
    await userEvent.click(horoshop());
    expect(total()).toHaveTextContent(/550\.00 UAH/);
  });

  it('AC-8: the channel and the typed price come back when the till is opened again', async () => {
    const first = await openWithCream();
    await userEvent.click(horoshop());
    await typePrice('520');

    first.unmount();
    render(<PosPage userId={1} />);

    await waitFor(() => expect(cash()).toBeEnabled());
    expect(horoshop()).toBeChecked();
    expect(total()).toHaveTextContent(/520\.00 UAH/);
    expect(notifyWarning).not.toHaveBeenCalled();
  });

  it('AC-9: a new percent is saved and changes the open receipt', async () => {
    vi.mocked(setChannelSurcharge).mockResolvedValue({ percent: '12.50' });
    await openWithCream();
    await userEvent.click(horoshop());

    await userEvent.click(screen.getByRole('button', { name: 'Surcharge 10%' }));
    const field = screen.getByRole('textbox', { name: 'Horoshop surcharge, %' });
    await userEvent.clear(field);
    await userEvent.type(field, '12.5{Enter}');

    expect(setChannelSurcharge).toHaveBeenCalledWith({ percent: 12.5 });
    expect(await screen.findByRole('button', { name: 'Surcharge 12.5%' })).toBeInTheDocument();
    expect(total()).toHaveTextContent(/565\.00 UAH/);
  });

  it('AC-10: when the API refuses outdated prices, the till shows the current ones and the next payment sends them', async () => {
    const refusal = new ApiError('Prices have changed', 409);
    refusal.code = 'PRICES_CHANGED';
    await openWithCream();
    await userEvent.click(horoshop());
    vi.mocked(createSale).mockRejectedValueOnce(refusal);
    vi.mocked(getChannelSurcharge).mockResolvedValue({ percent: '12.00' });
    vi.mocked(getProduct).mockResolvedValue({ ...cream, retailPrice: '600.00' });

    await userEvent.click(cash());

    // 600.00 + 12% = 672.00, rounded to 670.00
    await waitFor(() => expect(total()).toHaveTextContent(/670\.00 UAH/));
    expect(notifyError).toHaveBeenCalledWith(refusal);
    await waitFor(() => expect(cash()).toBeEnabled());
    await userEvent.click(cash());
    expect(createSale).toHaveBeenLastCalledWith(
      expect.objectContaining({ items: [{ productId: 3, quantity: 1, basePrice: 600 }], surchargePercent: 12 }),
    );
  });

  it('AC-10: a refusal that arrives after the till was left does not touch the receipt started meanwhile', async () => {
    const refusal = new ApiError('Prices have changed', 409);
    refusal.code = 'PRICES_CHANGED';
    let refuse: (error: Error) => void = () => {};
    vi.mocked(createSale).mockReturnValueOnce(new Promise((_resolve, reject) => (refuse = reject)));
    const first = await openWithCream();
    await userEvent.click(cash());
    first.unmount();

    render(<PosPage userId={1} />);
    vi.mocked(getProductByBarcode).mockResolvedValue(soap);
    await scan('111');
    const draft = localStorage.getItem('crm.cart.1');
    expect(draft).toContain('Мило');
    await act(async () => refuse(refusal));
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    expect(localStorage.getItem('crm.cart.1')).toBe(draft);
  });

  it('AC-7: a failed payment keeps the channel and the typed price; clearing returns to Instagram', async () => {
    vi.mocked(createSale).mockRejectedValueOnce(new Error('offline'));
    await openWithCream();
    await userEvent.click(horoshop());
    await typePrice('520');

    await userEvent.click(cash());
    await waitFor(() => expect(notifyError).toHaveBeenCalled());
    expect(horoshop()).toBeChecked();
    expect(total()).toHaveTextContent(/520\.00 UAH/);

    await userEvent.click(screen.getByRole('button', { name: 'Clear receipt' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Clear' }));
    await waitFor(() => expect(instagram()).toBeChecked());
  });

  it('AC-11: without the percent Horoshop is blocked with a reason, Instagram sells, and a retry unblocks it', async () => {
    vi.mocked(getChannelSurcharge).mockRejectedValueOnce(new ApiError('boom', 500));
    vi.mocked(getProduct).mockResolvedValue(cream);
    writeDraft(
      1,
      toDraft(
        {
          cart: [{ product: cream, quantity: 1 }],
          phone: '',
          discount: { mode: 'percent', value: 0 },
          channel: 'HOROSHOP',
          surchargePercent: 10,
        },
        kyivDay(),
      ),
    );
    render(<PosPage userId={1} />);

    expect(await screen.findByText(/Horoshop is unavailable/)).toBeInTheDocument();
    expect(cash()).toBeDisabled();
    await userEvent.click(instagram());
    expect(horoshop()).toBeDisabled();
    expect(cash()).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(horoshop()).toBeEnabled());
  });
});
