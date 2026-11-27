import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProductByBarcode } from '../api/products';
import { createSale } from '../api/sales';
import { makeProduct, makeSale } from '../test/fixtures';
import { render } from '../test/render';
import { notifyError, notifySuccess } from '../utils/notify';
import { PosPage } from './PosPage';

vi.mock('../api/products', () => ({ getProductByBarcode: vi.fn() }));
vi.mock('../api/sales', () => ({ createSale: vi.fn() }));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const soap = makeProduct({ id: 1, name: 'Мило', barcode: '111', retailPrice: '50.00' });

const scan = (barcode: string) => userEvent.type(screen.getByPlaceholderText(/штрихкод/i), `${barcode}{Enter}`);

beforeEach(() => {
  vi.mocked(getProductByBarcode).mockReset().mockResolvedValue(soap);
  vi.mocked(createSale).mockReset().mockResolvedValue(makeSale({ id: 42, total: '100.00', fiscalStatus: 'SKIPPED' }));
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
