import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import type { CartLine } from '../types/cart';
import { CartTable } from './CartTable';

const cream = makeProduct({ id: 7, name: 'Крем', retailPrice: '120.00' });
const cart: CartLine[] = [{ product: cream, quantity: 2 }];

const renderTable = (lines: CartLine[]) => {
  const onChangeQuantity = vi.fn();
  const onChangeDiscount = vi.fn();
  render(<CartTable cart={lines} onChangeQuantity={onChangeQuantity} onChangeDiscount={onChangeDiscount} />);
  return { onChangeQuantity, onChangeDiscount };
};

describe('CartTable', () => {
  it('shows name, price, quantity and line total', () => {
    renderTable(cart);
    const row = screen.getByText('Крем').closest('tr')!;

    expect(row).toHaveTextContent(/120,00 грн/);
    expect(row).toHaveTextContent(/240,00 грн/);
    expect(row).toHaveTextContent('2');
  });

  it('changes the quantity with − and +', async () => {
    const { onChangeQuantity } = renderTable(cart);

    await userEvent.click(screen.getByRole('button', { name: 'Менше' }));
    await userEvent.click(screen.getByRole('button', { name: 'Більше' }));

    expect(onChangeQuantity).toHaveBeenNthCalledWith(1, 7, -1);
    expect(onChangeQuantity).toHaveBeenNthCalledWith(2, 7, 1);
  });

  it('shows the line discount and the sum before and after it', () => {
    renderTable([{ product: cream, quantity: 2, discount: { mode: 'percent', value: 10 } }]);
    const row = screen.getByText('Крем').closest('tr')!;

    expect(row).toHaveTextContent('−10%');
    expect(row).toHaveTextContent(/240,00 грн/);
    expect(row).toHaveTextContent(/216,00 грн/);
  });

  it('reports a line discount with the product id', async () => {
    const { onChangeDiscount } = renderTable(cart);

    await userEvent.click(screen.getByRole('button', { name: 'Знижка на Крем' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Знижка на товар' }), '5');

    expect(onChangeDiscount).toHaveBeenLastCalledWith(7, { mode: 'percent', value: 5 });
  });

  it('shows a hint when the cart is empty', () => {
    renderTable([]);

    expect(screen.getByText(/Кошик порожній/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
