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

    expect(row).toHaveTextContent(/120.00 UAH/);
    expect(row).toHaveTextContent(/240.00 UAH/);
    expect(row).toHaveTextContent('2');
  });

  it('changes the quantity with − and +', async () => {
    const { onChangeQuantity } = renderTable(cart);

    await userEvent.click(screen.getByRole('button', { name: 'Less' }));
    await userEvent.click(screen.getByRole('button', { name: 'More' }));

    expect(onChangeQuantity).toHaveBeenNthCalledWith(1, 7, -1);
    expect(onChangeQuantity).toHaveBeenNthCalledWith(2, 7, 1);
  });

  it('shows the line discount and the sum before and after it', () => {
    renderTable([{ product: cream, quantity: 2, discount: { mode: 'percent', value: 10 } }]);
    const row = screen.getByText('Крем').closest('tr')!;

    expect(row).toHaveTextContent('−10%');
    expect(row).toHaveTextContent(/240.00 UAH/);
    expect(row).toHaveTextContent(/216.00 UAH/);
  });

  it('reports a line discount with the product id', async () => {
    const { onChangeDiscount } = renderTable(cart);

    await userEvent.click(screen.getByRole('button', { name: 'Discount on Крем' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Discount on the product' }), '5');

    expect(onChangeDiscount).toHaveBeenLastCalledWith(7, { mode: 'percent', value: 5 });
  });

  it('shows a hint when the cart is empty', () => {
    renderTable([]);

    expect(screen.getByText(/The cart is empty/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('new empty cart text mentions finding a product', () => {
    renderTable([]);

    expect(screen.getByText('The cart is empty. Scan or find a product.')).toBeInTheDocument();
  });

  describe('shortage badge', () => {
    const lineWith = (stock: number, quantity: number): CartLine[] => [
      { product: makeProduct({ id: 8, name: 'Мус', retailPrice: '50.00', stock }), quantity },
    ];

    it('AC-11: shows "in stock 0" for a product with no stock', () => {
      renderTable(lineWith(0, 1));

      expect(screen.getByText('in stock 0')).toBeInTheDocument();
    });

    it('AC-12: shows no badge when the quantity equals the stock', () => {
      renderTable(lineWith(2, 2));

      expect(screen.queryByText(/in stock/)).not.toBeInTheDocument();
    });

    it('AC-12: shows "in stock 2" when the quantity is 3', () => {
      renderTable(lineWith(2, 3));

      expect(screen.getByText('in stock 2')).toBeInTheDocument();
    });

    it('AC-12: the badge disappears when the quantity goes back to the stock', () => {
      const onChangeQuantity = vi.fn();
      const props = { onChangeQuantity, onChangeDiscount: vi.fn() };
      const { rerender } = render(<CartTable cart={lineWith(2, 3)} {...props} />);
      expect(screen.getByText('in stock 2')).toBeInTheDocument();

      rerender(<CartTable cart={lineWith(2, 2)} {...props} />);

      expect(screen.queryByText(/in stock/)).not.toBeInTheDocument();
    });

    it('AC-12a: shows "in stock -1" with a plain minus for negative stock', () => {
      renderTable(lineWith(-1, 1));

      expect(screen.getByText('in stock -1')).toBeInTheDocument();
    });
  });

  it('AC-3: shows the column headers in English', () => {
    renderTable(cart);

    for (const name of ['Product', 'Price', 'Qty', 'Discount', 'Total']) {
      expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
    }
  });

  it('AC-3: shows the texts in Ukrainian', () => {
    render(
      <CartTable
        cart={[{ product: makeProduct({ id: 8, name: 'Мус', stock: 1 }), quantity: 2 }]}
        onChangeQuantity={vi.fn()}
        onChangeDiscount={vi.fn()}
      />,
      { language: 'uk' },
    );

    for (const name of ['Товар', 'Ціна', 'К-сть', 'Знижка', 'Сума']) {
      expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
    }
    expect(screen.getByText('на складі 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Менше' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Більше' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Знижка на Мус' })).toBeInTheDocument();
  });

  it('AC-3: shows the empty cart text in Ukrainian', () => {
    render(<CartTable cart={[]} onChangeQuantity={vi.fn()} onChangeDiscount={vi.fn()} />, { language: 'uk' });

    expect(screen.getByText('Кошик порожній. Відскануйте або знайдіть товар.')).toBeInTheDocument();
  });

  it('AC-3: shows "in stock 1" in English when the stock is short', () => {
    render(
      <CartTable
        cart={[{ product: makeProduct({ id: 8, name: 'Мус', stock: 1 }), quantity: 2 }]}
        onChangeQuantity={vi.fn()}
        onChangeDiscount={vi.fn()}
      />,
    );

    expect(screen.getByText('in stock 1')).toBeInTheDocument();
  });
});
