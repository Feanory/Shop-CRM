import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { ProductsTable } from './ProductsTable';

describe('ProductsTable', () => {
  it('shows product details', () => {
    const product = makeProduct({ sku: 'L-01', name: 'Мило', scentNotes: ['лаванда', 'м’ята'] });
    render(<ProductsTable products={[product]} />);
    const row = screen.getByText('Мило').closest('tr')!;

    expect(row).toHaveTextContent('L-01');
    expect(row).toHaveTextContent('лаванда, м’ята');
    expect(row).toHaveTextContent(/50,00\s₴/);
  });

  it('highlights products at or below the minimum stock', () => {
    const products = [
      makeProduct({ id: 1, name: 'Мало', stock: 2, minStock: 2 }),
      makeProduct({ id: 2, name: 'Багато', stock: 10, minStock: 2 }),
    ];
    render(<ProductsTable products={products} />);

    expect(screen.getByText('Мало').closest('tr')).toHaveClass('low');
    expect(screen.getByText('Багато').closest('tr')).not.toHaveClass('low');
  });
});
