import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import { ProductsTable } from './ProductsTable';

describe('ProductsTable', () => {
  it('shows product details', () => {
    const product = makeProduct({ sku: 'L-01', name: 'Мило', scentNotes: ['лаванда', 'м’ята'] });
    render(<ProductsTable products={[product]} />);
    const row = screen.getByText('Мило').closest('tr')!;

    expect(row).toHaveTextContent('L-01');
    expect(row).toHaveTextContent('лаванда, м’ята');
    expect(row).toHaveTextContent(/50,00 грн/);
  });

  it('marks products at or below the minimum stock', () => {
    const products = [
      makeProduct({ id: 1, name: 'Мало', stock: 2, minStock: 2 }),
      makeProduct({ id: 2, name: 'Багато', stock: 10, minStock: 2 }),
    ];
    render(<ProductsTable products={products} />);

    const lowRow = screen.getByText('Мало').closest('tr')!;
    const okRow = screen.getByText('Багато').closest('tr')!;
    expect(lowRow.querySelector('[title="Мало на складі"]')).not.toBeNull();
    expect(okRow.querySelector('[title="Мало на складі"]')).toBeNull();
  });

  it('says so when nothing is found', () => {
    render(<ProductsTable products={[]} />);

    expect(screen.getByText('Товарів не знайдено')).toBeInTheDocument();
  });
});
