import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import { CartTable } from './CartTable';

const cart = [{ product: makeProduct({ id: 7, name: 'Крем', retailPrice: '120.00' }), quantity: 2 }];

describe('CartTable', () => {
  it('shows name, price, quantity and line total', () => {
    render(<CartTable cart={cart} onChangeQuantity={() => {}} />);
    const row = screen.getByText('Крем').closest('tr')!;

    expect(row).toHaveTextContent(/120,00 грн/);
    expect(row).toHaveTextContent(/240,00 грн/);
    expect(row).toHaveTextContent('2');
  });

  it('changes the quantity with − and +', async () => {
    const onChangeQuantity = vi.fn();
    render(<CartTable cart={cart} onChangeQuantity={onChangeQuantity} />);

    await userEvent.click(screen.getByRole('button', { name: 'Менше' }));
    await userEvent.click(screen.getByRole('button', { name: 'Більше' }));

    expect(onChangeQuantity).toHaveBeenNthCalledWith(1, 7, -1);
    expect(onChangeQuantity).toHaveBeenNthCalledWith(2, 7, 1);
  });

  it('shows a hint when the cart is empty', () => {
    render(<CartTable cart={[]} onChangeQuantity={() => {}} />);

    expect(screen.getByText(/Кошик порожній/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
