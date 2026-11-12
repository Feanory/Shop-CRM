import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProductByBarcode } from '../api/products';
import { createSale } from '../api/sales';
import { makeProduct, makeSale } from '../test/fixtures';
import { PosPage } from './PosPage';

vi.mock('../api/products', () => ({ getProductByBarcode: vi.fn() }));
vi.mock('../api/sales', () => ({ createSale: vi.fn() }));

const soap = makeProduct({ id: 1, name: 'Мило', barcode: '111', retailPrice: '50.00' });

async function scan(barcode: string) {
  await userEvent.type(screen.getByPlaceholderText(/штрихкод/i), `${barcode}{Enter}`);
}

beforeEach(() => {
  vi.mocked(getProductByBarcode).mockReset().mockResolvedValue(soap);
  vi.mocked(createSale).mockReset().mockResolvedValue(makeSale({ id: 42, total: '100.00' }));
});

describe('PosPage', () => {
  it('adds scanned products to the cart and updates the total', async () => {
    render(<PosPage />);

    await scan('111');
    await scan('111');

    expect(getProductByBarcode).toHaveBeenCalledWith('111');
    expect(screen.getByText('Мило')).toBeInTheDocument();
    expect(screen.getByText(/Разом:/)).toHaveTextContent(/100,00\s₴/);
  });

  it('shows an error for an unknown barcode', async () => {
    vi.mocked(getProductByBarcode).mockRejectedValue(new Error('No product with barcode 999'));
    render(<PosPage />);

    await scan('999');

    expect(screen.getByText('No product with barcode 999')).toBeInTheDocument();
  });

  it('cannot pay with an empty cart', () => {
    render(<PosPage />);

    expect(screen.getByRole('button', { name: 'Готівка' })).toBeDisabled();
  });

  it('pays, clears the cart and shows the receipt', async () => {
    render(<PosPage />);
    await scan('111');
    await userEvent.type(screen.getByPlaceholderText(/Телефон/), '0501234567');

    await userEvent.click(screen.getByRole('button', { name: 'Картка' }));

    expect(createSale).toHaveBeenCalledWith({
      items: [{ productId: 1, quantity: 1 }],
      paymentMethod: 'CARD',
      customerPhone: '0501234567',
    });
    expect(screen.getByText(/Чек №42/)).toBeInTheDocument();
    expect(screen.queryByText('Мило')).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText(/штрихкод/i)).toHaveFocus();
  });

  it('keeps the cart when payment fails', async () => {
    vi.mocked(createSale).mockRejectedValue(new Error('Not enough stock'));
    render(<PosPage />);
    await scan('111');

    await userEvent.click(screen.getByRole('button', { name: 'Готівка' }));

    expect(screen.getByText('Not enough stock')).toBeInTheDocument();
    expect(screen.getByText('Мило')).toBeInTheDocument();
  });
});
